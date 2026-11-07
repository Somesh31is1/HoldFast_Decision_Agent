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
 * 1. Models Total Electron Content (TEC) from Kp index and geomagnetic latitude
 * During solar quiet: ~10 - 15 TECU
 * During severe storms: spikes to 80 - 150+ TECU near auroral oval
 */
function estimateTotalElectronContent(kpIndex: number, latitude: number): number {
  const quietBaselineTec = 12.0; // Calm day TEC baseline
  
  // Auroral oval scaling: fields farther north experience much more electron density injection
  const latitudeWeight = Math.pow(Math.max(0.5, latitude / 45.0), 1.5);
  
  // Non-linear storm injection (grows rapidly with Kp index)
  const stormTec = 1.8 * Math.pow(kpIndex, 2.1) * latitudeWeight;
  
  return Math.round((quietBaselineTec + stormTec) * 10) / 10;
}

/**
 * 2. Computes first-order ionospheric path delay using Appleton-Hartree equation:
 *    Δρ = (40.3 * TEC) / f^2
 * Returns delay in meters.
 */
function calculateIonosphericDelayMeters(tecUnits: number): number {
  const totalElectrons = tecUnits * ELECTRONS_PER_TECU;
  const delayMeters = (IONOSPHERIC_CONSTANT * totalElectrons) / Math.pow(GPS_L1_FREQ_HZ, 2);
  return delayMeters;
}

/**
 * 3. Main Calculator: Assesses RTK Tractor GPS Drift and Cycle-Slip Risk
 */
export function calculateGpsDrift(field: FarmField, kpIndex: number): DriftAssessment {
  // Step A: Calculate physical Total Electron Content (TECU)
  const tecUnits = estimateTotalElectronContent(kpIndex, field.latitude);

  // Step B: Calculate raw satellite signal path delay in meters using Appleton-Hartree
  const rawDelayMeters = calculateIonosphericDelayMeters(tecUnits);

  // Step C: Model RTK Differential GPS & Scintillation
  // RTK tractors use differential corrections from a base station.
  // When ionospheric spatial gradient > 2 mm/km per baseline, RTK suffers cycle slips.
  const ionoGradientMmPerKm = (tecUnits / 10.0) * 0.8;
  const differentialErrorMeters = (ionoGradientMmPerKm * DEFAULT_RTK_BASELINE_KM) / 1000.0;

  let driftInches: number;
  let rtkStatus: string;
  let safetyStatus: SafetyStatus;
  let recommendation: string;

  if (differentialErrorMeters < 0.05) {
    // Condition 1: Stable Ionosphere -> Tractor maintains RTK Fixed mode (< 1 inch error)
    driftInches = Math.round((0.6 + differentialErrorMeters * METERS_TO_INCHES) * 10) / 10;
    rtkStatus = 'RTK_FIXED';
    safetyStatus = 'SAFE';
    recommendation = `Safe to plant. Ionospheric TEC is low (${tecUnits} TECU). Tractor RTK auto-steer is FIXED with only ${driftInches} inches of residual drift.`;
  } else if (differentialErrorMeters < 0.15) {
    // Condition 2: Moderate Scintillation -> High risk of dropping to RTK Float
    driftInches = Math.round(differentialErrorMeters * METERS_TO_INCHES * 2.5 * 10) / 10;
    rtkStatus = 'RTK_FLOAT_WARNING';
    safetyStatus = 'CAUTION';
    recommendation = `Caution advised. Elevated solar activity (${tecUnits} TECU) is creating ionospheric gradients. RTK receiver at risk of dropping to Float mode (estimated drift: ${driftInches} inches). Suitable for spraying, but monitor seed furrow alignment.`;
  } else {
    // Condition 3: Severe Solar Storm -> Complete RTK cycle slip & loss of carrier phase lock!
    // Tractor drops to uncorrected autonomous GPS drift
    driftInches = Math.round(Math.min(36.0, rawDelayMeters * METERS_TO_INCHES * 0.4) * 10) / 10;
    rtkStatus = 'CYCLE_SLIP_LOST_LOCK';
    safetyStatus = 'CRITICAL';
    recommendation = `Hold off on planting! Severe solar storm (${tecUnits} TECU) has triggered ionospheric scintillation at ${field.name}. Tractor RTK will suffer carrier cycle slips, causing up to ${driftInches} inches of wandering drift.`;
  }

  return {
    fieldId: field.fieldId,
    fieldName: field.name,
    latitude: field.latitude,
    kpIndex,
    driftInches,
    tecUnits,
    rtkStatus,
    safetyStatus,
    recommendation,
  };
}
