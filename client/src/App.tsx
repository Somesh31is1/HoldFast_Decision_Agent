import { useState, useEffect, useCallback } from 'react';
import { OpeningSplash } from './components/OpeningSplash.js';
import { AlexaRing, type AlexaState } from './components/AlexaRing.js';
import { FarmMap } from './components/FarmMap.js';
import { TelemetryCard, type TelemetryData } from './components/TelemetryCard.js';
import { startVoiceRecognition, speakText } from './services/speech.js';
import { DEFAULT_API_URL, CLOUD_AWS_URL, PRESET_FARMS, type FarmLocation } from './config.js';
import {
  Sprout,
  MapPin,
  Bookmark,
  Mic,
  Sun,
  CloudLightning,
  AlertOctagon,
  Check,
  X,
} from 'lucide-react';

// Builds a natural, friendly spoken sentence for a farmer
function buildFriendlyAdvice(
  fieldName: string,
  driftInches: number,
  safetyStatus: 'SAFE' | 'CAUTION' | 'CRITICAL'
): string {
  if (safetyStatus === 'SAFE') {
    return `Safe to plant ${fieldName}. Today's sky is calm and tractor GPS steering is locked in with only ${driftInches} inches of drift.`;
  }
  if (safetyStatus === 'CAUTION') {
    return `Caution advised for ${fieldName}. A moderate solar storm is causing around ${driftInches} inches of steering drift, so keep an eye on narrow seed rows.`;
  }
  return `Hold off on planting ${fieldName} right now. A severe solar storm is disrupting GPS signals and causing up to ${driftInches} inches of steering drift.`;
}

// Pure async assessment computation (calls cloud API with automatic offline estimator fallback)
async function fetchOrEstimateFieldSafety(
  apiUrl: string,
  lat: number,
  lon: number,
  name?: string,
  scenario: 'live' | 'storm-g2' | 'storm-g4' = 'live'
): Promise<{ telemetry: TelemetryData; online: boolean }> {
  const displayFieldName =
    name || `Pinned Field (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`;

  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        latitude: lat,
        longitude: lon,
        name: displayFieldName,
        scenario,
        simulatedKp: scenario === 'storm-g2' ? 5.5 : scenario === 'storm-g4' ? 7.8 : undefined,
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
      recommendation: buildFriendlyAdvice(
        assessment.fieldName,
        assessment.driftInches,
        assessment.safetyStatus
      ),
      scenarioName: scenario,
    };

    return { telemetry, online: true };
  } catch {
    // Smooth local geomagnetic & diurnal drift model when offline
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

    let effectiveKp = 3.0;
    let stormLevel = 'Quiet Sky';
    if (scenario === 'storm-g2') {
      effectiveKp = 5.5;
      stormLevel = 'Moderate Storm';
    } else if (scenario === 'storm-g4') {
      effectiveKp = 7.8;
      stormLevel = 'Severe Storm';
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
      recommendation: buildFriendlyAdvice(displayFieldName, driftInches, safetyStatus),
      scenarioName: scenario,
    };

    return { telemetry, online: false };
  }
}

