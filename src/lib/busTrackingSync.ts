import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  BusLiveTelemetry,
  BusLiveTrackingDoc,
} from '../types/erp';
import {
  db,
  handleFirestoreError,
  isFirestoreQuotaExhausted,
  OperationType,
  SCHOOL_ID,
} from './firebase';
import {
  getSupabaseClient,
  readAuxiliaryDocFromSupabase,
  writeAuxiliaryDocToSupabase,
} from './supabaseClient';

const LOCAL_KEY_PREFIX = 'mmps_bus_live_tracking_v1_';
const POLL_INTERVAL_MS = 6000;
const FRESH_BUS_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_TRAIL_POINTS = 40;

export function getBusTrackingDocId(schoolId?: string): string {
  const clean = (schoolId || SCHOOL_ID).trim().replace(/[^a-zA-Z0-9_-]/g, '_') || SCHOOL_ID;
  return clean === SCHOOL_ID ? 'web_bus_live_tracking' : `web_${clean}_bus_live_tracking`;
}

export function createEmptyTrackingDoc(schoolId?: string): BusLiveTrackingDoc {
  return {
    schoolId: (schoolId || SCHOOL_ID).trim() || SCHOOL_ID,
    buses: {},
    updatedAtMs: 0,
  };
}

export function normalizeBusTrackingDoc(
  raw: unknown,
  schoolId?: string
): BusLiveTrackingDoc {
  const fallback = createEmptyTrackingDoc(schoolId);
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<BusLiveTrackingDoc>;
  const buses: Record<string, BusLiveTelemetry> = {};
  if (obj.buses && typeof obj.buses === 'object') {
    for (const [k, v] of Object.entries(obj.buses)) {
      if (!v || typeof v !== 'object') continue;
      if (typeof v.lat !== 'number' || typeof v.lng !== 'number') continue;
      if (!Number.isFinite(v.lat) || !Number.isFinite(v.lng)) continue;
      buses[k] = {
        ...v,
        routeId: v.routeId || k,
        routeName: v.routeName || k,
        speedKmh: Number.isFinite(Number(v.speedKmh)) ? Math.max(0, Math.round(Number(v.speedKmh))) : 0,
        updatedAtMs: Number(v.updatedAtMs) || 0,
        trail: Array.isArray(v.trail) ? v.trail.slice(-MAX_TRAIL_POINTS) : [],
      };
    }
  }
  const schoolLocation =
    obj.schoolLocation &&
    typeof obj.schoolLocation.lat === 'number' &&
    typeof obj.schoolLocation.lng === 'number' &&
    Number.isFinite(obj.schoolLocation.lat) &&
    Number.isFinite(obj.schoolLocation.lng)
      ? obj.schoolLocation
      : undefined;

  return {
    schoolId: obj.schoolId || fallback.schoolId,
    schoolLocation,
    buses,
    updatedAtMs: Number(obj.updatedAtMs) || 0,
  };
}

export function mergeBusTrackingDocs(
  a: BusLiveTrackingDoc,
  b: BusLiveTrackingDoc
): BusLiveTrackingDoc {
  const mergedBuses: Record<string, BusLiveTelemetry> = { ...a.buses };
  for (const [routeId, busB] of Object.entries(b.buses)) {
    const busA = mergedBuses[routeId];
    if (!busA || (busB.updatedAtMs || 0) >= (busA.updatedAtMs || 0)) {
      mergedBuses[routeId] = busB;
    }
  }
  const locA = a.schoolLocation;
  const locB = b.schoolLocation;
  const schoolLocation =
    !locA
      ? locB
      : !locB
      ? locA
      : (locB.updatedAtMs || 0) >= (locA.updatedAtMs || 0)
      ? locB
      : locA;

  return {
    schoolId: b.schoolId || a.schoolId || SCHOOL_ID,
    schoolLocation,
    buses: mergedBuses,
    updatedAtMs: Math.max(a.updatedAtMs || 0, b.updatedAtMs || 0),
  };
}

export function readLocalBusTrackingDoc(schoolId?: string): BusLiveTrackingDoc {
  const clean = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  try {
    const raw = localStorage.getItem(`${LOCAL_KEY_PREFIX}${clean}`);
    if (!raw) return createEmptyTrackingDoc(clean);
    return normalizeBusTrackingDoc(JSON.parse(raw), clean);
  } catch {
    return createEmptyTrackingDoc(clean);
  }
}

