import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  Activity,
  Radio,
  Zap,
  Volume2,
  VolumeX,
  ExternalLink,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { DriftSpeedometer } from './DriftSpeedometer.js';
import { playSafeChime, playCautionTone, playAlertTone } from '../services/audioEffects.js';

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

interface TelemetryDeckProps {
  data: TelemetryData | null;
  loading: boolean;
  onAskAlexa: (query: string) => void;
  fieldName?: string;
  alexaReply?: string;
  isSpeaking: boolean;
  onStopSpeaking: () => void;
}

export const TelemetryDeck: React.FC<TelemetryDeckProps> = ({
  data,
  loading,
  onAskAlexa,
  fieldName,
  alexaReply,
  isSpeaking,
  onStopSpeaking,
}) => {
  if (loading) {
    return (
      <div className="glass-panel-elevated rounded-3xl p-16 sm:p-24 flex flex-col items-center justify-center text-center space-y-6 min-h-[460px] border border-white/12">
        <Loader2 className="w-12 h-12 text-emerald-400 animate-spin" />
        <div className="space-y-2">
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            Running Appleton-Hartree Ionospheric Physics...
          </h3>
          <p className="text-sm text-stone-400 max-w-md mx-auto">
            Querying live NOAA planetary magnetometer feeds and estimating RTK carrier phase delay for{' '}
            <span className="text-emerald-400 font-bold">{fieldName || 'selected field'}</span>.
          </p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const isSafe = data.safetyStatus === 'SAFE';
  const isCaution = data.safetyStatus === 'CAUTION';

  // Derived ionospheric delay on GPS L1 frequency
  const tec = data.tecUnits || 14.5;
  const geomagLat = data.geomagneticLat || 12.8;
  const ionoDelayMeters = ((40.3 * tec * 1e16) / Math.pow(1575.42e6, 2)).toFixed(2);
  const baselineGradient = ((tec / 10.0) * 0.85).toFixed(2);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* ============================================================== */}
      {/* 1. TOP DECISION HERO BANNER                                    */}
      {/* ============================================================== */}
      <div
        className={`glass-panel-elevated rounded-3xl p-6 sm:p-10 border relative overflow-hidden transition-all duration-500 ${
          isSafe
            ? 'glass-glow-emerald bg-gradient-to-r from-emerald-950/70 via-[#0B0E11] to-emerald-950/30'
            : isCaution
            ? 'glass-glow-amber bg-gradient-to-r from-amber-950/70 via-[#0B0E11] to-amber-950/30'
            : 'glass-glow-rose bg-gradient-to-r from-rose-950/70 via-[#0B0E11] to-rose-950/30'
        }`}
      >
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div
              className={`p-4 sm:p-5 rounded-2xl shadow-2xl shrink-0 ${
                isSafe
                  ? 'bg-emerald-500 text-stone-950 shadow-emerald-500/30'
                  : isCaution
                  ? 'bg-amber-400 text-stone-950 shadow-amber-500/30'
                  : 'bg-rose-500 text-white shadow-rose-500/40'
              }`}
            >
              {isSafe ? (
                <ShieldCheck className="w-9 h-9 stroke-[2.3]" />
              ) : isCaution ? (
                <AlertTriangle className="w-9 h-9 stroke-[2.3]" />
              ) : (
                <AlertOctagon className="w-9 h-9 stroke-[2.3]" />
              )}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-stone-400">
                  Holdfast Planting Verdict &bull; {data.field}
                </span>
              </div>
              <h3
                className={`font-display text-2xl sm:text-4xl font-extrabold tracking-tight mt-1 ${
                  isSafe ? 'text-emerald-400' : isCaution ? 'text-amber-300' : 'text-rose-400'
                }`}
              >
                {isSafe && 'SAFE TO PLANT TODAY — LOCKED IN RTK FIXED'}
                {isCaution && 'CAUTION ADVISED — MONITOR FURROW ALIGNMENT'}
                {!isSafe && !isCaution && 'HOLD OFF ON PLANTING — SEVERE CYCLE SLIP'}
              </h3>
              <p className="text-xs sm:text-sm text-stone-300 mt-2 max-w-3xl leading-relaxed">
                {isSafe &&
                  `Planetary Kp index is quiet (${data.kpIndex}). Ionospheric electron density is stable with only ${data.driftInches} inches of residual steering deviation.`}
                {isCaution &&
                  `Elevated space weather (${data.stormLevel}, Kp ${data.kpIndex}). Carrier phase delay is introducing ~${data.driftInches} inches of wandering. Suitable for spraying/tillage, but avoid tight seed spacing.`}
                {!isSafe &&
                  !isCaution &&
                  `Severe solar storm in progress (${data.stormLevel}, Kp ${data.kpIndex}). Total Electron Content is surging, inducing RTK integer cycle slips and ~${data.driftInches} inches of drift. Do not plant.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => {
                if (isSafe) playSafeChime();
                else if (isCaution) playCautionTone();
                else playAlertTone();
                onAskAlexa(`Can I plant ${data.field} today?`);
              }}
              className="flex-1 lg:flex-initial inline-flex items-center justify-center gap-2.5 bg-gradient-to-r from-emerald-500 to-lime-400 hover:from-emerald-400 hover:to-lime-300 text-stone-950 font-bold px-6 py-3.5 rounded-2xl text-xs sm:text-sm uppercase tracking-wider shadow-xl shadow-emerald-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4 stroke-[2.4]" />
              <span>Ask Alexa For Full Cab Briefing</span>
            </button>
          </div>
        </div>

        {/* Alexa Spoken Quote Strip */}
        <div className="mt-6 pt-5 border-t border-white/8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Volume2 className="w-4 h-4" />
            </div>
            <p className="text-xs sm:text-sm text-stone-200 italic font-medium">
              &ldquo;{alexaReply || data.recommendation}&rdquo;
            </p>
          </div>

          {isSpeaking && (
            <button
              type="button"
              onClick={onStopSpeaking}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-xs font-mono font-semibold cursor-pointer"
            >
              <VolumeX className="w-3.5 h-3.5" /> Stop Voice
            </button>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. THE 4 MISSION INSTRUMENTS GRID                              */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Instrument 1: Auto-Steer Drift Speedometer */}
        <DriftSpeedometer
          driftInches={data.driftInches}
          safetyStatus={data.safetyStatus}
          rtkStatus={data.rtkStatus}
        />

        {/* Instrument 2: NOAA Planetary Kp Index Barometer */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-stone-900 border border-white/10 text-stone-300">
                  <Activity
                    className={`w-4 h-4 ${
                      data.kpIndex < 4.5
                        ? 'text-emerald-400'
                        : data.kpIndex < 6.8
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  />
                </div>
                <div>
                  <h4 className="font-display font-bold text-base text-stone-100">
                    Planetary Kp Index
                  </h4>
                  <p className="text-xs text-stone-400">NOAA Magnetometer Feed</p>
                </div>
              </div>

              <a
                href="https://www.swpc.noaa.gov/products/planetary-k-index"
                target="_blank"
                rel="noreferrer"
                className="text-stone-400 hover:text-emerald-400 transition-colors"
                title="View on NOAA SWPC"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>

            <div className="flex items-baseline gap-2 mt-2">
              <span
                className={`font-display text-4xl sm:text-5xl font-extrabold tracking-tight ${
                  data.kpIndex < 4.5
                    ? 'text-emerald-400'
                    : data.kpIndex < 6.8
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {data.kpIndex.toFixed(1)}
              </span>
              <span className="text-sm font-mono text-stone-400">/ 9.0 Max</span>
            </div>

            <p className="text-xs text-stone-300 mt-2 font-medium">
              Geomagnetic Scale: <span className="font-bold text-stone-100">{data.stormLevel}</span>
            </p>
          </div>

          {/* 9-Segment LED Barometer */}
          <div className="space-y-3 mt-6">
            <div className="grid grid-cols-9 gap-1 h-3">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((seg) => {
                const isActive = data.kpIndex >= seg;
                const isWarn = seg >= 5 && seg <= 6;
                const isCrit = seg >= 7;

                return (
                  <div
                    key={seg}
                    className={`rounded-sm transition-all duration-300 ${
                      isActive
                        ? isCrit
                          ? 'bg-rose-500 shadow-sm shadow-rose-500'
                          : isWarn
                          ? 'bg-amber-400 shadow-sm shadow-amber-400'
                          : 'bg-emerald-400 shadow-sm shadow-emerald-400'
                        : 'bg-stone-800/80'
                    }`}
                  />
                );
              })}
            </div>
            <div className="flex justify-between text-[10px] font-mono text-stone-500 uppercase">
              <span>0 Calm</span>
              <span>G1 Minor</span>
              <span>G5 Extreme</span>
            </div>
          </div>
        </div>

        {/* Instrument 3: Appleton-Hartree Cold Plasma Total Electron Content */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-stone-900 border border-white/10 text-stone-300">
                  <Zap className="w-4 h-4 text-cyan-400" />
                </div>
                <div>
                  <h4 className="font-display font-bold text-base text-stone-100">
                    Ionospheric TEC
                  </h4>
                  <p className="text-xs text-stone-400">Plasma path delay (L1)</p>
                </div>
              </div>

              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/70 border border-cyan-500/30 text-cyan-300 font-bold">
                Appleton
              </span>
            </div>

            <div className="flex items-baseline gap-2 mt-2">
              <span className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-cyan-400">
                {tec}
              </span>
              <span className="text-sm font-mono text-stone-400">TECU</span>
            </div>

            <p className="text-xs text-stone-400 mt-2">
              Raw pseudorange delay: <strong className="text-stone-200">~{ionoDelayMeters} meters</strong>
            </p>
          </div>

          <div className="space-y-2 mt-6 pt-4 border-t border-white/8 text-xs font-mono">
            <div className="flex justify-between text-stone-400">
              <span>Geomag Lat (Φ):</span>
              <span className="text-stone-200 font-bold">{geomagLat}°</span>
            </div>
            <div className="flex justify-between text-stone-400">
              <span>L1 Carrier:</span>
              <span className="text-stone-200">1575.42 MHz</span>
            </div>
          </div>
        </div>

        {/* Instrument 4: RTK Differential Lock Status & Baseline Gradient */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-stone-900 border border-white/10 text-stone-300">
                  <Radio className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <h4 className="font-display font-bold text-base text-stone-100">
                    RTK Differential Lock
                  </h4>
                  <p className="text-xs text-stone-400">Base station carrier phase</p>
                </div>
              </div>

              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isSafe ? 'bg-emerald-400 animate-pulse' : isCaution ? 'bg-amber-400' : 'bg-rose-500'
                }`}
              />
            </div>

            <div className="mt-2">
              <span
                className={`font-display text-2xl font-extrabold block ${
                  isSafe ? 'text-emerald-400' : isCaution ? 'text-amber-300' : 'text-rose-400'
                }`}
              >
                {data.rtkStatus || 'RTK_FIXED'}
              </span>
              <p className="text-xs text-stone-400 mt-2 leading-relaxed">
                {isSafe && 'Integer ambiguity resolved. Millimeter precision lock.'}
                {isCaution && 'Spatial gradient approaching threshold. Cycle slip hazard.'}
                {!isSafe && !isCaution && 'Integer lock lost. Autonomous drift fallback.'}
              </p>
            </div>
          </div>

          <div className="space-y-2 mt-6 pt-4 border-t border-white/8 text-xs font-mono">
            <div className="flex justify-between text-stone-400">
              <span>Differential Baseline:</span>
              <span className="text-stone-200 font-bold">12.0 km</span>
            </div>
            <div className="flex justify-between text-stone-400">
              <span>Spatial Gradient:</span>
              <span className={parseFloat(baselineGradient) > 2 ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                {baselineGradient} mm/km (&lt;2 mm/km safe)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
