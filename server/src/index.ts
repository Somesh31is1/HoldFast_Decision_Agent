import http from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { z } from 'zod';
import dotenv from 'dotenv';

import { fetchSpaceWeather } from './tools/spaceWeather.js';
import { calculateGpsDrift } from './tools/driftCalculator.js';
import {
  listAllFields,
  saveField,
  resolveFieldOrCoordinates,
} from './resources/dynamoFields.js';
import { askHoldfastAdvisor } from './agent/geminiAdvisor.js';
import {
  checkSignupEmailBounce,
  loginFarmer,
  registerFarmer,
  requestSignupOtp,
} from './resources/dynamoFarmers.js';
import { verifyToken } from './auth/cryptoUtils.js';

dotenv.config();

const PORT = parseInt(process.env.PORT || '3000', 10);

// ==============================================================
// 1. INITIALIZE THE MCP SERVER
// ==============================================================
export const mcpServer = new McpServer({
  name: 'holdfast-mcp-server',
  version: '1.0.0',
});

// ==============================================================
// 2. REGISTER MCP RESOURCE: farm://fields
// ==============================================================
mcpServer.resource(
  'farm-fields',
  'farm://fields',
  async (uri) => {
    const fields = await listAllFields();
    return {
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify(fields, null, 2),
          mimeType: 'application/json',
        },
      ],
    };
  }
);

// ==============================================================
// 3. REGISTER MCP TOOL 1: check_space_weather
// ==============================================================
mcpServer.tool(
  'check_space_weather',
  'Fetches the live planetary K-index (Kp) space weather report from NOAA SWPC.',
  {},
  async () => {
    const weather = await fetchSpaceWeather();
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(weather, null, 2),
        },
      ],
    };
  }
);

