import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  ScanCommand,
  PutCommand,
} from '@aws-sdk/lib-dynamodb';
import dotenv from 'dotenv';
import { FarmField } from '../types/index.js';

dotenv.config();

const TABLE_NAME = 'HoldfastFields';
const REGION = process.env.AWS_REGION || 'us-east-1';

// 1. Initialize AWS DynamoDB Client
const rawClient = new DynamoDBClient({
  region: REGION,
  credentials:
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    !process.env.AWS_ACCESS_KEY_ID.includes('your_')
      ? {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        }
      : undefined,
});

// 2. Wrap it with DocumentClient for seamless JavaScript object translation
export const ddbDocClient = DynamoDBDocumentClient.from(rawClient);

// 3. In-memory & local fallback field registry
// Guarantees smooth local testing and immediate availability of newly added map pins
const IN_MEMORY_FIELDS: Record<string, FarmField> = {
  'north-field': {
    fieldId: 'north-field',
    name: 'North Field (North Dakota)',
    latitude: 48.2,
    longitude: -98.3,
    cropType: 'Corn',
  },
  'south-field': {
    fieldId: 'south-field',
    name: 'South Field (Texas)',
    latitude: 30.1,
    longitude: -97.7,
    cropType: 'Cotton',
  },
  'east-field': {
    fieldId: 'east-field',
    name: 'East Field (Iowa)',
    latitude: 42.0,
    longitude: -93.6,
    cropType: 'Soybeans',
  },
};

/**
 * Normalizes field names into a clean ID (e.g. "North Field" -> "north-field")
 */
function normalizeId(nameOrId: string): string {
  return nameOrId.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * Searches for a field by its ID or display name
 */
export async function getFieldById(identifier: string): Promise<FarmField | null> {
  const cleanId = normalizeId(identifier);

  // 1. Check in-memory store first
  if (IN_MEMORY_FIELDS[cleanId]) {
    return IN_MEMORY_FIELDS[cleanId];
  }

  // Also check if any in-memory field matches display name case-insensitively
  for (const field of Object.values(IN_MEMORY_FIELDS)) {
    if (field.name.toLowerCase() === identifier.trim().toLowerCase()) {
      return field;
    }
  }

  // 2. Query DynamoDB in AWS (support both fieldID and fieldId partition key casing)
  try {
    let item: any = null;
    try {
      const command = new GetCommand({
        TableName: TABLE_NAME,
        Key: { fieldID: cleanId },
      });
      const response = await ddbDocClient.send(command);
      item = response.Item;
    } catch {
      const command = new GetCommand({
        TableName: TABLE_NAME,
        Key: { fieldId: cleanId },
      });
      const response = await ddbDocClient.send(command);
      item = response.Item;
    }

    if (item) {
      return {
        fieldId: item.fieldId || item.fieldID || cleanId,
        name: item.name || cleanId,
        latitude: item.latitude,
        longitude: item.longitude,
        cropType: item.cropType || 'General Crop',
      } as FarmField;
    }
  } catch (error) {
    // If table doesn't exist yet or offline, continue gracefully
  }

  return null;
}

/**
 * Returns all saved farm fields (combines DynamoDB and active fields)
 */
export async function listAllFields(): Promise<FarmField[]> {
  try {
    const command = new ScanCommand({
      TableName: TABLE_NAME,
    });

    const response = await ddbDocClient.send(command);
    if (response.Items && response.Items.length > 0) {
      // Merge with in-memory fields so freshly added fields show up
      const combined = { ...IN_MEMORY_FIELDS };
      for (const raw of response.Items as any[]) {
        const id = raw.fieldId || raw.fieldID;
        if (!id) continue;
        const normalizedField: FarmField = {
          fieldId: id,
          name: raw.name || id,
          latitude: raw.latitude,
          longitude: raw.longitude,
          cropType: raw.cropType || 'General Crop',
        };
        combined[id] = normalizedField;
      }
      return Object.values(combined);
    }
  } catch (error) {
    // Return in-memory fallback list if DynamoDB is offline or table not yet created
  }

  return Object.values(IN_MEMORY_FIELDS);
}

/**
 * Saves a new field to DynamoDB (from Google Maps pin, current GPS, or Alexa)
 */
export async function saveField(field: {
  name: string;
  latitude: number;
  longitude?: number;
  cropType?: string;
  fieldId?: string;
}): Promise<FarmField> {
  const fieldId = field.fieldId || normalizeId(field.name);
  const fullField: FarmField = {
    fieldId,
    name: field.name.trim(),
    latitude: Math.round(field.latitude * 10000) / 10000,
    longitude: field.longitude !== undefined ? Math.round(field.longitude * 10000) / 10000 : undefined,
    cropType: field.cropType?.trim() || 'General Crop',
  };

  // Always save in-memory for instant retrieval
  IN_MEMORY_FIELDS[fieldId] = fullField;

  // Attempt to persist to AWS DynamoDB (stores both fieldID and fieldId for maximum compatibility)
  try {
    const command = new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        ...fullField,
        fieldID: fieldId,
        fieldId: fieldId,
      },
    });
    await ddbDocClient.send(command);
    console.log(`✅ Saved field '${fullField.name}' to DynamoDB table '${TABLE_NAME}'.`);
  } catch (error) {
    console.warn(`ℹ️ Notice: Could not write to DynamoDB table (${TABLE_NAME}). Saved in local memory.`, (error as Error).message);
  }

  return fullField;
}

/**
 * Resolves farm location whether the input is:
 * 1. Saved field ID/name (e.g. "north-field", "North Field") -> Looks up in database
 * 2. Raw GPS coordinates from Google Maps / Current Location -> Builds on-the-fly field
 */
export async function resolveFieldOrCoordinates(
  input: string | { latitude: number; longitude?: number; name?: string }
): Promise<FarmField> {
  // Case A: Direct GPS coordinates from Map Pin or Browser Location
  if (typeof input === 'object' && typeof input.latitude === 'number') {
    const lat = input.latitude;
    const lon = input.longitude;
    const displayName = input.name || `Pinned Location (${lat.toFixed(2)}°N${lon ? `, ${Math.abs(lon).toFixed(2)}°W` : ''})`;

    return {
      fieldId: `pin-${lat.toFixed(4)}_${lon !== undefined ? lon.toFixed(4) : '0'}`,
      name: displayName,
      latitude: lat,
      longitude: lon,
    };
  }

  // Case B: Saved field name lookup
  const found = await getFieldById(input as string);
  if (found) {
    return found;
  }

  // Case C: If the user said coordinates in speech like "latitude 46.5"
  const coordinateMatch = (input as string).match(/(-?\d+(\.\d+)?)/);
  if (coordinateMatch) {
    const parsedLat = parseFloat(coordinateMatch[1]);
    if (parsedLat >= -90 && parsedLat <= 90) {
      return {
        fieldId: `spoken-${parsedLat.toFixed(2)}`,
        name: `Spoken Coordinate (${parsedLat}°N)`,
        latitude: parsedLat,
      };
    }
  }

  throw new Error(`Field '${input}' not found. Please select on Google Maps or choose from your saved fields.`);
}
