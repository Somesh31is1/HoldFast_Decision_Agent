import React from 'react';
import { Mic, Volume2, Sparkles, MessageCircle, VolumeX } from 'lucide-react';

export type AlexaState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface AlexaRingProps {
  state: AlexaState;
  onClick: () => void;
  onStopSpeaking?: () => void;
  micReady?: boolean;
  interimQuery?: string;
  lastQuery: string;
  lastReply: string;
  onQuickQuery: (query: string) => void;
  fieldName?: string;
}

export const AlexaRing: React.FC<AlexaRingProps> = ({
  state,
  onClick,
  onStopSpeaking,
  micReady = false,
  interimQuery,
  lastQuery,
  lastReply,
  onQuickQuery,
  fieldName,
}) => {
  const shownQuery = state === 'listening' && interimQuery ? interimQuery : lastQuery;

  return (
    <div className="surface-card rounded-[2rem] p-8 sm:p-10 flex flex-col justify-between h-full min-h-[580px] space-y-8 transition-all duration-300">
      {/* Top Status Strip */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
          </span>
          <span className="text-sm font-semibold text-stone-200 tracking-wide">
            Alexa+ Voice Assistant
          </span>
        </div>

        <span className="text-xs font-medium text-emerald-300 bg-emerald-950/70 border border-emerald-500/25 px-3.5 py-1.5 rounded-full">
          {state === 'listening'
            ? 'Mic Live'
            : state === 'speaking'
            ? 'Speaking'
            : state === 'thinking'
            ? 'Checking'
            : 'Ready to Listen'}
        </span>
      </div>

      {/* Friendly Headline */}
      <div className="text-center space-y-2">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-50 tracking-tight">
          Ask About Today&apos;s Planting
        </h2>
        <p className="text-sm text-stone-400 max-w-md mx-auto leading-relaxed">
          Tap the microphone orb and speak naturally about{' '}
          <span className="text-emerald-400 font-medium">{fieldName || 'your field'}</span>.
        </p>
      </div>

      {/* Center Glowing Microphone Orb */}
      <div className="flex flex-col items-center justify-center py-4">
        <button
          type="button"
          onClick={onClick}
          aria-label={
            state === 'listening' || state === 'speaking'
              ? 'Tap to stop voice assistant'
              : 'Tap to speak with Alexa'
          }
          className={`group relative w-44 h-44 sm:w-48 sm:h-48 rounded-full flex items-center justify-center cursor-pointer focus:outline-none ${
            state === 'listening'
              ? 'alexa-orb-listening'
              : state === 'thinking'
              ? 'alexa-orb-thinking'
              : state === 'speaking'
              ? 'alexa-orb-speaking'
              : 'alexa-orb-idle hover:scale-[1.04] active:scale-[0.97]'
          }`}
        >
          {/* Inner Warm Charcoal Disc */}
          <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-full bg-[#0F100E] flex flex-col items-center justify-center border border-emerald-400/25 shadow-inner transition-transform duration-300">
            {state === 'listening' ? (
              <div className="flex items-center space-x-2">
                {[0.15, 0.35, 0.55, 0.35, 0.15].map((delay, i) => (
                  <div
                    key={i}
                    className="w-2 bg-emerald-400 rounded-full animate-bounce"
                    style={{ height: '32px', animationDelay: `${delay}s` }}
                  />
                ))}
              </div>
            ) : state === 'thinking' ? (
              <Sparkles className="w-12 h-12 text-amber-300 animate-pulse" />
            ) : state === 'speaking' ? (
              <Volume2 className="w-12 h-12 text-lime-300 animate-pulse" />
            ) : (
              <Mic className="w-12 h-12 text-emerald-400 transition-transform duration-300 group-hover:scale-110" />
            )}
          </div>
        </button>

        {/* Simple Human Status Badge */}
        <div className="mt-6">
          <span
            className={`inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs sm:text-sm font-semibold border transition-all duration-300 ${
              state === 'listening'
                ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-300'
                : state === 'thinking'
                ? 'bg-amber-950/80 border-amber-400/50 text-amber-300'
                : state === 'speaking'
                ? 'bg-lime-950/80 border-lime-400/50 text-lime-200'
                : 'bg-stone-900/90 border-white/10 text-stone-300'
            }`}
          >
            {state === 'listening' &&
              (interimQuery
                ? 'Hearing you — pause briefly or tap orb to send'
                : micReady
                ? 'Mic live — speak your question now'
                : 'Opening microphone...')}
            {state === 'thinking' && 'Asking Gemini with live field data...'}
            {state === 'speaking' && 'Alexa speaking... (tap orb to stop)'}
            {state === 'idle' && 'Tap the microphone to talk'}
          </span>
        </div>
      </div>

      {/* Live Conversation Transcript */}
      {(shownQuery || lastReply) && (
        <div className="space-y-3 text-left">
          {shownQuery && (
            <div className="p-4 rounded-2xl bg-stone-900/80 border border-white/8 text-sm">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 block mb-1">
                {state === 'listening' ? 'Hearing Live...' : 'You Asked'}
              </span>
              <p className="text-stone-100 font-medium">&ldquo;{shownQuery}&rdquo;</p>
            </div>
          )}

          {lastReply && (
            <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-sm">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" /> Alexa Answer
                </span>
                {state === 'speaking' && (
                  <button
                    type="button"
                    onClick={() => onStopSpeaking?.()}
                    className="text-xs font-semibold text-stone-300 hover:text-stone-100 bg-stone-900/80 px-2.5 py-1 rounded-lg border border-white/10 flex items-center gap-1 cursor-pointer"
                  >
                    <VolumeX className="w-3.5 h-3.5" /> Stop Voice
                  </button>
                )}
              </div>
              <p className="text-stone-100 leading-relaxed">{lastReply}</p>
            </div>
          )}
        </div>
      )}

      {/* Spacious Tap-to-Ask Suggestions */}
      <div className="pt-4 border-t border-white/8 space-y-3">
        <span className="text-xs font-semibold text-stone-400 flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-emerald-400" />
          Or tap a quick question:
        </span>
        <div className="flex flex-col gap-2.5">
          {[
            'What is the Kp at this location?',
            fieldName
              ? `Can I plant ${fieldName} today?`
              : 'Can I plant my field today?',
            'What is the expected tractor drift right now?',
          ].map((prompt, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onQuickQuery(prompt)}
              className="w-full text-left text-sm font-medium text-stone-200 bg-stone-900/80 hover:bg-stone-800/90 hover:text-emerald-300 border border-white/8 hover:border-emerald-500/40 px-4 py-3 rounded-2xl transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer"
            >
              &ldquo;{prompt}&rdquo;
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
