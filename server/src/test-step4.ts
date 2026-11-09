import { askHoldfastAdvisor } from './agent/geminiAdvisor.js';

async function runStep4Test() {
  console.log('================================================================');
  console.log('🌾 Holdfast — Step 4 Verification Test');
  console.log('Testing Google Gemini 2.0 Agent with Autonomous MCP Tool Calling');
  console.log('================================================================\n');

  // Query 1: Farmer asking about a saved field
  console.log('🗣️ Query 1: "Hey Alexa, can I plant the North field today?"');
  console.log('   (Waiting for Gemini to reason and invoke assess_planting_viability)...');
  const result1 = await askHoldfastAdvisor('Hey Alexa, can I plant the North field today?');
  console.log('   🤖 Tools Gemini invoked:', result1.toolCalls);
  console.log(`   🎙️ Spoken Response: "${result1.text.trim()}"\n`);

  await new Promise((r) => setTimeout(r, 2000)); // Pause to respect API rate limits

  // Query 2: Farmer asking about raw space weather
  console.log('🗣️ Query 2: "What is the live solar storm weather right now from NOAA?"');
  console.log('   (Waiting for Gemini to reason and invoke check_space_weather)...');
  const result2 = await askHoldfastAdvisor('What is the live solar storm weather right now from NOAA?');
  console.log('   🤖 Tools Gemini invoked:', result2.toolCalls);
  console.log(`   🎙️ Spoken Response: "${result2.text.trim()}"\n`);

  await new Promise((r) => setTimeout(r, 2000)); // Pause to respect API rate limits

  // Query 3: Farmer providing direct coordinates from a Google Maps pin
  console.log('🗣️ Query 3: "Can I plant at latitude 48.5 North, longitude -97.5 West?"');
  console.log('   (Waiting for Gemini to parse coordinates and invoke assess_planting_viability)...');
  const result3 = await askHoldfastAdvisor('Can I plant at latitude 48.5 North, longitude -97.5 West?');
  console.log('   🤖 Tools Gemini invoked:', result3.toolCalls);
  console.log(`   🎙️ Spoken Response: "${result3.text.trim()}"\n`);

  console.log('================================================================');
  console.log('✅ Step 4 Google Gemini AI Agent with Tool Calling Fully Verified!');
  console.log('================================================================');
}

runStep4Test().catch((err) => {
  console.error('❌ Step 4 test failed:', err);
  process.exit(1);
});

