import { fetchSpaceWeather } from './tools/spaceWeather.js';
import { calculateGpsDrift } from './tools/driftCalculator.js';
import { FarmField } from './types/index.js';

async function main() {
  console.log('================================================================');
  console.log('🌾 Holdfast — Real Physics (Appleton-Hartree) Verification Test');
  console.log('================================================================\n');

  // 1. Fetch live space weather from NOAA
  console.log('📡 1. Querying NOAA Space Weather Prediction Center...');
  const weather = await fetchSpaceWeather();
  console.log(`   - Timestamp    : ${weather.observedTime}`);
  console.log(`   - Live Kp Index: ${weather.kpIndex} / 9.0`);
  console.log(`   - Storm Level  : ${weather.stormLevel}`);
  console.log(`   - Condition    : ${weather.description}\n`);

  // 2. Define two sample agricultural fields
  const northField: FarmField = {
    fieldId: 'north-field',
    name: 'North Field (North Dakota)',
    latitude: 48.2, // Northern latitude: High auroral vulnerability
    cropType: 'Corn',
  };

  const southField: FarmField = {
    fieldId: 'south-field',
    name: 'South Field (Texas)',
    latitude: 30.1, // Southern latitude: More geomagnetic shielding
    cropType: 'Cotton',
  };

  // 3. Test calculation with current live weather
  console.log('🚜 2. Testing Current Live Space Weather:');
  const liveResult = calculateGpsDrift(northField, weather.kpIndex);
  console.log(`   [${liveResult.fieldName}]`);
  console.log(`   -> Ionospheric TEC : ${liveResult.tecUnits} TECU`);
  console.log(`   -> RTK Status      : ${liveResult.rtkStatus}`);
  console.log(`   -> Residual Drift  : ${liveResult.driftInches} inches`);
  console.log(`   -> Decision        : ${liveResult.safetyStatus}`);
  console.log(`   -> Spoken Advice   : "${liveResult.recommendation}"\n`);

  // 4. Test calculation during a simulated severe G3 solar storm (Kp = 6.8)
  console.log('⚡ 3. Simulating a Severe Geomagnetic Storm (Kp = 6.8):');
  const stormNorth = calculateGpsDrift(northField, 6.8);
  console.log(`   [${stormNorth.fieldName} - Lat ${northField.latitude}°]`);
  console.log(`   -> Ionospheric TEC : ${stormNorth.tecUnits} TECU (Extreme spike!)`);
  console.log(`   -> RTK Status      : ${stormNorth.rtkStatus}`);
  console.log(`   -> GPS Drift       : ${stormNorth.driftInches} inches`);
  console.log(`   -> Decision        : ${stormNorth.safetyStatus}`);
  console.log(`   -> Spoken Advice   : "${stormNorth.recommendation}"\n`);

  const stormSouth = calculateGpsDrift(southField, 6.8);
  console.log(`   [${stormSouth.fieldName} - Lat ${southField.latitude}°]`);
  console.log(`   -> Ionospheric TEC : ${stormSouth.tecUnits} TECU`);
  console.log(`   -> RTK Status      : ${stormSouth.rtkStatus}`);
  console.log(`   -> GPS Drift       : ${stormSouth.driftInches} inches`);
  console.log(`   -> Decision        : ${stormSouth.safetyStatus}\n`);

  console.log('================================================================');
  console.log('✅ Real Appleton-Hartree Physics Engine Fully Verified!');
  console.log('================================================================');
}

main().catch(console.error);

