import React, { useState } from 'react';
import {
  Mic,
  Volume2,
  VolumeX,
  Sparkles,
  Send,
  Radio,
  RotateCcw,
  Bot,
  User,
} from 'lucide-react';
import { playUiClick, playMicActivate } from '../services/audioEffects.js';

export type AlexaState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface AlexaVoiceDeckProps {
  state: AlexaState;
  onToggleVoice: () => void;
  onStopSpeaking: () => void;
  micReady: boolean;
  interimQuery?: string;
  lastQuery: string;
  lastReply: string;
  onAskQuery: (query: string) => void;
  fieldName?: string;
}

export const AlexaVoiceDeck: React.FC<AlexaVoiceDeckProps> = ({
  state,
  onToggleVoice,
  onStopSpeaking,
  micReady,
  interimQuery,
  lastQuery,
  lastReply,
  onAskQuery,
  fieldName,
}) => {
  const [typedInput, setTypedInput] = useState<string>('');

  const currentDisplayQuery =
    state === 'listening' && interimQuery ? interimQuery : lastQuery;

  const handleOrbClick = () => {
    playMicActivate();
    onToggleVoice();
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedInput.trim()) return;
    playUiClick();
    onAskQuery(typedInput.trim());
    setTypedInput('');
  };

  const quickPrompts = [
    fieldName ? `Can I plant ${fieldName} today?` : 'Can I plant today?',
    'What is the planetary Kp index right now?',
    'What is the expected auto-steer drift?',
    'List all my saved farm fields & crops',
  ];

  return (
    <div className="glass-panel-elevated rounded-3xl p-6 sm:p-8 flex flex-col justify-between h-full min-h-[620px] relative overflow-hidden border border-white/12 shadow-2xl">
      {/* Top Header Strip */}
      <div className="flex items-center justify-between pb-4 border-b border-white/8">
        <div className="flex items-center gap-3">
          <div className="relative flex h-3 w-3">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                state === 'listening'
                  ? 'bg-emerald-400'
                  : state === 'thinking'
                  ? 'bg-amber-400'
                  : state === 'speaking'
                  ? 'bg-lime-400'
                  : 'bg-emerald-500'
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-3 w-3 ${
                state === 'listening'
                  ? 'bg-emerald-400'
                  : state === 'thinking'
                  ? 'bg-amber-400'
                  : state === 'speaking'
                  ? 'bg-lime-400'
                  : 'bg-emerald-500'
              }`}
            />
          </div>
          <div>
            <span className="font-display font-bold text-sm tracking-wide text-white block">
              Alexa+ Decision Engine
            </span>
            <span className="text-[11px] text-stone-400 font-mono">
              Google Gemini 2.5 Flash &bull; Voice Grounded
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-mono font-semibold uppercase tracking-wider border transition-all ${
              state === 'listening'
                ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300 animate-pulse'
                : state === 'thinking'
                ? 'bg-amber-950/80 border-amber-500/50 text-amber-300'
                : state === 'speaking'
                ? 'bg-lime-950/80 border-lime-500/50 text-lime-300'
                : 'bg-stone-900 border-white/10 text-stone-400'
            }`}
          >
            {state === 'listening'
              ? 'Mic Listening'
              : state === 'thinking'
              ? 'Processing Physics'
              : state === 'speaking'
              ? 'Voice Speaking'
              : 'Voice Ready'}
          </span>
        </div>
      </div>

      {/* Main Interactive Center Orb */}
      <div className="flex flex-col items-center justify-center py-6 sm:py-8 my-auto">
        <div className="relative group">
          {/* Pulsing Outer Auroral Ring */}
          <div
            className={`absolute -inset-4 sm:-inset-6 rounded-full blur-2xl transition-opacity duration-700 pointer-events-none ${
              state === 'listening'
                ? 'bg-emerald-500/40 opacity-100'
                : state === 'thinking'
                ? 'bg-amber-500/35 opacity-100'
                : state === 'speaking'
                ? 'bg-lime-500/35 opacity-100'
                : 'bg-emerald-500/15 opacity-60 group-hover:opacity-90'
            }`}
          />

          {/* Interactive Voice Orb Button */}
          <button
            type="button"
            onClick={handleOrbClick}
            aria-label={
              state === 'listening' || state === 'speaking'
                ? 'Stop voice assistant'
                : 'Tap to speak with Alexa'
            }
            className={`relative w-40 h-40 sm:w-48 sm:h-48 rounded-full flex items-center justify-center cursor-pointer focus:outline-none transition-transform duration-300 ${
              state === 'listening'
                ? 'voice-orb-listening scale-105'
                : state === 'thinking'
                ? 'voice-orb-thinking'
                : state === 'speaking'
                ? 'voice-orb-speaking scale-102'
                : 'voice-orb-idle hover:scale-105 active:scale-95'
            }`}
          >
            {/* Inner Dark Acoustic Cavity */}
            <div className="w-32 h-32 sm:w-38 sm:h-38 rounded-full bg-[#080B0E] flex flex-col items-center justify-center border border-white/15 shadow-2xl relative overflow-hidden">
              {state === 'listening' ? (
                /* Dynamic Audio Frequency Visualizer */
                <div className="flex items-center gap-1.5 h-12">
                  {[0.4, 0.7, 1.0, 0.6, 0.9, 0.5, 0.8, 0.4].map((scale, i) => (
                    <div
                      key={i}
                      className="w-1.5 bg-gradient-to-t from-emerald-500 to-lime-300 rounded-full animate-pulse"
                      style={{
                        height: `${Math.round(scale * 36)}px`,
                        animationDelay: `${i * 0.12}s`,
                      }}
                    />
                  ))}
                </div>
              ) : state === 'thinking' ? (
                <div className="flex flex-col items-center gap-1">
                  <Sparkles className="w-10 h-10 text-amber-400 animate-spin" />
                  <span className="text-[10px] font-mono text-amber-300 uppercase">Analyzing</span>
                </div>
              ) : state === 'speaking' ? (
                <div className="flex flex-col items-center gap-1">
                  <Volume2 className="w-10 h-10 text-lime-400 animate-pulse" />
                  <span className="text-[10px] font-mono text-lime-300 uppercase">Speaking</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1 text-emerald-400 group-hover:scale-110 transition-transform">
                  <Mic className="w-11 h-11 stroke-[2.2]" />
                  <span className="text-[11px] font-mono text-stone-400 uppercase tracking-wider">
                    Tap to Talk
                  </span>
                </div>
              )}
            </div>
          </button>
        </div>

        {/* Dynamic Status Helper Text */}
        <div className="mt-5 text-center">
          <p className="text-xs sm:text-sm font-medium text-stone-300">
            {state === 'listening' &&
              (interimQuery
                ? `“${interimQuery}”`
                : micReady
                ? 'Listening... speak naturally to Alexa'
                : 'Connecting microphone...')}
            {state === 'thinking' && 'Querying NOAA telemetry & running Appleton-Hartree plasma physics...'}
            {state === 'speaking' && 'Holdfast is answering out loud...'}
            {state === 'idle' && (
              <span>
                Tap the orb or use the chat bar below for{' '}
                <strong className="text-emerald-400">{fieldName || 'your field'}</strong>
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Live Conversation Terminal (User Question & Alexa Answer) */}
      {(currentDisplayQuery || lastReply) && (
        <div className="space-y-3 mb-4 max-h-56 overflow-y-auto pr-1">
          {currentDisplayQuery && (
            <div className="p-3.5 rounded-2xl bg-stone-900/80 border border-white/10 text-xs flex items-start gap-3">
              <div className="p-1.5 rounded-lg bg-stone-800 text-stone-300 shrink-0 mt-0.5">
                <User className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1">
                <span className="text-[10px] font-mono text-stone-400 uppercase tracking-wider block">
                  You Asked
                </span>
                <p className="text-stone-100 font-semibold mt-0.5">
                  &ldquo;{currentDisplayQuery}&rdquo;
                </p>
              </div>
            </div>
          )}

          {lastReply && (
            <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-xs flex items-start gap-3">
              <div className="p-1.5 rounded-lg bg-emerald-900/80 text-emerald-300 shrink-0 mt-0.5">
                <Bot className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider font-bold">
                    Alexa Decision Advisor
                  </span>
                  {state === 'speaking' ? (
                    <button
                      type="button"
                      onClick={onStopSpeaking}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-rose-300 hover:text-rose-100 bg-rose-950/80 border border-rose-500/30 px-2 py-0.5 rounded cursor-pointer"
                    >
                      <VolumeX className="w-3 h-3" /> Stop Voice
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAskQuery(lastQuery || 'Can I plant today?')}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-stone-400 hover:text-stone-200 cursor-pointer"
                      title="Replay advice"
                    >
                      <RotateCcw className="w-3 h-3" /> Recheck
                    </button>
                  )}
                </div>
                <p className="text-stone-100 leading-relaxed text-sm font-normal">
                  {lastReply}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Direct Text Input & Quick Action Chips */}
      <div className="space-y-3 pt-3 border-t border-white/8">
        {/* Quick Question Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <span className="text-[11px] font-mono text-stone-400 shrink-0 mr-1 flex items-center gap-1">
            <Radio className="w-3 h-3 text-emerald-400" /> Quick:
          </span>
          {quickPrompts.map((q, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                playUiClick();
                onAskQuery(q);
              }}
              className="whitespace-nowrap px-3 py-1.5 rounded-xl bg-stone-900/90 hover:bg-stone-800 text-stone-300 hover:text-emerald-300 border border-white/8 hover:border-emerald-500/30 text-xs font-medium transition-all cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Text Input Form for Noisy Cab Environments */}
        <form onSubmit={handleTextSubmit} className="relative flex items-center">
          <input
            type="text"
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
            placeholder="Or type a question to Alexa (e.g. Can I plant today?)..."
            className="w-full bg-[#080B0E] border border-white/12 rounded-2xl pl-4 pr-12 py-3 text-xs sm:text-sm text-stone-100 placeholder-stone-500 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400/40 transition-all"
          />
          <button
            type="submit"
            disabled={!typedInput.trim()}
            className="absolute right-2 p-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:hover:bg-emerald-500 text-stone-950 font-bold transition-all cursor-pointer"
            aria-label="Submit question to Alexa"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
