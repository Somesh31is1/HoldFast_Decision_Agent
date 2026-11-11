import { GoogleGenerativeAI, SchemaType, FunctionDeclaration } from '@google/generative-ai';
import dotenv from 'dotenv';
import { fetchSpaceWeather } from '../tools/spaceWeather.js';
import { calculateGpsDrift } from '../tools/driftCalculator.js';
import {
  listAllFields,
  saveField,
  resolveFieldOrCoordinates,
} from '../resources/dynamoFields.js';

dotenv.config();

// Sanitize key (strip any trailing tilde or spaces)
const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/~$/, '');

export interface AdvisorFeedContext {
  selectedField?: {
    name?: string;
    latitude: number;
    longitude?: number;
    cropType?: string;
  };
  liveTelemetry?: {
    kpIndex?: number;
    stormLevel?: string;
    driftInches?: number;
    rtkStatus?: string;
    safetyStatus?: string;
    tecUnits?: number;
    geomagneticLat?: number;
    scenarioName?: string;
  };
  savedFields?: Array<{
    name: string;
    latitude: number;
    longitude?: number;
    cropType?: string;
  }>;
}

// 1. Define MCP Tool Signatures for Gemini Function Calling
const checkSpaceWeatherDeclaration: FunctionDeclaration = {
  name: 'check_space_weather',
  description: 'Fetches live planetary K-index (Kp) space weather report from NOAA SWPC.',
  parameters: {
    type: SchemaType.OBJECT,
    properties: {},
  },
};

const assessPlantingViabilityDeclaration: FunctionDeclaration = {
  name: 'assess_planting_viability',
  description:
    'Assesses whether autonomous GPS-guided tractor planting is safe based on solar weather and localized ionospheric physics. Accepts either a saved field name or direct GPS coordinates.',
  parameters: {
    type: SchemaType.OBJECT,
    properties: {
      fieldIdOrName: {
        type: SchemaType.STRING,
        description: 'Saved farm field name or ID, e.g. "North Field" or "Texas Cotton"',
      },
      latitude: {
        type: SchemaType.NUMBER,
        description: 'GPS latitude if clicking on map or using device GPS (e.g. 48.2)',
      },
      longitude: {
        type: SchemaType.NUMBER,
        description: 'GPS longitude if clicking on map (e.g. -97.5)',
      },
    },
  },
};

const saveFarmFieldDeclaration: FunctionDeclaration = {
  name: 'save_farm_field',
  description: 'Saves a new farm field location and crop type to the farm database.',
  parameters: {
    type: SchemaType.OBJECT,
    properties: {
      name: {
        type: SchemaType.STRING,
        description: 'Display name of the field, e.g. "Grand Forks West 80"',
      },
      latitude: {
        type: SchemaType.NUMBER,
        description: 'GPS latitude coordinate',
      },
      longitude: {
        type: SchemaType.NUMBER,
        description: 'GPS longitude coordinate',
      },
      cropType: {
        type: SchemaType.STRING,
        description: 'Crop typed by the farmer, e.g. Corn, Wheat, Banana, Cotton',
      },
    },
    required: ['name', 'latitude'],
  },
};

const listFarmFieldsDeclaration: FunctionDeclaration = {
  name: 'list_farm_fields',
  description: 'Lists all farm fields currently saved in the farm database.',
  parameters: {
    type: SchemaType.OBJECT,
    properties: {},
  },
};

