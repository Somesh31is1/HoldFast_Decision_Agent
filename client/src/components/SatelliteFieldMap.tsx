import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import {
  Search,
  Navigation,
  Layers,
  Crosshair,
} from 'lucide-react';
import { PRESET_FARMS, type FarmLocation } from '../config.js';
import { playUiClick } from '../services/audioEffects.js';

interface SatelliteFieldMapProps {
  onSelectLocation: (coords: { latitude: number; longitude: number; name?: string }) => void;
  selectedLocation: { latitude: number; longitude: number; name?: string } | null;
  savedFields: FarmLocation[];
}

const TILE_PROVIDERS = {
  google: {
    name: 'Google Hybrid',
    url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    maxZoom: 20,
    attribution: '&copy; Google Satellite &amp; Partners',
  },
  esri: {
    name: 'Maxar USDA',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxZoom: 19,
    attribution: '&copy; Esri, Maxar, USDA NAIP',
  },
  cartoDark: {
    name: 'Tactical Dark',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    maxZoom: 19,
    attribution: '&copy; CartoDB Dark Matter',
  },
};

export const SatelliteFieldMap: React.FC<SatelliteFieldMapProps> = ({
  onSelectLocation,
  selectedLocation,
  savedFields,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const currentTileLayerRef = useRef<L.TileLayer | null>(null);
  const activePinMarkerRef = useRef<L.Marker | null>(null);
  const farmMarkersGroupRef = useRef<L.LayerGroup | null>(null);

  const [providerKey, setProviderKey] = useState<keyof typeof TILE_PROVIDERS>('google');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [hudCoords, setHudCoords] = useState<{ lat: number; lng: number }>({
    lat: selectedLocation?.latitude ?? 48.2145,
    lng: selectedLocation?.longitude ?? -98.3412,
  });

  const onSelectLocationRef = useRef(onSelectLocation);
  useEffect(() => {
    onSelectLocationRef.current = onSelectLocation;
  }, [onSelectLocation]);

  // Place or move the active Emerald target pin
  const renderActivePin = useCallback((map: L.Map, lat: number, lng: number) => {
    if (activePinMarkerRef.current) {
      map.removeLayer(activePinMarkerRef.current);
    }

    const pinIcon = L.divIcon({
      className: 'custom-active-pin',
      html: `
        <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 44px; height: 44px;">
          <div style="position: absolute; inset: 0; background: rgba(16, 185, 129, 0.45); border-radius: 50%; animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
          <div style="position: absolute; width: 28px; height: 28px; background: rgba(16, 185, 129, 0.3); border-radius: 50%; border: 1px dashed #34D399;"></div>
          <div style="background-color: #10B981; width: 16px; height: 16px; border-radius: 50%; border: 3px solid #060708; box-shadow: 0 0 16px #10B981; z-index: 2;"></div>
        </div>
      `,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    });

    activePinMarkerRef.current = L.marker([lat, lng], { icon: pinIcon }).addTo(map);
  }, []);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const initialLat = selectedLocation?.latitude ?? 48.2145;
    const initialLon = selectedLocation?.longitude ?? -98.3412;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLon],
      zoom: 13,
      zoomControl: false,
    });

    const activeProvider = TILE_PROVIDERS[providerKey];
    const tiles = L.tileLayer(activeProvider.url, {
      maxZoom: activeProvider.maxZoom,
      attribution: activeProvider.attribution,
    }).addTo(map);

    currentTileLayerRef.current = tiles;
    mapInstanceRef.current = map;

    // Layer group for saved fields
    const farmGroup = L.layerGroup().addTo(map);
    farmMarkersGroupRef.current = farmGroup;

    // Render active target pin
    renderActivePin(map, initialLat, initialLon);

    // Map Click Listener
    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      playUiClick();
      renderActivePin(map, lat, lng);
      setHudCoords({ lat, lng });
      onSelectLocationRef.current({
        latitude: lat,
        longitude: lng,
        name: `Pinned Field (${lat.toFixed(3)}°, ${lng.toFixed(3)}°)`,
      });
    });

    // Mousemove for real-time HUD coordinates
    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      setHudCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [providerKey, renderActivePin]);

  // Update Tile Layer when Provider changes
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    if (currentTileLayerRef.current) {
      mapInstanceRef.current.removeLayer(currentTileLayerRef.current);
    }
    const activeProvider = TILE_PROVIDERS[providerKey];
    const newTiles = L.tileLayer(activeProvider.url, {
      maxZoom: activeProvider.maxZoom,
      attribution: activeProvider.attribution,
    }).addTo(mapInstanceRef.current);
    currentTileLayerRef.current = newTiles;
  }, [providerKey]);

  // Sync Saved Field Markers
  useEffect(() => {
    if (!farmMarkersGroupRef.current || !mapInstanceRef.current) return;
    farmMarkersGroupRef.current.clearLayers();

    const fieldsToRender = savedFields.length > 0 ? savedFields : PRESET_FARMS;

    fieldsToRender.forEach((field) => {
      const farmIcon = L.divIcon({
        className: 'custom-saved-pin',
        html: `
          <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px;">
            <div style="background-color: #F59E0B; width: 14px; height: 14px; border-radius: 50%; border: 2.5px solid #060708; box-shadow: 0 0 14px #F59E0B;"></div>
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([field.latitude, field.longitude], { icon: farmIcon });
      marker.bindPopup(`
        <div style="font-family: inherit; font-size: 13px; line-height: 1.5; color: #F3F4F6; min-width: 140px;">
          <strong style="color: #34D399; font-size: 14px; display: block; margin-bottom: 2px;">${field.name}</strong>
          <span style="color: #FBBF24; font-size: 11px; font-weight: 600;">Crop: ${field.cropType || 'General Crop'}</span>
          <div style="font-family: monospace; font-size: 10px; color: #9CA3AF; margin-top: 4px;">
            ${field.latitude.toFixed(3)}°N, ${field.longitude ? Math.abs(field.longitude).toFixed(3) + '°W' : ''}
          </div>
        </div>
      `);

      marker.on('click', () => {
        playUiClick();
        onSelectLocationRef.current({
          latitude: field.latitude,
          longitude: field.longitude,
          name: field.name,
        });
      });

      farmMarkersGroupRef.current?.addLayer(marker);
    });
  }, [savedFields]);

  // Fly to selected location when changed from cards or buttons
  useEffect(() => {
    if (!selectedLocation || !mapInstanceRef.current) return;
    renderActivePin(mapInstanceRef.current, selectedLocation.latitude, selectedLocation.longitude);
    setHudCoords({ lat: selectedLocation.latitude, lng: selectedLocation.longitude });

    const center = mapInstanceRef.current.getCenter();
    const distance = Math.hypot(
      center.lat - selectedLocation.latitude,
      center.lng - selectedLocation.longitude
    );

    if (distance > 0.015) {
      mapInstanceRef.current.flyTo(
        [selectedLocation.latitude, selectedLocation.longitude],
        14,
        { duration: 1.5 }
      );
    }
  }, [selectedLocation, renderActivePin]);

  // Geocoding Search
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || !mapInstanceRef.current) return;

    setIsSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`
      );
      const data = await res.json();
      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lon = parseFloat(data[0].lon);
        playUiClick();
        mapInstanceRef.current.flyTo([lat, lon], 14, { duration: 1.6 });
        renderActivePin(mapInstanceRef.current, lat, lon);
        setHudCoords({ lat, lng: lon });
        onSelectLocationRef.current({
          latitude: lat,
          longitude: lon,
          name: data[0].display_name.split(',')[0],
        });
      } else {
        alert('Could not find that location. Please try a county, town, or state.');
      }
    } catch {
      alert('Unable to connect to search service.');
    } finally {
      setIsSearching(false);
    }
  };

  // Detect My GPS Location
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    playUiClick();
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([latitude, longitude], 15, { duration: 1.6 });
          renderActivePin(mapInstanceRef.current, latitude, longitude);
          setHudCoords({ lat: latitude, lng: longitude });
          onSelectLocationRef.current({
            latitude,
            longitude,
            name: 'Current Tractor Location',
          });
        }
      },
      (err) => {
        alert(`Could not detect location: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="glass-panel-elevated rounded-3xl p-3 sm:p-4 h-full min-h-[620px] flex flex-col relative overflow-hidden border border-white/12 shadow-2xl">
      {/* Container holding the map and HUD overlays */}
      <div className="relative w-full flex-1 min-h-[560px] rounded-2xl overflow-hidden border border-white/10 bg-[#080B0E]">
        {/* Floating Top Control HUD */}
        <div className="absolute top-3 left-3 right-3 z-[1000] flex flex-wrap items-center justify-between gap-2.5 pointer-events-none">
          {/* Search Bar */}
          <form
            onSubmit={handleSearch}
            className="flex items-center bg-[#060708]/90 backdrop-blur-xl border border-white/15 rounded-2xl px-3.5 py-2 pointer-events-auto flex-1 min-w-[210px] max-w-sm shadow-xl focus-within:border-emerald-400 focus-within:ring-1 focus-within:ring-emerald-400/40 transition-all"
          >
            <Search className="w-4 h-4 text-emerald-400 mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search town, county, or farm..."
              className="bg-transparent text-xs sm:text-sm text-stone-100 placeholder-stone-500 focus:outline-none w-full"
            />
            {isSearching && (
              <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin shrink-0 ml-2" />
            )}
          </form>

          {/* Quick Action Map Pills */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={handleDetectLocation}
              className="flex items-center gap-2 bg-[#060708]/90 hover:bg-stone-800 text-emerald-300 border border-white/15 hover:border-emerald-500/50 rounded-2xl px-3.5 py-2 text-xs font-semibold shadow-xl transition-all cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5 text-emerald-400" />
              <span>My GPS</span>
            </button>

            {/* Layer Switcher Dropdown */}
            <button
              type="button"
              onClick={() => {
                playUiClick();
                const keys = Object.keys(TILE_PROVIDERS) as Array<keyof typeof TILE_PROVIDERS>;
                const nextIdx = (keys.indexOf(providerKey) + 1) % keys.length;
                setProviderKey(keys[nextIdx]);
              }}
              className="flex items-center gap-2 bg-[#060708]/90 hover:bg-stone-800 text-stone-200 border border-white/15 hover:border-white/30 rounded-2xl px-3.5 py-2 text-xs font-semibold shadow-xl transition-all cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>{TILE_PROVIDERS[providerKey].name}</span>
            </button>
          </div>
        </div>

        {/* Map Canvas */}
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {/* Floating Bottom HUD Bar */}
        <div className="absolute bottom-3 left-3 right-3 z-[1000] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          {/* Coordinates Pill */}
          <div className="flex items-center gap-3 bg-[#060708]/90 backdrop-blur-xl border border-white/15 rounded-xl px-3.5 py-1.5 shadow-xl pointer-events-auto">
            <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
            <div className="text-[11px] font-mono text-stone-300 flex items-center gap-3">
              <span>{hudCoords.lat.toFixed(4)}° Lat</span>
              <span>{hudCoords.lng.toFixed(4)}° Lon</span>
            </div>
          </div>

          {/* Map Interaction Legend */}
          <div className="hidden sm:flex items-center gap-3 bg-[#060708]/90 backdrop-blur-xl border border-white/15 rounded-xl px-3 py-1.5 shadow-xl text-[11px] font-medium text-stone-300 pointer-events-auto">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/80" />
              <span>Active Target</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-sm shadow-amber-400/80" />
              <span>Saved Field</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
