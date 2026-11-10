import { FarmField, DriftAssessment, SafetyStatus } from '../types/index.js';

// ==========================================
// 🛰️ REAL-WORLD PHYSICAL CONSTANTS
// ==========================================

// GPS L1 Carrier Frequency in Hertz (1575.42 MHz)
const GPS_L1_FREQ_HZ = 1575.42e6;

// Appleton-Hartree plasma physics constant (m^3 / s^2)
const IONOSPHERIC_CONSTANT = 40.3;

// 1 TECU = 10^16 electrons per square meter
const ELECTRONS_PER_TECU = 1e16;

// Conversion factor: 1 meter = 39.3701 inches
const METERS_TO_INCHES = 39.3701;

// Typical baseline distance between tractor and farm RTK base station (in kilometers)
const DEFAULT_RTK_BASELINE_KM = 12.0;

/**
 * Calculates Geomagnetic Dipole Latitude (Φ) from geographic coordinates.
 * Earth's magnetic north dipole is located near 80.5° N, 72.5° W in Canada.
 * North American farms have higher geomagnetic latitudes than European farms at the same geographic latitude!
 */
export function calculateGeomagneticLatitude(lat: number, lon: number = 0): number {
  const rad = Math.PI / 180;
  const poleLat = 80.5 * rad;
  const poleLon = -72.5;
  const phi = lat * rad;
  const deltaLon = (lon - poleLon) * rad;

  const sinPhi =
    Math.sin(phi) * Math.sin(poleLat) +
    Math.cos(phi) * Math.cos(poleLat) * Math.cos(deltaLon);
  const geomagLat = Math.asin(Math.max(-1, Math.min(1, sinPhi))) / rad;
  return Math.round(geomagLat * 10) / 10;
}

/**
 * 1. Models Total Electron Content (TEC) from Kp index, geomagnetic latitude, and diurnal solar cycle.
 * During solar quiet: ~10 - 25 TECU
 * During severe storms: spikes to 80 - 160+ TECU near auroral oval
 */
export function estimateTotalElectronContent(
  kpIndex: number,
  latitude: number,
  longitude: number = 0
): { tecUnits: number; geomagneticLat: number } {
  const geomagneticLat = calculateGeomagneticLatitude(latitude, longitude);
  const absGeomag = Math.abs(geomagneticLat);

  // Diurnal Solar Cycle: Local solar hour based on longitude
  const now = new Date();
  const utcHour = now.getUTCHours() + now.getUTCMinutes() / 60;
  const localSolarHour = ((utcHour + longitude / 15.0) % 24 + 24) % 24;

  // Daytime UV solar photoionization peak at ~14:00 (2 PM)
  const solarAngle = ((localSolarHour - 14.0) * Math.PI) / 12.0;
  const diurnalFactor = Math.max(0, Math.cos(solarAngle));
  const quietBaselineTec = 10.0 + 12.0 * diurnalFactor * Math.cos((absGeomag * Math.PI) / 180.0);

  // Auroral Oval Scaling: auroral oval expands towards the equator during magnetic storms
  // Northern agriculture (North Dakota, Minnesota, Canadian Prairies: Φ ≈ 55°-62°)
  const auroralWeight = Math.pow(Math.max(0.4, absGeomag / 48.0), 1.9);

  // Equatorial Anomaly: Post-sunset plasma bubbles near geomagnetic equator (|Φ| < 20°)
  const equatorialBubble =
    absGeomag < 20.0 && localSolarHour >= 18.0 && localSolarHour <= 23.0 ? 12.0 : 0.0;

  // Non-linear storm electron density injection (Appleton-Hartree storm scaling)
  const stormTec = 1.7 * Math.pow(Math.max(1.0, kpIndex), 2.15) * auroralWeight;

  const totalTec = Math.round((quietBaselineTec + stormTec + equatorialBubble) * 10) / 10;

  return { tecUnits: totalTec, geomagneticLat };
}

/**
 * 2. Computes first-order ionospheric path delay using Appleton-Hartree equation:
 *    Δρ = (40.3 * TEC) / f^2
 * Returns delay in meters.
 */
