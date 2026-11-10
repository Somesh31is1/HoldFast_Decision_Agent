/** 
 * 1. SpaceWeatherData - Represents the parsed solar data that we get from NOAA
 */
export interface SpaceWeatherData {
  kpIndex: number;          // The storm intensity (0.0 to 9.0)
  observedTime: string;     // When the reading was taken (e.g. "2026-11-06 06:00:00")
  stormLevel: string;       // Human label: "G0 (None)", "G1 (Minor)", up to "G5 (Extreme)"
  description: string;      // Advice explaining what this storm level means
}

/**
 * 2. FarmField - Represents a farmer's field stored in our database
 */
export interface FarmField {
  fieldId: string;          // Unique ID, e.g. "north-field"
  name: string;             // Display name, e.g. "North Field"
  latitude: number;         // GPS latitude (e.g. 48.2 for North Dakota)
  longitude?: number;        // GPS longitude (e.g. -98.3)
  cropType?: string;        // Optional: e.g. "Corn" or "Soybeans"
}

/**
 * 3. SafetyStatus - A "Union Type" - can ONLY be one of these three exact words!
 */
export type SafetyStatus = 'SAFE' | 'CAUTION' | 'CRITICAL';

/**
 * 4. DriftAssessment - The final decision report generated for the farmer and Alexa
 */
export interface DriftAssessment {
  fieldId: string;
  fieldName: string;
  latitude: number;
  longitude?: number;
  geomagneticLat?: number;    // Calculated geomagnetic dipole latitude
  kpIndex: number;
  driftInches: number;        // Calculated GPS error in inches
  tecUnits?: number;          // Total Electron Content in TECU (e.g. 15.2 or 85.0)
  rtkStatus?: string;         // 'RTK_FIXED' (sub-inch), 'RTK_FLOAT_WARNING', or 'CYCLE_SLIP_LOST_LOCK'
  safetyStatus: SafetyStatus;
  recommendation: string;     // The spoken advice Alexa will read out loud
}
