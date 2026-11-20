import React from 'react';
import { Satellite, Award, Terminal, Cloud } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-white/10 bg-[#040608] pt-16 pb-12 text-stone-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Top Split: Brand + Hackathon Badges */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-green-700 flex items-center justify-center text-stone-950 font-bold shadow-lg shadow-emerald-950/70">
                <Satellite className="w-5 h-5" />
              </div>
              <div>
                <span className="font-display font-bold text-lg text-white block leading-none">
                  HOLDFAST
                </span>
                <span className="text-xs text-stone-400 font-mono">
                  Smart Planting &bull; Tractor GPS Guidance
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-stone-400 leading-relaxed max-w-md">
              An intelligent, voice-first decision agent built for <strong>Alexa+</strong>, <strong>AWS Serverless</strong>, and the <strong>Model Context Protocol (MCP)</strong> to protect precision planting rigs from space weather and ionospheric RTK auto-steer drift.
            </p>
          </div>

          {/* Hackathon Alignment Badges */}
          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-stone-900/60 border border-white/8 space-y-2">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs uppercase tracking-wider">
                <Award className="w-4 h-4" />
                <span>Alexa+ Track</span>
              </div>
              <p className="text-[11px] text-stone-400 leading-relaxed">
                Full-duplex zero-delay voice decision agent with strict audio tokens and hands-free cab operation.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-stone-900/60 border border-white/8 space-y-2">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-wider">
                <Cloud className="w-4 h-4" />
                <span>AWS Serverless</span>
              </div>
              <p className="text-[11px] text-stone-400 leading-relaxed">
                100% serverless deployment on AWS Lambda, Amazon API Gateway, and Amazon DynamoDB.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-stone-900/60 border border-white/8 space-y-2">
              <div className="flex items-center gap-2 text-cyan-400 font-bold text-xs uppercase tracking-wider">
                <Terminal className="w-4 h-4" />
                <span>Open Source MCP</span>
              </div>
              <p className="text-[11px] text-stone-400 leading-relaxed">
                MIT Licensed Model Context Protocol server over Streamable HTTP and live NOAA SWPC telemetry.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Strip */}
        <div className="pt-8 border-t border-white/8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-stone-500">
          <div className="flex items-center gap-2">
            <span>&copy; {new Date().getFullYear()} Holdfast Project</span>
            <span>&bull;</span>
            <span>Open Source under MIT License</span>
          </div>

          <div className="flex items-center gap-4 text-stone-400">
            <span>Google Gemini 2.5 Flash</span>
            <span>&bull;</span>
            <span>NOAA SWPC</span>
            <span>&bull;</span>
            <span>Appleton-Hartree Physics Engine</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
