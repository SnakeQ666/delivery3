'use client';

import { useEffect, useRef, useState } from 'react';

type MapPickerProps = {
  label?: string;
  onAddress: (address: string) => void;
};

// Lightweight map picker using Leaflet via CDN to avoid bundling issues
export function MapPicker({ label = 'Pick on map', onAddress }: MapPickerProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const markerIconRef = useRef<any>(null);
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Array<{ display_name: string; lat: string; lon: string }>>([]);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef<any>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (!mapRef.current) return;
    if (mapInstanceRef.current) return; // already initialized

    const load = async () => {
      // Dynamically import leaflet only on client
      const L = await import('leaflet');
      leafletRef.current = L;
      // @ts-ignore - styles via CDN in <link> fallback; safe to ignore here
      if (!document.getElementById('leaflet-css')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }
      // Prepare explicit default icon to avoid any path issues
      markerIconRef.current = L.icon({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41],
      });
      if (!mapRef.current) return;
      // Wait one frame to ensure the container is in the DOM
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      if (!mapRef.current) return;

      // Helper to set or move a single marker instance
      const setOrMoveMarker = (lat: number, lon: number) => {
        const L = leafletRef.current;
        if (!mapInstanceRef.current || !L) return;
        if (markerRef.current) {
          markerRef.current.setLatLng([lat, lon]);
        } else {
          markerRef.current = L.marker([lat, lon], { icon: markerIconRef.current }).addTo(mapInstanceRef.current);
        }
      };

      // Default to The University of Sydney
      const defaultLat = -33.888; // approx
      const defaultLon = 151.187;
      const map = L.map(mapRef.current).setView([defaultLat, defaultLon], 14);
      mapInstanceRef.current = map;
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap',
      }).addTo(map);
      // Ensure tiles render correctly after creation
      setTimeout(() => map.invalidateSize(), 0);

      // Single, reusable marker managed via setOrMoveMarker

      const reverseGeocode = async (lat: number, lon: number) => {
        try {
          const url = `/api/geocode/reverse?lat=${lat}&lon=${lon}`;
          const res = await fetch(url);
          const data = await res.json();
          const display = data.display_name as string;
          if (display) onAddress(display);
        } catch (e) {
          // Fallback to lat,lon string
          onAddress(`${lat.toFixed(6)}, ${lon.toFixed(6)}`);
        }
      };

      map.on('click', (e: any) => {
        const { lat, lng } = e.latlng;
        setOrMoveMarker(lat, lng);
        reverseGeocode(lat, lng);
      });

      // Initialize marker and address at default location
      setOrMoveMarker(defaultLat, defaultLon);
      reverseGeocode(defaultLat, defaultLon);
    };

    load();
  }, [mounted]);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-gray-600">{label}</span>
        <span className="text-xs text-gray-400">Click map to fill address</span>
      </div>

      {/* Search box */}
      <div className="mb-2 relative">
        <input
          type="text"
          value={query}
          onChange={(e) => {
            const v = e.target.value;
            setQuery(v);
            if (debounceRef.current) clearTimeout(debounceRef.current);
            debounceRef.current = setTimeout(async () => {
              if (!v.trim()) { setResults([]); return; }
              setSearching(true);
              try {
                const url = `/api/geocode/search?q=${encodeURIComponent(v)}`;
                const res = await fetch(url);
                const data = (await res.json()) as Array<any>;
                setResults(data.map(d => ({ display_name: d.display_name, lat: d.lat, lon: d.lon })));
              } finally {
                setSearching(false);
              }
            }, 400);
          }}
          placeholder="Search places in English..."
          className="w-full px-3 py-2 border rounded"
        />
        {searching && <div className="absolute right-2 top-2 text-xs text-gray-400">Loading…</div>}
        {results.length > 0 && (
          <div className="absolute mt-1 w-full bg-white border rounded shadow" style={{ zIndex: 2000 }}>
            {results.map((r, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setQuery(r.display_name);
                  setResults([]);
                  const lat = parseFloat(r.lat);
                  const lon = parseFloat(r.lon);
                  if (mapInstanceRef.current) {
                    mapInstanceRef.current.setView([lat, lon], 16);
                    setTimeout(() => mapInstanceRef.current.invalidateSize(), 0);
                    // reuse the same marker
                    const L = leafletRef.current;
                    if (L) {
                      if (markerRef.current) {
                        markerRef.current.setLatLng([lat, lon]);
                      } else {
                        markerRef.current = L.marker([lat, lon], { icon: markerIconRef.current }).addTo(mapInstanceRef.current);
                      }
                    }
                  }
                  onAddress(r.display_name);
                }}
                className="block w-full text-left px-3 py-2 hover:bg-gray-50"
              >
                {r.display_name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div ref={mapRef} className="w-full h-56 rounded border relative z-0" />
    </div>
  );
}


