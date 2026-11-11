import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Search, Navigation, Layers } from 'lucide-react';
import { PRESET_FARMS } from '../config.js';

interface FarmMapProps {
  onSelectLocation: (coords: { latitude: number; longitude: number; name?: string }) => void;
  selectedLocation: { latitude: number; longitude: number; name?: string } | null;
}

// Photographic Satellite Imagery Providers
const SATELLITE_PROVIDERS = {
  google: {
    name: 'Google Hybrid',
    url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    maxZoom: 20,
    attribution: '&copy; Google Maps &amp; Imagery Partners',
  },
  esri: {
    name: 'Maxar Aerial',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxZoom: 19,
    attribution: '&copy; Esri, Maxar, USDA',
  },
};

export const FarmMap: React.FC<FarmMapProps> = ({
  onSelectLocation,
  selectedLocation,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const currentTileLayerRef = useRef<L.TileLayer | null>(null);
  const activeMarkerRef = useRef<L.Marker | null>(null);

  const [providerKey, setProviderKey] = useState<'google' | 'esri'>('google');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const onSelectLocationRef = useRef(onSelectLocation);
  useEffect(() => {
    onSelectLocationRef.current = onSelectLocation;
  }, [onSelectLocation]);

  const initialCoordsRef = useRef({
    lat: selectedLocation?.latitude ?? 48.2145,
    lon: selectedLocation?.longitude ?? -98.3412,
  });

  const placeActiveMarker = useCallback((map: L.Map, lat: number, lng: number) => {
    if (activeMarkerRef.current) {
      map.removeLayer(activeMarkerRef.current);
    }

    const pinIcon = L.divIcon({
      className: 'custom-pin-marker',
      html: `<div style="position: relative; display: flex; align-items: center; justify-content: center;">
              <div style="position: absolute; width: 34px; height: 34px; background: rgba(16, 185, 129, 0.45); border-radius: 50%; animation: ping 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
              <div style="background-color: #10b981; width: 18px; height: 18px; border-radius: 50%; border: 3px solid #0B0C0B; box-shadow: 0 0 16px #10b981; z-index: 2;"></div>
            </div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 17],
    });

    activeMarkerRef.current = L.marker([lat, lng], { icon: pinIcon }).addTo(map);
  }, []);

  const dropPin = useCallback(
    (lat: number, lng: number, name?: string) => {
      if (!mapInstanceRef.current) return;
      placeActiveMarker(mapInstanceRef.current, lat, lng);
      onSelectLocationRef.current({ latitude: lat, longitude: lng, name });
      setStatusNotice(`Selected: ${lat.toFixed(3)}°, ${lng.toFixed(3)}°`);
    },
    [placeActiveMarker]
  );

  // Initialize Leaflet Map with Real Photographic Satellite Tiles
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const { lat: initialLat, lon: initialLon } = initialCoordsRef.current;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLon],
      zoom: 13,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const tileProvider = SATELLITE_PROVIDERS.google;
    const tiles = L.tileLayer(tileProvider.url, {
      maxZoom: tileProvider.maxZoom,
      attribution: tileProvider.attribution,
    }).addTo(map);

    currentTileLayerRef.current = tiles;
    mapInstanceRef.current = map;

    // Preset Saved Farm Pins (Warm Amber Gold Dots)
    PRESET_FARMS.forEach((farm) => {
      const icon = L.divIcon({
        className: 'custom-farm-marker',
        html: `<div style="background-color: #f59e0b; width: 14px; height: 14px; border-radius: 50%; border: 2.5px solid #ffffff; box-shadow: 0 0 12px rgba(245, 158, 11, 0.85);"></div>`,
        iconSize: [14, 14],
      });

      const marker = L.marker([farm.latitude, farm.longitude], { icon }).addTo(map);
      marker.bindPopup(`
        <div style="font-family: inherit; font-size: 13px; padding: 4px; color: #1c1917;">
          <strong style="color: #059669; font-size: 14px;">${farm.name}</strong><br/>
          <span>Crop: ${farm.cropType}</span>
        </div>
      `);
    });

    // Drop initial active Emerald pin
    placeActiveMarker(map, initialLat, initialLon);

    // Click anywhere on map to select farm field
    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      dropPin(lat, lng, `Pinned Field (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`);
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [dropPin, placeActiveMarker]);

  // Update satellite tile layer when toggled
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

  // Fly map smoothly when user clicks a saved farm card below
  useEffect(() => {
    if (selectedLocation && mapInstanceRef.current) {
      placeActiveMarker(mapInstanceRef.current, selectedLocation.latitude, selectedLocation.longitude);
      const center = mapInstanceRef.current.getCenter();
      const dist = Math.hypot(
        center.lat - selectedLocation.latitude,
        center.lng - selectedLocation.longitude
      );
      if (dist > 0.03) {
        mapInstanceRef.current.flyTo(
          [selectedLocation.latitude, selectedLocation.longitude],
          14,
          { duration: 1.4 }
        );
      }
    }
  }, [selectedLocation, placeActiveMarker]);

  // Search farm region by town, county, or address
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
        mapInstanceRef.current.flyTo([lat, lon], 14, { duration: 1.5 });
        dropPin(lat, lon, data[0].display_name.split(',')[0]);
      } else {
        alert('Could not find that town or region. Try a city or county name.');
      }
    } catch {
      alert('Unable to search right now. Check your internet connection.');
    } finally {
      setIsSearching(false);
    }
  };

  // Detect real device GPS location
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      alert('Location detection is not supported in this browser.');
      return;
    }

    setStatusNotice('Finding your GPS location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([latitude, longitude], 15, { duration: 1.6 });
          dropPin(latitude, longitude, 'My Current Field');
        }
      },
      (err) => {
        alert(`Could not read GPS location: ${err.message}`);
        setStatusNotice(null);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="surface-card rounded-[2rem] p-3 sm:p-4 h-full min-h-[580px] flex flex-col">
      <div className="relative w-full flex-1 min-h-[540px] rounded-[1.5rem] overflow-hidden border border-white/8 bg-[#121412]">
        {/* Clean Floating Search & Map Controls */}
        <div className="absolute top-4 left-4 right-4 z-[1000] flex flex-wrap items-center justify-between gap-2.5 pointer-events-none">
          <form
            onSubmit={handleSearch}
            className="flex items-center bg-[#141613]/92 backdrop-blur-xl border border-white/12 rounded-2xl shadow-xl px-4 py-2.5 pointer-events-auto flex-1 min-w-[200px] max-w-sm transition-all duration-200 focus-within:border-emerald-400/70 focus-within:ring-2 focus-within:ring-emerald-500/20"
          >
            <Search className="w-4 h-4 text-emerald-400 mr-2.5 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search town, county, or farm..."
              className="bg-transparent text-sm text-stone-100 placeholder-stone-400 focus:outline-none w-full"
            />
            {isSearching && (
              <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin shrink-0 ml-2" />
            )}
          </form>

          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={handleDetectLocation}
              className="flex items-center gap-2 bg-[#141613]/92 hover:bg-stone-800 text-emerald-300 border border-white/12 hover:border-emerald-400/50 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xl transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
            >
              <Navigation className="w-4 h-4 text-emerald-400" />
              <span>My GPS</span>
            </button>

            <button
              type="button"
              onClick={() => setProviderKey(providerKey === 'google' ? 'esri' : 'google')}
              className="flex items-center gap-2 bg-[#141613]/92 hover:bg-stone-800 text-stone-200 border border-white/12 hover:border-white/25 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xl transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
            >
              <Layers className="w-4 h-4 text-amber-400" />
              <span>{SATELLITE_PROVIDERS[providerKey].name}</span>
            </button>
          </div>
        </div>

        {/* Leaflet Photographic Map */}
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {/* Subtle Bottom-Left Instruction / Coordinate Pill */}
        <div className="absolute bottom-4 left-4 z-[1000] bg-[#141613]/90 backdrop-blur-xl border border-white/12 rounded-2xl px-4 py-2 shadow-xl flex items-center gap-2.5 pointer-events-none">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs text-stone-200 font-medium">
            {statusNotice || 'Tap anywhere on the satellite map to pick your field'}
          </span>
        </div>
      </div>
    </div>
  );
};
