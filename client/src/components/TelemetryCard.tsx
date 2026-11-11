import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  Compass,
  Radio,
  Sun,
  Activity,
  Mic,
  ArrowRight,
  Sprout,
  Loader2,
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
  onAskAlexa: (query: string) => void;
  fieldName?: string;
  alexaReply?: string;
}

function getFriendlyGpsLock(rtkStatus?: string): {
  label: string;
  helper: string;
  tone: 'emerald' | 'amber' | 'rose';
} {
  if (!rtkStatus || rtkStatus === 'RTK_FIXED') {
    return {
      label: 'Steady & Locked',
      helper: 'Your tractor guidance is holding tight accuracy',
      tone: 'emerald',
    };
  }
  if (rtkStatus.includes('FLOAT')) {
    return {
      label: 'Unstable Signal',
      helper: 'Guidance may lose precision during turns',
      tone: 'amber',
    };
  }
  return {
    label: 'Lock Lost',
    helper: 'Solar interference is disrupting steering lock',
    tone: 'rose',
  };
}

function getFriendlySkyCondition(kpIndex: number): {
  label: string;
  helper: string;
} {
  if (kpIndex < 4.5) {
    return {
      label: 'Calm Sky',
      helper: 'Normal conditions with clear satellite signals',
    };
  }
  if (kpIndex < 6.8) {
    return {
      label: 'Moderate Storm',
      helper: 'Solar gusts passing overhead — watch row lines',
    };
  }
  return {
    label: 'Severe Storm',
    helper: 'Heavy solar activity affecting GPS satellites',
  };
}

function getCleanFarmerSummary(data: TelemetryData): string {
  const friendlyField = data.field;
  if (data.safetyStatus === 'SAFE') {
    return `Good news for ${friendlyField}: the sky is calm today (Kp ${data.kpIndex}). Your tractor auto-steer stays steady with only ${data.driftInches} inches of expected drift — safe to plant straight rows.`;
  }
  if (data.safetyStatus === 'CAUTION') {
    return `Use caution at ${friendlyField}. A moderate solar storm (Kp ${data.kpIndex}) is causing ${data.driftInches} inches of GPS wandering. Fine for spraying, but double-check narrow seed row alignment.`;
  }
  return `Hold off on planting ${friendlyField} right now. A severe solar storm (Kp ${data.kpIndex}) is interfering with satellite signals, causing up to ${data.driftInches} inches of GPS drift.`;
}

