// DB and auth business logic layer (with Layer 1 DNS MX + Layer 2 Email OTP verification)

import crypto from 'node:crypto';
import { DeleteCommand, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { ddbDocClient } from './dynamoFields.js';
import {
  createToken,
  hashOtp,
  hashPassword,
  verifyOtpHash,
  verifyPassword,
} from '../auth/cryptoUtils.js';
import {
  checkEmailBounceViaImap,
  sendVerificationOtpEmail,
  verifyEmailDeliverable,
} from '../auth/emailVerifier.js';

const FARMERS_TABLE = 'HoldfastFarmers';
const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

export interface FarmerRecord {
  email: string;
  username: string;
  passwordHash: string;
  emailVerified: boolean;
  createdAt: string;
}

interface OtpRecord {
  email: string; // Stored under "otp#<normalized_email>" in HoldfastFarmers
  targetEmail: string;
  otpHash: string;
  messageId?: string;
  sentAt?: number;
  expiresAt: number;
  attempts: number;
  createdAt: string;
}

const IN_MEMORY_FARMERS: Record<string, FarmerRecord> = {};
const IN_MEMORY_OTPS: Record<string, OtpRecord> = {};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function otpKey(email: string): string {
  return `otp#${normalizeEmail(email)}`;
}

async function getFarmerRecord(email: string): Promise<FarmerRecord | undefined> {
  try {
    const res = await ddbDocClient.send(
      new GetCommand({
        TableName: FARMERS_TABLE,
        Key: { email },
      })
    );
    if (res.Item) return res.Item as FarmerRecord;
  } catch {
    // Offline fallback below
  }
  return IN_MEMORY_FARMERS[email];
}

async function saveOtpRecord(record: OtpRecord): Promise<void> {
  IN_MEMORY_OTPS[record.email] = record;
  try {
    await ddbDocClient.send(
      new PutCommand({
        TableName: FARMERS_TABLE,
        Item: record,
      })
    );
  } catch {
    // Offline fallback maintained in memory
  }
}

async function getOtpRecord(email: string): Promise<OtpRecord | undefined> {
  const key = otpKey(email);
  try {
    const res = await ddbDocClient.send(
      new GetCommand({
        TableName: FARMERS_TABLE,
        Key: { email: key },
      })
    );
    if (res.Item) return res.Item as OtpRecord;
  } catch {
    // Fallback below
  }
  return IN_MEMORY_OTPS[key];
}

async function deleteOtpRecord(email: string): Promise<void> {
  const key = otpKey(email);
  delete IN_MEMORY_OTPS[key];
  try {
    await ddbDocClient.send(
      new DeleteCommand({
        TableName: FARMERS_TABLE,
        Key: { email: key },
      })
    );
  } catch {
    // Ignore cleanup errors
  }
}

/**
 * Step 1 of Registration:
 * Runs Layer 1 email checks (syntax, non-disposable, live DNS MX) + checks duplicates + emails 6-digit OTP.
 */
export async function requestSignupOtp(input: {
  username?: string;
  email?: string;
  password?: string;
}) {
  const username = input.username?.trim() || '';
  const email = normalizeEmail(input.email || '');
  const password = input.password || '';

  if (username.length < 2) {
    throw new Error('Username must be at least 2 characters long.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }

  // Layer 1: Verify email format, non-disposable domain, and real DNS MX mail servers
  await verifyEmailDeliverable(email);

  // Prevent registering an already active account
  const existing = await getFarmerRecord(email);
  if (existing) {
    throw new Error('An account with this email already exists. Please log in.');
  }

  // Layer 2: Generate cryptographically random 6-digit OTP and send via SMTP
  const otp = crypto.randomInt(100000, 1000000).toString();
  const sentAt = Date.now();
  const record: OtpRecord = {
    email: otpKey(email),
    targetEmail: email,
    otpHash: hashOtp(email, otp),
    sentAt,
    expiresAt: sentAt + OTP_EXPIRY_MINUTES * 60 * 1000,
    attempts: 0,
    createdAt: new Date().toISOString(),
  };

  await saveOtpRecord(record);

  try {
    const mailResult = await sendVerificationOtpEmail(email, username, otp);
    await saveOtpRecord({ ...record, messageId: mailResult.messageId });
  } catch (err) {
    await deleteOtpRecord(email);
    throw err;
  }

  return {
    otpRequired: true,
    email,
    expiresInMinutes: OTP_EXPIRY_MINUTES,
    message: `Verification code sent to ${email}. Enter the 6-digit code to finish registering.`,
  };
}

/**
 * Checks whether Gmail/SMTP bounced the recent OTP email (e.g. "Address not found").
 */
export async function checkSignupEmailBounce(input: { email?: string }) {
  const email = normalizeEmail(input.email || '');
  if (!email) {
    return { bounced: false };
  }

  const otpRecord = await getOtpRecord(email);
  const result = await checkEmailBounceViaImap({
    toEmail: email,
    messageId: otpRecord?.messageId,
    sinceMs: otpRecord?.sentAt,
  });

  if (result.bounced) {
    await deleteOtpRecord(email);
    return {
      bounced: true,
      error: result.reason || `Email "${email}" does not exist.`,
    };
  }

  return { bounced: false };
}

/**
 * Step 2 of Registration:
 * Verifies the 6-digit OTP sent to the farmer's real inbox, then saves verified farmer to DynamoDB.
 */
export async function registerFarmer(input: {
  username?: string;
  email?: string;
  password?: string;
  otp?: string;
}) {
  const username = input.username?.trim() || '';
  const email = normalizeEmail(input.email || '');
  const password = input.password || '';
  const otp = (input.otp || '').trim();

  if (username.length < 2) {
    throw new Error('Username must be at least 2 characters long.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }

  // Layer 1 re-check
  await verifyEmailDeliverable(email);

  const existing = await getFarmerRecord(email);
  if (existing) {
    throw new Error('An account with this email already exists. Please log in.');
  }

  if (!/^\d{6}$/.test(otp)) {
    throw new Error('Please enter the 6-digit verification code sent to your email.');
  }

  const otpRecord = await getOtpRecord(email);
  if (!otpRecord) {
    throw new Error('Verification code not found or already used. Please request a new code.');
  }

  if (Date.now() > otpRecord.expiresAt) {
    await deleteOtpRecord(email);
    throw new Error('Verification code expired. Please request a new code.');
  }

  if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
    await deleteOtpRecord(email);
    throw new Error('Too many incorrect code attempts. Please request a new verification code.');
  }

  if (!verifyOtpHash(email, otp, otpRecord.otpHash)) {
    await saveOtpRecord({ ...otpRecord, attempts: otpRecord.attempts + 1 });
    const remaining = MAX_OTP_ATTEMPTS - (otpRecord.attempts + 1);
    throw new Error(`Incorrect verification code. ${remaining} attempt(s) remaining.`);
  }

  // OTP verified -> consume OTP & persist verified farmer
  await deleteOtpRecord(email);

  const newFarmer: FarmerRecord = {
    email,
    username,
    passwordHash: hashPassword(password),
    emailVerified: true,
    createdAt: new Date().toISOString(),
  };

  IN_MEMORY_FARMERS[email] = newFarmer;

  try {
    await ddbDocClient.send(
      new PutCommand({
        TableName: FARMERS_TABLE,
        Item: newFarmer,
      })
    );
    console.log(`✅ Verified & registered farmer '${username}' (${email}) in DynamoDB.`);
  } catch (err) {
    console.warn(`ℹ️ DynamoDB offline for HoldfastFarmers, stored in memory:`, (err as Error).message);
  }

  const token = createToken(newFarmer.email, newFarmer.username);
  return {
    token,
    farmer: {
      email: newFarmer.email,
      username: newFarmer.username,
    },
  };
}

/**
 * Logging in an existing verified farmer
 */
export async function loginFarmer(input: { email?: string; password?: string }) {
  const email = normalizeEmail(input.email || '');
  const password = input.password || '';

  if (!email || !password) {
    throw new Error('Email and password are required.');
  }

  // Layer 1 check ensures fake/non-existent domains immediately report that the email doesn't exist
  await verifyEmailDeliverable(email);

  const farmer = await getFarmerRecord(email);
  if (!farmer) {
    throw new Error(`No verified account found for "${email}". Please verify and register first.`);
  }

  if (!verifyPassword(password, farmer.passwordHash)) {
    throw new Error('Incorrect password. Please try again.');
  }

  const token = createToken(farmer.email, farmer.username);
  return {
    token,
    farmer: {
      email: farmer.email,
      username: farmer.username,
    },
  };
}
