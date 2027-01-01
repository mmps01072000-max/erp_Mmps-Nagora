/// <reference types="google.maps" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  MapMouseEvent,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Bus,
  Crosshair,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Satellite,
  School,
  Search,
} from 'lucide-react';
import { BusLiveTelemetry, BusStopCoord, TransportRoute } from '../../types/erp';
import {
  estimateEtaMinutes,
  formatTimeAgoLabel,
  haversineDistanceKm,
  isBusTelemetryLive,
} from '../../lib/busTrackingSync';

const GOOGLE_MAPS_API_KEY = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const DEFAULT_INDIA_CENTER = { lat: 22.9734, lng: 78.6569 };

export interface DraftPinLocation {
  lat: number;
  lng: number;
  label?: string;
  accuracyMeters?: number;
}

export interface SchoolBusLiveMapProps {
  lang?: 'hi' | 'en';
  routes: TransportRoute[];
  buses: Record<string, BusLiveTelemetry>;
  schoolLocation?: { lat: number; lng: number; label?: string };
  selectedRouteId?: string | null;
  onSelectRoute?: (routeId: string) => void;
  viewerLocation?: { lat: number; lng: number } | null;
  heightClass?: string;
  /** Admin pin-drop mode: 'NONE' | 'SCHOOL' | 'STOP' */
  pinMode?: 'NONE' | 'SCHOOL' | 'STOP';
  pinModeHint?: string;
  draftPin?: DraftPinLocation | null;
  focusNonce?: number;
  onMapPickLocation?: (coords: { lat: number; lng: number; label?: string }) => void;
  showSearchBar?: boolean;
}

interface InnerMapContentProps {
  lang: 'hi' | 'en';
  routes: TransportRoute[];
  buses: Record<string, BusLiveTelemetry>;
  schoolLocation?: { lat: number; lng: number; label?: string };
  selectedRouteId?: string | null;
  onSelectRoute?: (routeId: string) => void;
  viewerLocation?: { lat: number; lng: number } | null;
  pinMode: 'NONE' | 'SCHOOL' | 'STOP';
  pinModeHint?: string;
  draftPin?: DraftPinLocation | null;
  focusNonce?: number;
  onMapPickLocation?: (coords: { lat: number; lng: number; label?: string }) => void;
  showSearchBar: boolean;
}

