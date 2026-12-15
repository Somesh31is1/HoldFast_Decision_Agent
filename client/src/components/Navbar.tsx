import React, { useState, useEffect } from 'react';
import {
  Satellite,
  Volume2,
  VolumeX,
  Menu,
  X,
  ShieldCheck,
  Radio,
  Clock,
  Sparkles,
  LogIn,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { isAudioEnabled, setAudioEnabled, playUiClick } from '../services/audioEffects.js';
import { type FarmerProfile } from '../services/authService.js';
import { type AuthModalMode } from './FarmerAuthModal.js';

interface NavbarProps {
  liveConnected: boolean;
  onEmergencyCheck: () => void;
  farmer: FarmerProfile | null;
  onOpenAuth: (mode: AuthModalMode) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  liveConnected,
  onEmergencyCheck,
  farmer,
  onOpenAuth,
}) => {
  const [utcTime, setUtcTime] = useState<string>('');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    setSoundOn(isAudioEnabled());

    const updateClock = () => {
      const now = new Date();
      setUtcTime(
        now.toISOString().substring(11, 19) + ' UTC'
      );
    };

    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setAudioEnabled(next);
    if (next) playUiClick();
  };

  return (
    <header className="sticky top-0 z-50 glass-panel border-b border-white/10 bg-[#060708]/85 backdrop-blur-2xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        {/* Brand Identity */}
        <a
          href="#top"
          onClick={() => playUiClick()}
          className="flex items-center gap-3.5 group cursor-pointer"
        >
          <div className="relative">
            <div className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-emerald-500/40 via-cyan-400/20 to-lime-400/30 blur-md opacity-75 group-hover:opacity-100 transition duration-300" />
            <div className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-green-700 flex items-center justify-center border border-emerald-300/30 shadow-lg shadow-emerald-950/70 group-hover:scale-105 transition-transform duration-300">
              <Satellite className="w-5 h-5 text-stone-950 stroke-[2.3]" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white block leading-none">
                HOLDFAST
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Alexa+ MCP
              </span>
            </div>
            <span className="text-[11px] text-stone-400 font-medium tracking-wide mt-1 block">
              Precision Agri-Space Weather Advisor
            </span>
          </div>
        </a>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-5 xl:gap-7 text-xs font-semibold text-stone-300 uppercase tracking-wider">
          <a
            href="#mission-control"
            onClick={() => playUiClick()}
            className="hover:text-emerald-400 transition-colors py-2"
          >
            Mission Control
          </a>
          <a
            href="#telemetry-deck"
            onClick={() => playUiClick()}
            className="hover:text-emerald-400 transition-colors py-2"
          >
            Planting Report
          </a>
          <a
            href="#storm-simulator"
            onClick={() => playUiClick()}
            className="hover:text-amber-400 transition-colors py-2"
          >
            Storm Simulator
          </a>
          <a
            href="#field-registry"
            onClick={() => playUiClick()}
            className="hover:text-emerald-400 transition-colors py-2"
          >
            Saved Fields
          </a>
          <a
            href="#physics-engine"
            onClick={() => playUiClick()}
            className="hover:text-cyan-400 transition-colors py-2"
          >
            Science &amp; Physics
          </a>
          <a
            href="#noaa-feed"
            onClick={() => playUiClick()}
            className="hover:text-emerald-400 transition-colors py-2"
          >
            Live NOAA SWPC
          </a>
        </nav>

        {/* Live Telemetry Tickers & Controls */}
        <div className="hidden md:flex items-center gap-2.5">
          {/* UTC Clock */}
          <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-900/90 border border-white/8 text-xs font-mono text-stone-300 shadow-inner">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span>{utcTime || '00:00:00 UTC'}</span>
          </div>

          {/* Cloud API Connection Indicator */}
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono font-medium transition-colors ${
              liveConnected
                ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-950/40 border-amber-500/30 text-amber-300'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${liveConnected ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`} />
            <span>{liveConnected ? 'AWS Lambda LIVE' : 'Offline Mode'}</span>
          </div>

          {/* Sound FX Toggle Button */}
          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={soundOn ? 'Disable UI sound effects' : 'Enable UI sound effects'}
            className="p-2 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-white/10 text-stone-300 hover:text-white transition-all cursor-pointer"
            title={soundOn ? 'Sound Effects Active' : 'Sound Effects Muted'}
          >
            {soundOn ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-stone-500" />
            )}
          </button>

          {/* Farmer Auth / Operator Session Button */}
          {farmer ? (
            <button
              type="button"
              onClick={() => {
                playUiClick();
                onOpenAuth('login');
              }}
              aria-label={`Open operator profile for ${farmer.username}`}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-500/35 text-emerald-200 text-xs font-semibold transition-all focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none cursor-pointer"
              title={`Signed in as ${farmer.email}`}
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="max-w-[110px] truncate">{farmer.username}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                playUiClick();
                onOpenAuth('login');
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-white/12 hover:border-emerald-500/40 text-stone-200 hover:text-emerald-300 text-xs font-semibold transition-all focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-emerald-400" />
              <span>Farmer Login</span>
            </button>
          )}

          {/* Direct Emergency Check Button */}
          <button
            type="button"
            onClick={() => {
              playUiClick();
              onEmergencyCheck();
            }}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-lime-400 hover:from-emerald-400 hover:to-lime-300 text-stone-950 font-bold px-4 py-2 rounded-xl text-xs tracking-wide uppercase shadow-lg shadow-emerald-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 stroke-[2.4]" />
            <span>Check Drift</span>
          </button>
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playUiClick();
              onOpenAuth('login');
            }}
            aria-label={farmer ? `Open operator profile for ${farmer.username}` : 'Open farmer login'}
            className={`p-2 rounded-xl border text-xs font-semibold cursor-pointer ${
              farmer
                ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-300'
                : 'bg-stone-900 border-white/10 text-stone-300'
            }`}
          >
            {farmer ? <UserCheck className="w-4 h-4 text-emerald-400" /> : <LogIn className="w-4 h-4 text-emerald-400" />}
          </button>
          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={soundOn ? 'Disable UI sound effects' : 'Enable UI sound effects'}
            className="p-2 rounded-xl bg-stone-900 border border-white/10 text-stone-300 cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-stone-500" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl bg-stone-900 border border-white/10 text-stone-300 cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5 text-stone-100" /> : <Menu className="w-5 h-5 text-stone-100" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#060708]/98 backdrop-blur-2xl px-6 py-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/10 text-xs font-mono text-stone-400">
            <span>{utcTime}</span>
            <span className={liveConnected ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
              {liveConnected ? 'AWS Connected' : 'Offline Engine'}
            </span>
          </div>

          <div className="flex flex-col space-y-3 text-sm font-semibold text-stone-200">
            <a
              href="#mission-control"
              onClick={() => {
                setMobileMenuOpen(false);
                playUiClick();
              }}
              className="py-2 hover:text-emerald-400"
            >
              Mission Control &amp; Voice
            </a>
            <a
              href="#telemetry-deck"
              onClick={() => {
                setMobileMenuOpen(false);
                playUiClick();
              }}
              className="py-2 hover:text-emerald-400"
            >
              Planting Safety Diagnostics
            </a>
            <a
              href="#storm-simulator"
              onClick={() => {
                setMobileMenuOpen(false);
                playUiClick();
              }}
              className="py-2 hover:text-amber-400"
            >
              Solar Storm Simulator
            </a>
            <a
              href="#field-registry"
              onClick={() => {
                setMobileMenuOpen(false);
                playUiClick();
              }}
              className="py-2 hover:text-emerald-400"
            >
              Saved Farm Fields
            </a>
            <a
              href="#physics-engine"
              onClick={() => {
                setMobileMenuOpen(false);
                playUiClick();
              }}
              className="py-2 hover:text-cyan-400"
            >
              Science &amp; Appleton-Hartree
            </a>
            <a
              href="#noaa-feed"
              onClick={() => {
                setMobileMenuOpen(false);
                playUiClick();
              }}
              className="py-2 hover:text-emerald-400"
            >
              Raw NOAA Telemetry
            </a>
          </div>

          {/* Mobile Farmer Auth Actions */}
          <div className="pt-2 border-t border-white/10">
            {farmer ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  playUiClick();
                  onOpenAuth('login');
                }}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-950/50 border border-emerald-500/30 text-emerald-200 text-xs font-semibold cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  <span>Operator: {farmer.username}</span>
                </span>
                <span className="font-mono text-[11px] text-emerald-400">Session</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    playUiClick();
                    onOpenAuth('login');
                  }}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-stone-900 border border-white/12 text-stone-200 text-xs font-semibold cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-emerald-400" />
                  <span>Farmer Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    playUiClick();
                    onOpenAuth('signup');
                  }}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-950/60 border border-emerald-500/35 text-emerald-300 text-xs font-semibold cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-emerald-400" />
                  <span>Register</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              playUiClick();
              onEmergencyCheck();
            }}
            className="w-full mt-4 flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-lime-400 text-stone-950 font-bold py-3 rounded-xl text-sm cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 stroke-[2.4]" />
            <span>Check Planting Viability</span>
          </button>
        </div>
      )}
    </header>
  );
};
