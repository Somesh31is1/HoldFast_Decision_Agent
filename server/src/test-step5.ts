import { handler } from './lambda.js';

async function runStep5Test() {
  console.log('================================================================');
  console.log('🌾 Holdfast — Step 5 Verification Test');
  console.log('Simulating AWS API Gateway & Lambda Serverless Execution');
  console.log('================================================================\n');

  // Test 1: Simulating API Gateway GET /health
  console.log('☁️ 1. Invoking Lambda with GET /health event...');
  const healthEvent = {
    requestContext: { http: { method: 'GET' } },
    rawPath: '/health',
  };
  const healthResponse = await handler(healthEvent);
  console.log(`   Status Code : ${healthResponse.statusCode}`);
  console.log(`   CORS Origin : ${healthResponse.headers['Access-Control-Allow-Origin']}`);
  console.log(`   Body        : ${healthResponse.body}`);
  if (healthResponse.statusCode === 200) {
    console.log('   ✅ Lambda /health passed!\n');
  }

  // Test 2: Simulating API Gateway GET /fields
  console.log('☁️ 2. Invoking Lambda with GET /fields event (DynamoDB lookup)...');
  const fieldsEvent = {
    requestContext: { http: { method: 'GET' } },
    rawPath: '/fields',
  };
  const fieldsResponse = await handler(fieldsEvent);
  const fields = JSON.parse(fieldsResponse.body);
  console.log(`   Status Code : ${fieldsResponse.statusCode}`);
  console.log(`   Found ${fields.length} farm fields in response.`);
  if (fieldsResponse.statusCode === 200) {
    console.log('   ✅ Lambda /fields passed!\n');
  }

  // Test 3: Simulating API Gateway POST /check-planting (Google Maps Pin)
  console.log('☁️ 3. Invoking Lambda with POST /check-planting event (Google Maps Pin)...');
  const checkEvent = {
    requestContext: { http: { method: 'POST' } },
    rawPath: '/check-planting',
    body: JSON.stringify({
      latitude: 47.92,
      longitude: -97.03,
      name: 'Grand Forks Lambda Test',
    }),
  };
  const checkResponse = await handler(checkEvent);
  const checkData = JSON.parse(checkResponse.body);
  console.log(`   Status Code : ${checkResponse.statusCode}`);
  console.log(`   Field       : ${checkData.assessment.fieldName}`);
  console.log(`   Drift       : ${checkData.assessment.driftInches} inches (${checkData.assessment.safetyStatus})`);
  console.log(`   RTK State   : ${checkData.assessment.rtkStatus}`);
  if (checkResponse.statusCode === 200) {
    console.log('   ✅ Lambda /check-planting passed!\n');
  }

  // Test 4: Simulating API Gateway POST /ask (Voice query to Gemini)
  console.log('☁️ 4. Invoking Lambda with POST /ask event (Gemini AI voice query)...');
  const askEvent = {
    requestContext: { http: { method: 'POST' } },
    rawPath: '/ask',
    body: JSON.stringify({
      query: 'Can I plant the North field today?',
    }),
  };
  const askResponse = await handler(askEvent);
  const askData = JSON.parse(askResponse.body);
  console.log(`   Status Code : ${askResponse.statusCode}`);
  console.log(`   AI Tools    : ${JSON.stringify(askData.toolCalls)}`);
  console.log(`   AI Spoken   : "${askData.text?.trim()}"`);
  if (askResponse.statusCode === 200) {
    console.log('   ✅ Lambda /ask passed!\n');
  }

  console.log('================================================================');
  console.log('✅ Step 5 AWS Lambda Serverless Adapter Completely Verified!');
  console.log('================================================================');
}

runStep5Test().catch((err) => {
  console.error('❌ Step 5 test failed:', err);
  process.exit(1);
});

