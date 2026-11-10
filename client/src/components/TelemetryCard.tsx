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
    <div className="glass-panel rounded-3xl overflow-hidden border border-slate-800 shadow-2xl flex flex-col transition-all duration-300">
      {/* Space Weather Testing Bar */}
      <div className="bg-slate-950/80 border-b border-slate-800/80 px-6 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
            <Zap className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <span className="text-sm font-bold text-white block">
              Space Weather Testing Lab
            </span>
            <span className="text-xs text-slate-400">
              Select solar storm scenario for Alexa to evaluate
            </span>
          </div>
        </div>

        {/* Clean Scenario Switcher Pills */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onSelectScenario('live')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 border cursor-pointer hover:scale-[1.02] active:scale-[0.98] ${
              activeScenario === 'live'
                ? 'bg-cyan-950 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/20'
                : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:text-white hover:border-slate-600'
            }`}
          >
            🛰️ Live NOAA Feed (Calm)
          </button>
          <button
            onClick={() => onSelectScenario('storm-g2')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 border cursor-pointer hover:scale-[1.02] active:scale-[0.98] ${
              activeScenario === 'storm-g2'
                ? 'bg-amber-950 border-amber-400 text-amber-300 shadow-md shadow-amber-500/20'
                : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:text-white hover:border-slate-600'
            }`}
          >
            ⚡ Simulate G2 Storm (Kp 5.5)
          </button>
          <button
            onClick={() => onSelectScenario('storm-g4')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 border cursor-pointer hover:scale-[1.02] active:scale-[0.98] ${
              activeScenario === 'storm-g4'
                ? 'bg-rose-950 border-rose-400 text-rose-300 shadow-md shadow-rose-500/20 animate-pulse'
                : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:text-white hover:border-slate-600'
            }`}
          >
            🔴 Simulate G4 Solar Storm (Kp 7.8)
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="p-12 flex flex-col items-center justify-center min-h-[240px] animate-pulse space-y-3">
          <div className="flex items-center space-x-3 text-cyan-400">
            <Activity className="w-5 h-5 animate-spin" />
            <span className="font-bold text-base text-white">
              Executing Appleton-Hartree Ionospheric Calculations...
            </span>
          </div>
          <p className="text-xs text-slate-400 max-w-md text-center">
            Querying NOAA magnetometers, computing auroral oval expansion, and evaluating RTK carrier cycle slips...
          </p>
        </div>
      ) : !decisionRevealed ? (
        /* ============================================================ */
        /* STATE 1: NOT YET ASKED TO ALEXA                             */
        /* ============================================================ */
        <div className="p-10 sm:p-14 text-center flex flex-col items-center justify-center min-h-[260px] space-y-5">
          <div className="relative">
            <div className="w-14 h-14 rounded-2xl bg-cyan-950/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-xl shadow-cyan-500/15">
              <Sparkles className="w-7 h-7 stroke-[1.8]" />
            </div>
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-blue-600 flex items-center justify-center text-white text-[10px] font-bold shadow-md">
              ?
            </div>
          </div>

          <div className="max-w-xl space-y-2">
            <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Awaiting Farmer's Voice Consultation
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed font-normal">
              Planting viability and tractor RTK drift calculations are on standby. Consult Alexa to run the Appleton-Hartree ionospheric analysis for{' '}
              <span className="text-cyan-400 font-semibold">
                {fieldName || 'the selected field'}
              </span>.
            </p>
          </div>

          {/* Big Clean "Ask Alexa" CTA Button */}
          <div className="pt-2">
            <button
              onClick={() =>
                onAskAlexa(
                  fieldName
                    ? `Can I plant ${fieldName} today?`
                    : 'Can I plant my field today?'
                )
              }
              className="flex items-center space-x-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 px-7 py-3 rounded-xl text-sm font-bold shadow-xl shadow-cyan-500/25 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
            >
              <Mic className="w-4 h-4 stroke-[2.5]" />
              <span>Ask Alexa: "Can I plant today?"</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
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
            className={`px-6 sm:px-8 py-5 sm:py-6 flex flex-wrap items-center justify-between gap-4 transition-all duration-500 ${
              data.safetyStatus === 'SAFE'
                ? 'bg-gradient-to-r from-emerald-950/80 via-emerald-900/30 to-slate-950 border-b border-emerald-500/30'
                : data.safetyStatus === 'CAUTION'
                ? 'bg-gradient-to-r from-amber-950/80 via-amber-900/30 to-slate-950 border-b border-amber-500/30'
                : 'bg-gradient-to-r from-rose-950/80 via-rose-900/30 to-slate-950 border-b border-rose-500/30'
            }`}
          >
            <div className="flex items-center space-x-4">
              <div
                className={`p-3.5 rounded-2xl shadow-xl ${
                  data.safetyStatus === 'SAFE'
                    ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/30'
                    : data.safetyStatus === 'CAUTION'
                    ? 'bg-amber-500 text-slate-950 shadow-amber-500/30'
                    : 'bg-rose-500 text-slate-950 shadow-rose-500/30 animate-bounce'
                }`}
              >
                {data.safetyStatus === 'SAFE' ? (
                  <ShieldCheck className="w-7 h-7 stroke-[2.5]" />
                ) : data.safetyStatus === 'CAUTION' ? (
                  <AlertTriangle className="w-7 h-7 stroke-[2.5]" />
                ) : (
                  <ShieldAlert className="w-7 h-7 stroke-[2.5]" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Decision for: <b className="text-white font-bold">{data.field}</b>
                  </span>
                  <span className="text-xs font-mono text-cyan-300 bg-cyan-950 px-2.5 py-0.5 rounded-md border border-cyan-800">
                    {data.latitude.toFixed(2)}° N
                  </span>
                  {data.geomagneticLat !== undefined && (
                    <span className="text-xs font-mono text-purple-300 bg-purple-950 px-2.5 py-0.5 rounded-md border border-purple-800">
                      Geomag: {data.geomagneticLat.toFixed(1)}°
                    </span>
                  )}
                </div>
                <h2
                  className={`text-xl sm:text-2xl font-extrabold tracking-tight mt-1 ${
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
            <div className="flex items-center space-x-2">
              <span
                className={`px-4 py-2 rounded-xl text-xs font-mono font-bold tracking-wider border shadow-md flex items-center space-x-2 ${
                  data.rtkStatus === 'RTK_FIXED'
                    ? 'bg-emerald-950 border-emerald-500/50 text-emerald-300'
                    : data.rtkStatus?.includes('FLOAT')
                    ? 'bg-amber-950 border-amber-500/50 text-amber-300 animate-pulse'
                    : 'bg-rose-950 border-rose-500/50 text-rose-300 animate-pulse'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{data.rtkStatus || 'RTK_FIXED'}</span>
              </span>
            </div>
          </div>

          {/* 4 Telemetry Gauges (Modern, Clean Scale) */}
          <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Gauge 1: GPS Drift in Inches */}
            <div className="bg-slate-900/80 rounded-2xl p-5 border border-slate-800 flex flex-col justify-between shadow-lg space-y-3">
              <span className="text-xs font-semibold text-slate-400 flex items-center justify-between">
                <span>Tractor RTK Drift</span>
                <Compass className="w-4 h-4 text-cyan-400" />
              </span>
              <div>
                <div className="flex items-baseline space-x-1.5">
                  <span
                    className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${
                      data.safetyStatus === 'SAFE'
                        ? 'text-emerald-400'
                        : data.safetyStatus === 'CAUTION'
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {data.driftInches}
                  </span>
                  <span className="text-sm text-slate-300 font-medium">inches</span>
                </div>
                <span className="block text-xs text-slate-500 font-mono mt-0.5">
                  ({(data.driftInches * 2.54).toFixed(1)} cm furrow offset)
                </span>
              </div>
              <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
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
            <div className="bg-slate-900/80 rounded-2xl p-5 border border-slate-800 flex flex-col justify-between shadow-lg space-y-3">
              <span className="text-xs font-semibold text-slate-400 flex items-center justify-between">
                <span>Ionospheric TEC</span>
                <Activity className="w-4 h-4 text-purple-400" />
              </span>
              <div>
                <div className="flex items-baseline space-x-1.5">
                  <span className="text-3xl sm:text-4xl font-extrabold text-purple-300 tracking-tight">
                    {data.tecUnits || '21.0'}
                  </span>
                  <span className="text-sm text-purple-400 font-medium">TECU</span>
                </div>
                <span className="block text-xs text-slate-500 font-mono mt-0.5">
                  10¹⁶ electrons/m²
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                Δρ = (40.3 · TEC) / f²
              </span>
            </div>

            {/* Gauge 3: NOAA Storm Scale */}
            <div className="bg-slate-900/80 rounded-2xl p-5 border border-slate-800 flex flex-col justify-between shadow-lg space-y-3">
              <span className="text-xs font-semibold text-slate-400 flex items-center justify-between">
                <span>Storm Scale</span>
                <Satellite className="w-4 h-4 text-cyan-400" />
              </span>
              <div>
                <span className="text-xl sm:text-2xl font-bold text-white block">
                  {data.stormLevel || 'G0 (None)'}
                </span>
                <span className="block text-xs text-slate-500 font-mono mt-0.5">
                  NOAA SWPC Scale
                </span>
              </div>
              <span className="text-xs text-cyan-400 font-medium">
                {data.safetyStatus === 'SAFE'
                  ? 'Quiet Magnetosphere'
                  : data.safetyStatus === 'CAUTION'
                  ? 'Moderate Disturbance'
                  : 'Severe Space Storm'}
              </span>
            </div>

            {/* Gauge 4: Planetary Kp Index */}
            <div className="bg-slate-900/80 rounded-2xl p-5 border border-slate-800 flex flex-col justify-between shadow-lg space-y-3">
              <span className="text-xs font-semibold text-slate-400 flex items-center justify-between">
                <span>Planetary Kp</span>
                <div
                  className={`w-2.5 h-2.5 rounded-full ${
                    data.kpIndex < 4
                      ? 'bg-cyan-400'
                      : data.kpIndex < 6
                      ? 'bg-amber-400'
                      : 'bg-rose-400 animate-ping'
                  }`}
                />
              </span>
              <div>
                <div className="flex items-baseline space-x-1.5">
                  <span className="text-3xl sm:text-4xl font-extrabold text-cyan-400 tracking-tight">
                    {data.kpIndex}
                  </span>
                  <span className="text-sm text-slate-300 font-medium">/ 9.0</span>
                </div>
                <span className="block text-xs text-slate-500 font-mono mt-0.5">
                  Bartels Planetary Index
                </span>
              </div>
              <span className="text-xs text-slate-500 font-mono">
                {data.kpIndex < 4
                  ? 'Solar Quiet'
                  : data.kpIndex < 6
                  ? 'G2 Solar Disturbance'
                  : 'G4 Extreme Storm'}
              </span>
            </div>
          </div>

          {/* Spoken Guidance Box */}
          <div className="px-6 sm:px-8 pb-8">
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800 text-sm text-slate-200 leading-relaxed font-normal shadow-inner">
              <span className="text-cyan-400 font-mono text-xs uppercase font-bold tracking-wider flex items-center mb-1.5">
                <Mic className="w-3.5 h-3.5 mr-1.5" /> Alexa Spoken Guidance:
              </span>
              "{data.recommendation}"
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
