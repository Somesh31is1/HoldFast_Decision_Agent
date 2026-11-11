import React, { useEffect, useState } from 'react';
import { Sprout } from 'lucide-react';

interface OpeningSplashProps {
  onComplete: () => void;
}

export const OpeningSplash: React.FC<OpeningSplashProps> = ({ onComplete }) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = setTimeout(() => {
      setExiting(true);
    }, 1550);

    const doneTimer = setTimeout(() => {
      onComplete();
    }, 2150);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[9999] bg-[#0B0C0B] flex flex-col items-center justify-center px-6 transition-all duration-600 ease-out ${
        exiting ? 'opacity-0 scale-[1.04] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle Ambient Emerald & Warm Gold Glow */}
      <div className="absolute w-[420px] h-[420px] rounded-full bg-emerald-500/12 blur-[120px] pointer-events-none" />
      <div className="absolute w-[280px] h-[280px] rounded-full bg-amber-500/8 blur-[100px] translate-x-24 -translate-y-16 pointer-events-none" />

      <div className="relative flex flex-col items-center text-center animate-splash-in">
        {/* Glowing Brand Emblem */}
        <div className="relative mb-7">
          <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-tr from-emerald-500/30 via-lime-400/20 to-amber-400/25 blur-xl animate-pulse" />
          <div className="relative w-20 h-20 rounded-[1.6rem] bg-gradient-to-br from-emerald-500 via-emerald-600 to-green-700 flex items-center justify-center shadow-2xl shadow-emerald-950/80 border border-emerald-300/30">
            <Sprout className="w-10 h-10 text-stone-950 stroke-[2.2]" />
          </div>
        </div>

        {/* Brand Typography */}
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-stone-50">
          Holdfast
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-stone-400 font-medium tracking-wide">
          Smart Planting &amp; Tractor GPS Guidance
        </p>

        {/* Smooth Progress Glide */}
        <div className="mt-8 w-44 h-1 rounded-full bg-stone-800/90 overflow-hidden">
          <div className="w-full h-full bg-gradient-to-r from-emerald-400 via-lime-400 to-amber-400 rounded-full animate-splash-bar" />
        </div>
      </div>
    </div>
  );
};

