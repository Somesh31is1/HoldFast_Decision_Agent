import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Search, Navigation, Layers, MapPin, Save, Mic } from 'lucide-react';
import { PRESET_FARMS } from '../config.js';

interface FarmMapProps {
  onSelectLocation: (coords: { latitude: number; longitude: number; name?: string }) => void;
  onSaveField: (field: { name: string; latitude: number; longitude: number; cropType: string }) => void;
  onAskAlexaForField?: (coords: { latitude: number; longitude: number; name?: string }) => void;
  selectedLocation: { latitude: number; longitude: number; name?: string } | null;
}

// Satellite Tile Providers (100% Real Photographic Imagery)
const SATELLITE_PROVIDERS = {
  google: {
    name: 'Google Satellite (Hybrid)',
    url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    maxZoom: 20,
    attribution: '&copy; Google Maps & Imaging Partners',
  },
  esri: {
    name: 'Esri World Imagery (Maxar)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxZoom: 19,
    attribution: '&copy; Esri, Maxar, USDA',
  },
};

export const FarmMap: React.FC<FarmMapProps> = ({
  onSelectLocation,
  onSaveField,
  onAskAlexaForField,
  selectedLocation,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const currentTileLayerRef = useRef<L.TileLayer | null>(null);
  const activeMarkerRef = useRef<L.Marker | null>(null);

  const [providerKey, setProviderKey] = useState<'google' | 'esri'>('google');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldCrop, setNewFieldCrop] = useState('Corn');
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  // Initialize Leaflet Map with Photographic Satellite Layer
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Center initially on North Dakota agricultural basin
    const map = L.map(mapContainerRef.current, {
      center: [48.2145, -98.3412],
      zoom: 13,
      zoomControl: false,
    });

    // Add zoom control in top right
    L.control.zoom({ position: 'topright' }).addTo(map);

    // Initial Photographic Satellite Tile Layer
    const tileProvider = SATELLITE_PROVIDERS[providerKey];
    const tiles = L.tileLayer(tileProvider.url, {
      maxZoom: tileProvider.maxZoom,
      attribution: tileProvider.attribution,
    }).addTo(map);

    currentTileLayerRef.current = tiles;
    mapInstanceRef.current = map;

    // Add preset farm field markers
    PRESET_FARMS.forEach((farm) => {
      const icon = L.divIcon({
        className: 'custom-farm-marker',
        html: `<div style="background-color: #06b6d4; width: 14px; height: 14px; border-radius: 50%; border: 2.5px solid white; box-shadow: 0 0 12px #06b6d4;"></div>`,
        iconSize: [14, 14],
      });

      const marker = L.marker([farm.latitude, farm.longitude], { icon }).addTo(map);
      marker.bindPopup(`
        <div style="font-family: inherit; font-size: 13px; padding: 4px;">
          <b style="color: #06b6d4; font-size: 14px;">${farm.name}</b><br/>
          <span style="color: #cbd5e1;">Crop: ${farm.cropType}</span><br/>
          <span style="color: #94a3b8; font-size: 11px; font-family: monospace;">Lat: ${farm.latitude.toFixed(4)}°, Lon: ${farm.longitude.toFixed(4)}°</span>
        </div>
      `);
    });

    // Click handler to drop pin on agricultural field
    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      dropPin(lat, lng, `Field Pin (${lat.toFixed(3)}°N, ${Math.abs(lng).toFixed(3)}°W)`);
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Tile Layer if provider changes
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    if (currentTileLayerRef.current) {
      mapInstanceRef.current.removeLayer(currentTileLayerRef.current);
    }
    const tileProvider = SATELLITE_PROVIDERS[providerKey];
    const newTiles = L.tileLayer(tileProvider.url, {
      maxZoom: tileProvider.maxZoom,
      attribution: tileProvider.attribution,
    }).addTo(mapInstanceRef.current);
    currentTileLayerRef.current = newTiles;
  }, [providerKey]);

  // Drop pin helper
  const dropPin = (lat: number, lng: number, name?: string) => {
    if (!mapInstanceRef.current) return;

    if (activeMarkerRef.current) {
      mapInstanceRef.current.removeLayer(activeMarkerRef.current);
    }

    const pinIcon = L.divIcon({
      className: 'custom-pin-marker',
      html: `<div style="position: relative; display: flex; align-items: center; justify-content: center;">
              <div style="position: absolute; width: 30px; height: 30px; background: rgba(6,182,212,0.4); border-radius: 50%; animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
              <div style="background-color: #06b6d4; width: 16px; height: 16px; border-radius: 50%; border: 2.5px solid #080C14; box-shadow: 0 0 14px #06b6d4; z-index: 2;"></div>
            </div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    const marker = L.marker([lat, lng], { icon: pinIcon }).addTo(mapInstanceRef.current);
    activeMarkerRef.current = marker;

    onSelectLocation({ latitude: lat, longitude: lng, name });
    setLocationNotice(`Pinned: ${lat.toFixed(4)}°N, ${Math.abs(lng).toFixed(4)}°W`);
  };

  // Fly to location if externally updated
  useEffect(() => {
    if (selectedLocation && mapInstanceRef.current) {
      const center = mapInstanceRef.current.getCenter();
      const dist = Math.hypot(
        center.lat - selectedLocation.latitude,
        center.lng - selectedLocation.longitude
      );
      if (dist > 0.05) {
        mapInstanceRef.current.flyTo(
          [selectedLocation.latitude, selectedLocation.longitude],
          14,
          { duration: 1.5 }
        );
      }
    }
  }, [selectedLocation]);

  // Search Address / Town using Nominatim
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || !mapInstanceRef.current) return;

    setIsSearching(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`
      );
      const data = await response.json();
      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lon = parseFloat(data[0].lon);
        mapInstanceRef.current.flyTo([lat, lon], 14, { duration: 1.6 });
        dropPin(lat, lon, data[0].display_name.split(',')[0]);
      } else {
        alert('Could not find that agricultural location. Try entering a city, county, or coordinates.');
      }
    } catch {
      alert('Search request failed. Please check internet connection.');
    } finally {
      setIsSearching(false);
    }
  };

  // Real Hardware GPS Location
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    setLocationNotice('📡 Acquiring high-precision device GPS fix...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([latitude, longitude], 15, { duration: 1.8 });
          dropPin(latitude, longitude, 'My GPS Farm Location');
        }
      },
      (err) => {
        alert(`Could not acquire GPS: ${err.message}.`);
        setLocationNotice(null);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Save Field Modal Submission
  const handleSaveFieldSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLocation || !newFieldName.trim()) return;

    onSaveField({
      name: newFieldName.trim(),
      latitude: selectedLocation.latitude,
      longitude: selectedLocation.longitude,
      cropType: newFieldCrop,
    });

    setSaveModalOpen(false);
    setNewFieldName('');
  };

  return (
    <div className="flex flex-col w-full">
      {/* Map Window Container */}
      <div className="relative w-full h-[480px] sm:h-[540px] lg:h-[580px] rounded-3xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950 flex flex-col group">
        {/* Top Controls Overlay */}
        <div className="absolute top-4 left-4 right-4 z-[1000] flex flex-wrap items-center justify-between gap-2.5 pointer-events-none">
          {/* Search Box */}
          <form
            onSubmit={handleSearch}
            className="flex items-center bg-slate-900/90 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-xl px-4 py-2 pointer-events-auto flex-1 max-w-sm transition-all focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-500/20"
          >
            <Search className="w-4 h-4 text-cyan-400 mr-2.5 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search farm, county, city..."
              className="bg-transparent text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none w-full font-medium"
            />
            {isSearching && (
              <div className="w-3.5 h-3.5 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin shrink-0" />
            )}
          </form>

          {/* Map Utility Actions */}
          <div className="flex items-center space-x-2 pointer-events-auto">
            {locationNotice && (
              <span className="hidden xl:inline-flex items-center bg-slate-900/90 backdrop-blur-xl border border-cyan-500/30 text-cyan-300 text-xs font-mono px-3 py-1.5 rounded-xl shadow-md">
                {locationNotice}
              </span>
            )}

            {/* Detect GPS Button */}
            <button
              onClick={handleDetectLocation}
              className="flex items-center space-x-1.5 bg-slate-900/90 hover:bg-slate-800 text-cyan-300 border border-slate-700 hover:border-cyan-400 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-md transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              title="Detect device GPS position"
            >
              <Navigation className="w-3.5 h-3.5 text-cyan-400" />
              <span>Detect GPS</span>
            </button>

            {/* Satellite Imagery Provider Switcher */}
            <button
              onClick={() => setProviderKey(providerKey === 'google' ? 'esri' : 'google')}
              className="flex items-center space-x-1.5 bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700 hover:border-slate-500 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-md transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              title="Switch photographic satellite imagery layer"
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>{providerKey === 'google' ? 'Google Hybrid' : 'Esri Maxar'}</span>
            </button>
          </div>
        </div>

        {/* Leaflet Map DOM Element */}
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {/* Floating Pin Quick Badge */}
        {selectedLocation && (
          <div className="absolute bottom-4 left-4 z-[1000] bg-slate-900/90 backdrop-blur-xl border border-slate-700/80 rounded-xl px-3.5 py-1.5 shadow-xl flex items-center space-x-2 pointer-events-none">
            <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="text-xs font-mono text-slate-300">
              <span className="text-slate-400">Coords:</span>{' '}
              {selectedLocation.latitude.toFixed(4)}°N, {Math.abs(selectedLocation.longitude).toFixed(4)}°W
            </span>
          </div>
        )}
      </div>

      {/* Field Operations Command Bar (Generously spaced below the map) */}
      {selectedLocation && (
        <div className="mt-6 glass-panel rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 border border-slate-800 shadow-xl">
          <div className="flex items-center space-x-4">
            <div className="p-3 rounded-xl bg-cyan-950/80 border border-cyan-500/30 text-cyan-400 shrink-0">
              <MapPin className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center space-x-2.5">
                <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  {selectedLocation.name || 'Selected Field Location'}
                </h3>
                <span className="text-[11px] font-bold uppercase tracking-wider bg-cyan-950 text-cyan-300 border border-cyan-800 px-2.5 py-0.5 rounded-full">
                  Target Field
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 font-mono">
                Latitude: <span className="text-cyan-400 font-semibold">{selectedLocation.latitude.toFixed(4)}°N</span> • 
                Longitude: <span className="text-cyan-400 font-semibold">{selectedLocation.longitude.toFixed(4)}°W</span>
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Save to Amazon DynamoDB Button */}
            <button
              onClick={() => setSaveModalOpen(true)}
              className="flex items-center space-x-2 bg-slate-800/90 hover:bg-slate-700 text-slate-200 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-slate-700 hover:border-cyan-400 shadow-md transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <Save className="w-4 h-4 text-cyan-400" />
              <span>Save to DynamoDB</span>
            </button>

            {/* Ask Alexa About This Field Button */}
            {onAskAlexaForField && (
              <button
                onClick={() => onAskAlexaForField(selectedLocation)}
                className="flex items-center space-x-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-lg shadow-cyan-500/20 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <Mic className="w-4 h-4 stroke-[2.5]" />
                <span>Ask Alexa About This Field</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Save Field Modal */}
      {saveModalOpen && selectedLocation && (
        <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveFieldSubmit}
            className="bg-slate-900 border border-slate-700 rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl text-left space-y-4"
          >
            <div className="flex items-center space-x-3 mb-1">
              <div className="p-2.5 bg-cyan-950 border border-cyan-800 rounded-xl text-cyan-400">
                <Save className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Save Field to DynamoDB</h3>
                <p className="text-xs text-slate-400">
                  Register permanent coordinates in Amazon AWS.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase font-mono tracking-wider">
                Field Name:
              </label>
              <input
                type="text"
                required
                placeholder="e.g. North Dakota Section 12 Corn"
                value={newFieldName}
                onChange={(e) => setNewFieldName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase font-mono tracking-wider">
                Crop Type:
              </label>
              <select
                value={newFieldCrop}
                onChange={(e) => setNewFieldCrop(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400"
              >
                <option value="Corn">Corn (High-precision auto-steer)</option>
                <option value="Soybeans">Soybeans (Row crop)</option>
                <option value="Spring Wheat">Spring Wheat (Broadacre)</option>
                <option value="Cotton">Cotton (Furrow planting)</option>
                <option value="Sugar Beets">Sugar Beets (Tight tolerance)</option>
              </select>
            </div>

            <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 text-xs font-mono text-slate-400 space-y-1">
              <div>Latitude: <span className="text-cyan-400 font-bold">{selectedLocation.latitude.toFixed(6)}°</span></div>
              <div>Longitude: <span className="text-cyan-400 font-bold">{selectedLocation.longitude.toFixed(6)}°</span></div>
            </div>

            <div className="flex justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold px-5 py-2 rounded-xl text-xs transition-all shadow-md shadow-cyan-500/25 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                Register to AWS
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
