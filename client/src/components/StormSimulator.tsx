import React, { useState } from 'react';
import {
  Sun,
  CloudLightning,
  AlertOctagon,
  Sliders,
  Calendar,
  Flame,
} from 'lucide-react';
import { playUiClick } from '../services/audioEffects.js';

interface StormSimulatorProps {
  activeScenario: 'live' | 'storm-g2' | 'storm-g4' | 'custom';
  customKp: number;
  onSelectScenario: (scenario: 'live' | 'storm-g2' | 'storm-g4') => void;
  onCustomKpChange: (kp: number) => void;
  liveKp?: number;
}

export const StormSimulator: React.FC<StormSimulatorProps> = ({
  activeScenario,
  customKp,
  onSelectScenario,
  onCustomKpChange,
  liveKp = 2.3,
}) => {
  const [sliderVal, setSliderVal] = useState<number>(customKp);

  const handleSlider = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setSliderVal(val);
    onCustomKpChange(val);
  };

  return (
    <div className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400 block mb-1">
            Space Weather Physics Sandbox
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Solar Storm Response Simulator
          </h2>
          <p className="text-sm sm:text-base text-stone-400 max-w-2xl mt-1 leading-relaxed">
            Most planting days experience calm skies (Kp &lt; 4). Toggle between real-time NOAA telemetry, moderate solar gusts, or extreme coronal mass ejections to see how tractor receivers respond.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-stone-900 border border-white/10 text-xs font-mono text-stone-300">
          <Calendar className="w-3.5 h-3.5 text-amber-400" />
          <span>Solar Cycle 25 Peak (2025–2026)</span>
        </div>
      </div>

      {/* 3 Main Scenario Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Preset 1: Live Sky */}
        <button
          type="button"
          onClick={() => {
            playUiClick();
            onSelectScenario('live');
          }}
          className={`glass-panel text-left rounded-3xl p-6 sm:p-8 border transition-all duration-300 flex flex-col justify-between space-y-6 hover:-translate-y-1 cursor-pointer ${
            activeScenario === 'live'
              ? 'glass-glow-emerald bg-emerald-950/40 border-emerald-400'
              : 'hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Sun className="w-7 h-7" />
            </div>
            <span
              className={`text-xs font-mono font-bold px-3 py-1 rounded-full border ${
                activeScenario === 'live'
                  ? 'bg-emerald-500 text-stone-950 border-emerald-400'
                  : 'bg-stone-900 text-emerald-300 border-emerald-500/30'
              }`}
            >
              {activeScenario === 'live' ? 'ACTIVE &bull; Live NOAA' : `Live Kp ${liveKp}`}
            </span>
          </div>

          <div>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
              Real-Time NOAA SWPC
            </h3>
            <p className="text-xs sm:text-sm text-stone-400 mt-2 leading-relaxed">
              Pulls genuine observations from NOAA&apos;s planetary magnetometer network right now. True operational planting status.
            </p>
          </div>

          <div className="pt-4 border-t border-white/8 flex items-center justify-between text-xs font-mono text-stone-400">
            <span>Expected Drift:</span>
            <span className="text-emerald-400 font-bold">&le; 1.2 inches</span>
          </div>
        </button>

        {/* Preset 2: Moderate Storm (G2, Kp 5.5) */}
        <button
          type="button"
          onClick={() => {
            playUiClick();
            onSelectScenario('storm-g2');
          }}
          className={`glass-panel text-left rounded-3xl p-6 sm:p-8 border transition-all duration-300 flex flex-col justify-between space-y-6 hover:-translate-y-1 cursor-pointer ${
            activeScenario === 'storm-g2'
              ? 'glass-glow-amber bg-amber-950/40 border-amber-400'
              : 'hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
              <CloudLightning className="w-7 h-7" />
            </div>
            <span
              className={`text-xs font-mono font-bold px-3 py-1 rounded-full border ${
                activeScenario === 'storm-g2'
                  ? 'bg-amber-400 text-stone-950 border-amber-300'
                  : 'bg-stone-900 text-amber-300 border-amber-500/30'
              }`}
            >
              {activeScenario === 'storm-g2' ? 'ACTIVE &bull; Kp 5.5' : 'Simulate Kp 5.5'}
            </span>
          </div>

          <div>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
              G2 Moderate Solar Storm
            </h3>
            <p className="text-xs sm:text-sm text-stone-400 mt-2 leading-relaxed">
              Simulates solar plasma bursts where ionospheric TEC gradients trigger carrier scintillation and RTK Float warnings.
            </p>
          </div>

          <div className="pt-4 border-t border-white/8 flex items-center justify-between text-xs font-mono text-stone-400">
            <span>Expected Drift:</span>
            <span className="text-amber-400 font-bold">~ 2.5 &ndash; 4.8 inches</span>
          </div>
        </button>

        {/* Preset 3: Severe Storm (G4, Kp 7.8) */}
        <button
          type="button"
          onClick={() => {
            playUiClick();
            onSelectScenario('storm-g4');
          }}
          className={`glass-panel text-left rounded-3xl p-6 sm:p-8 border transition-all duration-300 flex flex-col justify-between space-y-6 hover:-translate-y-1 cursor-pointer ${
            activeScenario === 'storm-g4'
              ? 'glass-glow-rose bg-rose-950/40 border-rose-400'
              : 'hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
              <AlertOctagon className="w-7 h-7" />
            </div>
            <span
              className={`text-xs font-mono font-bold px-3 py-1 rounded-full border ${
                activeScenario === 'storm-g4'
                  ? 'bg-rose-500 text-white border-rose-400'
                  : 'bg-stone-900 text-rose-300 border-rose-500/30'
              }`}
            >
              {activeScenario === 'storm-g4' ? 'ACTIVE &bull; Kp 7.8' : 'Simulate Kp 7.8'}
            </span>
          </div>

          <div>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
              G4 Severe Solar Storm
            </h3>
            <p className="text-xs sm:text-sm text-stone-400 mt-2 leading-relaxed">
              Simulates a coronal mass ejection hit causing total RTK cycle slips, loss of integer carrier lock, and off-row wandering.
            </p>
          </div>

          <div className="pt-4 border-t border-white/8 flex items-center justify-between text-xs font-mono text-stone-400">
            <span>Expected Drift:</span>
            <span className="text-rose-400 font-bold">10 &ndash; 32+ inches</span>
          </div>
        </button>
      </div>

      {/* Interactive Custom Kp Slider Box */}
      <div className="glass-panel-elevated rounded-3xl p-6 sm:p-8 border border-white/10 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-display font-bold text-lg text-white">
                Interactive Custom Storm Slider
              </h4>
              <p className="text-xs text-stone-400">
                Drag to dynamically adjust the planetary Kp index and recalculate tractor drift
              </p>
            </div>
          </div>

          <div className="flex items-baseline gap-2 px-4 py-2 rounded-xl bg-stone-900 border border-white/10">
            <span className="text-xs font-mono text-stone-400">Simulated Kp:</span>
            <span className="font-display font-extrabold text-xl text-cyan-400">
              {sliderVal.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-stone-500">/ 9.0</span>
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <input
            type="range"
            min="0"
            max="9"
            step="0.1"
            value={sliderVal}
            onChange={handleSlider}
            className="w-full h-2.5 bg-stone-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
          />
          <div className="flex justify-between text-[11px] font-mono text-stone-500">
            <span>0.0 Quiet Sky</span>
            <span>4.0 Threshold</span>
            <span>6.0 Moderate</span>
            <span>9.0 Extreme Superstorm</span>
          </div>
        </div>
      </div>

      {/* Historical Case Study Highlight Box */}
      <div className="glass-panel-elevated rounded-3xl p-6 sm:p-8 border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 shrink-0 mt-1">
            <Flame className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-lg text-white">
                Historical Benchmark: The May 10–11, 2024 G5 Solar Storm
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-500/30 font-bold">
                $10M+ Ag Losses
              </span>
            </div>
            <p className="text-xs sm:text-sm text-stone-300 mt-1.5 leading-relaxed max-w-4xl">
              During peak spring planting, an extreme geomagnetic storm struck Earth. Across North America, RTK tractor guidance systems lost carrier lock. Tractors veered into ditches, doubled seed passes, and caused massive downtime. Farmers had no predictive space weather warning. Holdfast solves this with Alexa+.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            playUiClick();
            onSelectScenario('storm-g4');
          }}
          className="whitespace-nowrap px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-white/12 text-xs font-semibold transition-all cursor-pointer"
        >
          Simulate May 2024 Event
        </button>
      </div>
    </div>
  );
};
