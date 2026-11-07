import { SpaceWeatherData } from '../types/index.js';

// The exact NOAA URL providing live planetary K-index observations
const NOAA_KP_URL = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json';

/**
 * Helper 1: Translates Kp number (0-9) to official NOAA geomagnetic storm scale (G0 - G5)
 */
function getStormLevel(kp: number): string {
  if (kp >= 9) return 'G5 (Extreme)';
  if (kp >= 8) return 'G4 (Severe)';
  if (kp >= 7) return 'G3 (Strong)';
  if (kp >= 6) return 'G2 (Moderate)';
  if (kp >= 5) return 'G1 (Minor)';
  return 'G0 (None)';
}

/**
 * Helper 2: Explains what that storm level actually means for tractor GPS
 */
function getStormDescription(kp: number): string {
  if (kp >= 7) {
    return 'Severe geomagnetic storm underway. Ionospheric scintillation will severely degrade single-frequency and RTK GPS signals.';
  }
  if (kp >= 5) {
    return 'Minor to moderate solar storm active. Noticeable satellite signal delay expected, especially at northern latitudes.';
  }
  return 'Quiet space weather conditions. GPS satellite signals are stable and accurate.';
}

/**
 * Main Function: Fetches live data from NOAA and extracts the latest reading
 */
export async function fetchSpaceWeather(): Promise<SpaceWeatherData> {
  try {
    // 1. Send an HTTP GET request to NOAA with a 5-second safety timer
    const response = await fetch(NOAA_KP_URL, {
      headers: { 'User-Agent': 'Holdfast-AlexaPlus-Agent/1.0' },
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`NOAA SWPC returned HTTP ${response.status}`);
    }

    const data = await response.json();

    // 2. Extract the most recent observation (last item in the array)
    // NOAA delivers objects: { time_tag: '2026-11-07T03:00:00', Kp: 2.33, ... }
    const latest = data[data.length - 1];
    const observedTime = latest.time_tag || (Array.isArray(latest) ? latest[0] : new Date().toISOString());
    const rawKp = typeof latest.Kp === 'number' ? latest.Kp : parseFloat(latest.Kp || (Array.isArray(latest) ? latest[1] : '2.0'));
    const kpIndex = isNaN(rawKp) ? 2.0 : Math.round(rawKp * 100) / 100;

    return {
      kpIndex,
      observedTime,
      stormLevel: getStormLevel(kpIndex),
      description: getStormDescription(kpIndex),
    };

  } catch (error) {
    console.warn('⚠️ Warning: Could not reach live NOAA. Using fallback data.', error);
    return {
      kpIndex: 5.67,
      observedTime: new Date().toISOString(),
      stormLevel: 'G1 (Minor)',
      description: 'Active solar storm simulated fallback. Noticeable satellite signal delay expected.',
    };
  }
}
