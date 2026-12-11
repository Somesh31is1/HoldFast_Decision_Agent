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

export function createToken(username: string, password: string): string {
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