export const TelemetryCard: React.FC<TelemetryCardProps> = ({
  data,
  loading,
  decisionRevealed,
  onAskAlexa,
  fieldName,
  alexaReply,
}) => {
  if (loading && decisionRevealed) {
    return (
      <div className="surface-card-elevated rounded-[2rem] p-16 sm:p-24 flex flex-col items-center justify-center text-center space-y-6 min-h-[420px]">
        <Loader2 className="w-12 h-12 text-emerald-400 animate-spin" />
        <div className="space-y-3">
          <h3 className="font-display text-2xl sm:text-3xl font-bold text-stone-50">
            Checking Field Conditions...
          </h3>
          <p className="text-base text-stone-400 max-w-md mx-auto">
            Reading live sky weather, Kp storm level, and tractor GPS accuracy for{' '}
            <span className="text-emerald-400 font-semibold">{fieldName || 'your field'}</span>.
          </p>
        </div>
      </div>
    );
  }

  if (!decisionRevealed) {
    return (
      <div className="surface-card-elevated rounded-[2rem] p-12 sm:p-24 flex flex-col items-center justify-center text-center space-y-10 min-h-[460px] transition-all duration-500">
        <div className="w-24 h-24 rounded-3xl bg-emerald-950/80 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-2xl shadow-emerald-950/60">
          <Sprout className="w-12 h-12 stroke-[1.8]" />
        </div>

        <div className="max-w-xl space-y-4">
          <h3 className="font-display text-3xl sm:text-4xl font-bold text-stone-50 tracking-tight">
            Ready When You Are
          </h3>
          <p className="text-base sm:text-lg text-stone-400 leading-relaxed">
            Planting guidance stays tucked away until you ask. Tap below or use your voice to check Kp solar activity and GPS drift for{' '}
            <span className="text-emerald-400 font-semibold">
              {fieldName || 'this field'}
            </span>.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onAskAlexa(
              fieldName
                ? `Can I plant ${fieldName} today?`
                : 'Can I plant my field today?'
            )
          }
          className="inline-flex items-center gap-4 bg-gradient-to-r from-emerald-400 via-emerald-500 to-lime-400 hover:from-emerald-300 hover:to-lime-300 text-stone-950 font-bold text-base sm:text-lg px-10 py-5 rounded-2xl shadow-2xl shadow-emerald-500/20 transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
        >
          <Mic className="w-5 h-5 stroke-[2.4]" />
          <span>Ask Alexa: &ldquo;Can I plant today?&rdquo;</span>
          <ArrowRight className="w-5 h-5 stroke-[2.4]" />
        </button>
      </div>
    );
  }

  if (!data) return null;

  const gpsLock = getFriendlyGpsLock(data.rtkStatus);
  const skyCondition = getFriendlySkyCondition(data.kpIndex);
  const cleanSummary = getCleanFarmerSummary(data);

  return (
    <div className="surface-card-elevated rounded-[2rem] overflow-hidden transition-all duration-500 animate-page-reveal space-y-10 pb-12">
      {/* Decision Banner */}
      <div
        className={`px-8 sm:px-14 py-10 sm:py-12 flex flex-wrap items-center justify-between gap-6 border-b ${
          data.safetyStatus === 'SAFE'
            ? 'bg-gradient-to-r from-emerald-950/75 via-emerald-950/30 to-transparent border-emerald-500/25'
            : data.safetyStatus === 'CAUTION'
            ? 'bg-gradient-to-r from-amber-950/75 via-amber-950/30 to-transparent border-amber-500/25'
            : 'bg-gradient-to-r from-rose-950/80 via-rose-950/35 to-transparent border-rose-500/30'
        }`}
      >
        <div className="flex items-center gap-6">
          <div
            className={`p-5 rounded-3xl shadow-xl shrink-0 ${
              data.safetyStatus === 'SAFE'
                ? 'bg-emerald-500 text-stone-950 shadow-emerald-500/25'
                : data.safetyStatus === 'CAUTION'
                ? 'bg-amber-400 text-stone-950 shadow-amber-500/25'
                : 'bg-rose-500 text-white shadow-rose-500/30'
            }`}
          >
            {data.safetyStatus === 'SAFE' ? (
              <ShieldCheck className="w-10 h-10 stroke-[2.2]" />
            ) : data.safetyStatus === 'CAUTION' ? (
              <AlertTriangle className="w-10 h-10 stroke-[2.2]" />
            ) : (
              <ShieldAlert className="w-10 h-10 stroke-[2.2]" />
            )}
          </div>

          <div className="space-y-2">
            <span className="text-sm font-semibold text-stone-300 block">
              Report for <span className="text-white">{data.field}</span>
            </span>
            <h3
              className={`font-display text-3xl sm:text-4xl font-extrabold tracking-tight ${
                data.safetyStatus === 'SAFE'
                  ? 'text-emerald-400'
                  : data.safetyStatus === 'CAUTION'
                  ? 'text-amber-300'
                  : 'text-rose-400'
              }`}
            >
              {data.safetyStatus === 'SAFE' && 'Safe to Plant Today'}
              {data.safetyStatus === 'CAUTION' && 'Caution — Monitor Row Alignment'}
              {data.safetyStatus === 'CRITICAL' && 'Hold Off on Planting Today'}
            </h3>
          </div>
        </div>

        <span
          className={`px-6 py-3 rounded-full text-sm font-bold border ${
            gpsLock.tone === 'emerald'
              ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
              : gpsLock.tone === 'amber'
              ? 'bg-amber-950/80 border-amber-500/40 text-amber-300'
              : 'bg-rose-950/80 border-rose-500/40 text-rose-300'
          }`}
        >
          GPS Status: {gpsLock.label}
        </span>
      </div>

      {/* 4 Spacious Cards: Auto-Steer Drift, Kp Index, Tractor GPS Lock, Sky Weather */}
      <div className="px-8 sm:px-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Card 1: Steering Drift */}
        <div className="rounded-3xl bg-stone-900/75 border border-white/8 p-8 flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-stone-300">Auto-Steer Drift</span>
            <Compass className="w-5 h-5 text-emerald-400" />
          </div>

          <div>
            <div className="flex items-baseline gap-2">
              <span
                className={`font-display text-4xl sm:text-5xl font-extrabold tracking-tight ${
                  data.safetyStatus === 'SAFE'
                    ? 'text-emerald-400'
                    : data.safetyStatus === 'CAUTION'
                    ? 'text-amber-300'
                    : 'text-rose-400'
                }`}
              >
                {data.driftInches}
              </span>
              <span className="text-base font-medium text-stone-300">inches</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-400 mt-3 leading-relaxed">
              Expected side-to-side seed row wandering
            </p>
          </div>

          <div className="space-y-2 pt-2">
            <div className="w-full bg-stone-800 h-2.5 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  data.safetyStatus === 'SAFE'
                    ? 'bg-emerald-400'
                    : data.safetyStatus === 'CAUTION'
                    ? 'bg-amber-400'
                    : 'bg-rose-400'
                }`}
                style={{ width: `${Math.min(100, (data.driftInches / 24) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-stone-500 font-medium">
              <span>0&quot; Ideal</span>
              <span>4&quot; Limit</span>
              <span>20&quot;+ Severe</span>
            </div>
          </div>
        </div>

        {/* Card 2: Kp Index */}
        <div className="rounded-3xl bg-stone-900/75 border border-white/8 p-8 flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-stone-300">Planetary Kp Index</span>
            <Activity
              className={`w-5 h-5 ${
                data.kpIndex < 4.5
                  ? 'text-emerald-400'
                  : data.kpIndex < 6.8
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            />
          </div>

          <div>
            <div className="flex items-baseline gap-2">
              <span
                className={`font-display text-4xl sm:text-5xl font-extrabold tracking-tight ${
                  data.kpIndex < 4.5
                    ? 'text-emerald-400'
                    : data.kpIndex < 6.8
                    ? 'text-amber-300'
                    : 'text-rose-400'
                }`}
              >
                {data.kpIndex}
              </span>
              <span className="text-base font-medium text-stone-400">/ 9.0</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-400 mt-3 leading-relaxed">
              Solar storm intensity index (under 4 is quiet)
            </p>
          </div>

          <div className="space-y-2 pt-2">
            <div className="w-full bg-stone-800 h-2.5 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  data.kpIndex < 4.5
                    ? 'bg-emerald-400'
                    : data.kpIndex < 6.8
                    ? 'bg-amber-400'
                    : 'bg-rose-400'
                }`}
                style={{ width: `${Math.min(100, (data.kpIndex / 9) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-stone-500 font-medium">
              <span>0 Quiet</span>
              <span>5 Storm</span>
              <span>9 Extreme</span>
            </div>
          </div>
        </div>

        {/* Card 3: GPS Lock Quality */}
        <div className="rounded-3xl bg-stone-900/75 border border-white/8 p-8 flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-stone-300">Tractor GPS Lock</span>
            <Radio
              className={`w-5 h-5 ${
                gpsLock.tone === 'emerald'
                  ? 'text-emerald-400'
                  : gpsLock.tone === 'amber'
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            />
          </div>

          <div>
            <span
              className={`font-display text-2xl sm:text-3xl font-bold block ${
                gpsLock.tone === 'emerald'
                  ? 'text-stone-50'
                  : gpsLock.tone === 'amber'
                  ? 'text-amber-300'
                  : 'text-rose-300'
              }`}
            >
              {gpsLock.label}
            </span>
            <p className="text-xs sm:text-sm text-stone-400 mt-3 leading-relaxed">
              {gpsLock.helper}
            </p>
          </div>

          <span className="text-xs font-medium text-stone-400">
            Field latitude: {data.latitude.toFixed(2)}°
          </span>
        </div>

        {/* Card 4: Sky & Solar Weather */}
        <div className="rounded-3xl bg-stone-900/75 border border-white/8 p-8 flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-stone-300">Sky Weather</span>
            <Sun className="w-5 h-5 text-amber-400" />
          </div>

          <div>
            <span className="font-display text-2xl sm:text-3xl font-bold text-stone-50 block">
              {skyCondition.label}
            </span>
            <p className="text-xs sm:text-sm text-stone-400 mt-3 leading-relaxed">
              {skyCondition.helper}
            </p>
          </div>

          <span className="text-xs font-medium text-emerald-400/90">
            Live sky weather monitored continuously
          </span>
        </div>
      </div>

      {/* Alexa Spoken Summary Quote */}
      <div className="px-8 sm:px-14">
        <div className="p-8 rounded-3xl bg-[#101210] border border-white/8 space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
            <Mic className="w-4 h-4" /> Alexa&apos;s Advice for Your Tractor
          </span>
          <p className="text-base sm:text-lg text-stone-100 leading-relaxed font-normal">
            &ldquo;{alexaReply || cleanSummary}&rdquo;
          </p>
        </div>
      </div>
    </div>
  );
};
