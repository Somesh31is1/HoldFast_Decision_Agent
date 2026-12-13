//DB and auth business logic layer



import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';

//aws-sdk/lib-dynamodb --> JSON to DDB format and vice versa

//GetCommand --> fetches only 1 entry from partition key, from entire db, O(1) lookup, better than ScanCommand, scans and fetches entire db

import { ddbDocClient } from './dynamoFields.js';
import { createToken, hashPassword, verifyPassword } from '../auth/cryptoUtils.js';

const FARMERS_TABLE = 'HoldfastFarmers';

export interface FarmerRecord {
  email: string;
  username: string;
  passwordHash: string;
  createdAt: string;
}

export interface FarmerRecord {
  email: string;
  username: string;
  passwordHash: string;
  createdAt: string;
}

const IN_MEMORY_FARMERS: Record<string, FarmerRecord> = {};   // ◄── Add this line


function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}


//Farmer Registration

export async function registerFarmer(input: {
  username?: string;
  email?: string;
  password?: string;
}) {
  const username = input.username?.trim() || '';
  const email = normalizeEmail(input.email || '');
  const password = input.password || '';

  if (username.length < 2) {
    throw new Error('Username must be atleast 2 characters long');
  }
  if (!email.includes('@') || !email.includes('.')) {
    throw new Error('Please enter a valid email address');
  }
  if (password.length < 6) {
    throw new Error('Password must be atleast 6 characters long');
  }


  //Duplicate Email Check
  let existing: FarmerRecord | undefined = IN_MEMORY_FARMERS[email];
  if (!existing) {
    try {
      const res = await ddbDocClient.send(
        new GetCommand({
          TableName: FARMERS_TABLE,
          Key: { email },
        })
      );
      existing = res.Item as FarmerRecord | undefined;
    } catch {
      // Offline / table fallback handled in memory
    }
  }

  if (existing) {
    throw new Error('An account with this email already exists. Please log in.');
  }

  //Register farmer and create auth token

  const newFarmer: FarmerRecord = {
    email,
    username,
    passwordHash: hashPassword(password),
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
    console.log(`✅ Registered farmer '${username}' (${email}) in DynamoDB.`);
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

//Logging in existing farmer

export async function loginFarmer(input: { email?: string, password?: string }) {
  const email = normalizeEmail(input.email || '');
  const password = input.password || '';
  if (!email || !password) {
    throw new Error('Email and Password are required');
  }
  let farmer: FarmerRecord | undefined;

  try {
    const res = await ddbDocClient.send(
      new GetCommand({
        TableName: FARMERS_TABLE,
        Key: { email },
      })
    );
    farmer = res.Item as FarmerRecord | undefined;
  }
  catch {
    //Fallback
  }
  if (!farmer || !verifyPassword(password, farmer.passwordHash)) {
    throw new Error('Invalid email or password');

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