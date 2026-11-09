import { fetchSpaceWeather } from './tools/spaceWeather.js';
import { calculateGpsDrift } from './tools/driftCalculator.js';
import {
  listAllFields,
  resolveFieldOrCoordinates,
  saveField,
} from './resources/dynamoFields.js';
import { askHoldfastAdvisor } from './agent/geminiAdvisor.js';

/**
 * Standard CORS headers so our frontend web app can call this API
 */
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key',
  'Content-Type': 'application/json',
};

/**
 * AWS Lambda Handler (supports API Gateway HTTP API v2 & REST API v1)
 */
export async function handler(event: any) {
  // Extract path and method whether called by HTTP API v2 or REST API v1
  const method = event.requestContext?.http?.method || event.httpMethod || 'GET';
  const path = event.rawPath || event.path || '/';

  console.log(`📡 Lambda invoked: [${method}] ${path}`);

  // 1. Handle CORS Preflight request
  if (method === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({ message: 'CORS OK' }),
    };
  }

  try {
    // 2. Health check endpoint: GET /health
    if (method === 'GET' && (path === '/health' || path === '/')) {
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify({
          status: 'ok',
          service: 'holdfast-lambda-mcp',
          runtime: 'AWS Lambda (Serverless)',
          timestamp: new Date().toISOString(),
        }),
      };
    }

    // 3. List farm fields: GET /fields
    if (method === 'GET' && path === '/fields') {
      const fields = await listAllFields();
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(fields),
      };
    }

    // Parse request body for POST endpoints
    let body: any = {};
    if (event.body) {
      body = event.isBase64Encoded
        ? JSON.parse(Buffer.from(event.body, 'base64').toString('utf8'))
        : typeof event.body === 'string'
        ? JSON.parse(event.body)
        : event.body;
    }

    // 4. Direct Map Pin Planting Check: POST /check-planting
    if (method === 'POST' && path === '/check-planting') {
      const field = await resolveFieldOrCoordinates(
        body.latitude !== undefined
          ? { latitude: body.latitude, longitude: body.longitude, name: body.name }
          : body.field || 'north-field'
      );
      const weather = await fetchSpaceWeather();
      const assessment = calculateGpsDrift(field, weather.kpIndex);

      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify({ weather, assessment }),
      };
    }

    // 5. AI Voice Advisor: POST /ask
    if (method === 'POST' && path === '/ask') {
      const query = body.query || 'Can I plant the North field today?';
      const result = await askHoldfastAdvisor(query);

      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(result),
      };
    }

    // 6. Save Farm Field: POST /save-field
    if (method === 'POST' && path === '/save-field') {
      const saved = await saveField(body);
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify({ success: true, field: saved }),
      };
    }

    // 404 Not Found
    return {
      statusCode: 404,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: `Route not found: [${method}] ${path}` }),
    };

  } catch (error: any) {
    console.error('❌ Lambda execution error:', error);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: error.message || 'Internal Server Error' }),
    };
  }
}