function writeLocalBusTrackingDoc(schoolId: string, docData: BusLiveTrackingDoc): void {
  try {
    localStorage.setItem(`${LOCAL_KEY_PREFIX}${schoolId}`, JSON.stringify(docData));
  } catch {
    // Ignore localStorage quota issues
  }
}

export async function fetchBusTrackingDoc(
  schoolId?: string
): Promise<BusLiveTrackingDoc> {
  const clean = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  let merged = readLocalBusTrackingDoc(clean);
  const docId = getBusTrackingDocId(clean);

  try {
    const remote = await readAuxiliaryDocFromSupabase<BusLiveTrackingDoc>(docId);
    if (remote) {
      merged = mergeBusTrackingDocs(merged, normalizeBusTrackingDoc(remote, clean));
      writeLocalBusTrackingDoc(clean, merged);
    }
  } catch {
    // Fallback to local / Firestore listener
  }

  return merged;
}

export async function saveBusTrackingDoc(
  schoolId: string,
  nextDoc: BusLiveTrackingDoc
): Promise<{ supabaseOk: boolean; firestoreOk: boolean }> {
  const clean = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const docId = getBusTrackingDocId(clean);
  const nowMs = Date.now();
  const payload: BusLiveTrackingDoc = {
    ...nextDoc,
    schoolId: clean,
    updatedAtMs: nowMs,
  };

  writeLocalBusTrackingDoc(clean, payload);

  let supabaseOk = false;
  let firestoreOk = false;

  // 1. Primary write: Supabase (fast keepalive upsert)
  try {
    supabaseOk = await writeAuxiliaryDocToSupabase(docId, clean, payload, nowMs);
  } catch {
    supabaseOk = false;
  }

  // 2. Secondary backup write: Firestore (only if quota not exhausted)
  if (!isFirestoreQuotaExhausted()) {
    const fsPath = `schools/${clean}/sync_modules/bus_live_tracking`;
    try {
      await setDoc(
        doc(db, 'schools', clean, 'sync_modules', 'bus_live_tracking'),
        {
          schoolId: clean,
          moduleId: 'bus_live_tracking',
          payload,
          updatedAtMs: nowMs,
        },
        { merge: true }
      );
      firestoreOk = true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, fsPath, false);
    }
  }

  return { supabaseOk, firestoreOk };
}

export async function publishBusTelemetryUpdate(
  schoolId: string,
  telemetry: BusLiveTelemetry
): Promise<{ doc: BusLiveTrackingDoc; supabaseOk: boolean; firestoreOk: boolean }> {
  const clean = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const current = await fetchBusTrackingDoc(clean);
  const prevBus = current.buses[telemetry.routeId];
  const prevTrail = Array.isArray(prevBus?.trail) ? prevBus.trail : [];

  let nextTrail = prevTrail;
  if (telemetry.isActive) {
    const lastPt = prevTrail[prevTrail.length - 1];
    const movedEnough =
      !lastPt ||
      haversineDistanceKm(
        { lat: lastPt.lat, lng: lastPt.lng },
        { lat: telemetry.lat, lng: telemetry.lng }
      ) >= 0.015; // >= 15 meters
    if (movedEnough) {
      nextTrail = [
        ...prevTrail,
        { lat: telemetry.lat, lng: telemetry.lng, ts: telemetry.updatedAtMs },
      ].slice(-MAX_TRAIL_POINTS);
    }
  } else {
    nextTrail = [];
  }

  const nextDoc: BusLiveTrackingDoc = {
    ...current,
    schoolId: clean,
    buses: {
      ...current.buses,
      [telemetry.routeId]: {
        ...telemetry,
        trail: nextTrail,
      },
    },
    updatedAtMs: telemetry.updatedAtMs,
  };

  const res = await saveBusTrackingDoc(clean, nextDoc);
  return { doc: nextDoc, ...res };
}

