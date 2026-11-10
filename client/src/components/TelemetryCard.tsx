import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  Satellite,
  Compass,
  Activity,
  CheckCircle2,
  Zap,
  Mic,
  Sparkles,
  ArrowRight,
} from 'lucide-react';

export interface TelemetryData {
  field: string;
  latitude: number;
  longitude?: number;
  geomagneticLat?: number;
  kpIndex: number;
  stormLevel: string;
  tecUnits?: number;
  rtkStatus?: string;
  driftInches: number;
  safetyStatus: 'SAFE' | 'CAUTION' | 'CRITICAL';
  recommendation: string;
  scenarioName?: string;
}

interface TelemetryCardProps {
  data: TelemetryData | null;
  loading: boolean;
  decisionRevealed: boolean;
  activeScenario: 'live' | 'storm-g2' | 'storm-g4';
  onSelectScenario: (scenario: 'live' | 'storm-g2' | 'storm-g4') => void;
  onAskAlexa: (query: string) => void;
  fieldName?: string;
}

export const TelemetryCard: React.FC<TelemetryCardProps> = ({
  data,
  loading,
  decisionRevealed,
  activeScenario,
  onSelectScenario,
  onAskAlexa,
  fieldName,
}) => {
  return (
    <div className="glass-panel-elevated rounded-3xl overflow-hidden border border-slate-800 shadow-2xl flex flex-col transition-all duration-300 space-y-0">
      {/* Space Weather Testing Simulator Bar */}
      <div className="bg-slate-950/90 border-b border-slate-800/80 px-8 py-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-3.5">
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
            <Zap className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <span className="text-base font-bold text-white block">
              Space Weather Testing Simulator
            </span>
            <span className="text-sm text-slate-400 font-medium">
              Select solar storm scenario for Alexa to assess
            </span>
          </div>
        </div>

        {/* Big Reactive Scenario Pills */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => onSelectScenario('live')}
            className={`px-5 py-3 rounded-2xl text-sm font-bold transition-all duration-200 border cursor-pointer hover:scale-[1.03] active:scale-[0.98] ${
              activeScenario === 'live'
                ? 'bg-cyan-950 border-cyan-400 text-cyan-300 shadow-xl shadow-cyan-500/25 ring-2 ring-cyan-500/20'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:border-slate-500'
            }`}
          >
            🛰️ Live NOAA SWPC Feed (Calm)
          </button>
          <button
            onClick={() => onSelectScenario('storm-g2')}
            className={`px-5 py-3 rounded-2xl text-sm font-bold transition-all duration-200 border cursor-pointer hover:scale-[1.03] active:scale-[0.98] ${
              activeScenario === 'storm-g2'
                ? 'bg-amber-950 border-amber-400 text-amber-300 shadow-xl shadow-amber-500/25 ring-2 ring-amber-500/20'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:border-slate-500'
            }`}
          >
            ⚡ Simulate G2 Storm (Kp 5.5)
          </button>
          <button
            onClick={() => onSelectScenario('storm-g4')}
            className={`px-5 py-3 rounded-2xl text-sm font-bold transition-all duration-200 border cursor-pointer hover:scale-[1.03] active:scale-[0.98] ${
              activeScenario === 'storm-g4'
                ? 'bg-rose-950 border-rose-400 text-rose-300 shadow-xl shadow-rose-500/25 ring-2 ring-rose-500/20 animate-pulse'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:border-slate-500'
            }`}
          >
            🔴 Simulate G4 Solar Storm (Kp 7.8)
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="p-16 flex flex-col items-center justify-center min-h-[340px] animate-pulse space-y-4">
          <div className="flex items-center space-x-4 text-cyan-400">
            <Activity className="w-8 h-8 animate-spin" />
            <span className="font-extrabold text-xl text-white">
              Executing Appleton-Hartree Plasma Physics Engine...
            </span>
          </div>
          <p className="text-sm text-slate-400 max-w-lg text-center leading-relaxed">
            Querying NOAA SWPC magnetometers, computing localized auroral oval expansion, and resolving RTK carrier phase cycle slips...
          </p>
        </div>
      ) : !decisionRevealed ? (
        /* ============================================================ */
        /* STATE 1: NOT YET ASKED TO ALEXA                             */
        /* ============================================================ */
        <div className="p-12 sm:p-16 text-center flex flex-col items-center justify-center min-h-[340px] space-y-6">
          <div className="relative">
            <div className="w-20 h-20 rounded-3xl bg-cyan-950/90 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shadow-2xl shadow-cyan-500/20">
              <Sparkles className="w-10 h-10 stroke-[1.8]" />
            </div>
            <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-black shadow-lg">
              ?
            </div>
          </div>

          <div className="max-w-2xl space-y-3">
            <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Awaiting Farmer's Voice Consultation
            </h3>
            <p className="text-base text-slate-300 leading-relaxed font-normal">
              Planting viability and tractor RTK drift calculations are on standby. Consult Alexa to run the Appleton-Hartree ionospheric analysis for{' '}
              <span className="text-cyan-400 font-bold">
                {fieldName || 'the selected field'}
              </span>.
            </p>
          </div>

          {/* Big Reactive "Ask Alexa" CTA Button */}
          <div className="pt-2">
            <button
              onClick={() =>
                onAskAlexa(
                  fieldName
                    ? `Can I plant ${fieldName} today?`
                    : 'Can I plant my field today?'
                )
              }
              className="flex items-center space-x-4 bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 px-10 py-5 rounded-2xl text-lg font-black shadow-2xl shadow-cyan-500/40 hover:shadow-cyan-400/60 hover:scale-[1.04] active:scale-[0.98] transition-all cursor-pointer"
            >
              <Mic className="w-6 h-6 stroke-[2.5]" />
              <span>Ask Alexa: "Can I plant today?"</span>
              <ArrowRight className="w-6 h-6 stroke-[2.5]" />
            </button>
          </div>
        </div>
      ) : data ? (
        /* ============================================================ */
        /* STATE 2: ALEXA HAS EVALUATED (Full Decision Display)        */
        /* ============================================================ */
        <>
          {/* Main Decision Banner */}
          <div
            className={`px-8 py-8 flex flex-wrap items-center justify-between gap-6 transition-all duration-500 ${
              data.safetyStatus === 'SAFE'
                ? 'bg-gradient-to-r from-emerald-950/90 via-emerald-900/40 to-slate-950 border-b border-emerald-500/40'
                : data.safetyStatus === 'CAUTION'
                ? 'bg-gradient-to-r from-amber-950/90 via-amber-900/40 to-slate-950 border-b border-amber-500/40'
                : 'bg-gradient-to-r from-rose-950/90 via-rose-900/40 to-slate-950 border-b border-rose-500/40'
            }`}
          >
            <div className="flex items-center space-x-6">
              <div
                className={`p-5 rounded-3xl shadow-2xl ${
                  data.safetyStatus === 'SAFE'
                    ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/40'
                    : data.safetyStatus === 'CAUTION'
                    ? 'bg-amber-500 text-slate-950 shadow-amber-500/40'
                    : 'bg-rose-500 text-slate-950 shadow-rose-500/40 animate-bounce'
                }`}
              >
                {data.safetyStatus === 'SAFE' ? (
                  <ShieldCheck className="w-10 h-10 stroke-[2.5]" />
                ) : data.safetyStatus === 'CAUTION' ? (
                  <AlertTriangle className="w-10 h-10 stroke-[2.5]" />
                ) : (
                  <ShieldAlert className="w-10 h-10 stroke-[2.5]" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-bold uppercase tracking-wider text-slate-300">
                    Decision for: <b className="text-white font-extrabold">{data.field}</b>
                  </span>
                  <span className="text-xs font-mono font-bold text-cyan-300 bg-cyan-950 px-3 py-1 rounded-lg border border-cyan-800">
                    {data.latitude.toFixed(2)}° N
                  </span>
                  {data.geomagneticLat !== undefined && (
                    <span className="text-xs font-mono font-bold text-purple-300 bg-purple-950 px-3 py-1 rounded-lg border border-purple-800">
                      Geomag: {data.geomagneticLat.toFixed(1)}°
                    </span>
                  )}
                </div>
                <h2
                  className={`text-3xl sm:text-4xl font-black tracking-tight mt-2 ${
                    data.safetyStatus === 'SAFE'
                      ? 'text-emerald-400'
                      : data.safetyStatus === 'CAUTION'
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {data.safetyStatus === 'SAFE'
                    ? '✅ SAFE TO PLANT TODAY'
                    : data.safetyStatus === 'CAUTION'
                    ? '⚠️ CAUTION — ELEVATED GPS DRIFT'
                    : '⛔ CRITICAL — DO NOT PLANT! GPS DEGRADED'}
                </h2>
              </div>
            </div>

            {/* RTK Receiver Status Badge */}
            <div className="flex items-center space-x-3">
              <span
                className={`px-5 py-2.5 rounded-2xl text-sm font-mono font-bold tracking-wider border shadow-2xl flex items-center space-x-2.5 ${
                  data.rtkStatus === 'RTK_FIXED'
                    ? 'bg-emerald-950 border-emerald-500/60 text-emerald-300'
                    : data.rtkStatus?.includes('FLOAT')
                    ? 'bg-amber-950 border-amber-500/60 text-amber-300 animate-pulse'
                    : 'bg-rose-950 border-rose-500/60 text-rose-300 animate-pulse'
                }`}
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>{data.rtkStatus || 'RTK_FIXED'}</span>
              </span>
            </div>
          </div>

          {/* 4 Massive Telemetry Gauges */}
          <div className="p-8 sm:p-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Gauge 1: GPS Drift in Inches */}
            <div className="bg-slate-900/90 rounded-3xl p-6 border border-slate-800 flex flex-col justify-between shadow-xl space-y-4">
              <span className="text-sm font-bold text-slate-300 flex items-center justify-between">
                <span>Tractor RTK Drift</span>
                <Compass className="w-5 h-5 text-cyan-400" />
              </span>
              <div>
                <div className="flex items-baseline space-x-2">
                  <span
                    className={`text-5xl sm:text-6xl font-black tracking-tight ${
                      data.safetyStatus === 'SAFE'
                        ? 'text-emerald-400'
                        : data.safetyStatus === 'CAUTION'
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {data.driftInches}
                  </span>
                  <span className="text-lg text-slate-300 font-semibold">inches</span>
                </div>
                <span className="block text-xs text-slate-400 font-mono mt-1">
                  ({(data.driftInches * 2.54).toFixed(1)} cm furrow offset)
                </span>
              </div>
              <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-700 ${
                    data.safetyStatus === 'SAFE'
                      ? 'bg-emerald-400'
                      : data.safetyStatus === 'CAUTION'
                      ? 'bg-amber-400'
                      : 'bg-rose-400'
                  }`}
                  style={{ width: `${Math.min(100, (data.driftInches / 25) * 100)}%` }}
                />
              </div>
            </div>

            {/* Gauge 2: Ionospheric Scintillation (TECU) */}
            <div className="bg-slate-900/90 rounded-3xl p-6 border border-slate-800 flex flex-col justify-between shadow-xl space-y-4">
              <span className="text-sm font-bold text-slate-300 flex items-center justify-between">
                <span>Ionospheric TEC</span>
                <Activity className="w-5 h-5 text-purple-400" />
              </span>
              <div>
                <div className="flex items-baseline space-x-2">
                  <span className="text-5xl sm:text-6xl font-black text-purple-300 tracking-tight">
                    {data.tecUnits || '21.0'}
                  </span>
                  <span className="text-lg text-purple-400 font-semibold">TECU</span>
                </div>
                <span className="block text-xs text-slate-400 font-mono mt-1">
                  10¹⁶ electrons/m²
                </span>
              </div>
              <span className="text-xs text-slate-400 font-mono">
                Δρ = (40.3 · TEC) / f²
              </span>
            </div>

            {/* Gauge 3: NOAA Storm Scale */}
            <div className="bg-slate-900/90 rounded-3xl p-6 border border-slate-800 flex flex-col justify-between shadow-xl space-y-4">
              <span className="text-sm font-bold text-slate-300 flex items-center justify-between">
                <span>Storm Scale</span>
                <Satellite className="w-5 h-5 text-cyan-400" />
              </span>
              <div>
                <span className="text-3xl font-extrabold text-white block">
                  {data.stormLevel || 'G0 (None)'}
                </span>
                <span className="block text-xs text-slate-400 font-mono mt-1">
                  NOAA SWPC Scale
                </span>
              </div>
              <span className="text-xs text-cyan-400 font-semibold">
                {data.safetyStatus === 'SAFE'
                  ? 'Quiet Magnetosphere'
                  : data.safetyStatus === 'CAUTION'
                  ? 'Moderate Disturbance'
                  : 'Severe Space Storm'}
              </span>
            </div>

            {/* Gauge 4: Planetary Kp Index */}
            <div className="bg-slate-900/90 rounded-3xl p-6 border border-slate-800 flex flex-col justify-between shadow-xl space-y-4">
              <span className="text-sm font-bold text-slate-300 flex items-center justify-between">
                <span>Planetary Kp</span>
                <div
                  className={`w-3.5 h-3.5 rounded-full ${
                    data.kpIndex < 4
                      ? 'bg-cyan-400'
                      : data.kpIndex < 6
                      ? 'bg-amber-400'
                      : 'bg-rose-400 animate-ping'
                  }`}
                />
              </span>
              <div>
                <div className="flex items-baseline space-x-2">
                  <span className="text-5xl sm:text-6xl font-black text-cyan-400 tracking-tight">
                    {data.kpIndex}
                  </span>
                  <span className="text-lg text-slate-300 font-semibold">/ 9.0</span>
                </div>
                <span className="block text-xs text-slate-400 font-mono mt-1">
                  Bartels Planetary Index
                </span>
              </div>
              <span className="text-xs text-slate-400 font-mono">
                {data.kpIndex < 4
                  ? 'Solar Quiet'
                  : data.kpIndex < 6
                  ? 'G2 Solar Disturbance'
                  : 'G4 Extreme Storm'}
              </span>
            </div>
          </div>

          {/* Spoken Guidance Box */}
          <div className="px-8 sm:px-10 pb-10">
            <div className="p-6 rounded-3xl bg-slate-950/90 border border-slate-800 text-base text-slate-100 leading-relaxed font-medium shadow-inner">
              <span className="text-cyan-400 font-mono text-xs uppercase font-extrabold tracking-wider flex items-center mb-2.5">
                <Mic className="w-4 h-4 mr-2" /> Alexa Spoken Guidance:
              </span>
              "{data.recommendation}"
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
