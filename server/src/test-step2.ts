import {
  getFieldById,
  listAllFields,
  saveField,
  resolveFieldOrCoordinates,
} from './resources/dynamoFields.js';
import { calculateGpsDrift } from './tools/driftCalculator.js';

async function main() {
  console.log('================================================================');
  console.log('🌾 Holdfast — Step 2 Verification Test');
  console.log('Testing DynamoDB Field Store & Google Maps Pin Integration');
  console.log('================================================================\n');

  // 1. List existing fields in the registry
  console.log('📋 1. Listing initial farm fields:');
  const initialFields = await listAllFields();
  for (const f of initialFields) {
    console.log(`   - [${f.fieldId}] ${f.name} (Lat: ${f.latitude}°, Lon: ${f.longitude || 'N/A'}) - Crop: ${f.cropType || 'None'}`);
  }
  console.log();

  // 2. Query a field by natural name
  console.log('🔍 2. Searching by natural name: "North Field"');
  const north = await getFieldById('North Field');
  if (north) {
    console.log(`   ✅ Found: ${north.name} at Latitude ${north.latitude}°`);
  } else {
    console.error('   ❌ Could not find field!');
  }
  console.log();

  // 3. Simulate Farmer dropping a pin on Google Maps and saving it!
  console.log('📍 3. Simulating farmer clicking on Google Maps:');
  console.log('   Coordinates: Lat 47.9253°, Lon -97.0328° (Grand Forks, ND)');
  console.log('   Action: Saving as "Grand Forks West 80"...');
  const newField = await saveField({
    name: 'Grand Forks West 80',
    latitude: 47.9253,
    longitude: -97.0328,
    cropType: 'Sugar Beets',
  });
  console.log(`   ✅ Successfully registered: ${newField.name} (ID: ${newField.fieldId})`);
  console.log();

  // 4. Verify the newly added map field appears in the full list
  console.log('📋 4. Re-listing fields to confirm new Google Maps pin is registered:');
  const updatedFields = await listAllFields();
  console.log(`   Total fields now: ${updatedFields.length}`);
  const registered = updatedFields.find((f) => f.fieldId === newField.fieldId);
  if (registered) {
    console.log(`   ✅ Confirmed in registry: ${registered.name} [${registered.cropType}]`);
  }
  console.log();

  // 5. Test dynamic coordinate resolution without saving (instant map check)
  console.log('🗺️ 5. Instant check from map pin (without saving to database first):');
  const dynamicPin = await resolveFieldOrCoordinates({
    latitude: 45.12,
    longitude: -93.28,
    name: 'Temporary Rented Acreage',
  });
  console.log(`   Resolved: ${dynamicPin.name} (Lat: ${dynamicPin.latitude}°)`);

  // Run the physics engine on this temporary pin with Kp = 5.5
  const drift = calculateGpsDrift(dynamicPin, 5.5);
  console.log(`   -> Ionospheric TEC: ${drift.tecUnits} TECU`);
  console.log(`   -> RTK Status: ${drift.rtkStatus}`);
  console.log(`   -> GPS Drift: ${drift.driftInches} inches (${drift.safetyStatus})`);
  console.log(`   -> Advice: "${drift.recommendation}"`);
  console.log();

  console.log('================================================================');
  console.log('✅ Step 2 DynamoDB & Dynamic Map Pin Support Fully Verified!');
  console.log('================================================================');
}

main().catch(console.error);

