/**
 * Holdfast Client Configuration
 */

// Uses Vite proxy to connect seamlessly to AWS Lambda without CORS blocks
export const DEFAULT_API_URL = '/api';

// Direct AWS Cloud URL
export const CLOUD_AWS_URL = 'https://lytbvujzt1.execute-api.us-east-1.amazonaws.com/default/holdfast-mcp';

// Fallback to local server if running locally
export const LOCAL_API_URL = 'http://localhost:3000';

export interface FarmLocation {
  fieldId: string;
  name: string;
  latitude: number;
  longitude: number;
  cropType: string;
}

export const PRESET_FARMS: FarmLocation[] = [
  {
    fieldId: 'north-field',
    name: 'North Field (North Dakota)',
    latitude: 48.2145,
    longitude: -98.3412,
    cropType: 'Corn',
  },
  {
    fieldId: 'south-field',
    name: 'South Field (Texas)',
    latitude: 30.1245,
    longitude: -97.7123,
    cropType: 'Cotton',
  },
  {
    fieldId: 'east-field',
    name: 'East Field (Iowa)',
    latitude: 42.0321,
    longitude: -93.6124,
    cropType: 'Soybeans',
  },
];
