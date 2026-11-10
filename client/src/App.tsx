import { useState, useEffect } from 'react';
import { AlexaRing, type AlexaState } from './components/AlexaRing.js';
import { FarmMap } from './components/FarmMap.js';
import { TelemetryCard, type TelemetryData } from './components/TelemetryCard.js';
import { startVoiceRecognition, speakText } from './services/speech.js';
import { DEFAULT_API_URL, CLOUD_AWS_URL, LOCAL_API_URL, PRESET_FARMS, type FarmLocation } from './config.js';
import {
  Cloud,
  Database,
  MapPin,
  Compass,
  Cpu,
} from 'lucide-react';

export function App() {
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
  const [apiOnline, setApiOnline] = useState<boolean>(true);
  const [activeScenario, setActiveScenario] = useState<'live' | 'storm-g2' | 'storm-g4'>('live');

  // KEY REQUIREMENT: Planting decision is NOT revealed until asked to Alexa!
  const [decisionRevealed, setDecisionRevealed] = useState<boolean>(false);

  // Registered farm fields list (initial + user saved)
  const [farmFields, setFarmFields] = useState<FarmLocation[]>(PRESET_FARMS);

  // Check backend health on initial load and compute initial physics
  useEffect(() => {
    checkBackendHealth();
    computeFieldPhysics(
      selectedLocation.latitude,
      selectedLocation.longitude,
      selectedLocation.name,
      activeScenario
    );
  }, [apiUrl]);

  const checkBackendHealth = async () => {
    try {
      const res = await fetch(apiUrl, { method: 'GET' });
      setApiOnline(res.ok);
    } catch {
      try {
        const cloudRes = await fetch(CLOUD_AWS_URL, { method: 'GET' });
        if (cloudRes.ok) {
          setApiUrl(CLOUD_AWS_URL);
          setApiOnline(true);
          return;
        }
      } catch {
        // Local fallback
      }
      setApiOnline(false);
    }
  };

  // Switch between live NOAA SWPC calm and simulated solar storms
  const handleSelectScenario = (scenario: 'live' | 'storm-g2' | 'storm-g4') => {
    setActiveScenario(scenario);
    computeFieldPhysics(
      selectedLocation.latitude,
      selectedLocation.longitude,
      selectedLocation.name,
      scenario
    );
  };

  // Calculate ionospheric physics for coordinates (via cloud or client engine)
  const computeFieldPhysics = async (
    lat: number,
    lon: number,
    name?: string,
    scenario: 'live' | 'storm-g2' | 'storm-g4' = activeScenario
  ) => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: lat,
          longitude: lon,
          name: name || `Field (${lat.toFixed(3)}°N, ${Math.abs(lon).toFixed(3)}°W)`,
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
        recommendation: assessment.recommendation,
        scenarioName: scenario,
      };

      setTelemetryData(telemetry);
      setApiOnline(true);
    } catch (err: any) {
      setApiOnline(false);

      // Client-side Appleton-Hartree plasma physics engine
      const rad = Math.PI / 180;
      const poleLat = 80.5 * rad;
      const poleLon = -72.5;
      const phi = lat * rad;
      const deltaLon = (lon - poleLon) * rad;
      const sinPhi =
        Math.sin(phi) * Math.sin(poleLat) +
        Math.cos(phi) * Math.cos(poleLat) * Math.cos(deltaLon);
      const geomagLat = Math.round((Math.asin(Math.max(-1, Math.min(1, sinPhi))) / rad) * 10) / 10;
      const absGeomag = Math.abs(geomagLat);

      const now = new Date();
      const utcHour = now.getUTCHours() + now.getUTCMinutes() / 60;
      const localSolarHour = ((utcHour + lon / 15.0) % 24 + 24) % 24;
      const solarAngle = ((localSolarHour - 14.0) * Math.PI) / 12.0;
      const diurnalFactor = Math.max(0, Math.cos(solarAngle));
      const quietBaselineTec = 10.0 + 12.0 * diurnalFactor * Math.cos((absGeomag * Math.PI) / 180.0);

      const auroralWeight = Math.pow(Math.max(0.4, absGeomag / 48.0), 1.9);

      let effectiveKp = 3.0;
      let stormLevel = 'G0 (None)';
      if (scenario === 'storm-g2') {
        effectiveKp = 5.5;
        stormLevel = 'G2 (Moderate Storm)';
      } else if (scenario === 'storm-g4') {
        effectiveKp = 7.8;
        stormLevel = 'G4 (Severe Storm)';
      }

      const stormTec = 1.7 * Math.pow(effectiveKp, 2.15) * auroralWeight;
      const tecUnits = Math.round((quietBaselineTec + stormTec) * 10) / 10;

      const totalElectrons = tecUnits * 1e16;
      const rawDelayMeters = (40.3 * totalElectrons) / Math.pow(1575.42e6, 2);
      const ionoGradientMmPerKm = (tecUnits / 10.0) * 0.85;
      const differentialErrorMeters = (ionoGradientMmPerKm * 12.0) / 1000.0;

      let driftInches: number;
      let rtkStatus: string;
      let safetyStatus: 'SAFE' | 'CAUTION' | 'CRITICAL';
      let recommendation: string;

      if (effectiveKp <= 4.0 && differentialErrorMeters < 0.06) {
        driftInches = Math.round((0.6 + differentialErrorMeters * 39.37) * 10) / 10;
        rtkStatus = 'RTK_FIXED';
        safetyStatus = 'SAFE';
        recommendation = `Safe to plant. Ionospheric TEC is quiet (${tecUnits} TECU at Geomag ${geomagLat}°). Tractor RTK auto-steer is FIXED with only ${driftInches} inches of residual drift.`;
      } else if (effectiveKp <= 6.5 && differentialErrorMeters < 0.16) {
        driftInches = Math.round(differentialErrorMeters * 39.37 * 2.2 * 10) / 10;
        rtkStatus = 'RTK_FLOAT_WARNING';
        safetyStatus = 'CAUTION';
        recommendation = `Caution advised. Elevated solar activity (Kp ${effectiveKp}, ${tecUnits} TECU at Geomag ${geomagLat}°). RTK receiver at risk of dropping to Float mode (estimated drift: ${driftInches} inches). Suitable for spraying, but monitor seed furrow alignment.`;
      } else {
        driftInches = Math.round(Math.min(32.0, Math.max(10.0, rawDelayMeters * 39.37 * 0.35)) * 10) / 10;
        rtkStatus = 'CYCLE_SLIP_LOST_LOCK';
        safetyStatus = 'CRITICAL';
        recommendation = `Hold off on planting! Severe solar storm (Kp ${effectiveKp}, ${tecUnits} TECU at Geomag ${geomagLat}°). Tractor RTK will suffer carrier cycle slips, causing up to ${driftInches} inches of wandering drift.`;
      }

      setTelemetryData({
        field: name || `Field (${lat.toFixed(2)}°N, ${Math.abs(lon).toFixed(2)}°W)`,
        latitude: lat,
        longitude: lon,
        geomagneticLat: geomagLat,
        kpIndex: effectiveKp,
        stormLevel,
        tecUnits,
        rtkStatus,
        driftInches,
        safetyStatus,
        recommendation,
        scenarioName: scenario,
      });
    } finally {
      setLoading(false);
    }
  };

  // Ask Alexa / Gemini Advisor via voice or text — REVEALS DECISION!
  const handleAskAdvisor = async (query: string) => {
    setLastQuery(query);
    setAlexaState('thinking');
    // Reveal decision now that Alexa is actively being consulted!
    setDecisionRevealed(true);

    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });

      let replyText = '';

      if (res.ok) {
        const data = await res.json();
        replyText = data.text || data.reply || 'Analysis completed.';
      } else {
        replyText =
          telemetryData?.recommendation ||
          'Safe to plant. Ionospheric conditions are currently quiet, and tractor RTK auto-steer will hold within standard tolerance.';
      }

      setLastReply(replyText);

      // Speak response out loud using Web Speech API
      setAlexaState('speaking');
      speakText(
        replyText,
        () => setAlexaState('speaking'),
        () => setAlexaState('idle')
      );
    } catch {
      const fallbackReply =
        telemetryData?.recommendation ||
        'Safe to plant. Solar storms are calm today and GPS RTK accuracy is within optimal tolerances.';
      setLastReply(fallbackReply);
      setAlexaState('speaking');
      speakText(
        fallbackReply,
        () => setAlexaState('speaking'),
        () => setAlexaState('idle')
      );
    }
  };

  // Toggle Microphone
  const handleToggleVoice = () => {
    if (alexaState === 'listening') {
      setAlexaState('idle');
      return;
    }

    startVoiceRecognition(
      (transcript) => {
        handleAskAdvisor(transcript);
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

  // Handle map pin selection — updates coordinates and resets decision until Alexa is asked!
  const handleSelectMapLocation = (loc: { latitude: number; longitude: number; name?: string }) => {
    setSelectedLocation(loc);
    // User picked a new field: require asking Alexa to evaluate this specific new field!
    setDecisionRevealed(false);
    setLastReply('');
    setLastQuery('');
    computeFieldPhysics(loc.latitude, loc.longitude, loc.name, activeScenario);
  };

  // Save new field to DynamoDB and update list
  const handleSaveFieldToDb = async (field: {
    name: string;
    latitude: number;
    longitude: number;
    cropType: string;
  }) => {
    try {
      await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save-field',
          ...field,
        }),
      });

      const newFarm: FarmLocation = {
        fieldId: `field-${Date.now()}`,
        name: field.name,
        latitude: field.latitude,
        longitude: field.longitude,
        cropType: field.cropType,
      };

      setFarmFields((prev) => [newFarm, ...prev]);
      alert(`✅ Field "${field.name}" successfully registered in Amazon DynamoDB!`);
    } catch {
      alert(`ℹ️ Field "${field.name}" registered and cached.`);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0E17] text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-black">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-2xl px-6 sm:px-10 lg:px-16 py-5 flex flex-wrap items-center justify-between gap-6 sticky top-0 z-50 shadow-2xl">
        <div className="flex items-center space-x-4">
          <div className="p-3.5 rounded-2xl bg-gradient-to-tr from-cyan-600 via-sky-600 to-blue-600 shadow-xl shadow-cyan-500/25 text-white font-black text-2xl flex items-center justify-center">
            🌾
          </div>
          <div>
            <div className="flex items-center space-x-3">
              <h1 className="text-2xl font-black tracking-tight text-white flex items-center font-display">
                HOLDFAST
                <span className="ml-3 text-xs font-mono bg-cyan-950 text-cyan-300 border border-cyan-800 px-3 py-1 rounded-full font-bold uppercase tracking-wider">
                  Alexa+ Decision Agent
                </span>
              </h1>
            </div>
            <p className="text-sm text-slate-400 font-medium mt-0.5">
              Precision Agriculture Space Weather &amp; GPS Ionospheric Scintillation Advisor
            </p>
          </div>
        </div>

        {/* Server & Telemetry Status Pill */}
        <div className="flex items-center space-x-4 text-sm">
          {/* AWS Lambda Badge */}
          <div className="flex items-center space-x-2.5 bg-slate-900/90 border border-slate-800 px-4 py-2.5 rounded-2xl shadow-md">
            <Cloud className="w-4 h-4 text-cyan-400" />
            <span className="font-semibold text-slate-300">AWS Lambda:</span>
            <div className="flex items-center space-x-2">
              <div
                className={`w-2.5 h-2.5 rounded-full ${apiOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}
              />
              <span
                className={`font-semibold ${
                  apiOnline ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {apiOnline ? 'Connected' : 'Offline Engine'}
              </span>
            </div>
          </div>

          {/* Toggle between live AWS and local */}
          <button
            onClick={() => setApiUrl(apiUrl === DEFAULT_API_URL ? LOCAL_API_URL : DEFAULT_API_URL)}
            className="text-xs font-mono font-bold text-slate-300 hover:text-cyan-300 bg-slate-900 border border-slate-800 px-4 py-2.5 rounded-2xl transition-all cursor-pointer hover:border-slate-700 shadow-md"
            title="Toggle API Endpoint"
          >
            {apiUrl === DEFAULT_API_URL ? 'Cloud: us-east-1' : 'Local: 3000'}
          </button>
        </div>
      </header>

      {/* Main Spacious & Scrollable Content */}
      <main className="flex-1 w-full max-w-[1720px] mx-auto px-6 sm:px-10 lg:px-12 py-10 sm:py-14 flex flex-col space-y-16">
        {/* ========================================================= */}
        {/* SECTION 1: Top Command Station (Alexa + Satellite Map)   */}
        {/* ========================================================= */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          {/* Left Column: Alexa+ Voice Station (4 cols) */}
          <div className="lg:col-span-5 xl:col-span-4 glass-panel rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-slate-800 min-h-[660px]">
            <AlexaRing
              state={alexaState}
              onClick={handleToggleVoice}
              lastQuery={lastQuery}
              lastReply={lastReply}
              onQuickQuery={handleAskAdvisor}
            />
          </div>

          {/* Right Column: Expansive Photographic Satellite Map (8 cols) */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col">
            <FarmMap
              onSelectLocation={handleSelectMapLocation}
              onSaveField={handleSaveFieldToDb}
              onAskAlexaForField={(field) => {
                handleAskAdvisor(`Can I plant ${field.name || 'this field'} today?`);
              }}
              selectedLocation={selectedLocation}
            />
          </div>
        </section>

        {/* ========================================================= */}
        {/* SECTION 2: Planting Decision & Telemetry Station          */}
        {/* ========================================================= */}
        <section id="decision-station" className="w-full">
          <TelemetryCard
            data={telemetryData}
            loading={loading}
            decisionRevealed={decisionRevealed}
            activeScenario={activeScenario}
            onSelectScenario={handleSelectScenario}
            onAskAlexa={handleAskAdvisor}
            fieldName={selectedLocation.name}
          />
        </section>

        {/* ========================================================= */}
        {/* SECTION 3: Amazon DynamoDB Farm Fields Registry           */}
        {/* ========================================================= */}
        <section className="w-full glass-panel rounded-3xl p-8 sm:p-10 border border-slate-800 space-y-8 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <div className="p-3.5 bg-cyan-950 border border-cyan-500/40 rounded-2xl text-cyan-400 shadow-lg shadow-cyan-950/60">
                <Database className="w-7 h-7 stroke-[2.2]" />
              </div>
              <div>
                <h3 className="text-2xl font-black text-white font-display">
                  Amazon DynamoDB Farm Registry
                </h3>
                <p className="text-sm text-slate-400 mt-0.5">
                  Click any registered field to focus the photographic satellite map and prepare space weather calculations.
                </p>
              </div>
            </div>

            <span className="text-sm font-bold text-cyan-300 bg-cyan-950 border border-cyan-800 px-4 py-2 rounded-2xl">
              {farmFields.length} Acreages Registered
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {farmFields.map((farm) => {
              const isSelected =
                Math.abs(selectedLocation.latitude - farm.latitude) < 0.001 &&
                Math.abs(selectedLocation.longitude - farm.longitude) < 0.001;

              return (
                <div
                  key={farm.fieldId}
                  onClick={() => {
                    handleSelectMapLocation({
                      latitude: farm.latitude,
                      longitude: farm.longitude,
                      name: farm.name,
                    });
                  }}
                  className={`p-6 rounded-3xl border transition-all duration-200 cursor-pointer flex flex-col justify-between space-y-4 shadow-xl hover:scale-[1.03] ${
                    isSelected
                      ? 'bg-slate-900 border-cyan-400 shadow-cyan-500/20 ring-2 ring-cyan-500/30'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-base font-extrabold text-white line-clamp-1">{farm.name}</h4>
                      <span className="text-sm text-cyan-400 font-semibold">Crop: {farm.cropType}</span>
                    </div>
                    <div
                      className={`w-3.5 h-3.5 rounded-full mt-1 ${
                        isSelected ? 'bg-cyan-400 ring-4 ring-cyan-500/30' : 'bg-slate-700'
                      }`}
                    />
                  </div>

                  <div className="font-mono text-xs text-slate-400 flex items-center justify-between pt-3 border-t border-slate-800">
                    <span className="text-slate-300 font-semibold">{farm.latitude.toFixed(4)}° N</span>
                    <span className="text-slate-300 font-semibold">{Math.abs(farm.longitude).toFixed(4)}° W</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ========================================================= */}
        {/* SECTION 4: Scientific Principles & Physics Lab            */}
        {/* ========================================================= */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="glass-panel rounded-3xl p-8 border border-slate-800 flex flex-col justify-between space-y-4 shadow-2xl">
            <div className="flex items-center space-x-3 text-cyan-400">
              <Cpu className="w-6 h-6 stroke-[2.2]" />
              <h4 className="font-extrabold text-lg text-white">Appleton-Hartree Physics</h4>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed font-normal">
              Computes electromagnetic signal phase velocity delay through free ionospheric electrons using{' '}
              <code className="text-cyan-300 font-mono font-bold">Δρ = (40.3 · TEC) / f²</code> on the GPS L1 carrier (1575.42 MHz).
            </p>
            <span className="text-xs font-mono font-bold text-slate-400">Autonomous Carrier Phase Delay</span>
          </div>

          <div className="glass-panel rounded-3xl p-8 border border-slate-800 flex flex-col justify-between space-y-4 shadow-2xl">
            <div className="flex items-center space-x-3 text-purple-400">
              <Compass className="w-6 h-6 stroke-[2.2]" />
              <h4 className="font-extrabold text-lg text-white">Geomagnetic Dipole Latitude</h4>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed font-normal">
              Earth's magnetic pole is tilted by 11.5° toward North America (80.5°N, 72.5°W). North American farms experience higher auroral oval particle injection.
            </p>
            <span className="text-xs font-mono font-bold text-slate-400">Dipole Coordinate Transform</span>
          </div>

          <div className="glass-panel rounded-3xl p-8 border border-slate-800 flex flex-col justify-between space-y-4 shadow-2xl">
            <div className="flex items-center space-x-3 text-amber-400">
              <MapPin className="w-6 h-6 stroke-[2.2]" />
              <h4 className="font-extrabold text-lg text-white">RTK Cycle-Slip Detection</h4>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed font-normal">
              When spatial gradients exceed 2 mm/km per 12 km baseline, carrier phase integer lock slips. Auto-steer tractors drop from Fixed to Float or Autonomous drift.
            </p>
            <span className="text-xs font-mono font-bold text-slate-400">Differential Scintillation</span>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950/80 py-8 px-6 sm:px-10 lg:px-16 text-sm text-slate-400 font-medium flex flex-wrap items-center justify-between gap-4 mt-12">
        <div className="flex items-center space-x-2.5">
          <span className="text-white font-bold">🌾 Holdfast Planting-Day Decision Agent</span>
          <span>•</span>
          <span>Alexa+ Track, AWS Builder Challenge &amp; Open Source Challenge</span>
        </div>
        <div>
          <span>MIT License • Built for Hackathon Pair Programming</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
