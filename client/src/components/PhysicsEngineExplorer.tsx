import React from 'react';
import {
  Atom,
  Radio,
  Zap,
  Globe,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
} from 'lucide-react';

export const PhysicsEngineExplorer: React.FC = () => {
  return (
    <div className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-cyan-400 block mb-1">
            Astrophysics &amp; Signal Propagation Rigor
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            The Physics Engine Behind Holdfast
          </h2>
          <p className="text-sm sm:text-base text-stone-400 max-w-2xl mt-1 leading-relaxed">
            Conventional weather apps only forecast atmospheric rain and wind. Modern precision tractors steer via radio carrier phases passing through Earth&apos;s ionosphere (60 to 1,000 km altitude). Here is how Holdfast models space plasma physics.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-xs font-mono text-cyan-300">
          <Atom className="w-3.5 h-3.5 text-cyan-400" />
          <span>Cold Plasma Dispersion Theory</span>
        </div>
      </div>

      {/* 3 Scientific Formula Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Formula 1: Geomagnetic Dipole Coordinate */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-white/10 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="p-3 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
                <Globe className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-mono text-cyan-300 bg-cyan-950/80 px-2.5 py-1 rounded-full border border-cyan-500/30 font-bold">
                Dipole Lat &Phi;
              </span>
            </div>

            <h3 className="font-display font-bold text-xl text-white">
              1. Geomagnetic Dipole Transform
            </h3>

            <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
              Earth&apos;s magnetic dipole axis is tilted by 11.5&deg; toward North America (80.5&deg; N, 72.5&deg; W). Consequently, North American farms experience auroral electron precipitation at much lower geographic latitudes than Europe or Asia.
            </p>

            <div className="p-4 rounded-2xl bg-[#080B0E] border border-white/8 text-center font-mono text-xs text-stone-200">
              <code>sin(&Phi;) = sin(&phi;)sin(&phi;p) + cos(&phi;)cos(&phi;p)cos(&lambda; - &lambda;p)</code>
            </div>
          </div>

          <div className="pt-4 border-t border-white/8 text-xs font-mono text-stone-400">
            <span>Result: Local auroral precipitation weight</span>
          </div>
        </div>

        {/* Formula 2: Appleton-Hartree Cold Plasma */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-white/10 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                <Zap className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-mono text-emerald-300 bg-emerald-950/80 px-2.5 py-1 rounded-full border border-emerald-500/30 font-bold">
                TEC Delay &Delta;&rho;
              </span>
            </div>

            <h3 className="font-display font-bold text-xl text-white">
              2. Appleton-Hartree Delay
            </h3>

            <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
              Electromagnetic carrier phase propagation through ionized plasma encounters group delay and carrier advance directly proportional to Total Electron Content (TEC) along the line of sight.
            </p>

            <div className="p-4 rounded-2xl bg-[#080B0E] border border-white/8 text-center font-mono text-xs text-stone-200">
              <code>&Delta;&rho; = (40.3 &times; TEC) / f&sup2;</code>
            </div>
          </div>

          <div className="pt-4 border-t border-white/8 text-xs font-mono text-stone-400">
            <span>Every 10 TECU adds 1.62m delay on L1 (1575.42 MHz)</span>
          </div>
        </div>

        {/* Formula 3: RTK Cycle Slip Ambiguity */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-white/10 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
                <Radio className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-mono text-amber-300 bg-amber-950/80 px-2.5 py-1 rounded-full border border-amber-500/30 font-bold">
                12 km Baseline
              </span>
            </div>

            <h3 className="font-display font-bold text-xl text-white">
              3. RTK Cycle-Slip Ambiguity
            </h3>

            <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
              RTK guidance computes carrier phase differences between the tractor and a local base station. When ionospheric spatial density gradients exceed 2 mm/km, integer ambiguity resolution fails.
            </p>

            <div className="p-4 rounded-2xl bg-[#080B0E] border border-white/8 text-center font-mono text-xs text-stone-200">
              <code>&Delta;diff = (Gradient_iono &times; Baseline_km) / 1000</code>
            </div>
          </div>

          <div className="pt-4 border-t border-white/8 text-xs font-mono text-stone-400">
            <span>&gt;2 mm/km causes loss of carrier lock (&gt;10&quot; drift)</span>
          </div>
        </div>
      </div>

      {/* Threshold Comparison Table */}
      <div className="glass-panel-elevated rounded-3xl p-6 sm:p-8 border border-white/10 space-y-6">
        <h4 className="font-display font-bold text-xl text-white">
          Tractor Receiver Operational States vs. Space Weather
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-5 rounded-2xl bg-emerald-950/30 border border-emerald-500/30 space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
              <ShieldCheck className="w-5 h-5" />
              <span>RTK FIXED (&le; 1.2 inches)</span>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              Quiet sky (Kp 0 &ndash; 4.0). Carrier phase lock is solid. Full sub-inch accuracy suitable for high-density corn, cotton, and soybean seed furrows.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-amber-950/30 border border-amber-500/30 space-y-3">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>RTK FLOAT (2 &ndash; 5 inches)</span>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              Moderate storm (Kp 5.0 &ndash; 6.5). Phase ambiguities cannot be resolved as integers. Steering wanders. Fine for tillage or spraying; monitor seed rows.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-rose-950/30 border border-rose-500/30 space-y-3">
            <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
              <AlertOctagon className="w-5 h-5" />
              <span>CYCLE SLIP LOST LOCK (&gt; 10 inches)</span>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              Severe geomagnetic storm (Kp &ge; 7.0). Receiver loses carrier integer count. Tractor veers randomly across passes. Hold off on planting.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
