import React, { useState } from 'react';
import {
  Bookmark,
  Plus,
  Sprout,
  Navigation,
  Sparkles,
  X,
  Check,
} from 'lucide-react';
import { type FarmLocation } from '../config.js';
import { playUiClick } from '../services/audioEffects.js';

interface FieldRegistryProps {
  fields: FarmLocation[];
  selectedLocation: { latitude: number; longitude: number; name?: string };
  onSelectField: (loc: { latitude: number; longitude: number; name?: string }) => void;
  onAskAboutField: (fieldName: string) => void;
  onSaveField: (field: { name: string; cropType: string; latitude: number; longitude: number }) => Promise<void>;
}

const COMMON_CROPS = [
  'Corn',
  'Soybeans',
  'Wheat',
  'Cotton',
  'Rice',
  'Canola',
  'Sunflowers',
  'Sugar Beets',
  'Potatoes',
  'Alfalfa',
  'Barley',
  'Sorghum',
];

export const FieldRegistry: React.FC<FieldRegistryProps> = ({
  fields,
  selectedLocation,
  onSelectField,
  onAskAboutField,
  onSaveField,
}) => {
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [name, setName] = useState<string>('');
  const [crop, setCrop] = useState<string>('Corn');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const handleOpenModal = () => {
    playUiClick();
    setName(selectedLocation.name || `Field Plot (${selectedLocation.latitude.toFixed(2)}°)`);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    try {
      await onSaveField({
        name: name.trim(),
        cropType: crop.trim() || 'General Crop',
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
      });

      setModalOpen(false);
      setName('');
      setToastMsg(`Field "${name.trim()}" successfully registered to Amazon DynamoDB.`);
      setTimeout(() => setToastMsg(null), 4500);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400 block mb-1">
            Amazon DynamoDB Acreage Registry
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Your Farm Fields &amp; Crop Portfolio
          </h2>
          <p className="text-sm sm:text-base text-stone-400 max-w-2xl mt-1 leading-relaxed">
            Registered planting acreage stored in your cloud database. Click any field to reposition satellite optics and ask Alexa for row viability.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenModal}
          className="inline-flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-lime-400 hover:from-emerald-400 hover:to-lime-300 text-stone-950 font-bold px-5 py-3 rounded-2xl text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-emerald-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.4]" />
          <span>Save Current GPS Pin</span>
        </button>
      </div>

      {toastMsg && (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 text-sm animate-fade-in">
          <Check className="w-5 h-5 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Grid of Saved Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {fields.map((field) => {
          const isSelected =
            Math.abs(selectedLocation.latitude - field.latitude) < 0.001 &&
            Math.abs(selectedLocation.longitude - field.longitude) < 0.001;

          return (
            <div
              key={field.fieldId}
              className={`glass-panel rounded-3xl p-6 sm:p-7 border transition-all duration-300 flex flex-col justify-between space-y-6 ${
                isSelected
                  ? 'glass-glow-emerald bg-emerald-950/30 border-emerald-400'
                  : 'hover:border-white/20'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                      <Sprout className="w-4 h-4" />
                    </span>
                    <h3 className="font-display font-bold text-lg text-white">
                      {field.name}
                    </h3>
                  </div>
                  <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-amber-950/60 border border-amber-500/30 text-amber-300">
                    {field.cropType || 'General Crop'}
                  </span>
                </div>

                <div
                  className={`w-3.5 h-3.5 rounded-full mt-1 shrink-0 ${
                    isSelected
                      ? 'bg-emerald-400 ring-4 ring-emerald-500/30'
                      : 'bg-stone-700'
                  }`}
                  title={isSelected ? 'Active Field' : 'Click to select'}
                />
              </div>

              <div className="pt-4 border-t border-white/8 space-y-2 text-xs font-mono text-stone-400">
                <div className="flex justify-between">
                  <span>GPS Latitude:</span>
                  <span className="text-stone-200">{field.latitude.toFixed(4)}° N</span>
                </div>
                <div className="flex justify-between">
                  <span>GPS Longitude:</span>
                  <span className="text-stone-200">
                    {field.longitude ? `${Math.abs(field.longitude).toFixed(4)}° W` : 'N/A'}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playUiClick();
                    onSelectField({
                      latitude: field.latitude,
                      longitude: field.longitude,
                      name: field.name,
                    });
                    document.getElementById('mission-control')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-stone-900/90 hover:bg-stone-800 text-stone-200 hover:text-emerald-300 border border-white/10 hover:border-emerald-500/40 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Fly to Field</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playUiClick();
                    onSelectField({
                      latitude: field.latitude,
                      longitude: field.longitude,
                      name: field.name,
                    });
                    onAskAboutField(field.name);
                  }}
                  className="p-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold transition-all cursor-pointer"
                  title="Ask Alexa about this field"
                >
                  <Sparkles className="w-4 h-4 stroke-[2.4]" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Save Field Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="glass-panel-elevated rounded-3xl p-6 sm:p-8 max-w-lg w-full space-y-6 border border-white/15 animate-fade-in"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-emerald-950 border border-emerald-500/30 text-emerald-400">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-xl text-white">
                    Register Field Location
                  </h3>
                  <p className="text-xs text-stone-400">
                    Store this GPS pin in Amazon DynamoDB for Alexa voice queries.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-stone-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-mono font-semibold uppercase text-stone-300 mb-1.5">
                  Field Display Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. North 80 Corn Plot, Section 14..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#080B0E] border border-white/15 rounded-xl px-4 py-3 text-sm text-white placeholder-stone-500 focus:outline-none focus:border-emerald-400 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-mono font-semibold uppercase text-stone-300 mb-1.5">
                  Primary Crop
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Corn, Soybeans, Wheat, Cotton..."
                  value={crop}
                  onChange={(e) => setCrop(e.target.value)}
                  className="w-full bg-[#080B0E] border border-white/15 rounded-xl px-4 py-3 text-sm text-white placeholder-stone-500 focus:outline-none focus:border-emerald-400 transition-colors"
                />

                {/* Common Crop Quick Badges */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {COMMON_CROPS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCrop(c)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                        crop === c
                          ? 'bg-emerald-500 text-stone-950 border-emerald-400 font-bold'
                          : 'bg-stone-900 text-stone-300 border-white/10 hover:border-emerald-500/40'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-stone-900/80 border border-white/8 text-xs font-mono text-stone-400 flex items-center justify-between">
                <span>Coordinates:</span>
                <span className="text-stone-200">
                  {selectedLocation.latitude.toFixed(4)}° N,{' '}
                  {selectedLocation.longitude.toFixed(4)}° W
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold text-stone-400 hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !name.trim()}
                className="bg-gradient-to-r from-emerald-500 to-lime-400 hover:from-emerald-400 hover:to-lime-300 text-stone-950 font-bold px-6 py-2.5 rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-emerald-500/20 disabled:opacity-50 transition-all cursor-pointer"
              >
                {isSubmitting ? 'Saving to DynamoDB...' : 'Save Field'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
