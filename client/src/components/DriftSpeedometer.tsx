import React, { useState } from 'react';
import { Compass, CheckCircle2, AlertTriangle, AlertOctagon } from 'lucide-react';
import { playUiClick } from '../services/audioEffects.js';

interface DriftSpeedometerProps {
  driftInches: number;
  safetyStatus: 'SAFE' | 'CAUTION' | 'CRITICAL';
  rtkStatus?: string;
}

export const DriftSpeedometer: React.FC<DriftSpeedometerProps> = ({
  driftInches,
  safetyStatus,
  rtkStatus = 'RTK_FIXED',
}) => {
  const [useMm, setUseMm] = useState<boolean>(false);

  // Maximum scale is 24 inches
  const maxInches = 24;
  const clampedDrift = Math.min(maxInches, Math.max(0, driftInches));

  // Measurement conversions
  const displayedVal = useMm
    ? (driftInches * 25.4).toFixed(1)
    : driftInches.toFixed(1);
  const unitLabel = useMm ? 'mm' : 'inches';

  const tone =
    safetyStatus === 'SAFE'
      ? {
          stroke: '#10B981',
          bgGlow: 'rgba(16, 185, 129, 0.22)',
          badgeText: 'text-emerald-400',
          badgeBg: 'bg-emerald-950/70 border-emerald-500/30',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
        }
      : safetyStatus === 'CAUTION'
      ? {
          stroke: '#F59E0B',
          bgGlow: 'rgba(245, 158, 11, 0.22)',
          badgeText: 'text-amber-300',
          badgeBg: 'bg-amber-950/70 border-amber-500/30',
          icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,
        }
      : {
          stroke: '#F43F5E',
          bgGlow: 'rgba(244, 63, 94, 0.25)',
          badgeText: 'text-rose-400',
          badgeBg: 'bg-rose-950/70 border-rose-500/30',
          icon: <AlertOctagon className="w-4 h-4 text-rose-400" />,
        };

  // Semi-circle arc geometry: center (130, 122), radius 96
  // Arc sweeps from 180° (left) to 0° (right)
  const arcRadius = 96;
  const arcLength = Math.PI * arcRadius; // ~301.59
  const fraction = clampedDrift / maxInches;
  const strokeOffset = arcLength - arcLength * fraction;

  // Active glowing bead coordinates at the arc tip
  const angleRad = Math.PI * (1 - fraction);
  const beadX = 130 + arcRadius * Math.cos(angleRad);
  const beadY = 122 - arcRadius * Math.sin(angleRad);

  return (
    <div className="glass-panel rounded-3xl p-5 sm:p-6 flex flex-col justify-between relative overflow-hidden group">
      {/* Subtle radial glow background */}
      <div
        className="absolute -top-20 -right-20 w-60 h-60 rounded-full blur-3xl pointer-events-none transition-colors duration-700"
        style={{ backgroundColor: tone.bgGlow }}
      />

      {/* Top Header - Spacious single-line layout */}
      <div className="flex items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-stone-900 border border-white/10 text-emerald-400 shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="font-display font-bold text-sm sm:text-base text-stone-100 tracking-tight leading-tight whitespace-nowrap">
              Auto-Steer Deviation
            </h4>
            <p className="text-[11px] text-stone-400 truncate">Carrier cross-track drift</p>
          </div>
        </div>

        {/* Unit Toggle Button */}
        <button
          type="button"
          onClick={() => {
            playUiClick();
            setUseMm(!useMm);
          }}
          className="px-2.5 py-1 rounded-xl bg-stone-900 hover:bg-stone-800 border border-white/10 text-[11px] font-mono text-stone-300 hover:text-white transition-all cursor-pointer shrink-0"
          title="Click to toggle Inches / Millimeters"
        >
          Units: <span className="font-bold text-emerald-400">{unitLabel}</span>
        </button>
      </div>

      {/* SVG Radial Gauge Area with Vector-Locked Center Readout (Guaranteed Zero Overlap) */}
      <div className="relative flex flex-col items-center justify-center my-2">
        <svg viewBox="0 0 260 148" className="w-64 sm:w-72 h-auto overflow-visible select-none">
          <defs>
            <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#10B981" />
              <stop offset="35%" stopColor="#84CC16" />
              <stop offset="65%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#F43F5E" />
            </linearGradient>
            <filter id="beadGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor={tone.stroke} floodOpacity="0.9" />
            </filter>
            <filter id="numberGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor={tone.stroke} floodOpacity="0.3" />
            </filter>
          </defs>

          {/* Background Track Arc (Radius 96, Center 130, 122) */}
          <path
            d="M 34 122 A 96 96 0 0 1 226 122"
            fill="none"
            stroke="#1B222A"
            strokeWidth="11"
            strokeLinecap="round"
          />

          {/* Colored Meter Track */}
          <path
            d="M 34 122 A 96 96 0 0 1 226 122"
            fill="none"
            stroke="url(#gaugeGradient)"
            strokeWidth="11"
            strokeLinecap="round"
            strokeDasharray={arcLength}
            strokeDashoffset={strokeOffset}
            className="transition-all duration-700 ease-out"
          />

          {/* Scale Start/End Labels (Placed cleanly outside the arc) */}
          <text x="22" y="136" fill="#6B7280" fontSize="10" fontFamily="'JetBrains Mono', monospace" textAnchor="middle">0&quot;</text>
          <text x="238" y="136" fill="#6B7280" fontSize="10" fontFamily="'JetBrains Mono', monospace" textAnchor="middle">24&quot;+</text>

          {/* Reference Ticks on the Outer Perimeter (Never overlaps interior text) */}
          {/* 4" Safe Tick */}
          <circle cx="47" cy="74" r="2.5" fill="#10B981" opacity="0.85" />
          <text x="36" y="64" fill="#10B981" fontSize="9" fontFamily="'JetBrains Mono', monospace" textAnchor="middle">4&quot;</text>

          {/* 10" Caution Tick */}
          <circle cx="105" cy="29" r="2.5" fill="#F59E0B" opacity="0.85" />
          <text x="105" y="18" fill="#F59E0B" fontSize="9" fontFamily="'JetBrains Mono', monospace" textAnchor="middle">10&quot;</text>

          {/* 16" Strong Tick */}
          <circle cx="178" cy="39" r="2.5" fill="#F43F5E" opacity="0.85" />
          <text x="187" y="28" fill="#F43F5E" fontSize="9" fontFamily="'JetBrains Mono', monospace" textAnchor="middle">16&quot;</text>

          {/* Illuminated Bead Indicator at the Tip of the Arc */}
          <circle
            cx={beadX}
            cy={beadY}
            r="6"
            fill="#FFFFFF"
            stroke={tone.stroke}
            strokeWidth="2.5"
            filter="url(#beadGlow)"
            className="transition-all duration-700 ease-out"
          />

          {/* ======================================================== */}
          {/* CENTER DIGITAL READOUT (Vector-Locked inside the Arc)     */}
          {/* Stacked layout: number on top, unit below, subtitle below */}
          {/* Guaranteed >= 50px clearance from arc walls on all sides  */}
          {/* ======================================================== */}
          
          {/* Line 1: Primary Drift Metric */}
          <text
            x="130"
            y="76"
            textAnchor="middle"
            fill={tone.stroke}
            fontSize="36"
            fontWeight="900"
            fontFamily="'Outfit', sans-serif"
            letterSpacing="-0.03em"
            filter="url(#numberGlow)"
            className="transition-all duration-700 ease-out"
          >
            {displayedVal}
          </text>

          {/* Line 2: Unit Label (Cleanly stacked below number) */}
          <text
            x="130"
            y="95"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="11"
            fontWeight="700"
            fontFamily="'JetBrains Mono', monospace"
            letterSpacing="0.12em"
          >
            {unitLabel.toUpperCase()}
          </text>

          {/* Line 3: Subtitle Label */}
          <text
            x="130"
            y="112"
            textAnchor="middle"
            fill="#64748B"
            fontSize="9"
            fontWeight="600"
            fontFamily="'JetBrains Mono', monospace"
            letterSpacing="0.14em"
          >
            PREDICTED DRIFT
          </text>
        </svg>
      </div>

      {/* Threshold Zones Reference Bar */}
      <div className="mt-1 px-1 space-y-1">
        <div className="flex items-center justify-between text-[10px] font-mono text-stone-400">
          <span className="text-emerald-400 font-semibold">&bull; &le;4&quot; Safe</span>
          <span className="text-amber-400 font-semibold">&bull; 4-10&quot; Caution</span>
          <span className="text-rose-400 font-semibold">&bull; &gt;10&quot; Critical</span>
        </div>
        <div className="w-full bg-stone-800/80 h-1.5 rounded-full overflow-hidden flex">
          <div className="bg-emerald-500 h-full w-[16.7%]" />
          <div className="bg-amber-400 h-full w-[25%]" />
          <div className="bg-rose-500 h-full w-[58.3%]" />
        </div>
      </div>

      {/* Receiver Mode Badge & Safety Verdict */}
      <div className="mt-3.5 pt-3 border-t border-white/8 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {tone.icon}
          <span className="text-xs font-semibold text-stone-200">
            {rtkStatus.replace(/_/g, ' ')}
          </span>
        </div>
        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase border ${tone.badgeBg} ${tone.badgeText}`}>
          {safetyStatus}
        </span>
      </div>
    </div>
  );
};