export function calculateIonosphericDelayMeters(tecUnits: number): number {
  const totalElectrons = tecUnits * ELECTRONS_PER_TECU;
  const delayMeters = (IONOSPHERIC_CONSTANT * totalElectrons) / Math.pow(GPS_L1_FREQ_HZ, 2);
  return delayMeters;
}

/**
 * 3. Main Calculator: Assesses RTK Tractor GPS Drift and Cycle-Slip Risk
 */
export function calculateGpsDrift(
  field: FarmField,
  kpIndex: number
): DriftAssessment {
  const lon = field.longitude !== undefined ? field.longitude : -98.0;
  const { tecUnits, geomagneticLat } = estimateTotalElectronContent(
    kpIndex,
    field.latitude,
    lon
  );

  // Calculate raw satellite signal path delay in meters using Appleton-Hartree
  const rawDelayMeters = calculateIonosphericDelayMeters(tecUnits);

  // RTK Differential GPS & Scintillation Model:
  // RTK tractors use carrier phase differential corrections from a base station.
  // When ionospheric spatial gradient > 2 mm/km per baseline, RTK suffers cycle slips.
  const ionoGradientMmPerKm = (tecUnits / 10.0) * 0.85;
  const differentialErrorMeters = (ionoGradientMmPerKm * DEFAULT_RTK_BASELINE_KM) / 1000.0;

  let driftInches: number;
  let rtkStatus: string;
  let safetyStatus: SafetyStatus;
  let recommendation: string;

  // Thresholds based on RTK receiver behavior (John Deere StarFire, Trimble AgGPS)
  if (kpIndex <= 4.0 && differentialErrorMeters < 0.06) {
    // Condition 1: Stable Ionosphere -> Tractor maintains RTK Fixed mode (< 2 inch error)
    driftInches = Math.round((0.6 + differentialErrorMeters * METERS_TO_INCHES) * 10) / 10;
    rtkStatus = 'RTK_FIXED';
    safetyStatus = 'SAFE';
    recommendation = `Safe to plant. Ionospheric TEC is quiet (${tecUnits} TECU, Geomag Lat: ${geomagneticLat}°). Tractor RTK auto-steer is FIXED with only ${driftInches} inches of residual drift.`;
  } else if (kpIndex <= 6.5 && differentialErrorMeters < 0.16) {
    // Condition 2: Moderate Scintillation -> High risk of dropping to RTK Float
    driftInches = Math.round(differentialErrorMeters * METERS_TO_INCHES * 2.2 * 10) / 10;
    rtkStatus = 'RTK_FLOAT_WARNING';
    safetyStatus = 'CAUTION';
    recommendation = `Caution advised. Elevated solar activity (Kp ${kpIndex}, ${tecUnits} TECU at Geomag ${geomagneticLat}°). RTK receiver at risk of dropping to Float mode (estimated drift: ${driftInches} inches). Suitable for spraying, but monitor seed furrow alignment.`;
  } else {
    // Condition 3: Severe Solar Storm -> Complete RTK cycle slip & loss of carrier phase lock!
    // Tractor drops to uncorrected autonomous GPS drift (like the May 10, 2024 storm)
    driftInches = Math.round(Math.min(32.0, Math.max(10.0, rawDelayMeters * METERS_TO_INCHES * 0.35)) * 10) / 10;
    rtkStatus = 'CYCLE_SLIP_LOST_LOCK';
    safetyStatus = 'CRITICAL';
    recommendation = `Hold off on planting! Severe solar storm (Kp ${kpIndex}, ${tecUnits} TECU at Geomag ${geomagneticLat}°). Tractor RTK will suffer carrier cycle slips, causing up to ${driftInches} inches of wandering drift.`;
  }

  return {
    fieldId: field.fieldId,
    fieldName: field.name,
    latitude: field.latitude,
    longitude: lon,
    geomagneticLat,
    kpIndex,
    driftInches,
    tecUnits,
    rtkStatus,
    safetyStatus,
    recommendation,
  };
}
