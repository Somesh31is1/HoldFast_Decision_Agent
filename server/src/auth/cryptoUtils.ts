import crypto from 'node:crypto'; //crypto --> every os, bcrypt --> windows, linux, crash on AWS

const JWT_SECRET = process.env.JWT_SECRET ||
  'holdfast-dev-secret-change-in-prod';

export interface AuthTokenPayload {
  email: string;
  username: string;
  exp: number;
}

//Hashing passwords

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;


}

//Create, verify passwords

export function verifyPassword(password: string, storedValue: string): boolean {
  const [salt, originalHash] = storedValue.split(':');
  if (!salt || !originalHash) return false;
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  const originalBuffer = Buffer.from(originalHash, 'hex');
  if (derivedBuffer.length !== originalBuffer.length) return false;

  return crypto.timingSafeEqual(derivedBuffer, originalBuffer);
}

//Signed login token create

export function createToken(email: string, username: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payloadData: AuthTokenPayload = {
    email,
    username,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7, //7 day expiry
  };
  const payload = Buffer.from(JSON.stringify(payloadData)).toString('base64url');
  const signature = crypto.createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url');

  return `${header}.${payload}.${signature}`;
}

//Verify Incoming tokens

export function verifyToken(token: string): AuthTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [header, payload, signature] = parts;
    const expectedSignature = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${header}.${payload}`)
      .digest('base64url');

    const sigBuf = Buffer.from(signature);
    const expectedBuf = Buffer.from(expectedSignature);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as AuthTokenPayload;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}

export function hashOtp(email: string, otp: string): string {
  return crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${email.trim().toLowerCase()}:${otp.trim()}`)
    .digest('hex');
}

export function verifyOtpHash(email: string, otp: string, storedHash: string): boolean {
  const expected = hashOtp(email, otp);
  const actualBuf = Buffer.from(expected, 'hex');
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (actualBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, storedBuf);
}