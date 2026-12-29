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