export async function saveSchoolCampusLocation(
  schoolId: string,
  lat: number,
  lng: number,
  label?: string
): Promise<BusLiveTrackingDoc> {
  const clean = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const current = await fetchBusTrackingDoc(clean);
  const nowMs = Date.now();
  const nextDoc: BusLiveTrackingDoc = {
    ...current,
    schoolId: clean,
    schoolLocation: {
      lat,
      lng,
      label: label || 'School Campus',
      updatedAtMs: nowMs,
    },
    updatedAtMs: nowMs,
  };
  await saveBusTrackingDoc(clean, nextDoc);
  return nextDoc;
}

/**
 * Subscribe to real-time live bus telemetry across Supabase Realtime,
 * Firestore onSnapshot, localStorage cross-tab events, and a resilient 6s poll.
 */
export function subscribeLiveBusTracking(
  schoolId: string,
  onUpdate: (docData: BusLiveTrackingDoc) => void
): () => void {
  const clean = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const docId = getBusTrackingDocId(clean);
  let latest = readLocalBusTrackingDoc(clean);
  let disposed = false;

  const emitMerged = (incoming: BusLiveTrackingDoc) => {
    if (disposed) return;
    latest = mergeBusTrackingDocs(latest, incoming);
    writeLocalBusTrackingDoc(clean, latest);
    onUpdate(latest);
  };

  // Emit local snapshot immediately
  onUpdate(latest);

  // Initial remote pull
  void fetchBusTrackingDoc(clean).then((remoteDoc) => {
    if (!disposed) emitMerged(remoteDoc);
  });

  // 1. Supabase Realtime listener for the bus tracking row
  const client = getSupabaseClient();
  let supabaseChannel: ReturnType<NonNullable<typeof client>['channel']> | null = null;
  if (client) {
    supabaseChannel = client
      .channel(`mmps_bus_gps_${clean}_${Math.random().toString(36).slice(2, 7)}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'mmps_erp_modules',
          filter: `doc_id=eq.${docId}`,
        },
        (change) => {
          const nextRow = change.new as { payload?: unknown } | null;
          if (!nextRow?.payload) return;
          emitMerged(normalizeBusTrackingDoc(nextRow.payload, clean));
        }
      )
      .subscribe();
  }

  // 2. Firestore onSnapshot listener (if quota available)
  let unsubFirestore: (() => void) | null = null;
  if (!isFirestoreQuotaExhausted()) {
    const fsPath = `schools/${clean}/sync_modules/bus_live_tracking`;
    try {
      unsubFirestore = onSnapshot(
        doc(db, 'schools', clean, 'sync_modules', 'bus_live_tracking'),
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data() as { payload?: unknown } | undefined;
          if (data?.payload) {
            emitMerged(normalizeBusTrackingDoc(data.payload, clean));
          }
        },
        (err) => {
          handleFirestoreError(err, OperationType.GET, fsPath, false);
        }
      );
    } catch {
      unsubFirestore = null;
    }
  }

  // 3. Cross-tab localStorage listener (instant updates when Driver & Admin tabs are open on same device)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== `${LOCAL_KEY_PREFIX}${clean}` || !e.newValue) return;
    try {
      emitMerged(normalizeBusTrackingDoc(JSON.parse(e.newValue), clean));
    } catch {
      // Ignore malformed storage data
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }

  // 4. Resilient 6s fallback poll (for school/mobile networks that block WebSockets)
  const pollTimer = window.setInterval(() => {
    if (disposed || document.visibilityState === 'hidden') return;
    void readAuxiliaryDocFromSupabase<BusLiveTrackingDoc>(docId).then((remote) => {
      if (remote && !disposed) {
        emitMerged(normalizeBusTrackingDoc(remote, clean));
      }
    });
  }, POLL_INTERVAL_MS);

  return () => {
    disposed = true;
    window.clearInterval(pollTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
    if (supabaseChannel && client) {
      void client.removeChannel(supabaseChannel);
    }
    if (unsubFirestore) {
      unsubFirestore();
    }
  };
}

export function isBusTelemetryLive(bus?: BusLiveTelemetry | null): boolean {
  if (!bus || !bus.isActive) return false;
  if (!Number.isFinite(bus.lat) || !Number.isFinite(bus.lng)) return false;
  return Date.now() - (bus.updatedAtMs || 0) <= FRESH_BUS_WINDOW_MS;
}

export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function estimateEtaMinutes(distanceKm: number, speedKmh: number): number {
  const effectiveSpeed = speedKmh >= 8 ? Math.min(speedKmh, 60) : 26;
  return Math.max(1, Math.round((distanceKm / effectiveSpeed) * 60));
}

export function formatTimeAgoLabel(updatedAtMs: number, lang: 'hi' | 'en' = 'hi'): string {
  if (!updatedAtMs) return lang === 'hi' ? 'कोई अपडेट नहीं' : 'No updates yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - updatedAtMs) / 1000));
  if (diffSec < 12) return lang === 'hi' ? 'अभी लाइव (Just now)' : 'Live now';
  if (diffSec < 60) return lang === 'hi' ? `${diffSec} सेकंड पहले` : `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return lang === 'hi' ? `${diffMin} मिनट पहले` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return lang === 'hi' ? `${diffHr} घंटे पहले` : `${diffHr}h ago`;
}

export const DEFAULT_BUS_SPEED_LIMIT_KMH = 50;

export function buildDriverTrackingUrl(
  routeId: string,
  pin?: string,
  role: 'DRIVER' | 'CONDUCTOR' = 'DRIVER'
): string {
  const base =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://mmpsnagora.in';
  const params = new URLSearchParams();
  params.set('portal', 'bus_driver');
  if (routeId) params.set('route', routeId);
  if (pin && pin.trim()) params.set('pin', pin.trim());
  if (role === 'CONDUCTOR') params.set('role', 'conductor');
  return `${base}/?${params.toString()}`;
}

/**
 * Computes compass bearing (0..359 deg) from point A to point B.
 */
export function computeBearingDegrees(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (Math.round(toDeg(Math.atan2(y, x))) + 360) % 360;
}

/**
 * Finds the closest configured bus stop within maxRadiusMeters (default 220m).
 */
export function findNearestBusStopIndex(
  pos: { lat: number; lng: number },
  stops: string[],
  stopCoords?: Array<{ name: string; lat: number; lng: number }>,
  maxRadiusMeters = 220
): number | null {
  if (!stopCoords || stopCoords.length === 0) return null;
  let bestStopName: string | null = null;
  let bestDistMeters = Infinity;
  for (const sc of stopCoords) {
    if (!Number.isFinite(sc.lat) || !Number.isFinite(sc.lng)) continue;
    const distMeters = haversineDistanceKm(pos, { lat: sc.lat, lng: sc.lng }) * 1000;
    if (distMeters <= maxRadiusMeters && distMeters < bestDistMeters) {
      bestDistMeters = distMeters;
      bestStopName = sc.name;
    }
  }
  if (!bestStopName) return null;
  const norm = bestStopName.trim().toLowerCase();
  const idx = stops.findIndex((s) => s.trim().toLowerCase() === norm);
  return idx >= 0 ? idx : null;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/**
 * Parses decimal coordinates ("23.0225, 75.2189"), DMS ("23°01'21\"N 75°13'08\"E"),
 * or Google Maps URLs (@lat,lng, ?q=lat,lng, !3dlat!4dlng) into precise {lat, lng}.
 */
export function parseCoordinatesOrGoogleMapsUrl(
  rawInput: string
): { lat: number; lng: number } | null {
  const text = (rawInput || '').trim();
  if (!text) return null;

  // 1. Google Maps !3dLAT!4dLNG exact pin coordinates (most accurate in Maps share URLs)
  const bangMatch = text.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/);
  if (bangMatch) {
    const lat = Number(bangMatch[1]);
    const lng = Number(bangMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 2. Query params: ?q=lat,lng or query=lat,lng or ll=lat,lng or destination=lat,lng
  const qMatch = text.match(/[?&](?:q|query|ll|center|destination)=(-?\d{1,2}\.\d+)(?:%2C|,)\s*(-?\d{1,3}\.\d+)/i);
  if (qMatch) {
    const lat = Number(qMatch[1]);
    const lng = Number(qMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 3. Google Maps @lat,lng,zoom URL
  const atMatch = text.match(/@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 4. DMS format: 23°01'21.0"N 75°13'08.2"E
  const dmsRegex = /(\d{1,3})°\s*(\d{1,2})['′]\s*(\d{1,2}(?:\.\d+)?)["″]?\s*([NS])[\s,]+(\d{1,3})°\s*(\d{1,2})['′]\s*(\d{1,2}(?:\.\d+)?)["″]?\s*([EW])/i;
  const dmsMatch = text.match(dmsRegex);
  if (dmsMatch) {
    let lat = Number(dmsMatch[1]) + Number(dmsMatch[2]) / 60 + Number(dmsMatch[3]) / 3600;
    let lng = Number(dmsMatch[5]) + Number(dmsMatch[6]) / 60 + Number(dmsMatch[7]) / 3600;
    if (dmsMatch[4].toUpperCase() === 'S') lat = -lat;
    if (dmsMatch[8].toUpperCase() === 'W') lng = -lng;
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 5. Plain decimal pair: "23.02251, 75.21894" or "23.02251 75.21894"
  const plainMatch = text.match(/(-?\d{1,2}\.\d{3,})[\s,;/]+(-?\d{1,3}\.\d{3,})/);
  if (plainMatch) {
    const lat = Number(plainMatch[1]);
    const lng = Number(plainMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  return null;
}

export interface HighAccuracyGpsSample {
  lat: number;
  lng: number;
  accuracyMeters: number;
  isCoarseNetworkFix: boolean;
}

/**
 * Samples high-accuracy GPS via watchPosition for up to maxWaitMs (default 7500ms)
 * and resolves early as soon as a tight satellite fix (<= targetAccuracyMeters) arrives.
 */
export function acquireHighAccuracyGps(options?: {
  targetAccuracyMeters?: number;
  maxWaitMs?: number;
  onProgress?: (sample: HighAccuracyGpsSample) => void;
}): Promise<HighAccuracyGpsSample> {
  const targetAccuracy = options?.targetAccuracyMeters ?? 25;
  const maxWaitMs = options?.maxWaitMs ?? 7500;

  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('GPS_UNSUPPORTED'));
      return;
    }

    let best: HighAccuracyGpsSample | null = null;
    let settled = false;
    let watchId: number | null = null;

    const cleanup = () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
      window.clearTimeout(timer);
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (best) resolve(best);
      else reject(new Error('GPS_TIMEOUT'));
    };

    const timer = window.setTimeout(finish, maxWaitMs);

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const acc = Math.round(pos.coords.accuracy || 9999);
        const sample: HighAccuracyGpsSample = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: acc,
          isCoarseNetworkFix: acc > 150,
        };
        if (!best || sample.accuracyMeters < best.accuracyMeters) {
          best = sample;
        }
        options?.onProgress?.(best);
        if (best.accuracyMeters <= targetAccuracy) {
          finish();
        }
      },
      (err) => {
        if (best) {
          finish();
          return;
        }
        if (!settled) {
          settled = true;
          cleanup();
          reject(err);
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: Math.max(maxWaitMs + 2000, 10000),
      }
    );
  });
}

// ============================================================================
// DRIVER PWA DEVICE PROFILE (Auto-launches installed PWA straight into Driver GPS)
// ============================================================================
const DRIVER_DEVICE_PROFILE_KEY = 'mmps_driver_device_profile_v1';

export interface DriverDeviceProfile {
  routeId: string;
  pin?: string;
  role: 'DRIVER' | 'CONDUCTOR';
  autoOpenOnLaunch: boolean;
  savedAtMs: number;
}

export function loadDriverDeviceProfile(): DriverDeviceProfile | null {
  try {
    const raw = localStorage.getItem(DRIVER_DEVICE_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DriverDeviceProfile>;
    if (!parsed || typeof parsed !== 'object' || !parsed.routeId) return null;
    return {
      routeId: String(parsed.routeId),
      pin: parsed.pin ? String(parsed.pin) : '',
      role: parsed.role === 'CONDUCTOR' ? 'CONDUCTOR' : 'DRIVER',
      autoOpenOnLaunch: Boolean(parsed.autoOpenOnLaunch),
      savedAtMs: Number(parsed.savedAtMs) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveDriverDeviceProfile(profile: DriverDeviceProfile): void {
  try {
    localStorage.setItem(DRIVER_DEVICE_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearDriverDeviceProfile(): void {
  try {
    localStorage.removeItem(DRIVER_DEVICE_PROFILE_KEY);
  } catch {
    // Ignore storage errors
  }
}