// 2. System Prompt Engineering for Holdfast
const SYSTEM_INSTRUCTION = `You are Holdfast, an intelligent precision-agriculture and space-weather voice assistant for Alexa+.

DOMAIN SCOPE (Strict):
Only answer questions related to our project domain:
- Crop planting safety, auto-steer GPS / RTK drift, GPS signal lock, seed-row alignment, and farming equipment operation
- Space weather, NOAA Planetary K-index (Kp), solar storms (G1-G5), ionospheric activity (TEC / geomagnetic latitude), and satellite clarity
- Saved farm fields, field locations/coordinates, and crops being planted.

RESPONSE RULES:
1. OFF-TOPIC REFUSAL: If the user asks about something unrelated to farming, fields, crops, planting, GPS accuracy, solar storms, or Kp space weather (for example: movies, sports, politics, recipes, math homework, coding, or general jokes), politely decline in 1-2 short sentences: explain that you are Holdfast, the farm planting and space-weather assistant, and invite them to ask about their fields, Kp index, or GPS drift instead.
2. ANSWER THE EXACT QUESTION DIRECTLY: Never force a canned "Safe to plant..." phrase when the farmer asks a specific question.
   - If asked "What is the Kp at this location?", answer directly with the Kp number and briefly tie it to GPS stability or planting safety (e.g. "At North Field, the Kp index is 3 right now, which means calm space weather and only 1.8 inches of drift, so it is safe to plant.").
   - If asked "What is the drift?" or "Is GPS locked?", focus on drift inches and receiver lock status.
   - If asked "What fields or crops do I have saved?", read back the saved fields and their crop types from the feed.
   - If asked "Can I plant today?", give a clear Safe / Caution / Hold Off decision backed by Kp and drift numbers.
3. USE PROVIDED LIVE FEED CONTEXT FIRST: When LIVE_FEED_CONTEXT is provided with the user's message, treat those telemetry values (including active storm simulation mode if active) as the authoritative real-time readings for their selected field and answer in one fast turn. Only invoke tools if the user asks to save a new field or explicitly asks about a DIFFERENT location/field not already present in LIVE_FEED_CONTEXT. Never invent numbers.
4. CLEAN SPOKEN OUTPUT: Write 1-3 concise, natural spoken sentences tailored for text-to-speech playback. Do not use markdown formatting, bullet lists, asterisks, or emojis.`;

const DOMAIN_KEYWORDS = [
  'plant',
  'seed',
  'crop',
  'farm',
  'field',
  'tractor',
  'gps',
  'rtk',
  'drift',
  'steer',
  'kp',
  'index',
  'solar',
  'storm',
  'space',
  'weather',
  'sky',
  'noaa',
  'ionosphere',
  'tec',
  'satellite',
  'signal',
  'lock',
  'lat',
  'lon',
  'location',
  'acre',
  'soil',
  'row',
  'harvest',
  'spray',
  'save',
  'north',
  'south',
  'east',
  'west',
  'holdfast',
  'here',
  'today',
];

function isOnTopicQuery(query: string): boolean {
  const lower = query.toLowerCase();
  return DOMAIN_KEYWORDS.some((kw) => lower.includes(kw));
}

/**
 * Generates a contextual deterministic answer when Gemini cannot be reached.
 */
async function buildContextualFallback(
  userQuery: string,
  feedContext?: AdvisorFeedContext
): Promise<{ text: string; toolCalls: string[] }> {
  if (!isOnTopicQuery(userQuery)) {
    return {
      text: "I'm Holdfast, your precision-farming and space-weather assistant. Please ask me about your saved fields, crop planting safety, Kp index, solar storms, or tractor GPS drift.",
      toolCalls: [],
    };
  }

  const lower = userQuery.toLowerCase();

  if (lower.includes('saved') || lower.includes('list') || (lower.includes('crop') && lower.includes('what'))) {
    const fields =
      feedContext?.savedFields && feedContext.savedFields.length > 0
        ? feedContext.savedFields
        : await listAllFields();
    const summary = fields
      .slice(0, 4)
      .map((f) => `${f.name} (${f.cropType || 'General Crop'})`)
      .join(', ');
    return {
      text: `You currently have ${fields.length} saved fields: ${summary}.`,
      toolCalls: ['list_farm_fields'],
    };
  }

  const fieldName = feedContext?.selectedField?.name || 'your selected field';
  let kp = feedContext?.liveTelemetry?.kpIndex;
  let drift = feedContext?.liveTelemetry?.driftInches;
  let status = feedContext?.liveTelemetry?.safetyStatus;
  let stormLevel = feedContext?.liveTelemetry?.stormLevel;

  if (kp === undefined || drift === undefined || !status) {
    const weather = await fetchSpaceWeather();
    const resolved = await resolveFieldOrCoordinates(
      feedContext?.selectedField?.latitude !== undefined
        ? {
            latitude: feedContext.selectedField.latitude,
            longitude: feedContext.selectedField.longitude,
            name: feedContext.selectedField.name,
          }
        : 'north-field'
    );
    const assessment = calculateGpsDrift(resolved, weather.kpIndex);
    kp = assessment.kpIndex;
    drift = assessment.driftInches;
    status = assessment.safetyStatus;
    stormLevel = weather.stormLevel;
  }

  const safetyPhrase =
    status === 'SAFE'
      ? 'it is safe to plant'
      : status === 'CAUTION'
      ? 'you should use caution and watch narrow row spacing'
      : 'you should hold off on planting today';

  if (lower.includes('kp') || lower.includes('solar') || lower.includes('storm') || lower.includes('space weather')) {
    return {
      text: `At ${fieldName}, the planetary Kp index is ${kp} (${stormLevel || 'measured today'}). Tractor steering drift is estimated at ${drift} inches, so ${safetyPhrase}.`,
      toolCalls: ['check_space_weather'],
    };
  }

  if (lower.includes('drift') || lower.includes('gps') || lower.includes('lock') || lower.includes('steer')) {
    return {
      text: `For ${fieldName}, estimated tractor GPS drift is ${drift} inches with a Kp index of ${kp}, meaning ${safetyPhrase}.`,
      toolCalls: ['assess_planting_viability'],
    };
  }

  return {
    text: `For ${fieldName}, the Kp index is ${kp} and expected GPS drift is ${drift} inches, so ${safetyPhrase}.`,
    toolCalls: ['assess_planting_viability'],
  };
}

