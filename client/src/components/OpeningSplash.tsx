import React, { useEffect, useState } from 'react';
import { Satellite } from 'lucide-react';

interface OpeningSplashProps {
  onComplete: () => void;
}

export const OpeningSplash: React.FC<OpeningSplashProps> = ({ onComplete }) => {
  const [exiting, setExiting] = useState<boolean>(false);

  useEffect(() => {
    const exitTimer = setTimeout(() => {
      setExiting(true);
    }, 1300);

    const doneTimer = setTimeout(() => {
      onComplete();
    }, 1800);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[9999] bg-[#060708] flex flex-col items-center justify-center px-6 transition-all duration-700 ease-out ${
        exiting ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Background Auroral Glow */}
      <div className="absolute w-[500px] h-[500px] rounded-full bg-emerald-500/15 blur-[140px] pointer-events-none animate-pulse" />
      <div className="absolute w-[300px] h-[300px] rounded-full bg-cyan-500/10 blur-[100px] translate-x-28 -translate-y-20 pointer-events-none" />

      <div className="relative flex flex-col items-center text-center">
        {/* Glowing Brand Emblem */}
        <div className="relative mb-6">
          <div className="absolute -inset-3 rounded-3xl bg-gradient-to-tr from-emerald-500/30 via-lime-400/20 to-cyan-400/30 blur-xl animate-pulse" />
          <div className="relative w-20 h-20 rounded-3xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-green-700 flex items-center justify-center shadow-2xl shadow-emerald-950/90 border border-emerald-300/40">
            <Satellite className="w-10 h-10 text-stone-950 stroke-[2.2]" />
          </div>
        </div>

        {/* Brand Typography */}
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
          HOLDFAST
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-stone-400 font-mono tracking-wider uppercase">
          Precision Agriculture &bull; Space Weather Advisor for Alexa+
        </p>

        {/* Loading Progress Bar */}
        <div className="mt-8 w-48 h-1 rounded-full bg-stone-800/80 overflow-hidden">
          <div className="w-full h-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-lime-400 rounded-full animate-splash-bar" />
        </div>

        {/* Skip button for impatient users */}
        <button
          type="button"
          onClick={onComplete}
          className="mt-6 text-xs font-mono text-stone-500 hover:text-stone-300 transition-colors cursor-pointer"
        >
          Skip &rarr;
        </button>
      </div>
    </div>
  );
};
