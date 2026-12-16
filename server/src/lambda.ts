import { fetchSpaceWeather } from './tools/spaceWeather.js';
import { calculateGpsDrift } from './tools/driftCalculator.js';
import {
  listAllFields,
  resolveFieldOrCoordinates,
  saveField,
} from './resources/dynamoFields.js';
import { askHoldfastAdvisor } from './agent/geminiAdvisor.js';
import {
  checkSignupEmailBounce,
  loginFarmer,
  registerFarmer,
  requestSignupOtp,
} from './resources/dynamoFarmers.js';
import { verifyToken } from './auth/cryptoUtils.js';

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
 * Shared assessment builder honoring live NOAA feed or simulated Kp scenarios.
 */
async function assessFieldRequest(body: any) {
  const field = await resolveFieldOrCoordinates(
    body.latitude !== undefined
      ? { latitude: body.latitude, longitude: body.longitude, name: body.name }
      : body.field || 'north-field'
  );
  const rawWeather = await fetchSpaceWeather();
  let effectiveKp = rawWeather.kpIndex;
  let stormLevel = rawWeather.stormLevel;
  let description = rawWeather.description;

  if (body.scenario === 'storm-g2' || body.simulatedKp === 5.5) {
    effectiveKp = 5.5;
    stormLevel = 'G2 (Moderate Storm)';
    description = 'Moderate geomagnetic storm (Kp 5.5). Ionospheric gradient elevation.';
  } else if (body.scenario === 'storm-g4' || body.simulatedKp === 7.8) {
    effectiveKp = 7.8;
    stormLevel = 'G4 (Severe Storm)';
    description = 'Severe geomagnetic storm (Kp 7.8). Scintillation and carrier cycle slips.';
  } else if (typeof body.simulatedKp === 'number') {
    effectiveKp = body.simulatedKp;
  }

  const weather = { ...rawWeather, kpIndex: effectiveKp, stormLevel, description };
  const assessment = calculateGpsDrift(field, effectiveKp);
  return { weather, assessment };
}

/**
 * Extracts and verifies the logged-in farmer from the Authorization header
 */
function getAuthenticatedFarmer(event: any) {
  const authHeader = event.headers?.authorization || event.headers?.Authorization || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  return token ? verifyToken(token) : null;
}

/**
 * AWS Lambda Handler (supports API Gateway HTTP API v2 & REST API v1)
 */
export async function handler(event: any) {
  // Extract path and method whether called by HTTP API v2 or REST API v1
  const method = event.requestContext?.http?.method || event.httpMethod || 'GET';
  let path = event.rawPath || event.path || '/';

  // Normalize API Gateway stage and function prefixes (e.g. /default/holdfast-mcp/fields -> /fields)
  path = path.replace(/^\/default/, '').replace(/^\/holdfast-mcp/, '') || '/';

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

    // 3. Verify existing farmer login session: GET /auth/me
    if (method === 'GET' && path === '/auth/me') {
      const user = getAuthenticatedFarmer(event);
      if (!user) {
        return {
          statusCode: 401,
          headers: CORS_HEADERS,
          body: JSON.stringify({ error: 'Unauthorized' }),
        };
      }
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify({ farmer: { email: user.email, username: user.username } }),
      };
    }

    // 4. List farm fields: GET /fields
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

    // 5. Farmer Auth Routes: OTP Request, Bounce Check, Verified Signup, and Login
    if (method === 'POST' && (path === '/auth/request-otp' || (path === '/' && body.action === 'auth-request-otp'))) {
      try {
        const data = await requestSignupOtp(body);
        return { statusCode: 200, headers: CORS_HEADERS, body: JSON.stringify(data) };
      } catch (err: any) {
        return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
      }
    }

    if (method === 'POST' && (path === '/auth/check-bounce' || (path === '/' && body.action === 'auth-check-bounce'))) {
      const data = await checkSignupEmailBounce(body);
      return { statusCode: 200, headers: CORS_HEADERS, body: JSON.stringify(data) };
    }

    if (
      method === 'POST' &&
      (path === '/auth/verify-signup' ||
        path === '/auth/signup' ||
        (path === '/' && (body.action === 'auth-verify-signup' || body.action === 'auth-signup')))
    ) {
      try {
        const data = await registerFarmer(body);
        return { statusCode: 201, headers: CORS_HEADERS, body: JSON.stringify(data) };
      } catch (err: any) {
        return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
      }
    }

    if (method === 'POST' && (path === '/auth/login' || (path === '/' && body.action === 'auth-login'))) {
      try {
        const data = await loginFarmer(body);
        return { statusCode: 200, headers: CORS_HEADERS, body: JSON.stringify(data) };
      } catch (err: any) {
        return { statusCode: 401, headers: CORS_HEADERS, body: JSON.stringify({ error: err.message }) };
      }
    }

    // 6. Smart Root Dispatcher for direct POST to /default/holdfast-mcp
    if (method === 'POST' && path === '/') {
      if (body.action === 'save-field') {
        const saved = await saveField(body);
        return {
          statusCode: 200,
          headers: CORS_HEADERS,
          body: JSON.stringify({ success: true, field: saved }),
        };
      }
      if (body.query) {
        const result = await askHoldfastAdvisor(body.query, body.context);
        return { statusCode: 200, headers: CORS_HEADERS, body: JSON.stringify(result) };
      }
      if (body.latitude !== undefined || body.field) {
        const payload = await assessFieldRequest(body);
        return { statusCode: 200, headers: CORS_HEADERS, body: JSON.stringify(payload) };
      }
    }

    // 7. Direct Map Pin Planting Check: POST /check-planting
    if (method === 'POST' && path === '/check-planting') {
      const payload = await assessFieldRequest(body);
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(payload),
      };
    }

    // 8. AI Voice Advisor: POST /ask
    if (method === 'POST' && path === '/ask') {
      const query = body.query || 'Can I plant the North field today?';
      const result = await askHoldfastAdvisor(query, body.context);

      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(result),
      };
    }

    // 9. Save Farm Field: POST /save-field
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