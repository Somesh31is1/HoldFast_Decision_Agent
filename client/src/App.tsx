import { useState, useEffect, useCallback, useRef } from 'react';
import { OpeningSplash } from './components/OpeningSplash.js';
import { Navbar } from './components/Navbar.js';
import { AmbientBackground } from './components/AmbientBackground.js';
import { AlexaVoiceDeck, type AlexaState } from './components/AlexaVoiceDeck.js';
import { SatelliteFieldMap } from './components/SatelliteFieldMap.js';
import { TelemetryDeck, type TelemetryData } from './components/TelemetryDeck.js';
import { StormSimulator } from './components/StormSimulator.js';
import { FieldRegistry } from './components/FieldRegistry.js';
import { PhysicsEngineExplorer } from './components/PhysicsEngineExplorer.js';
import { NoaaTelemetryInspector } from './components/NoaaTelemetryInspector.js';
import { Footer } from './components/Footer.js';
import {
  startVoiceRecognition,
  stopVoiceRecognition,
  speakText,
  stopSpeaking,
} from './services/speech.js';
import {
  playUiClick,
  playSafeChime,
  playCautionTone,
  playAlertTone,
} from './services/audioEffects.js';
import {
  DEFAULT_API_URL,
  CLOUD_AWS_URL,
  LOCAL_API_URL,
  PRESET_FARMS,
  type FarmLocation,
} from './config.js';
import {
  FarmerAuthModal,
  type AuthModalMode,
} from './components/FarmerAuthModal.js';
import {
  clearAuthSession,
  getStoredFarmer,
  getStoredToken,
  verifyFarmerSession,
  type AuthResponse,
  type FarmerProfile,
} from './services/authService.js';
import {
  MapPin,
  Bookmark,
  Sparkles,
  Radio,
  ShieldCheck,
  LogIn,
  UserPlus,
} from 'lucide-react';

// Generates natural spoken advice for text-to-speech fallback
function buildSpokenAdvice(
  fieldName: string,
  driftInches: number,
  safetyStatus: 'SAFE' | 'CAUTION' | 'CRITICAL',
  kpIndex?: number
): string {
  const kpText = kpIndex !== undefined ? ` (planetary Kp ${kpIndex})` : '';
  if (safetyStatus === 'SAFE') {
    return `Safe to plant ${fieldName}. Today's space weather is calm${kpText} and tractor RTK steering is locked in with only ${driftInches} inches of residual deviation.`;
  }
  if (safetyStatus === 'CAUTION') {
    return `Caution advised for ${fieldName}. Elevated solar storm activity${kpText} is causing around ${driftInches} inches of auto-steer drift, so keep an eye on narrow seed rows.`;
  }
  return `Hold off on planting ${fieldName} today. A severe geomagnetic storm${kpText} is disrupting satellite carrier signals and causing up to ${driftInches} inches of wandering drift.`;
}

// Fallback topic handler when offline
function buildTopicFallbackReply(
  query: string,
  currentData: TelemetryData,
  savedFields: FarmLocation[]
): string {
  const lower = query.toLowerCase();

  if (lower.includes('saved') || lower.includes('list') || (lower.includes('crop') && lower.includes('what'))) {
    const names = savedFields
      .slice(0, 4)
      .map((f) => `${f.name} (${f.cropType || 'General Crop'})`)
      .join(', ');
    return `You currently have ${savedFields.length} saved fields: ${names}.`;
  }

  const safetyPhrase =
    currentData.safetyStatus === 'SAFE'
      ? 'it is safe to plant straight rows'
      : currentData.safetyStatus === 'CAUTION'
      ? 'use caution and monitor narrow seed furrows'
      : 'hold off on planting until space weather settles';

  if (lower.includes('kp') || lower.includes('solar') || lower.includes('storm') || lower.includes('space weather')) {
    return `At ${currentData.field}, the Kp index is ${currentData.kpIndex} (${currentData.stormLevel}). Auto-steer drift is ${currentData.driftInches} inches, so ${safetyPhrase}.`;
  }

  if (lower.includes('drift') || lower.includes('gps') || lower.includes('lock') || lower.includes('steer')) {
    return `For ${currentData.field}, estimated tractor RTK drift is ${currentData.driftInches} inches with Kp at ${currentData.kpIndex}, so ${safetyPhrase}.`;
  }

  return buildSpokenAdvice(
    currentData.field,
    currentData.driftInches,
    currentData.safetyStatus,
    currentData.kpIndex
  );
}