export function App() {
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [alexaState, setAlexaState] = useState<AlexaState>('idle');
  const [lastQuery, setLastQuery] = useState<string>('');
  const [lastReply, setLastReply] = useState<string>('');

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
  const [activeScenario, setActiveScenario] = useState<'live' | 'storm-g2' | 'storm-g4'>('live');

  // Planting safety verdict stays tucked away until the farmer asks Alexa
  const [decisionRevealed, setDecisionRevealed] = useState<boolean>(false);

  // Saved fields list
  const [farmFields, setFarmFields] = useState<FarmLocation[]>(PRESET_FARMS);

  // Save Field Modal State
  const [saveModalOpen, setSaveModalOpen] = useState<boolean>(false);
  const [newFieldName, setNewFieldName] = useState<string>('');
  const [newFieldCrop, setNewFieldCrop] = useState<string>('Corn');
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const computeFieldSafety = useCallback(
    async (
      lat: number,
      lon: number,
      name?: string,
      scenario: 'live' | 'storm-g2' | 'storm-g4' = 'live'
    ): Promise<TelemetryData> => {
      setLoading(true);
      try {
        const { telemetry, online } = await fetchOrEstimateFieldSafety(
          apiUrl,
          lat,
          lon,
          name,
          scenario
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

  // Initial startup connectivity & field precomputation
  useEffect(() => {
    let active = true;

    async function startupSync() {
      let resolvedEndpoint = apiUrl;
      let isOnline = false;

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
          isOnline = false;
        }
      }

      const { telemetry, online } = await fetchOrEstimateFieldSafety(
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

    void startupSync();

    return () => {
      active = false;
    };
  }, [apiUrl]);

  // Switch between Live Sky, Moderate Storm, or Severe Storm
  const handleSelectScenario = async (scenario: 'live' | 'storm-g2' | 'storm-g4') => {
    setActiveScenario(scenario);
    const updated = await computeFieldSafety(
      selectedLocation.latitude,
      selectedLocation.longitude,
      selectedLocation.name,
      scenario
    );

    if (decisionRevealed && updated) {
      const spoken = buildFriendlyAdvice(
        updated.field,
        updated.driftInches,
        updated.safetyStatus
      );
      setLastReply(spoken);
    }
  };

  // Ask Alexa via voice, quick prompt, or Field button — reveals the planting guidance!
  const handleAskAdvisor = async (query: string, scrollToReport = false) => {
    setLastQuery(query);
    setAlexaState('thinking');
    setDecisionRevealed(true);

    if (scrollToReport) {
      document.getElementById('planting-report')?.scrollIntoView({ behavior: 'smooth' });
    }

    // Ensure latest field calculations are ready
    const currentData =
      telemetryData ||
      (await computeFieldSafety(
        selectedLocation.latitude,
        selectedLocation.longitude,
        selectedLocation.name,
        activeScenario
      ));

    let replyText = buildFriendlyAdvice(
      currentData.field,
      currentData.driftInches,
      currentData.safetyStatus
    );

    // Query live AI assistant when in live mode so real queries reach the server
    if (activeScenario === 'live') {
      try {
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: `${query} (Field location: ${selectedLocation.name || 'Selected field'}, Latitude ${selectedLocation.latitude.toFixed(3)}, Longitude ${selectedLocation.longitude.toFixed(3)})`,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data.text && !data.text.includes('TECU') && !data.text.includes('Appleton')) {
            replyText = data.text;
          }
        }
      } catch {
        // Keep clean farmer-friendly reply if request fails
      }
    }

    setLastReply(replyText);
    setAlexaState('speaking');
    speakText(
      replyText,
      () => setAlexaState('speaking'),
      () => setAlexaState('idle')
    );
  };

  // Microphone toggle
  const handleToggleVoice = () => {
    if (alexaState === 'listening') {
      setAlexaState('idle');
      return;
    }

    startVoiceRecognition(
      (transcript) => {
        handleAskAdvisor(transcript, true);
      },
      (listening) => {
        setAlexaState(listening ? 'listening' : 'idle');
      },
      (errorMsg) => {
        alert(errorMsg);
        setAlexaState('idle');
      }
    );
  };

  // Selecting a new map pin keeps decision tucked away until Alexa is asked
  const handleSelectMapLocation = (loc: {
    latitude: number;
    longitude: number;
    name?: string;
  }) => {
    setSelectedLocation(loc);
    setDecisionRevealed(false);
    setLastReply('');
    setLastQuery('');
    computeFieldSafety(loc.latitude, loc.longitude, loc.name, activeScenario);
  };

  // Save Field Submission
  const handleSaveFieldSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldName.trim()) return;

    const cleanName = newFieldName.trim();
    const newFarm: FarmLocation = {
      fieldId: `field-${Date.now()}`,
      name: cleanName,
      latitude: selectedLocation.latitude,
      longitude: selectedLocation.longitude,
      cropType: newFieldCrop,
    };

    try {
      await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save-field',
          name: cleanName,
          latitude: selectedLocation.latitude,
          longitude: selectedLocation.longitude,
          cropType: newFieldCrop,
        }),
      });
    } catch {
      // Stored seamlessly in local field list
    }

    setFarmFields((prev) => [newFarm, ...prev]);
    setSelectedLocation((prev) => ({ ...prev, name: cleanName }));
    setSaveModalOpen(false);
    setNewFieldName('');
    setSavedToast(`"${cleanName}" has been added to your Saved Fields below.`);
    setTimeout(() => setSavedToast(null), 4500);
  };

  return (
    <div className="min-h-screen bg-[#0B0C0B] text-stone-100 flex flex-col font-sans">
      {/* Opening Splash Screen */}
      {showSplash && <OpeningSplash onComplete={() => setShowSplash(false)} />}

      {/* Clean Minimal Navigation Header */}
      <header className="sticky top-0 z-50 border-b border-white/8 bg-[#0B0C0B]/85 backdrop-blur-2xl px-6 sm:px-10 lg:px-16 py-4">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4">
          {/* Brand Logo */}
          <a href="#top" className="flex items-center gap-3.5 group">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-950/70 transition-transform duration-300 group-hover:scale-105">
              <Sprout className="w-5 h-5 text-stone-950 stroke-[2.3]" />
            </div>
            <div>
              <span className="font-display text-xl font-bold tracking-tight text-stone-50 block leading-none">
                Holdfast
              </span>
              <span className="text-xs text-stone-400 font-medium mt-1 block">
                Smart Planting &amp; GPS Guide
              </span>
            </div>
          </a>

          {/* Smooth Scroll Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-stone-300">
            <a href="#top" className="hover:text-emerald-400 transition-colors">
              Voice &amp; Map
            </a>
            <a href="#planting-report" className="hover:text-emerald-400 transition-colors">
              Planting Report
            </a>
            <a href="#storm-simulator" className="hover:text-emerald-400 transition-colors">
              Storm Test
            </a>
            <a href="#saved-fields" className="hover:text-emerald-400 transition-colors">
              Saved Fields
            </a>
          </nav>

          {/* Simple Human Connection Pill */}
          <div className="flex items-center gap-2.5 bg-stone-900/90 border border-white/10 px-4 py-2 rounded-full text-xs font-medium text-stone-300">
            <span
              className={`w-2 h-2 rounded-full ${
                liveConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            <span>{liveConnected ? 'Live Satellites Active' : 'Offline Mode'}</span>
          </div>
        </div>
      </header>

      {/* Main Generously Spaced Scrollable Container (3-4 Screen Heights) */}
      <main
        id="top"
        className={`flex-1 w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 transition-opacity duration-700 ${
          showSplash ? 'opacity-0' : 'opacity-100 animate-page-reveal'
        }`}
      >
        {/* ============================================================ */}
        {/* SCREEN 1: MAIN WORKSPACE (LEFT: ALEXA MIC | RIGHT: MAP)      */}
        {/* ============================================================ */}
        <section className="pt-10 sm:pt-14 pb-24 space-y-10 min-h-[88vh] flex flex-col justify-center">
          {/* Clean Intro Heading */}
          <div className="space-y-2 max-w-2xl">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-stone-50 tracking-tight">
              Check your field before you plant.
            </h1>
            <p className="text-base text-stone-400 leading-relaxed">
              Tap your field on the satellite map, then ask Alexa if tractor GPS steering will hold straight lines today.
            </p>
          </div>

          {/* 50 / 50 Split: Left Alexa Microphone | Right Satellite Map */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* LEFT HALF: Alexa Microphone Console */}
            <div className="lg:col-span-6">
              <AlexaRing
                state={alexaState}
                onClick={handleToggleVoice}
                lastQuery={lastQuery}
                lastReply={lastReply}
                onQuickQuery={(q) => handleAskAdvisor(q, true)}
                fieldName={selectedLocation.name}
              />
            </div>

            {/* RIGHT HALF: Real Satellite Field Map */}
            <div className="lg:col-span-6">
              <FarmMap
                onSelectLocation={handleSelectMapLocation}
                selectedLocation={selectedLocation}
              />
            </div>
          </div>

          {/* Spacious Field Selection Strip & Big Smooth Action Buttons */}
          <div className="surface-card rounded-[2rem] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="p-3.5 rounded-2xl bg-emerald-950/90 border border-emerald-500/30 text-emerald-400 shrink-0">
                <MapPin className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-stone-50">
                  {selectedLocation.name || 'Selected Field'}
                </h3>
                <p className="text-xs sm:text-sm font-mono text-stone-400 mt-0.5">
                  {selectedLocation.latitude.toFixed(4)}° Latitude,{' '}
                  {selectedLocation.longitude.toFixed(4)}° Longitude
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setSaveModalOpen(true)}
                className="inline-flex items-center gap-2.5 bg-stone-800/90 hover:bg-stone-700 text-stone-100 border border-white/10 hover:border-emerald-400/50 px-6 py-3.5 rounded-2xl text-sm font-semibold shadow-lg transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
              >
                <Bookmark className="w-4 h-4 text-amber-400" />
                <span>Save This Field</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleAskAdvisor(
                    `Can I plant ${selectedLocation.name || 'this field'} today?`,
                    true
                  )
                }
                className="inline-flex items-center gap-2.5 bg-gradient-to-r from-emerald-400 via-emerald-500 to-lime-400 hover:from-emerald-300 hover:to-lime-300 text-stone-950 px-7 py-3.5 rounded-2xl text-sm font-bold shadow-xl shadow-emerald-500/20 transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <Mic className="w-4 h-4 stroke-[2.4]" />
                <span>Ask Alexa About This Field</span>
              </button>
            </div>
          </div>

          {savedToast && (
            <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-300 bg-emerald-950/80 border border-emerald-500/30 px-5 py-3.5 rounded-2xl w-fit animate-page-reveal">
              <Check className="w-4 h-4 text-emerald-400" />
              <span>{savedToast}</span>
            </div>
          )}
        </section>

        {/* ============================================================ */}
        {/* SCREEN 2: TODAY'S PLANTING GUIDANCE (REVEALED WHEN ASKED)    */}
        {/* ============================================================ */}
        <section
          id="planting-report"
          className="border-t border-white/8 py-28 sm:py-36 space-y-12"
        >
          <div className="space-y-3 max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400 block">
              Step 2 &bull; Planting Guidance
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-stone-50 tracking-tight">
              Today&apos;s Planting Safety Report
            </h2>
            <p className="text-base text-stone-400 leading-relaxed">
              Clear guidance on tractor steering drift and satellite lock for your selected location.
            </p>
          </div>

          <TelemetryCard
            data={telemetryData}
            loading={loading}
            decisionRevealed={decisionRevealed}
            onAskAlexa={(q) => handleAskAdvisor(q, false)}
            fieldName={selectedLocation.name}
          />
        </section>

        {/* ============================================================ */}
        {/* SCREEN 3: SOLAR STORM PRACTICE SIMULATOR                     */}
        {/* ============================================================ */}
        <section
          id="storm-simulator"
          className="border-t border-white/8 py-28 sm:py-36 space-y-12"
        >
          <div className="space-y-3 max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-widest text-amber-400 block">
              Step 3 &bull; Weather Practice
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-stone-50 tracking-tight">
              Test How Solar Storms Affect GPS
            </h2>
            <p className="text-base text-stone-400 leading-relaxed">
              Most days have calm skies. Pick a storm scenario below to preview how tractor auto-steer alerts look and sound during severe solar weather.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Scenario 1: Today's Live Sky */}
            <button
              type="button"
              onClick={() => handleSelectScenario('live')}
              className={`text-left rounded-[2rem] p-8 sm:p-10 border transition-all duration-300 flex flex-col justify-between space-y-6 hover:-translate-y-1 cursor-pointer ${
                activeScenario === 'live'
                  ? 'bg-emerald-950/50 border-emerald-400/70 shadow-2xl shadow-emerald-950/50'
                  : 'surface-card hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="p-3.5 rounded-2xl bg-emerald-500/15 text-emerald-400">
                  <Sun className="w-7 h-7" />
                </div>
                {activeScenario === 'live' && (
                  <span className="text-xs font-bold text-emerald-300 bg-emerald-950 px-3.5 py-1 rounded-full border border-emerald-500/40">
                    Active
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-xl font-bold text-stone-50">
                  Today&apos;s Live Sky
                </h3>
                <p className="text-sm text-stone-400 leading-relaxed">
                  Uses real-time satellite weather readings for today so you see genuine planting conditions.
                </p>
              </div>
            </button>

            {/* Scenario 2: Moderate Solar Storm */}
            <button
              type="button"
              onClick={() => handleSelectScenario('storm-g2')}
              className={`text-left rounded-[2rem] p-8 sm:p-10 border transition-all duration-300 flex flex-col justify-between space-y-6 hover:-translate-y-1 cursor-pointer ${
                activeScenario === 'storm-g2'
                  ? 'bg-amber-950/50 border-amber-400/70 shadow-2xl shadow-amber-950/50'
                  : 'surface-card hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="p-3.5 rounded-2xl bg-amber-500/15 text-amber-400">
                  <CloudLightning className="w-7 h-7" />
                </div>
                {activeScenario === 'storm-g2' && (
                  <span className="text-xs font-bold text-amber-300 bg-amber-950 px-3.5 py-1 rounded-full border border-amber-500/40">
                    Active
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-xl font-bold text-stone-50">
                  Moderate Solar Storm
                </h3>
                <p className="text-sm text-stone-400 leading-relaxed">
                  Simulates moderate solar interference where GPS precision may wander and require caution.
                </p>
              </div>
            </button>

            {/* Scenario 3: Severe Solar Storm */}
            <button
              type="button"
              onClick={() => handleSelectScenario('storm-g4')}
              className={`text-left rounded-[2rem] p-8 sm:p-10 border transition-all duration-300 flex flex-col justify-between space-y-6 hover:-translate-y-1 cursor-pointer ${
                activeScenario === 'storm-g4'
                  ? 'bg-rose-950/50 border-rose-400/70 shadow-2xl shadow-rose-950/50'
                  : 'surface-card hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="p-3.5 rounded-2xl bg-rose-500/15 text-rose-400">
                  <AlertOctagon className="w-7 h-7" />
                </div>
                {activeScenario === 'storm-g4' && (
                  <span className="text-xs font-bold text-rose-300 bg-rose-950 px-3.5 py-1 rounded-full border border-rose-500/40">
                    Active
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-xl font-bold text-stone-50">
                  Severe Solar Storm
                </h3>
                <p className="text-sm text-stone-400 leading-relaxed">
                  Simulates strong solar gusts that knock tractor GPS off-row and trigger a stop-planting alert.
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* ============================================================ */}
        {/* SCREEN 4: YOUR SAVED FARM FIELDS                             */}
        {/* ============================================================ */}
        <section
          id="saved-fields"
          className="border-t border-white/8 py-28 sm:py-36 space-y-12"
        >
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400 block">
                Step 4 &bull; Quick Access
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-stone-50 tracking-tight">
                Your Saved Farm Fields
              </h2>
              <p className="text-base text-stone-400 leading-relaxed">
                Click any saved field to center the satellite map on that farm immediately.
              </p>
            </div>

            <span className="text-sm font-semibold text-stone-200 bg-stone-900 border border-white/10 px-5 py-2.5 rounded-full">
              {farmFields.length} Saved Fields
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {farmFields.map((farm) => {
              const isSelected =
                Math.abs(selectedLocation.latitude - farm.latitude) < 0.001 &&
                Math.abs(selectedLocation.longitude - farm.longitude) < 0.001;

              return (
                <button
                  type="button"
                  key={farm.fieldId}
                  onClick={() => {
                    handleSelectMapLocation({
                      latitude: farm.latitude,
                      longitude: farm.longitude,
                      name: farm.name,
                    });
                    document.getElementById('top')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`text-left rounded-[2rem] p-8 border transition-all duration-300 flex flex-col justify-between space-y-6 hover:-translate-y-1 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-950/45 border-emerald-400/70 shadow-2xl shadow-emerald-950/40'
                      : 'surface-card hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="font-display text-xl font-bold text-stone-50">
                        {farm.name}
                      </h3>
                      <span className="inline-block text-xs font-semibold text-amber-300 bg-amber-950/60 border border-amber-500/25 px-3 py-1 rounded-full">
                        {farm.cropType}
                      </span>
                    </div>

                    <div
                      className={`w-3.5 h-3.5 rounded-full mt-1.5 shrink-0 ${
                        isSelected
                          ? 'bg-emerald-400 ring-4 ring-emerald-500/25'
                          : 'bg-stone-700'
                      }`}
                    />
                  </div>

                  <div className="pt-4 border-t border-white/8 flex items-center justify-between text-xs font-mono text-stone-400">
                    <span>{farm.latitude.toFixed(3)}° Lat</span>
                    <span>{farm.longitude.toFixed(3)}° Lon</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {/* Save Field Clean Modal */}
      {saveModalOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveFieldSubmit}
            className="surface-card-elevated rounded-[2rem] p-8 sm:p-10 max-w-md w-full space-y-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="p-3 rounded-2xl bg-emerald-950 border border-emerald-500/30 text-emerald-400">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-stone-50">
                    Save Farm Field
                  </h3>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Give this pin a name so you can check it anytime.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="text-stone-400 hover:text-stone-200 p-1 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-stone-200 mb-2">
                  Field Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. West Corn Plot"
                  value={newFieldName}
                  onChange={(e) => setNewFieldName(e.target.value)}
                  className="w-full bg-[#0E100E] border border-white/15 rounded-2xl px-4 py-3 text-sm text-stone-100 placeholder-stone-500 focus:outline-none focus:border-emerald-400 transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-stone-200 mb-2">
                  Crop Being Planted
                </label>
                <select
                  value={newFieldCrop}
                  onChange={(e) => setNewFieldCrop(e.target.value)}
                  className="w-full bg-[#0E100E] border border-white/15 rounded-2xl px-4 py-3 text-sm text-stone-100 focus:outline-none focus:border-emerald-400 transition-colors"
                >
                  <option value="Corn">Corn</option>
                  <option value="Soybeans">Soybeans</option>
                  <option value="Wheat">Spring Wheat</option>
                  <option value="Cotton">Cotton</option>
                  <option value="Sugar Beets">Sugar Beets</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="px-5 py-3 text-sm font-semibold text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-gradient-to-r from-emerald-400 to-lime-400 hover:from-emerald-300 hover:to-lime-300 text-stone-950 font-bold px-7 py-3 rounded-2xl text-sm shadow-lg shadow-emerald-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                Save Field
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Minimal Warm Footer */}
      <footer className="border-t border-white/8 py-12 px-6 sm:px-10 lg:px-16 text-sm text-stone-400">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Sprout className="w-4 h-4 text-emerald-400" />
            <span className="font-display font-bold text-stone-200">Holdfast</span>
            <span>&mdash; Smart Planting &amp; Tractor GPS Guidance</span>
          </div>
          <span>MIT License</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
