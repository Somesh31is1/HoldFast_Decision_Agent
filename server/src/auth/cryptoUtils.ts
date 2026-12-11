import crypto from 'node:crypto'; //crypto --> every os, bcrypt --> windows, linux, crash on AWS

const JWT_SECRET = process.env.JWT_SECRET ||
  'holdfast-dev-secret-change-in-prod';

export interface AuthTokenPayload {
  email: String;
  username: String;
  exp: number;
}