// Pure async assessment calculation with offline mathematical fallback
async function fetchOrCalculateFieldSafety(
  apiUrl: string,
  lat: number,
  lon: number,
  name?: string,
  scenario: 'live' | 'storm-g2' | 'storm-g4' | 'custom' = 'live',
  simulatedKp?: number
): Promise<{ telemetry: TelemetryData; online: boolean }> {
  const displayFieldName = name || `Pinned Field (${lat.toFixed(3)}°, ${lon.toFixed(3)}°)`;

  try {
    const payloadKp =
      scenario === 'storm-g2' ? 5.5 : scenario === 'storm-g4' ? 7.8 : simulatedKp;

    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        latitude: lat,
        longitude: lon,
        name: displayFieldName,
        scenario: scenario === 'custom' ? undefined : scenario,
        simulatedKp: payloadKp,
      }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    const assessment = data.assessment;
    const weather = data.weather;

    const telemetry: TelemetryData = {
      field: assessment.fieldName,
      latitude: assessment.latitude,
      longitude: lon,
      geomagneticLat: assessment.geomagneticLat,
      kpIndex: weather.kpIndex,
      stormLevel: weather.stormLevel,
      tecUnits: assessment.tecUnits,
      rtkStatus: assessment.rtkStatus,
      driftInches: assessment.driftInches,
      safetyStatus: assessment.safetyStatus,
      recommendation: buildSpokenAdvice(
        assessment.fieldName,
        assessment.driftInches,
        assessment.safetyStatus,
        weather.kpIndex
      ),
      scenarioName: scenario,
    };

    return { telemetry, online: true };
  } catch {
    // Offline Appleton-Hartree Cold Plasma Physics & Dipole Latitude Model
    const rad = Math.PI / 180;
    const poleLat = 80.5 * rad;
    const poleLon = -72.5;
    const phi = lat * rad;
    const deltaLon = (lon - poleLon) * rad;
    const sinPhi =
      Math.sin(phi) * Math.sin(poleLat) +
      Math.cos(phi) * Math.cos(poleLat) * Math.cos(deltaLon);
    const geomagLat =
      Math.round((Math.asin(Math.max(-1, Math.min(1, sinPhi))) / rad) * 10) / 10;
    const absGeomag = Math.abs(geomagLat);

    const now = new Date();
    const utcHour = now.getUTCHours() + now.getUTCMinutes() / 60;
    const localSolarHour = ((utcHour + lon / 15.0) % 24 + 24) % 24;
    const solarAngle = ((localSolarHour - 14.0) * Math.PI) / 12.0;
    const diurnalFactor = Math.max(0, Math.cos(solarAngle));
    const quietBaseline =
      10.0 + 12.0 * diurnalFactor * Math.cos((absGeomag * Math.PI) / 180.0);

    const auroralWeight = Math.pow(Math.max(0.4, absGeomag / 48.0), 1.9);

    let effectiveKp = 2.3;
    let stormLevel = 'G0 (None - Calm)';
    if (scenario === 'storm-g2') {
      effectiveKp = 5.5;
      stormLevel = 'G2 (Moderate Storm)';
    } else if (scenario === 'storm-g4') {
      effectiveKp = 7.8;
      stormLevel = 'G4 (Severe Storm)';
    } else if (scenario === 'custom' && simulatedKp !== undefined) {
      effectiveKp = simulatedKp;
      stormLevel =
        effectiveKp >= 8 ? 'G4 (Severe)' : effectiveKp >= 6 ? 'G2 (Moderate)' : effectiveKp >= 5 ? 'G1 (Minor)' : 'G0 (Calm)';
    }

    const stormActivity = 1.7 * Math.pow(effectiveKp, 2.15) * auroralWeight;
    const totalActivity = Math.round((quietBaseline + stormActivity) * 10) / 10;

    const rawDelayMeters = (40.3 * totalActivity * 1e16) / Math.pow(1575.42e6, 2);
    const diffErrorMeters = ((totalActivity / 10.0) * 0.85 * 12.0) / 1000.0;

    let driftInches: number;
    let rtkStatus: string;
    let safetyStatus: 'SAFE' | 'CAUTION' | 'CRITICAL';

    if (effectiveKp <= 4.0 && diffErrorMeters < 0.06) {
      driftInches = Math.round((0.6 + diffErrorMeters * 39.37) * 10) / 10;
      rtkStatus = 'RTK_FIXED';
      safetyStatus = 'SAFE';
    } else if (effectiveKp <= 6.5 && diffErrorMeters < 0.16) {
      driftInches = Math.round(diffErrorMeters * 39.37 * 2.2 * 10) / 10;
      rtkStatus = 'RTK_FLOAT_WARNING';
      safetyStatus = 'CAUTION';
    } else {
      driftInches =
        Math.round(Math.min(32.0, Math.max(10.0, rawDelayMeters * 39.37 * 0.35)) * 10) / 10;
      rtkStatus = 'CYCLE_SLIP_LOST_LOCK';
      safetyStatus = 'CRITICAL';
    }

    const telemetry: TelemetryData = {
      field: displayFieldName,
      latitude: lat,
      longitude: lon,
      geomagneticLat: geomagLat,
      kpIndex: effectiveKp,
      stormLevel,
      tecUnits: totalActivity,
      rtkStatus,
      driftInches,
      safetyStatus,
      recommendation: buildSpokenAdvice(displayFieldName, driftInches, safetyStatus, effectiveKp),
      scenarioName: scenario,
    };

    return { telemetry, online: false };
  }
}

