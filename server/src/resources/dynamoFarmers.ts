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

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