// ==============================================================
// 4. REGISTER MCP TOOL 2: assess_planting_viability
// ==============================================================
mcpServer.tool(
  'assess_planting_viability',
  'Assesses whether GPS-guided tractor planting is safe based on real-time solar weather and Appleton-Hartree plasma physics. Accepts either a saved field name or direct GPS coordinates from Google Maps.',
  {
    fieldIdOrName: z.string().optional().describe('Saved farm field name or ID, e.g. "North Field" or "north-field"'),
    latitude: z.number().min(-90).max(90).optional().describe('GPS latitude if clicking on map or using current device location'),
    longitude: z.number().min(-180).max(180).optional().describe('GPS longitude if clicking on map'),
  },
  async ({ fieldIdOrName, latitude, longitude }) => {
    // 1. Resolve location from name or map coordinates
    let field;
    if (latitude !== undefined) {
      field = await resolveFieldOrCoordinates({ latitude, longitude });
    } else if (fieldIdOrName) {
      field = await resolveFieldOrCoordinates(fieldIdOrName);
    } else {
      field = await resolveFieldOrCoordinates('north-field');
    }

    // 2. Fetch live NOAA solar storm data
    const weather = await fetchSpaceWeather();

    // 3. Run Appleton-Hartree plasma physics formula
    const assessment = calculateGpsDrift(field, weather.kpIndex);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              field: assessment.fieldName,
              latitude: assessment.latitude,
              kpIndex: assessment.kpIndex,
              stormLevel: weather.stormLevel,
              tecUnits: assessment.tecUnits,
              rtkStatus: assessment.rtkStatus,
              driftInches: assessment.driftInches,
              safetyStatus: assessment.safetyStatus,
              recommendation: assessment.recommendation,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

// ==============================================================
// 5. REGISTER MCP TOOL 3: save_farm_field
// ==============================================================
mcpServer.tool(
  'save_farm_field',
  'Saves a new farm field location to Amazon DynamoDB from Google Maps pin or current GPS.',
  {
    name: z.string().min(1).describe('Display name of the field, e.g. "Back 40 Corn Plot"'),
    latitude: z.number().min(-90).max(90).describe('GPS latitude in decimal degrees'),
    longitude: z.number().min(-180).max(180).optional().describe('GPS longitude in decimal degrees'),
    cropType: z.string().optional().describe('Crop type, e.g. "Corn", "Soybeans"'),
  },
  async ({ name, latitude, longitude, cropType }) => {
    const saved = await saveField({ name, latitude, longitude, cropType });
    return {
      content: [
        {
          type: 'text',
          text: `Successfully saved field "${saved.name}" (ID: ${saved.fieldId}) at Latitude ${saved.latitude}° to Amazon DynamoDB.`,
        },
      ],
    };
  }
);

// ==============================================================
// HTTP HELPER UTILITIES
// ==============================================================
function readJsonBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: http.ServerResponse, statusCode: number, data: unknown) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

async function assessPayload(payload: any) {
  const field = await resolveFieldOrCoordinates(
    payload.latitude !== undefined
      ? { latitude: payload.latitude, longitude: payload.longitude, name: payload.name }
      : payload.field || 'north-field'
  );
  const rawWeather = await fetchSpaceWeather();
  let effectiveKp = rawWeather.kpIndex;
  let stormLevel = rawWeather.stormLevel;
  let description = rawWeather.description;

  if (payload.scenario === 'storm-g2' || payload.simulatedKp === 5.5) {
    effectiveKp = 5.5;
    stormLevel = 'G2 (Moderate Storm)';
    description = 'Moderate geomagnetic storm (Kp 5.5). Ionospheric gradient elevation.';
  } else if (payload.scenario === 'storm-g4' || payload.simulatedKp === 7.8) {
    effectiveKp = 7.8;
    stormLevel = 'G4 (Severe Storm)';
    description = 'Severe geomagnetic storm (Kp 7.8). Scintillation and carrier cycle slips.';
  } else if (typeof payload.simulatedKp === 'number') {
    effectiveKp = payload.simulatedKp;
  }

  const weather = { ...rawWeather, kpIndex: effectiveKp, stormLevel, description };
  const assessment = calculateGpsDrift(field, effectiveKp);
  return { weather, assessment };
}

// ==============================================================
// 6. STREAMABLE HTTP TRANSPORT (SSE + REST SERVER)
// ==============================================================
let sseTransport: SSEServerTransport | null = null;

export const server = http.createServer(async (req, res) => {
  // Set CORS headers so web apps and local tools can communicate
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  // Endpoint A: Health check
  if (req.method === 'GET' && (url.pathname === '/health' || url.pathname === '/')) {
    sendJson(res, 200, { status: 'ok', server: 'holdfast-mcp', port: PORT });
    return;
  }

  // Endpoint A2: Verify existing farmer login session (GET /auth/me)
  if (req.method === 'GET' && url.pathname === '/auth/me') {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const user = token ? verifyToken(token) : null;
    if (!user) {
      sendJson(res, 401, { error: 'Unauthorized' });
      return;
    }
    sendJson(res, 200, { farmer: { email: user.email, username: user.username } });
    return;
  }

  // Endpoint B: List all fields (used by Google Maps UI)
  if (req.method === 'GET' && url.pathname === '/fields') {
    const fields = await listAllFields();
    sendJson(res, 200, fields);
    return;
  }

  // Auth Endpoints: POST /auth/request-otp, /auth/check-bounce, /auth/verify-signup, /auth/signup, /auth/login
  if (req.method === 'POST' && url.pathname === '/auth/request-otp') {
    try {
      const payload = await readJsonBody(req);
      const data = await requestSignupOtp(payload);
      sendJson(res, 200, data);
    } catch (err: any) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  if (req.method === 'POST' && url.pathname === '/auth/check-bounce') {
    try {
      const payload = await readJsonBody(req);
      const data = await checkSignupEmailBounce(payload);
      sendJson(res, 200, data);
    } catch (err: any) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  if (req.method === 'POST' && (url.pathname === '/auth/verify-signup' || url.pathname === '/auth/signup')) {
    try {
      const payload = await readJsonBody(req);
      const data = await registerFarmer(payload);
      sendJson(res, 201, data);
    } catch (err: any) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  if (req.method === 'POST' && url.pathname === '/auth/login') {
    try {
      const payload = await readJsonBody(req);
      const data = await loginFarmer(payload);
      sendJson(res, 200, data);
    } catch (err: any) {
      sendJson(res, 401, { error: err.message });
    }
    return;
  }

  // Endpoint C0: Unified root dispatcher matching Lambda POST /
  if (req.method === 'POST' && url.pathname === '/') {
    try {
      const payload = await readJsonBody(req);
      if (payload.action === 'auth-request-otp') {
        const data = await requestSignupOtp(payload);
        sendJson(res, 200, data);
        return;
      }
      if (payload.action === 'auth-check-bounce') {
        const data = await checkSignupEmailBounce(payload);
        sendJson(res, 200, data);
        return;
      }
      if (payload.action === 'auth-verify-signup' || payload.action === 'auth-signup') {
        const data = await registerFarmer(payload);
        sendJson(res, 201, data);
        return;
      }
      if (payload.action === 'auth-login') {
        try {
          const data = await loginFarmer(payload);
          sendJson(res, 200, data);
        } catch (err: any) {
          sendJson(res, 401, { error: err.message });
        }
        return;
      }
      if (payload.action === 'save-field') {
        const saved = await saveField(payload);
        sendJson(res, 200, { success: true, field: saved });
        return;
      }
      if (payload.query) {
        const advisorResult = await askHoldfastAdvisor(payload.query, payload.context);
        sendJson(res, 200, advisorResult);
        return;
      }
      const assessmentResult = await assessPayload(payload);
      sendJson(res, 200, assessmentResult);
    } catch (err: any) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // Endpoint C1: Save farm field
  if (req.method === 'POST' && url.pathname === '/save-field') {
    try {
      const payload = await readJsonBody(req);
      const saved = await saveField(payload);
      sendJson(res, 200, { success: true, field: saved });
    } catch (err: any) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // Endpoint C: Direct planting check (used by Google Maps Pin Clicks)
  if (req.method === 'POST' && url.pathname === '/check-planting') {
    try {
      const payload = await readJsonBody(req);
      const result = await assessPayload(payload);
      sendJson(res, 200, result);
    } catch (err: any) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // Endpoint D: AI Advisor / Voice Assistant (/ask)
  if (req.method === 'POST' && url.pathname === '/ask') {
    try {
      const payload = await readJsonBody(req);
      const query = payload.query || 'Can I plant the North field today?';
      const advisorResult = await askHoldfastAdvisor(query, payload.context);
      sendJson(res, 200, advisorResult);
    } catch (err: any) {
      sendJson(res, 500, { error: err.message });
    }
    return;
  }

  // Endpoint D: MCP Streamable HTTP - Establish Server-Sent Events (SSE) Stream
  if (req.method === 'GET' && url.pathname === '/sse') {
    sseTransport = new SSEServerTransport('/messages', res);
    await mcpServer.connect(sseTransport);
    return;
  }

  // Endpoint E: MCP Streamable HTTP - Receive Messages from Alexa
  if (req.method === 'POST' && url.pathname === '/messages') {
    if (!sseTransport) {
      sendJson(res, 400, { error: 'SSE connection not established yet. Connect to /sse first.' });
      return;
    }
    await sseTransport.handlePostMessage(req, res);
    return;
  }

  // 404 for unknown endpoints
  sendJson(res, 404, { error: 'Endpoint not found' });
});

// Helper to start server
export function startServer(port: number = PORT) {
  return server.listen(port, () => {
    console.log(`🌾 Holdfast MCP Server running on http://localhost:${port}`);
    console.log(`   - Streamable HTTP SSE endpoint : http://localhost:${port}/sse`);
    console.log(`   - Direct Map/REST endpoint     : http://localhost:${port}/check-planting`);
    console.log(`   - Farm Fields endpoint         : http://localhost:${port}/fields`);
  });
}

// Start listening if run directly (e.g. `npx tsx src/index.ts`)
const isDirectRun = process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js');
if (isDirectRun) {
  startServer();
}