export function App() {
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [alexaState, setAlexaState] = useState<AlexaState>('idle');
  const [micReady, setMicReady] = useState<boolean>(false);
  const [interimQuery, setInterimQuery] = useState<string>('');
  const [lastQuery, setLastQuery] = useState<string>('');
  const [lastReply, setLastReply] = useState<string>('');

  const requestSeqRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [selectedLocation, setSelectedLocation] = useState<{
    latitude: number;
    longitude: number;
    name?: string;
  }>({
    latitude: PRESET_FARMS[0].latitude,
    longitude: PRESET_FARMS[0].longitude,
    name: PRESET_FARMS[0].name,
  });

  const [telemetryData, setTelemetryData] = useState<TelemetryData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [apiUrl, setApiUrl] = useState<string>(DEFAULT_API_URL);
  const [liveConnected, setLiveConnected] = useState<boolean>(true);
  const [activeScenario, setActiveScenario] = useState<'live' | 'storm-g2' | 'storm-g4' | 'custom'>('live');
  const [customKp, setCustomKp] = useState<number>(3.0);

  // Saved Fields list (loaded from DynamoDB or local fallback)
  const [farmFields, setFarmFields] = useState<FarmLocation[]>(PRESET_FARMS);

  // Farmer Authentication State (verified against /auth/me on startup)
  const [farmer, setFarmer] = useState<FarmerProfile | null>(() => getStoredFarmer());
  const [authToken, setAuthToken] = useState<string | null>(() => getStoredToken());
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');

  const handleOpenAuth = useCallback((mode: AuthModalMode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const handleAuthSuccess = useCallback((auth: AuthResponse) => {
    setAuthToken(auth.token);
    setFarmer(auth.farmer);
  }, []);

  const handleLogout = useCallback(() => {
    clearAuthSession();
    setAuthToken(null);
    setFarmer(null);
  }, []);

  // Stop mic and audio on unmount
  useEffect(() => {
    return () => {
      stopVoiceRecognition();
      stopSpeaking();
      abortControllerRef.current?.abort();
    };
  }, []);

  const computeFieldDiagnostics = useCallback(
    async (
      lat: number,
      lon: number,
      name?: string,
      scenario: 'live' | 'storm-g2' | 'storm-g4' | 'custom' = 'live',
      simulatedKp?: number
    ): Promise<TelemetryData> => {
      setLoading(true);
      try {
        const { telemetry, online } = await fetchOrCalculateFieldSafety(
          apiUrl,
          lat,
          lon,
          name,
          scenario,
          simulatedKp
        );
        setTelemetryData(telemetry);
        setLiveConnected(online);
        return telemetry;
      } finally {
        setLoading(false);
      }
    },
    [apiUrl]
  );

  // Initial Startup Connectivity & Load Fields from DynamoDB
  useEffect(() => {
    let active = true;

    async function initializeSystem() {
      let resolvedEndpoint = apiUrl;
      let isOnline = false;

      // 1. Check primary /api proxy, then Cloud AWS, then Local Node Server
      try {
        const res = await fetch(resolvedEndpoint, { method: 'GET' });
        isOnline = res.ok;
      } catch {
        try {
          const cloudRes = await fetch(CLOUD_AWS_URL, { method: 'GET' });
          if (cloudRes.ok) {
            resolvedEndpoint = CLOUD_AWS_URL;
            isOnline = true;
          }
        } catch {
          try {
            const localRes = await fetch(`${LOCAL_API_URL}/health`, { method: 'GET' });
            if (localRes.ok) {
              resolvedEndpoint = LOCAL_API_URL;
              isOnline = true;
            }
          } catch {
            isOnline = false;
          }
        }
      }

      // 1b. Verify stored farmer JWT session via GET /auth/me
      const storedToken = getStoredToken();
      if (storedToken) {
        const session = await verifyFarmerSession(resolvedEndpoint, storedToken);
        if (!active) return;
        if (session.status === 'authenticated') {
          setFarmer(session.farmer);
          setAuthToken(storedToken);
        } else if (session.status === 'unauthorized') {
          setFarmer(null);
          setAuthToken(null);
        }
      }

      // 2. Fetch saved fields from DynamoDB /fields
      try {
        const fieldsRes = await fetch(`${resolvedEndpoint === '/api' ? '/api' : resolvedEndpoint}/fields`);
        if (fieldsRes.ok) {
          const fetchedFields = await fieldsRes.json();
          if (Array.isArray(fetchedFields) && fetchedFields.length > 0 && active) {
            setFarmFields(fetchedFields);
          }
        }
      } catch {
        // Keep presets
      }

      // 3. Compute initial diagnostics
      const { telemetry, online } = await fetchOrCalculateFieldSafety(
        resolvedEndpoint,
        PRESET_FARMS[0].latitude,
        PRESET_FARMS[0].longitude,
        PRESET_FARMS[0].name,
        'live'
      );

      if (!active) return;
      if (resolvedEndpoint !== apiUrl) setApiUrl(resolvedEndpoint);
      setLiveConnected(isOnline || online);
      setTelemetryData(telemetry);
    }

    void initializeSystem();

    return () => {
      active = false;
    };
  }, [apiUrl]);

  // Handle Scenario Change (Live Sky vs G2 vs G4 vs Custom)
  const handleSelectScenario = async (scenario: 'live' | 'storm-g2' | 'storm-g4') => {
    setActiveScenario(scenario);
    const updated = await computeFieldDiagnostics(
      selectedLocation.latitude,
      selectedLocation.longitude,
      selectedLocation.name,
      scenario
    );

    if (updated) {
      if (updated.safetyStatus === 'SAFE') playSafeChime();
      else if (updated.safetyStatus === 'CAUTION') playCautionTone();
      else playAlertTone();

      const spoken = buildSpokenAdvice(
        updated.field,
        updated.driftInches,
        updated.safetyStatus,
        updated.kpIndex
      );
      setLastReply(spoken);
    }
  };

  const handleCustomKpChange = async (kp: number) => {
    setCustomKp(kp);
    setActiveScenario('custom');
    await computeFieldDiagnostics(
      selectedLocation.latitude,
      selectedLocation.longitude,
      selectedLocation.name,
      'custom',
      kp
    );
  };

  // Halt audio or voice activity immediately
  const handleStopVoice = useCallback(() => {
    requestSeqRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    stopVoiceRecognition();
    stopSpeaking();
    setMicReady(false);
    setInterimQuery('');
    setAlexaState('idle');
  }, []);

  // Natural Language Alexa Advisor Query Handler
  const handleAskAdvisor = async (query: string, scrollToReport = true) => {
    const reqId = ++requestSeqRef.current;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    stopVoiceRecognition();
    stopSpeaking();
    setMicReady(false);
    setInterimQuery('');
    setLastQuery(query);
    setAlexaState('thinking');

    if (scrollToReport) {
      document.getElementById('telemetry-deck')?.scrollIntoView({ behavior: 'smooth' });
    }

    const currentData =
      telemetryData ||
      (await computeFieldDiagnostics(
        selectedLocation.latitude,
        selectedLocation.longitude,
        selectedLocation.name,
        activeScenario,
        activeScenario === 'custom' ? customKp : undefined
      ));

    if (reqId !== requestSeqRef.current) return;

    let replyText = buildTopicFallbackReply(query, currentData, farmFields);

    const timeoutId = setTimeout(() => controller.abort(), 9500);
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          query,
          context: {
            selectedField: {
              name: selectedLocation.name || currentData.field,
              latitude: selectedLocation.latitude,
              longitude: selectedLocation.longitude,
            },
            liveTelemetry: {
              kpIndex: currentData.kpIndex,
              stormLevel: currentData.stormLevel,
              driftInches: currentData.driftInches,
              rtkStatus: currentData.rtkStatus,
              safetyStatus: currentData.safetyStatus,
              tecUnits: currentData.tecUnits,
              geomagneticLat: currentData.geomagneticLat,
              scenarioName: activeScenario,
            },
            savedFields: farmFields,
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const geminiText = typeof data.text === 'string' ? data.text.trim() : '';
        if (geminiText) {
          replyText = geminiText;
        }
      }
    } catch {
      // Fallback used cleanly
    } finally {
      clearTimeout(timeoutId);
    }

    if (reqId !== requestSeqRef.current) return;

    setLastReply(replyText);
    setAlexaState('speaking');

    if (currentData.safetyStatus === 'SAFE') playSafeChime();
    else if (currentData.safetyStatus === 'CAUTION') playCautionTone();
    else playAlertTone();

    speakText(
      replyText,
      () => {
        if (reqId === requestSeqRef.current) setAlexaState('speaking');
      },
      () => {
        if (reqId === requestSeqRef.current) setAlexaState('idle');
      }
    );
  };

  // Toggle Microphone
  const handleToggleVoice = () => {
    if (alexaState === 'listening') {
      const captured = interimQuery.trim();
      if (captured) {
        setMicReady(false);
        setInterimQuery('');
        void handleAskAdvisor(captured, true);
        return;
      }
      handleStopVoice();
      return;
    }

    if (alexaState !== 'idle') {
      handleStopVoice();
      return;
    }

    setMicReady(false);
    setInterimQuery('');
    startVoiceRecognition(
      (transcript) => {
        setMicReady(false);
        setInterimQuery('');
        void handleAskAdvisor(transcript, true);
      },
      (listening) => {
        if (!listening) setMicReady(false);
        setAlexaState((prev) => {
          if (listening) return 'listening';
          return prev === 'listening' ? 'idle' : prev;
        });
      },
      (errorMsg) => {
        setMicReady(false);
        setInterimQuery('');
        setAlexaState('idle');
        alert(errorMsg);
      },
      (partial) => {
        setInterimQuery(partial);
      },
      () => {
        setMicReady(true);
      }
    );
  };

  // Select Map Pin
  const handleSelectMapLocation = (loc: {
    latitude: number;
    longitude: number;
    name?: string;
  }) => {
    handleStopVoice();
    setSelectedLocation(loc);
    void computeFieldDiagnostics(
      loc.latitude,
      loc.longitude,
      loc.name,
      activeScenario,
      activeScenario === 'custom' ? customKp : undefined
    );
  };

  // Save Field Action (Persists to DynamoDB & updates state)
  const handleSaveField = async (field: {
    name: string;
    cropType: string;
    latitude: number;
    longitude: number;
  }) => {
    const newFarm: FarmLocation = {
      fieldId: `field-${Date.now()}`,
      name: field.name,
      latitude: field.latitude,
      longitude: field.longitude,
      cropType: field.cropType,
    };

    try {
      await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          action: 'save-field',
          name: field.name,
          latitude: field.latitude,
          longitude: field.longitude,
          cropType: field.cropType,
        }),
      });
    } catch {
      // Maintained seamlessly in state
    }

    setFarmFields((prev) => [newFarm, ...prev]);
    setSelectedLocation((prev) => ({ ...prev, name: field.name }));
  };

  const bgIntensity =
    telemetryData?.safetyStatus === 'CRITICAL'
      ? 'severe'
      : telemetryData?.safetyStatus === 'CAUTION'
      ? 'moderate'
      : 'calm';

  return (
    <div className="min-h-screen bg-[#060708] text-stone-100 flex flex-col font-sans relative selection:bg-emerald-400 selection:text-stone-950">
      {/* 1. Opening Splash Screen */}
      {showSplash && <OpeningSplash onComplete={() => setShowSplash(false)} />}

      {/* 2. Interactive Solar Storm Ambient Canvas Background */}
      <AmbientBackground intensity={bgIntensity} />

      {/* 3. Luxury Navigation Bar */}
      <Navbar
        liveConnected={liveConnected}
        farmer={farmer}
        onOpenAuth={handleOpenAuth}
        onEmergencyCheck={() => {
          document.getElementById('telemetry-deck')?.scrollIntoView({ behavior: 'smooth' });
          void handleAskAdvisor(`Can I plant ${selectedLocation.name || 'this field'} today?`, true);
        }}
      />

      {/* Farmer Registration & Login Modal */}
      {authModalOpen && (
        <FarmerAuthModal
          key={authModalMode}
          isOpen={authModalOpen}
          initialMode={authModalMode}
          apiUrl={apiUrl}
          currentFarmer={farmer}
          authToken={authToken}
          onClose={() => setAuthModalOpen(false)}
          onAuthSuccess={handleAuthSuccess}
          onLogout={handleLogout}
          onSessionVerified={(verifiedFarmer) => setFarmer(verifiedFarmer)}
        />
      )}

      {/* 4. Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-24 z-10">
        {/* ============================================================ */}
        {/* SECTION 1: MISSION CONTROL (VOICE DECK & SATELLITE RADAR)    */}
        {/* ============================================================ */}
        <section id="mission-control" className="space-y-6 pt-4">
          {/* Header Title Strip */}
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="p-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                  <Radio className="w-4 h-4 animate-pulse" />
                </span>
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400">
                  Stage 1 &bull; Live Mission Control
                </span>
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                Precision Agriculture Space Weather Advisor
              </h1>
              <p className="text-sm sm:text-base text-stone-400 max-w-2xl mt-1.5 leading-relaxed">
                Pin your field on the photogrammetric satellite map, then speak or type to Alexa+ to evaluate ionospheric carrier delay and tractor RTK auto-steer lock.
              </p>
            </div>

            {/* Quick Status & Farmer Portal Strip */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2.5 px-4 py-2 rounded-2xl glass-panel border border-white/10 text-xs font-mono text-stone-300">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping-slow" />
                <span>Real-Time NOAA Magnetometer Feed Active</span>
              </div>

              {farmer ? (
                <button
                  type="button"
                  onClick={() => {
                    playUiClick();
                    handleOpenAuth('login');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-500/35 text-xs font-mono text-emerald-200 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Operator: {farmer.username}</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playUiClick();
                      handleOpenAuth('login');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl glass-panel border border-white/12 hover:border-emerald-500/40 text-xs font-semibold text-stone-200 hover:text-emerald-300 transition-colors cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Sign In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playUiClick();
                      handleOpenAuth('signup');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-emerald-500/20 to-lime-400/20 hover:from-emerald-500/30 hover:to-lime-400/30 border border-emerald-500/40 text-xs font-semibold text-emerald-300 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Register Farmer</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 50 / 50 Equal Split: Left Voice Deck | Right Satellite Map */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Left Column: Alexa+ Voice Deck */}
            <div className="lg:col-span-6">
              <AlexaVoiceDeck
                state={alexaState}
                onToggleVoice={handleToggleVoice}
                onStopSpeaking={handleStopVoice}
                micReady={micReady}
                interimQuery={interimQuery}
                lastQuery={lastQuery}
                lastReply={lastReply}
                onAskQuery={(q) => void handleAskAdvisor(q, true)}
                fieldName={selectedLocation.name}
              />
            </div>

            {/* Right Column: Satellite Photogrammetry Map */}
            <div className="lg:col-span-6">
              <SatelliteFieldMap
                onSelectLocation={handleSelectMapLocation}
                selectedLocation={selectedLocation}
                savedFields={farmFields}
              />
            </div>
          </div>

          {/* Active Field Control Strip */}
          <div className="glass-panel-elevated rounded-3xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6 border border-white/12 shadow-2xl">
            <div className="flex items-center gap-4">
              <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shrink-0">
                <MapPin className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                    {selectedLocation.name || 'Pinned Agricultural Field'}
                  </h3>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/30 text-emerald-300 font-bold">
                    ACTIVE TARGET
                  </span>
                </div>
                <p className="text-xs font-mono text-stone-400 mt-1">
                  GPS: {selectedLocation.latitude.toFixed(4)}° N,{' '}
                  {selectedLocation.longitude ? `${Math.abs(selectedLocation.longitude).toFixed(4)}° W` : '0°'}
                  {telemetryData?.geomagneticLat !== undefined && (
                    <span className="ml-2 text-cyan-400">
                      &bull; Geomagnetic Dipole Lat: {telemetryData.geomagneticLat}° &Phi;
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  playUiClick();
                  void handleSaveField({
                    name: selectedLocation.name || `Field (${selectedLocation.latitude.toFixed(2)}°)`,
                    cropType: 'Corn',
                    latitude: selectedLocation.latitude,
                    longitude: selectedLocation.longitude,
                  });
                }}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-stone-900/90 hover:bg-stone-800 text-stone-200 border border-white/12 hover:border-emerald-500/40 text-xs font-semibold shadow-lg transition-all cursor-pointer"
              >
                <Bookmark className="w-4 h-4 text-amber-400" />
                <span>Save This Acreage</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playUiClick();
                  void handleAskAdvisor(
                    `Can I plant ${selectedLocation.name || 'this field'} today?`,
                    true
                  );
                }}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-lime-400 hover:from-emerald-400 hover:to-lime-300 text-stone-950 font-bold px-6 py-3 rounded-xl text-xs sm:text-sm uppercase tracking-wider shadow-xl shadow-emerald-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4 stroke-[2.4]" />
                <span>Run Viability Check</span>
              </button>
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* SECTION 2: PLANTING REPORT & TELEMETRY DECK                  */}
        {/* ============================================================ */}
        <section id="telemetry-deck" className="pt-10 border-t border-white/10 space-y-6">
          <div className="space-y-1">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400 block">
              Stage 2 &bull; Real-Time Analysis
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Planting Viability &amp; GPS Scintillation Deck
            </h2>
            <p className="text-sm sm:text-base text-stone-400 max-w-2xl leading-relaxed">
              Real-world Appleton-Hartree plasma calculations, Total Electron Content (TECU), and tractor auto-steer deviation metrics for your selected coordinates.
            </p>
          </div>

          <TelemetryDeck
            data={telemetryData}
            loading={loading}
            onAskAlexa={(q) => void handleAskAdvisor(q, false)}
            fieldName={selectedLocation.name}
            alexaReply={lastReply}
            isSpeaking={alexaState === 'speaking'}
            onStopSpeaking={handleStopVoice}
          />
        </section>

        {/* ============================================================ */}
        {/* SECTION 3: SOLAR STORM RESPONSE SIMULATOR                    */}
        {/* ============================================================ */}
        <section id="storm-simulator" className="pt-10 border-t border-white/10">
          <StormSimulator
            activeScenario={activeScenario}
            customKp={customKp}
            onSelectScenario={handleSelectScenario}
            onCustomKpChange={handleCustomKpChange}
            liveKp={telemetryData?.kpIndex}
          />
        </section>

        {/* ============================================================ */}
        {/* SECTION 4: SAVED FARM FIELDS & CROP REGISTRY                 */}
        {/* ============================================================ */}
        <section id="field-registry" className="pt-10 border-t border-white/10">
          <FieldRegistry
            fields={farmFields}
            selectedLocation={selectedLocation}
            onSelectField={handleSelectMapLocation}
            onAskAboutField={(fName) => void handleAskAdvisor(`Can I plant ${fName} today?`, true)}
            onSaveField={handleSaveField}
          />
        </section>

        {/* ============================================================ */}
        {/* SECTION 5: ASTROPHYSICS & APPLETON-HARTREE PHYSICS EXPLORER  */}
        {/* ============================================================ */}
        <section id="physics-engine" className="pt-10 border-t border-white/10">
          <PhysicsEngineExplorer />
        </section>

        {/* ============================================================ */}
        {/* SECTION 6: LIVE NOAA SWPC TELEMETRY TERMINAL INSPECTOR       */}
        {/* ============================================================ */}
        <section id="noaa-feed" className="pt-10 border-t border-white/10">
          <NoaaTelemetryInspector
            currentKp={telemetryData?.kpIndex}
            stormLevel={telemetryData?.stormLevel}
          />
        </section>
      </main>

      {/* 5. Luxury Footer */}
      <Footer />
    </div>
  );
}

export default App;