/**
 * Main Agent Entrypoint: Handles natural language queries from farmer via voice or web app
 */
export async function askHoldfastAdvisor(
  userQuery: string,
  feedContext?: AdvisorFeedContext
): Promise<{
  text: string;
  toolCalls: string[];
}> {
  const executedTools: string[] = [];

  if (!apiKey || apiKey.includes('your_')) {
    console.warn('ℹ️ Notice: GEMINI_API_KEY not configured. Using contextual fallback advisor.');
    return buildContextualFallback(userQuery, feedContext);
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.5-flash',
    systemInstruction: SYSTEM_INSTRUCTION,
    tools: [
      {
        functionDeclarations: [
          checkSpaceWeatherDeclaration,
          assessPlantingViabilityDeclaration,
          saveFarmFieldDeclaration,
          listFarmFieldsDeclaration,
        ],
      },
    ],
  });

  try {
    const chat = model.startChat();

    const promptWithFeed = feedContext
      ? `LIVE_FEED_CONTEXT:\n${JSON.stringify(feedContext)}\n\nFARMER_QUESTION:\n${userQuery}`
      : userQuery;

    // Fast retry helper (single brief retry to keep voice responses low-latency)
    const sendWithRetry = async (msg: any) => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return await chat.sendMessage(msg);
        } catch (err: any) {
          const isQuota = err?.status === 429 || String(err?.message || '').includes('429');
          if (!isQuota && attempt === 0) {
            console.log(`   ⏳ Temporary Gemini hiccup (${err.message || err.status}), quick retry...`);
            await new Promise((r) => setTimeout(r, 450));
            continue;
          }
          throw err;
        }
      }
      throw new Error('Gemini API unavailable');
    };

    let response = await sendWithRetry(promptWithFeed);
    let functionCalls = response.response.functionCalls();

    while (functionCalls && functionCalls.length > 0) {
      const call = functionCalls[0];
      executedTools.push(call.name);
      console.log(`🤖 Gemini called tool: [${call.name}] with args:`, call.args);

      let functionResult: any;

      if (call.name === 'check_space_weather') {
        functionResult = await fetchSpaceWeather();
      } else if (call.name === 'assess_planting_viability') {
        const args = call.args as any;
        const field = await resolveFieldOrCoordinates(
          args.latitude !== undefined
            ? { latitude: args.latitude, longitude: args.longitude, name: args.fieldIdOrName }
            : args.fieldIdOrName || feedContext?.selectedField?.name || 'north-field'
        );
        const weather = await fetchSpaceWeather();
        const effectiveKp =
          feedContext?.liveTelemetry?.scenarioName &&
          feedContext.liveTelemetry.scenarioName !== 'live' &&
          feedContext.liveTelemetry.kpIndex !== undefined
            ? feedContext.liveTelemetry.kpIndex
            : weather.kpIndex;
        functionResult = calculateGpsDrift(field, effectiveKp);
      } else if (call.name === 'save_farm_field') {
        functionResult = await saveField(call.args as any);
      } else if (call.name === 'list_farm_fields') {
        functionResult = await listAllFields();
      } else {
        functionResult = { error: `Unknown tool: ${call.name}` };
      }

      response = await sendWithRetry([
        {
          functionResponse: {
            name: call.name,
            response: { output: functionResult },
          },
        },
      ]);
      functionCalls = response.response.functionCalls();
    }

    const finalReply = response.response.text()?.trim();
    if (!finalReply) {
      return buildContextualFallback(userQuery, feedContext);
    }

    return {
      text: finalReply,
      toolCalls: executedTools,
    };
  } catch (err: any) {
    console.warn('ℹ️ Notice: Gemini agent fallback triggered:', err.message);
    return buildContextualFallback(userQuery, feedContext);
  }
}
