import React from 'react';
import { Mic, Volume2, Sparkles, Radio, MessageSquare } from 'lucide-react';

export type AlexaState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface AlexaRingProps {
  state: AlexaState;
  onClick: () => void;
  lastQuery: string;
  lastReply: string;
  onQuickQuery: (query: string) => void;
}

export const AlexaRing: React.FC<AlexaRingProps> = ({
  state,
  onClick,
  lastQuery,
  lastReply,
  onQuickQuery,
}) => {
  return (
    <div className="flex flex-col justify-between h-full p-8 sm:p-10 text-center space-y-8">
      {/* Top Console Header */}
      <div className="w-full flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-3 h-3 rounded-full bg-cyan-400 animate-ping" />
          <span className="text-sm font-bold tracking-wider text-cyan-300 uppercase">
            Alexa+ Voice Station
          </span>
        </div>
        <span className="text-xs font-mono text-slate-300 bg-slate-800/90 px-3.5 py-1.5 rounded-full border border-slate-700 shadow-sm">
          Amazon Bedrock &amp; MCP
        </span>
      </div>

      {/* Center Interactive Ring */}
      <div className="relative my-auto flex flex-col items-center py-6">
        {/* Huge Glowing Interactive Halo */}
        <div
          className={`relative w-52 h-52 sm:w-56 sm:h-56 rounded-full flex items-center justify-center cursor-pointer transition-all duration-500 shadow-2xl ${
            state === 'listening'
              ? 'alexa-ring-listening'
              : state === 'thinking'
              ? 'alexa-ring-thinking'
              : state === 'speaking'
              ? 'alexa-ring-speaking'
              : 'alexa-ring-idle hover:scale-105'
          }`}
          onClick={onClick}
          title="Click or tap to speak to Holdfast Alexa Decision Agent"
        >
          {/* Inner Audio Core */}
          <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-full bg-slate-950 flex flex-col items-center justify-center border-2 border-cyan-500/30 shadow-inner">
            {state === 'listening' ? (
              <div className="flex items-center space-x-2">
                {[0.2, 0.4, 0.6, 0.8, 0.4].map((delay, i) => (
                  <div
                    key={i}
                    className="w-2 bg-cyan-400 rounded-full animate-bounce"
                    style={{ height: '36px', animationDelay: `${delay}s` }}
                  />
                ))}
              </div>
            ) : state === 'thinking' ? (
              <Sparkles className="w-14 h-14 text-cyan-300 animate-pulse" />
            ) : state === 'speaking' ? (
              <Volume2 className="w-14 h-14 text-cyan-400 animate-pulse" />
            ) : (
              <Mic className="w-14 h-14 text-cyan-400 transition-transform group-hover:scale-110" />
            )}
          </div>
        </div>

        {/* State Label Pill */}
        <div className="mt-7">
          <span
            className={`inline-flex items-center px-6 py-2 rounded-full text-sm font-bold tracking-wide border shadow-xl ${
              state === 'listening'
                ? 'bg-cyan-950 border-cyan-400 text-cyan-300 animate-pulse'
                : state === 'thinking'
                ? 'bg-purple-950 border-purple-400 text-purple-300 animate-pulse'
                : state === 'speaking'
                ? 'bg-blue-950 border-blue-400 text-blue-300'
                : 'bg-slate-900 border-slate-700 text-slate-200'
            }`}
          >
            {state === 'listening' && '🎙️ Listening... Speak naturally'}
            {state === 'thinking' && '🧠 Analyzing space weather & ionosphere...'}
            {state === 'speaking' && '🔊 Alexa speaking guidance...'}
            {state === 'idle' && 'Tap ring or click to speak with Alexa+'}
          </span>
        </div>
      </div>

      {/* Voice Transcript Bubbles */}
      <div className="w-full space-y-3.5 text-left">
        {lastQuery && (
          <div className="p-4 bg-slate-900/90 rounded-2xl border border-slate-800 text-sm shadow-md">
            <span className="text-slate-400 font-bold uppercase tracking-wider text-xs block mb-1">
              Farmer Spoke:
            </span>
            <p className="text-white font-medium italic">"{lastQuery}"</p>
          </div>
        )}

        {lastReply && (
          <div className="p-5 bg-gradient-to-r from-cyan-950/60 via-slate-900 to-blue-950/40 rounded-2xl border border-cyan-500/40 text-sm shadow-xl">
            <span className="text-cyan-400 font-bold uppercase tracking-wider text-xs block mb-1.5 flex items-center">
              <Radio className="w-4 h-4 mr-2 animate-pulse" /> Holdfast Alexa Advisor:
            </span>
            <p className="text-cyan-100 font-medium leading-relaxed">{lastReply}</p>
          </div>
        )}
      </div>

      {/* Big Reactive Suggested Questions Chips */}
      <div className="w-full pt-4 border-t border-slate-800 text-left">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-3 flex items-center">
          <MessageSquare className="w-4 h-4 mr-2 text-cyan-400" /> Suggested Voice Prompts:
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            'Can I plant North field today?',
            'What is the space weather right now?',
            'Check my current GPS location',
            'Is South field safe from solar storms?',
          ].map((prompt, i) => (
            <button
              key={i}
              onClick={() => onQuickQuery(prompt)}
              className="text-sm bg-slate-900/90 hover:bg-slate-800 hover:text-cyan-300 hover:border-cyan-400 text-slate-200 p-3.5 rounded-2xl border border-slate-700 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] text-left cursor-pointer font-medium"
            >
              "{prompt}"
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