const BusTrailPolyline: React.FC<{
  trail: Array<{ lat: number; lng: number; ts: number }>;
  isActive: boolean;
}> = ({ trail, isActive }) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const polylineRef = useRef<google.maps.Polyline | null>(null);

  const trailKey = useMemo(
    () =>
      trail
        .map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`)
        .join('|'),
    [trail]
  );

  useEffect(() => {
    if (!map || !mapsLib) return;
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }
    if (!trailKey) return;
    const path = trailKey.split('|').map((seg) => {
      const [latS, lngS] = seg.split(',');
      return { lat: Number(latS), lng: Number(lngS) };
    });
    if (path.length < 2) return;

    const poly = new mapsLib.Polyline({
      path,
      geodesic: true,
      strokeColor: isActive ? '#059669' : '#64748B',
      strokeOpacity: 0.9,
      strokeWeight: 4,
      map,
    });
    polylineRef.current = poly;

    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, [map, mapsLib, trailKey, isActive]);

  return null;
};

const GpsAccuracyCircle: React.FC<{
  lat: number;
  lng: number;
  radiusMeters: number;
  color: string;
}> = ({ lat, lng, radiusMeters, color }) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const circleRef = useRef<google.maps.Circle | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;
    if (circleRef.current) {
      circleRef.current.setMap(null);
      circleRef.current = null;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(radiusMeters) || radiusMeters <= 0) {
      return;
    }
    const clampedRadius = Math.max(12, Math.min(radiusMeters, 1200));
    circleRef.current = new mapsLib.Circle({
      center: { lat, lng },
      radius: clampedRadius,
      strokeColor: color,
      strokeOpacity: 0.55,
      strokeWeight: 1.5,
      fillColor: color,
      fillOpacity: 0.14,
      clickable: false,
      map,
    });
    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, [map, mapsLib, lat, lng, radiusMeters, color]);

  return null;
};

const CameraController: React.FC<{
  focusPointKey: string;
  focusZoom: number;
  followEnabled: boolean;
  focusNonce?: number;
}> = ({ focusPointKey, focusZoom, followEnabled, focusNonce = 0 }) => {
  const map = useMap();
  const lastAppliedKeyRef = useRef<string>('');
  const lastNonceRef = useRef<number>(focusNonce);

  useEffect(() => {
    if (!map || !focusPointKey) return;
    const forceFocus = focusNonce !== lastNonceRef.current;
    if (!forceFocus && !followEnabled && lastAppliedKeyRef.current) return;
    if (!forceFocus && lastAppliedKeyRef.current === focusPointKey) return;
    const [latS, lngS] = focusPointKey.split(',');
    const lat = Number(latS);
    const lng = Number(lngS);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    lastAppliedKeyRef.current = focusPointKey;
    lastNonceRef.current = focusNonce;
    map.panTo({ lat, lng });
    const currentZoom = map.getZoom() || 5;
    if (forceFocus || currentZoom < Math.min(13, focusZoom)) {
      map.setZoom(focusZoom);
    }
  }, [map, focusPointKey, focusZoom, followEnabled, focusNonce]);

  return null;
};

const PlacesSearchControl: React.FC<{
  lang: 'hi' | 'en';
  onPickPlace: (coords: { lat: number; lng: number; label: string }) => void;
}> = ({ lang, onPickPlace }) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<
    Array<{ id: string; name: string; address: string; lat: number; lng: number }>
  >([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || !placesLib) return;
    setSearching(true);
    setErrorMsg(null);
    setResults([]);
    try {
      const response = await placesLib.Place.searchByText({
        textQuery: trimmed,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        region: 'IN',
        maxResultCount: 5,
      });
      const found = (response.places || [])
        .filter((p: google.maps.places.Place) => Boolean(p.location))
        .map((p: google.maps.places.Place, idx: number) => ({
          id: p.id || `place_${idx}`,
          name: p.displayName || trimmed,
          address: p.formattedAddress || '',
          lat: p.location!.lat(),
          lng: p.location!.lng(),
        }));
      if (found.length === 0) {
        setErrorMsg(
          lang === 'hi'
            ? 'कोई स्थान नहीं मिला — कृपया गाँव/शहर का नाम जोड़कर खोजें।'
            : 'No matching location found — try adding town or district name.'
        );
      } else {
        setResults(found);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setErrorMsg(
        lang === 'hi'
          ? 'स्थान खोज उपलब्ध नहीं हो सकी। आप सीधे मैप पर क्लिक करके या GPS से लोकेशन पिन कर सकते हैं।'
          : 'Place search unavailable. You can click directly on the map or use GPS to pin.'
      );
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'hi'
                ? 'स्कूल या बस स्टॉप का नाम खोजें (उदा. Nagora, Badnawar)...'
                : 'Search school or bus stop place (e.g. Nagora, Badnawar)...'
            }
            className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          type="submit"
          disabled={searching || !placesLib}
          className="h-9 px-3 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
        >
          {searching ? '...' : lang === 'hi' ? 'खोजें' : 'Search'}
        </button>
      </form>
      {errorMsg && (
        <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
          {errorMsg}
        </p>
      )}
      {results.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 shadow-sm max-h-40 overflow-y-auto">
          {results.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (map) {
                  map.panTo({ lat: item.lat, lng: item.lng });
                  map.setZoom(17);
                }
                onPickPlace({ lat: item.lat, lng: item.lng, label: item.name });
                setResults([]);
                setQuery(item.name);
              }}
              className="w-full text-left px-3 py-2 hover:bg-blue-50 transition-colors cursor-pointer"
            >
              <div className="text-xs font-bold text-[#0B1D51]">{item.name}</div>
              {item.address && (
                <div className="text-[10.5px] text-slate-500 truncate">{item.address}</div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const InnerBusMap: React.FC<InnerMapContentProps> = ({
  lang,
  routes,
  buses,
  schoolLocation,
  selectedRouteId,
  onSelectRoute,
  viewerLocation,
  pinMode,
  pinModeHint,
  draftPin,
  focusNonce = 0,
  onMapPickLocation,
  showSearchBar,
}) => {
  const apiStatus = useApiLoadingStatus();
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [followBus, setFollowBus] = useState(true);
  const [infoBusRouteId, setInfoBusRouteId] = useState<string | null>(null);
  const [manualFocusNonce, setManualFocusNonce] = useState(0);

  // Auto-switch to Satellite Hybrid view when Admin enters School/Stop pinning mode so building roof & roads are crystal clear
  useEffect(() => {
    if (pinMode !== 'NONE') {
      setMapTypeId('hybrid');
    }
  }, [pinMode]);

  const busList = useMemo(
    () =>
      Object.values(buses).filter(
        (b) => b && Number.isFinite(Number(b.lat)) && Number.isFinite(Number(b.lng))
      ),
    [buses]
  );
  const selectedBus = selectedRouteId ? buses[selectedRouteId] || null : null;
  const activeRouteObj = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) || null,
    [routes, selectedRouteId]
  );

  // Determine the best focal point for camera
  const focusTarget = useMemo(() => {
    if (draftPin && Number.isFinite(draftPin.lat) && Number.isFinite(draftPin.lng)) {
      return { lat: draftPin.lat, lng: draftPin.lng, zoom: 18 };
    }
    if (pinMode === 'SCHOOL' && schoolLocation) {
      return { lat: schoolLocation.lat, lng: schoolLocation.lng, zoom: 18 };
    }
    if (selectedBus && Number.isFinite(selectedBus.lat) && Number.isFinite(selectedBus.lng)) {
      return { lat: selectedBus.lat, lng: selectedBus.lng, zoom: 16 };
    }
    const firstLive = busList.find((b) => isBusTelemetryLive(b));
    if (firstLive) {
      return { lat: firstLive.lat, lng: firstLive.lng, zoom: 15 };
    }
    if (schoolLocation) {
      return { lat: schoolLocation.lat, lng: schoolLocation.lng, zoom: 16 };
    }
    if (viewerLocation) {
      return { lat: viewerLocation.lat, lng: viewerLocation.lng, zoom: 15 };
    }
    return { ...DEFAULT_INDIA_CENTER, zoom: 5 };
  }, [draftPin, pinMode, selectedBus, busList, schoolLocation, viewerLocation]);

  const focusPointKey = `${focusTarget.lat.toFixed(6)},${focusTarget.lng.toFixed(6)}`;

  const handleMapClick = (ev: MapMouseEvent) => {
    setInfoBusRouteId(null);
    if (pinMode !== 'NONE' && onMapPickLocation && ev.detail?.latLng) {
      onMapPickLocation({
        lat: ev.detail.latLng.lat,
        lng: ev.detail.latLng.lng,
      });
    }
  };

  const infoBus = infoBusRouteId ? buses[infoBusRouteId] || null : null;

  const selectedRouteStops: BusStopCoord[] = useMemo(() => {
    if (activeRouteObj?.stopCoords?.length) return activeRouteObj.stopCoords;
    // Also show all route stops if no single route selected
    if (!selectedRouteId) {
      const all: BusStopCoord[] = [];
      routes.forEach((r) => {
        (r.stopCoords || []).forEach((s) => all.push(s));
      });
      return all;
    }
    return [];
  }, [activeRouteObj, routes, selectedRouteId]);

  if (apiStatus === APILoadingStatus.AUTH_FAILURE || apiStatus === APILoadingStatus.FAILED) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center bg-amber-50 border border-amber-200 rounded-xl p-6 text-center space-y-2">
        <AlertTriangle className="w-8 h-8 text-amber-600" />
        <p className="text-sm font-bold text-amber-950">
          {lang === 'hi'
            ? 'Google Maps लोड नहीं हो सका'
            : 'Unable to load Google Maps'}
        </p>
        <p className="text-xs text-amber-800 max-w-md">
          {lang === 'hi'
            ? 'कृपया इंटरनेट कनेक्शन या Google Maps API कोटा जांचें। बस का लाइव स्टेटस व ड्राइवर कॉल नीचे उपलब्ध है।'
            : 'Please check your internet connection or Google Maps API quota. Live bus status and driver contact remain available below.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 h-full flex flex-col">
      {/* Top Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {showSearchBar ? (
          <div className="flex-1 min-w-[220px]">
            <PlacesSearchControl
              lang={lang}
              onPickPlace={(loc) => {
                if (onMapPickLocation) onMapPickLocation(loc);
              }}
            />
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {lang === 'hi'
                ? `${busList.filter((b) => isBusTelemetryLive(b)).length} बस लाइव`
                : `${busList.filter((b) => isBusTelemetryLive(b)).length} Live Bus(es)`}
            </span>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setFollowBus(true);
              setManualFocusNonce((n) => n + 1);
            }}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 inline-flex items-center gap-1 cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-blue-700" />
            <span>{lang === 'hi' ? 'केंद्र में लाएँ' : 'Re-Center'}</span>
          </button>
          <button
            type="button"
            onClick={() => setFollowBus((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer transition-colors ${
              followBus
                ? 'bg-emerald-600 text-white border-emerald-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'ऑटो-फ़ॉलो' : 'Auto-Follow'}</span>
          </button>
          <button
            type="button"
            onClick={() => setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer ${
              mapTypeId === 'hybrid'
                ? 'bg-[#0B1D51] text-amber-300 border-[#0B1D51]'
                : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
            }`}
          >
            <Satellite className="w-3.5 h-3.5" />
            <span>
              {mapTypeId === 'roadmap'
                ? lang === 'hi'
                  ? 'सैटेलाइट व्यू'
                  : 'Satellite'
                : lang === 'hi'
                ? 'रोड मैप'
                : 'Road Map'}
            </span>
          </button>
        </div>
      </div>

      {pinMode !== 'NONE' && (
        <div className="px-3 py-2 rounded-xl bg-blue-50 border-2 border-blue-400 text-blue-950 text-xs font-bold flex items-center gap-2">
          <Crosshair className="w-4 h-4 text-blue-700 shrink-0" />
          <span>
            {pinModeHint ||
              (lang === 'hi'
                ? 'सैटेलाइट मैप पर इमारत की छत पर क्लिक करें या पिन को खींचकर (Drag) बिल्कुल सटीक स्थान पर रखें।'
                : 'Click on the satellite map or drag the pin to the exact rooftop/gate coordinates.')}
          </span>
        </div>
      )}

      {/* Map Canvas with Explicit Height */}
      <div className="relative flex-1 min-h-[360px] w-full rounded-2xl overflow-hidden border-2 border-slate-200 shadow-xs">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={focusTarget}
          defaultZoom={focusTarget.zoom}
          mapTypeId={mapTypeId}
          gestureHandling="greedy"
          streetViewControl={false}
          fullscreenControl={true}
          mapTypeControl={false}
          onClick={handleMapClick}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <CameraController
            focusPointKey={focusPointKey}
            focusZoom={focusTarget.zoom}
            followEnabled={followBus}
            focusNonce={focusNonce + manualFocusNonce}
          />

          {/* Live Bus Route Trail Polyline */}
          {selectedBus && selectedBus.trail && selectedBus.trail.length > 1 && (
            <BusTrailPolyline
              trail={selectedBus.trail}
              isActive={isBusTelemetryLive(selectedBus)}
            />
          )}

          {/* Live Bus GPS Accuracy Circle */}
          {selectedBus &&
            isBusTelemetryLive(selectedBus) &&
            typeof selectedBus.accuracyMeters === 'number' &&
            selectedBus.accuracyMeters > 0 && (
              <GpsAccuracyCircle
                lat={selectedBus.lat}
                lng={selectedBus.lng}
                radiusMeters={selectedBus.accuracyMeters}
                color={selectedBus.accuracyMeters <= 35 ? '#059669' : '#D97706'}
              />
            )}

          {/* Draft Pin Accuracy Ring (when Admin samples GPS or drags pin) */}
          {draftPin && typeof draftPin.accuracyMeters === 'number' && draftPin.accuracyMeters > 0 && (
            <GpsAccuracyCircle
              lat={draftPin.lat}
              lng={draftPin.lng}
              radiusMeters={draftPin.accuracyMeters}
              color="#2563EB"
            />
          )}

          {/* Draggable Draft Pin for Pinpoint School / Bus Stop Setup */}
          {draftPin && (
            <AdvancedMarker
              position={{ lat: draftPin.lat, lng: draftPin.lng }}
              draggable={true}
              zIndex={90}
              title={
                lang === 'hi'
                  ? 'इस पिन को खींचकर सही स्थान पर रखें'
                  : 'Drag this pin to exact location'
              }
              onDragEnd={(ev) => {
                const pos = ev.latLng;
                if (pos && onMapPickLocation) {
                  onMapPickLocation({
                    lat: pos.lat(),
                    lng: pos.lng(),
                    label: draftPin.label,
                  });
                }
              }}
            >
              <div className="flex flex-col items-center -translate-y-2 cursor-grab active:cursor-grabbing select-none">
                <div className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10.5px] font-black shadow-lg border-2 border-amber-300 whitespace-nowrap mb-1 animate-bounce">
                  🎯 {draftPin.label || (pinMode === 'STOP' ? 'बस स्टॉप पिन (खींचें)' : 'स्कूल पिन (खींचकर सही जगह रखें)')}
                </div>
                <div className="w-9 h-9 rounded-full bg-rose-600 text-white border-2 border-white flex items-center justify-center shadow-xl ring-4 ring-rose-500/40">
                  <MapPin className="w-5 h-5" />
                </div>
              </div>
            </AdvancedMarker>
          )}

          {/* School Campus Marker */}
          {schoolLocation && (
            <AdvancedMarker
              position={{ lat: schoolLocation.lat, lng: schoolLocation.lng }}
              draggable={pinMode === 'SCHOOL'}
              onDragEnd={(ev) => {
                const pos = ev.latLng;
                if (pinMode === 'SCHOOL' && pos && onMapPickLocation) {
                  onMapPickLocation({
                    lat: pos.lat(),
                    lng: pos.lng(),
                    label: schoolLocation.label,
                  });
                }
              }}
              title={schoolLocation.label || 'School Campus'}
            >
              <div className="flex flex-col items-center -translate-y-1">
                <div className="px-2 py-0.5 rounded-md bg-[#0B1D51] text-amber-300 text-[10px] font-black shadow-md border border-amber-400 whitespace-nowrap mb-0.5">
                  🏫 {schoolLocation.label || (lang === 'hi' ? 'विद्यालय' : 'School')}
                </div>
                <div className="w-8 h-8 rounded-full bg-[#0B1D51] text-white border-2 border-amber-400 flex items-center justify-center shadow-lg">
                  <School className="w-4 h-4" />
                </div>
              </div>
            </AdvancedMarker>
          )}

          {/* Viewer / Parent Location Marker */}
          {viewerLocation && (
            <AdvancedMarker
              position={{ lat: viewerLocation.lat, lng: viewerLocation.lng }}
              title={lang === 'hi' ? 'आपकी लोकेशन' : 'Your Location'}
            >
              <div className="flex flex-col items-center">
                <div className="px-2 py-0.5 rounded-md bg-blue-700 text-white text-[10px] font-bold shadow whitespace-nowrap mb-0.5">
                  📍 {lang === 'hi' ? 'आप यहाँ हैं' : 'You'}
                </div>
                <div className="w-5 h-5 rounded-full bg-blue-600 border-2 border-white shadow-md ring-4 ring-blue-400/40" />
              </div>
            </AdvancedMarker>
          )}

          {/* Configured Bus Stops Markers */}
          {selectedRouteStops.map((stop, idx) => (
            <AdvancedMarker
              key={`${stop.name}_${idx}`}
              position={{ lat: stop.lat, lng: stop.lng }}
              title={stop.name}
            >
              <div className="flex flex-col items-center">
                <div className="px-1.5 py-0.5 rounded bg-white/95 text-slate-900 border border-slate-300 text-[9.5px] font-bold shadow-sm whitespace-nowrap mb-0.5">
                  {idx + 1}. {stop.name}
                </div>
                <div className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 border-2 border-white font-black text-[10px] flex items-center justify-center shadow">
                  {idx + 1}
                </div>
              </div>
            </AdvancedMarker>
          ))}

          {/* Live School Bus Markers */}
          {busList.map((bus) => {
            const live = isBusTelemetryLive(bus);
            const overspeed = live && Boolean(bus.isOverspeeding);
            const isSelected = bus.routeId === selectedRouteId;
            return (
              <AdvancedMarker
                key={bus.routeId}
                position={{ lat: bus.lat, lng: bus.lng }}
                title={`${bus.routeName} (${bus.vehicleNo || 'Bus'})`}
                zIndex={overspeed ? 60 : isSelected ? 50 : live ? 30 : 10}
                onClick={() => {
                  if (onSelectRoute) onSelectRoute(bus.routeId);
                  setInfoBusRouteId(bus.routeId);
                }}
              >
                <div className="flex flex-col items-center cursor-pointer select-none">
                  <div
                    className={`px-2 py-0.5 rounded-md text-[10px] font-black shadow-md border whitespace-nowrap mb-1 flex items-center gap-1 ${
                      overspeed
                        ? 'bg-rose-600 text-white border-amber-300 animate-pulse'
                        : live
                        ? 'bg-emerald-600 text-white border-white'
                        : 'bg-slate-700 text-slate-100 border-slate-300'
                    }`}
                  >
                    {live && <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-ping" />}
                    <span>{overspeed ? '⚠️ ' : ''}{bus.vehicleNo || bus.routeName}</span>
                    {live && <span className="font-mono text-amber-200">{bus.speedKmh} km/h</span>}
                  </div>
                  <div
                    className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center shadow-lg transition-transform ${
                      isSelected ? 'scale-110 ring-4 ring-amber-400/60' : ''
                    } ${
                      overspeed
                        ? 'bg-rose-600 text-white border-amber-300 ring-4 ring-rose-400/60'
                        : live
                        ? 'bg-amber-400 text-slate-950 border-[#0B1D51]'
                        : 'bg-slate-300 text-slate-700 border-slate-500'
                    }`}
                  >
                    <Bus className="w-5 h-5" />
                  </div>
                </div>
              </AdvancedMarker>
            );
          })}

          {/* Selected Bus InfoWindow */}
          {infoBus && (
            <InfoWindow
              position={{ lat: infoBus.lat, lng: infoBus.lng }}
              onCloseClick={() => setInfoBusRouteId(null)}
              maxWidth={270}
            >
              <div className="p-1 space-y-1.5 text-xs text-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-sm font-black text-[#0B1D51]">
                    🚌 {infoBus.routeName}
                  </strong>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      isBusTelemetryLive(infoBus)
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {isBusTelemetryLive(infoBus) ? 'LIVE' : 'OFFLINE'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 space-y-0.5">
                  <div>
                    वाहन क्र.: <strong className="font-mono">{infoBus.vehicleNo || '—'}</strong> ·
                    स्पीड:{' '}
                    <strong
                      className={`font-mono ${
                        infoBus.isOverspeeding ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {infoBus.speedKmh} km/h
                    </strong>
                    {infoBus.speedLimitKmh ? ` (सीमा ${infoBus.speedLimitKmh})` : ''}
                  </div>
                  <div>
                    ड्राइवर: <strong>{infoBus.driverName || '—'}</strong>
                    {infoBus.conductorName ? ` · कंडक्टर: ${infoBus.conductorName}` : ''}
                  </div>
                  {infoBus.broadcasterRole && (
                    <div className="text-[10.5px] font-bold text-teal-800">
                      GPS स्रोत:{' '}
                      {infoBus.broadcasterRole === 'CONDUCTOR'
                        ? `🧑‍✈️ कंडक्टर बैकअप (${infoBus.broadcasterName || 'Helper'})`
                        : `🚗 ड्राइवर (${infoBus.broadcasterName || 'Driver'})`}
                    </div>
                  )}
                  {infoBus.currentStopName && (
                    <div>
                      वर्तमान स्टॉप: <strong className="text-emerald-800">{infoBus.currentStopName}</strong>
                    </div>
                  )}
                  {infoBus.nextStopName && (
                    <div>
                      अगला स्टॉप: <strong className="text-blue-800">{infoBus.nextStopName}</strong>
                    </div>
                  )}
                  {viewerLocation && isBusTelemetryLive(infoBus) && (
                    <div className="text-indigo-800 font-bold">
                      आपसे दूरी:{' '}
                      {haversineDistanceKm(
                        { lat: infoBus.lat, lng: infoBus.lng },
                        viewerLocation
                      ).toFixed(1)}{' '}
                      किमी (~
                      {estimateEtaMinutes(
                        haversineDistanceKm(
                          { lat: infoBus.lat, lng: infoBus.lng },
                          viewerLocation
                        ),
                        infoBus.speedKmh
                      )}{' '}
                      मिनट)
                    </div>
                  )}
                  {typeof infoBus.accuracyMeters === 'number' && infoBus.accuracyMeters > 0 && (
                    <div className="text-[10.5px] font-mono text-slate-600">
                      GPS सटीकता:{' '}
                      <strong
                        className={
                          infoBus.accuracyMeters <= 35
                            ? 'text-emerald-700'
                            : infoBus.accuracyMeters <= 90
                            ? 'text-amber-700'
                            : 'text-rose-700'
                        }
                      >
                        ±{infoBus.accuracyMeters}m
                      </strong>{' '}
                      ({infoBus.lat.toFixed(5)}, {infoBus.lng.toFixed(5)})
                    </div>
                  )}
                  <div className="text-[10px] text-slate-500">
                    अपडेट: {formatTimeAgoLabel(infoBus.updatedAtMs, lang)}
                  </div>
                </div>
                {infoBus.alertType && infoBus.alertType !== 'NONE' && infoBus.alertMessage && (
                  <div className="p-1.5 rounded bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold">
                    ⚠️ {infoBus.alertMessage}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {infoBus.driverPhone && (
                    <a
                      href={`tel:${infoBus.driverPhone}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-bold"
                    >
                      <Phone className="w-3 h-3" />
                      <span>ड्राइवर कॉल</span>
                    </a>
                  )}
                  {infoBus.conductorPhone && (
                    <a
                      href={`tel:${infoBus.conductorPhone}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-700 text-white text-[11px] font-bold"
                    >
                      <Phone className="w-3 h-3" />
                      <span>कंडक्टर कॉल</span>
                    </a>
                  )}
                </div>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>
    </div>
  );
};

class MapErrorBoundary extends React.Component<
  { children: React.ReactNode; lang: 'hi' | 'en'; heightClass: string },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; lang: 'hi' | 'en'; heightClass: string }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.warn('SchoolBusLiveMap recovered from error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className={`${this.props.heightClass} w-full rounded-2xl bg-amber-50 border border-amber-200 flex flex-col items-center justify-center p-5 text-center space-y-2`}
        >
          <AlertTriangle className="w-7 h-7 text-amber-600" />
          <p className="text-xs font-bold text-amber-950">
            {this.props.lang === 'hi'
              ? 'मैप प्रीव्यू अस्थायी रूप से रीसेट हुआ — आपकी लाइव GPS ट्रैकिंग चालू है।'
              : 'Map preview reset temporarily — live GPS tracking continues uninterrupted.'}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="px-3.5 py-1.5 rounded-lg bg-[#0B1D51] text-white text-xs font-bold cursor-pointer"
          >
            {this.props.lang === 'hi' ? 'मैप पुनः लोड करें' : 'Reload Map'}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const SchoolBusLiveMap: React.FC<SchoolBusLiveMapProps> = ({
  lang = 'hi',
  routes,
  buses,
  schoolLocation,
  selectedRouteId,
  onSelectRoute,
  viewerLocation,
  heightClass = 'h-[430px] sm:h-[490px]',
  pinMode = 'NONE',
  pinModeHint,
  draftPin = null,
  focusNonce = 0,
  onMapPickLocation,
  showSearchBar = false,
}) => {
  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div
        className={`${heightClass} w-full rounded-2xl bg-slate-50 border-2 border-dashed border-slate-300 flex flex-col items-center justify-center p-6 text-center space-y-2`}
      >
        <MapPin className="w-8 h-8 text-slate-400" />
        <p className="text-sm font-bold text-slate-800">
          {lang === 'hi'
            ? 'Google Maps API Key कॉन्फ़िगर नहीं है'
            : 'Google Maps API Key is not configured'}
        </p>
        <p className="text-xs text-slate-500 max-w-md">
          {lang === 'hi'
            ? 'लाइव मैप देखने के लिए एनवायरनमेंट में VITE_GOOGLE_MAPS_API_KEY सेट करें।'
            : 'Configure VITE_GOOGLE_MAPS_API_KEY in environment secrets to enable live interactive maps.'}
        </p>
      </div>
    );
  }

  return (
    <div className={`${heightClass} w-full notranslate`} translate="no">
      <MapErrorBoundary lang={lang} heightClass={heightClass}>
        <APIProvider
          apiKey={GOOGLE_MAPS_API_KEY}
          libraries={['marker', 'places', 'maps']}
          language={lang === 'hi' ? 'hi' : 'en'}
          region="IN"
        >
          <InnerBusMap
            lang={lang}
            routes={routes}
            buses={buses}
            schoolLocation={schoolLocation}
            selectedRouteId={selectedRouteId}
            onSelectRoute={onSelectRoute}
            viewerLocation={viewerLocation}
            pinMode={pinMode}
            pinModeHint={pinModeHint}
            draftPin={draftPin}
            focusNonce={focusNonce}
            onMapPickLocation={onMapPickLocation}
            showSearchBar={showSearchBar}
          />
        </APIProvider>
      </MapErrorBoundary>
    </div>
  );
};

export const BusNavigationBadge: React.FC<{
  bus?: BusLiveTelemetry | null;
  lang?: 'hi' | 'en';
}> = ({ bus, lang = 'hi' }) => {
  const live = isBusTelemetryLive(bus);
  const overspeed = live && Boolean(bus?.isOverspeeding);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${
        overspeed
          ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
          : live
          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
          : 'bg-slate-100 text-slate-600 border-slate-200'
      }`}
    >
      <Navigation
        className={`w-3 h-3 ${
          overspeed ? 'text-amber-300' : live ? 'text-emerald-600 animate-pulse' : 'text-slate-400'
        }`}
      />
      <span>
        {overspeed
          ? lang === 'hi'
            ? `⚠️ ओवरस्पीड · ${bus?.speedKmh || 0} km/h`
            : `⚠️ OVERSPEED · ${bus?.speedKmh || 0} km/h`
          : live
          ? lang === 'hi'
            ? `लाइव · ${bus?.speedKmh || 0} km/h`
            : `LIVE · ${bus?.speedKmh || 0} km/h`
          : lang === 'hi'
          ? 'ऑफ़लाइन'
          : 'Offline'}
      </span>
    </span>
  );
};
