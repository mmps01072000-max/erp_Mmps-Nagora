import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkCheck,
  Bus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  MapPin,
  Navigation,
  Phone,
  Play,
  Radio,
  Repeat,
  ShieldCheck,
  Signal,
  SkipForward,
  Smartphone,
  Square,
  Sun,
  Sunset,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import {
  BusAlertType,
  BusBroadcasterRole,
  BusLiveTelemetry,
  BusLiveTrackingDoc,
  BusTripPhase,
} from '../../types/erp';
import {
  computeBearingDegrees,
  createEmptyTrackingDoc,
  DEFAULT_BUS_SPEED_LIMIT_KMH,
  findNearestBusStopIndex,
  formatTimeAgoLabel,
  haversineDistanceKm,
  loadDriverDeviceProfile,
  publishBusTelemetryUpdate,
  saveDriverDeviceProfile,
  subscribeLiveBusTracking,
} from '../../lib/busTrackingSync';
import { SCHOOL_ID } from '../../lib/firebase';
import { SchoolBusLiveMap } from './SchoolBusLiveMap';

interface DriverBusTrackerPortalProps {
  onBackToErp: () => void;
}

const ALERT_PRESETS: Array<{
  type: BusAlertType;
  labelHi: string;
  messageHi: string;
  tone: string;
}> = [
  {
    type: 'NONE',
    labelHi: '✓ समय पर चल रही है',
    messageHi: '',
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  },
  {
    type: 'ARRIVING_SOON',
    labelHi: '🔔 स्टॉप पर पहुँच रही है',
    messageHi: 'बस अगले स्टॉप पर 5 मिनट में पहुँच रही है — कृपया छात्र को तैयार रखें।',
    tone: 'bg-blue-50 text-blue-800 border-blue-300',
  },
  {
    type: 'TRAFFIC_DELAY',
    labelHi: '⚠️ ट्रैफिक / 10-15 मिनट देरी',
    messageHi: 'ट्रैफिक के कारण बस लगभग 10-15 मिनट देरी से चल रही है।',
    tone: 'bg-amber-50 text-amber-900 border-amber-300',
  },
  {
    type: 'BREAKDOWN',
    labelHi: '🔧 बस में तकनीकी खराबी',
    messageHi: 'बस में तकनीकी खराबी आई है — स्कूल कार्यालय को सूचित कर दिया गया है।',
    tone: 'bg-rose-50 text-rose-800 border-rose-300',
  },
];

export const DriverBusTrackerPortal: React.FC<DriverBusTrackerPortalProps> = ({
  onBackToErp,
}) => {
  const { coreDirectory, activeSchoolId, lang } = useErp();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const schoolId = activeSchoolId || SCHOOL_ID;

  const savedDeviceProfile = useMemo(() => loadDriverDeviceProfile(), []);

  const urlParams = useMemo(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const roleRaw = (p.get('role') || '').trim().toLowerCase();
      const routeFromUrl = (p.get('route') || '').trim();
      const pinFromUrl = (p.get('pin') || '').trim();
      const hasUrlRole = roleRaw === 'conductor' || roleRaw === 'helper' || roleRaw === 'driver';
      return {
        routeId: routeFromUrl || savedDeviceProfile?.routeId || '',
        pin: pinFromUrl || savedDeviceProfile?.pin || '',
        role: (hasUrlRole
          ? roleRaw === 'conductor' || roleRaw === 'helper'
            ? 'CONDUCTOR'
            : 'DRIVER'
          : savedDeviceProfile?.role || 'DRIVER') as BusBroadcasterRole,
      };
    } catch {
      return {
        routeId: savedDeviceProfile?.routeId || '',
        pin: savedDeviceProfile?.pin || '',
        role: (savedDeviceProfile?.role || 'DRIVER') as BusBroadcasterRole,
      };
    }
  }, [savedDeviceProfile]);

  const [broadcasterRole, setBroadcasterRole] = useState<BusBroadcasterRole>(urlParams.role);
  const [deviceLockedAsDriver, setDeviceLockedAsDriver] = useState<boolean>(() =>
    Boolean(savedDeviceProfile?.autoOpenOnLaunch)
  );
  const [installHintOpen, setInstallHintOpen] = useState<boolean>(false);

  const routes = coreDirectory.transportRoutes || [];
  const [showAllRoutes, setShowAllRoutes] = useState<boolean>(() => !urlParams.routeId);
  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    () => urlParams.routeId || routes[0]?.id || ''
  );

  useEffect(() => {
    if (!selectedRouteId && routes.length > 0) {
      setSelectedRouteId(urlParams.routeId || routes[0].id);
    }
  }, [routes, selectedRouteId, urlParams.routeId]);

  const normalizeVehicleKey = (v?: string) => (v || '').replace(/[\s-]+/g, '').toUpperCase();
  const normalizePhoneKey = (p?: string) => (p || '').replace(/\D/g, '').slice(-10);

  // Anchor bus comes from the link's routeId (so driver only sees their own bus's rounds by default)
  const anchorRoute = useMemo(
    () =>
      (urlParams.routeId ? routes.find((r) => r.id === urlParams.routeId) : null) ||
      routes.find((r) => r.id === selectedRouteId) ||
      routes[0] ||
      null,
    [routes, urlParams.routeId, selectedRouteId]
  );

  const myBusRoutes = useMemo(() => {
    if (!anchorRoute) return routes;
    const vKey = normalizeVehicleKey(anchorRoute.vehicleNo);
    const pKey = normalizePhoneKey(anchorRoute.driverPhone);
    if (!vKey && !pKey) return [anchorRoute];
    const matched = routes.filter((r) => {
      if (vKey && normalizeVehicleKey(r.vehicleNo) === vKey) return true;
      if (!vKey && pKey && normalizePhoneKey(r.driverPhone) === pKey) return true;
      return false;
    });
    return matched.length > 0 ? matched : [anchorRoute];
  }, [routes, anchorRoute]);

  const visibleRoutes = showAllRoutes ? routes : myBusRoutes;

  const activeRoute = useMemo(
    () =>
      visibleRoutes.find((r) => r.id === selectedRouteId) ||
      routes.find((r) => r.id === selectedRouteId) ||
      visibleRoutes[0] ||
      null,
    [visibleRoutes, routes, selectedRouteId]
  );

  const currentRoundIndex = useMemo(
    () => (activeRoute ? myBusRoutes.findIndex((r) => r.id === activeRoute.id) : -1),
    [myBusRoutes, activeRoute]
  );

  const nextRoundRoute = useMemo(() => {
    if (myBusRoutes.length < 2 || currentRoundIndex < 0) return null;
    return myBusRoutes[(currentRoundIndex + 1) % myBusRoutes.length];
  }, [myBusRoutes, currentRoundIndex]);

  const [enteredPin, setEnteredPin] = useState(urlParams.pin);
  const [pinVerified, setPinVerified] = useState(false);
  const [pinError, setPinError] = useState('');

  useEffect(() => {
    if (!activeRoute) return;
    const requiredPin = (activeRoute.driverPin || '').trim();
    const typedOrUrlPin = (enteredPin || urlParams.pin || '').trim();
    if (!requiredPin || (typedOrUrlPin && typedOrUrlPin === requiredPin)) {
      setPinVerified(true);
    } else {
      setPinVerified(false);
    }
  }, [activeRoute, urlParams.pin, enteredPin]);

  const [trackingDoc, setTrackingDoc] = useState<BusLiveTrackingDoc>(() =>
    createEmptyTrackingDoc(schoolId)
  );
  const [tripPhase, setTripPhase] = useState<BusTripPhase>(() =>
    new Date().getHours() < 12 ? 'MORNING_PICKUP' : 'AFTERNOON_DROP'
  );
  const [currentStopIdx, setCurrentStopIdx] = useState<number>(0);
  const [alertType, setAlertType] = useState<BusAlertType>('NONE');
  const [alertMessage, setAlertMessage] = useState<string>('');
  const [consentChecked, setConsentChecked] = useState<boolean>(true);
  const [isBroadcasting, setIsBroadcasting] = useState<boolean>(false);
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string>('');
  const [gpsError, setGpsError] = useState<string>('');
  const [lastPublishedMs, setLastPublishedMs] = useState<number>(0);
  const [livePosition, setLivePosition] = useState<{
    lat: number;
    lng: number;
    speedKmh: number;
    accuracyMeters?: number;
    heading?: number;
  } | null>(null);

  const [maxSpeedKmh, setMaxSpeedKmh] = useState<number>(0);
  const [overspeedCount, setOverspeedCount] = useState<number>(0);
  const [lastOverspeedAtMs, setLastOverspeedAtMs] = useState<number>(0);
  const [mapFocusNonce, setMapFocusNonce] = useState<number>(0);

  // Sync saved driver device profile whenever device-lock is active
  useEffect(() => {
    if (!deviceLockedAsDriver) return;
    if (!activeRoute) return;
    saveDriverDeviceProfile({
      routeId: activeRoute.id,
      pin: (enteredPin || urlParams.pin || '').trim(),
      role: broadcasterRole,
      autoOpenOnLaunch: true,
      savedAtMs: Date.now(),
    });
  }, [deviceLockedAsDriver, activeRoute, enteredPin, urlParams.pin, broadcasterRole]);

  const handleToggleDeviceLock = () => {
    const next = !deviceLockedAsDriver;
    setDeviceLockedAsDriver(next);
    if (next && activeRoute) {
      saveDriverDeviceProfile({
        routeId: activeRoute.id,
        pin: (enteredPin || urlParams.pin || '').trim(),
        role: broadcasterRole,
        autoOpenOnLaunch: true,
        savedAtMs: Date.now(),
      });
    } else {
      saveDriverDeviceProfile({
        routeId: activeRoute?.id || selectedRouteId || '',
        pin: (enteredPin || urlParams.pin || '').trim(),
        role: broadcasterRole,
        autoOpenOnLaunch: false,
        savedAtMs: Date.now(),
      });
    }
  };

  const watchIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const lastPublishAtRef = useRef<number>(0);
  const lastBeepAtRef = useRef<number>(0);
  const lastGoodFixRef = useRef<{
    lat: number;
    lng: number;
    ts: number;
    accuracy: number;
    speedKmh: number;
    heading?: number;
  } | null>(null);
  const speedStatsRef = useRef({ maxSpeedKmh: 0, overspeedCount: 0, lastOverspeedAtMs: 0 });
  const latestStateRef = useRef({
    tripPhase,
    currentStopIdx,
    alertType,
    alertMessage,
    activeRoute,
    broadcasterRole,
  });

  useEffect(() => {
    latestStateRef.current = {
      tripPhase,
      currentStopIdx,
      alertType,
      alertMessage,
      activeRoute,
      broadcasterRole,
    };
  }, [tripPhase, currentStopIdx, alertType, alertMessage, activeRoute, broadcasterRole]);

  const playOverspeedBeep = useCallback(() => {
    const now = Date.now();
    if (now - lastBeepAtRef.current < 10_000) return;
    lastBeepAtRef.current = now;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
      window.setTimeout(() => void ctx.close().catch(() => {}), 600);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }, []);

  useEffect(() => {
    return subscribeLiveBusTracking(schoolId, (nextDoc) => {
      setTrackingDoc(nextDoc);
    });
  }, [schoolId]);

  const pushTelemetry = useCallback(
    async (
      coords: {
        lat: number;
        lng: number;
        speedKmh: number;
        accuracyMeters?: number;
        heading?: number;
      },
      isActive: boolean,
      forceImmediate = false
    ) => {
      const route = latestStateRef.current.activeRoute;
      if (!route) return;
      const limit = Number(route.speedLimitKmh) > 0 ? Number(route.speedLimitKmh) : DEFAULT_BUS_SPEED_LIMIT_KMH;
      const overspeedNow = isActive && coords.speedKmh > limit;
      const nowMs = Date.now();
      if (!forceImmediate && !overspeedNow && nowMs - lastPublishAtRef.current < 4500) {
        return;
      }
      if (!forceImmediate && overspeedNow && nowMs - lastPublishAtRef.current < 2500) {
        return;
      }
      lastPublishAtRef.current = nowMs;

      if (isActive && coords.speedKmh > speedStatsRef.current.maxSpeedKmh) {
        speedStatsRef.current.maxSpeedKmh = coords.speedKmh;
        setMaxSpeedKmh(coords.speedKmh);
      }
      if (overspeedNow) {
        if (nowMs - speedStatsRef.current.lastOverspeedAtMs >= 10_000) {
          speedStatsRef.current.overspeedCount += 1;
          setOverspeedCount(speedStatsRef.current.overspeedCount);
        }
        speedStatsRef.current.lastOverspeedAtMs = nowMs;
        setLastOverspeedAtMs(nowMs);
        playOverspeedBeep();
      }

      const role = latestStateRef.current.broadcasterRole;
      const broadcasterName =
        role === 'CONDUCTOR'
          ? route.conductorName || 'कंडक्टर / हेल्पर'
          : route.driverName || 'ड्राइवर';

      const stops = route.stops || [];
      const stopIdx = Math.max(0, Math.min(latestStateRef.current.currentStopIdx, Math.max(0, stops.length - 1)));
      const effectiveAlertType: BusAlertType =
        latestStateRef.current.alertType !== 'NONE'
          ? latestStateRef.current.alertType
          : overspeedNow
          ? 'OVERSPEED'
          : 'NONE';
      const effectiveAlertMsg =
        latestStateRef.current.alertType !== 'NONE'
          ? latestStateRef.current.alertMessage || undefined
          : overspeedNow
          ? `ओवरस्पीड अलर्ट! बस ${coords.speedKmh} km/h की गति से चल रही है (निर्धारित सीमा: ${limit} km/h)`
          : undefined;

      const telemetry: BusLiveTelemetry = {
        routeId: route.id,
        routeName: route.routeName,
        vehicleNo: route.vehicleNo,
        driverName: route.driverName,
        driverPhone: route.driverPhone,
        conductorName: route.conductorName,
        conductorPhone: route.conductorPhone,
        broadcasterRole: role,
        broadcasterName,
        isActive,
        lat: coords.lat,
        lng: coords.lng,
        speedKmh: coords.speedKmh,
        speedLimitKmh: limit,
        isOverspeeding: overspeedNow,
        maxSpeedKmh: speedStatsRef.current.maxSpeedKmh,
        overspeedCount: speedStatsRef.current.overspeedCount,
        lastOverspeedAtMs: speedStatsRef.current.lastOverspeedAtMs || undefined,
        heading: coords.heading,
        accuracyMeters: coords.accuracyMeters,
        tripPhase: latestStateRef.current.tripPhase,
        currentStopIndex: stops.length > 0 ? stopIdx : undefined,
        currentStopName: stops[stopIdx] || undefined,
        nextStopName: stops[stopIdx + 1] || undefined,
        alertType: effectiveAlertType,
        alertMessage: effectiveAlertMsg,
        startedAtMs: isActive ? nowMs : undefined,
        updatedAtMs: nowMs,
        isDemoMode: false,
      };

      const res = await publishBusTelemetryUpdate(schoolId, telemetry);
      setTrackingDoc(res.doc);
      setLastPublishedMs(nowMs);
      setGpsStatusMsg(
        isActive
          ? res.supabaseOk || res.firestoreOk
            ? 'लाइव GPS लोकेशन क्लाउड पर सिंक हो रही है'
            : 'लोकेशन लोकल सिंक हुई (इंटरनेट जाँचें)'
          : 'ट्रिप सुरक्षित रूप से समाप्त कर दी गई है।'
      );
    },
    [schoolId, playOverspeedBeep]
  );

  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      void wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  const handleStopTrip = useCallback(async () => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    releaseWakeLock();
    setIsBroadcasting(false);
    if (livePosition) {
      await pushTelemetry(livePosition, false, true);
    }
  }, [livePosition, pushTelemetry, releaseWakeLock]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      releaseWakeLock();
    };
  }, [releaseWakeLock]);

  const requestScreenWakeLock = useCallback(async () => {
    try {
      const navWithWake = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      };
      if (navWithWake.wakeLock) {
        wakeLockRef.current = await navWithWake.wakeLock.request('screen');
      }
    } catch {
      // Optional enhancement
    }
  }, []);

  // Re-acquire screen wake lock when driver returns to app + 12s live heartbeat keepalive
  useEffect(() => {
    if (!isBroadcasting) return;

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void requestScreenWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const heartbeatId = window.setInterval(() => {
      const lastFix = lastGoodFixRef.current;
      if (!lastFix) return;
      if (Date.now() - lastPublishAtRef.current >= 11_000) {
        void pushTelemetry(
          {
            lat: lastFix.lat,
            lng: lastFix.lng,
            speedKmh: Date.now() - lastFix.ts > 15_000 ? 0 : lastFix.speedKmh,
            accuracyMeters: lastFix.accuracy,
            heading: lastFix.heading,
          },
          true,
          true
        );
      }
    }, 12_000);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(heartbeatId);
    };
  }, [isBroadcasting, pushTelemetry, requestScreenWakeLock]);

  const handleStartTrip = async () => {
    setGpsError('');
    if (!consentChecked) {
      setGpsError('कृपया पहले लाइव GPS लोकेशन साझा करने की सहमति (Consent) पर टिक करें।');
      return;
    }
    if (!activeRoute) {
      setGpsError('कोई बस रूट नहीं मिला।');
      return;
    }
    if (!('geolocation' in navigator)) {
      setGpsError('इस मोबाइल/ब्राउज़र में GPS लोकेशन समर्थित नहीं है।');
      return;
    }

    await requestScreenWakeLock();
    lastGoodFixRef.current = null;
    setIsBroadcasting(true);
    setGpsStatusMsg('🛰️ हाई-एक्यूरेसी GPS सैटेलाइट लॉक हो रहा है...');

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsError('');
        const nowTs = Date.now();
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = Math.round(pos.coords.accuracy || 0);
        const prev = lastGoodFixRef.current;

        // 1. Reject noisy cell-tower spikes once we already have a crisp satellite fix
        if (prev && prev.accuracy <= 65 && nowTs - prev.ts < 35_000 && acc > 120) {
          setGpsStatusMsg(
            `🛰️ सैटेलाइट GPS लॉक का इंतज़ार (अस्थायी टावर सिग्नल ±${acc}m अनदेखा किया गया)...`
          );
          return;
        }

        // 2. Reject impossible GPS teleport jumps (> 145 km/h over < 6s with coarse accuracy)
        let distMeters = 0;
        let dtSec = 0;
        if (prev) {
          distMeters = haversineDistanceKm(prev, { lat, lng }) * 1000;
          dtSec = Math.max(0.5, (nowTs - prev.ts) / 1000);
          const impliedKmh = (distMeters / 1000) / (dtSec / 3600);
          if (dtSec < 6 && impliedKmh > 145 && acc > 45) {
            return;
          }
        }

        // 3. Compute reliable speed (prefers hardware Doppler speed; falls back to distance/time; zeros stationary jitter)
        const rawSpeedMs =
          typeof pos.coords.speed === 'number' && Number.isFinite(pos.coords.speed) && pos.coords.speed >= 0
            ? pos.coords.speed
            : null;

        let computedSpeedKmh = 0;
        if (rawSpeedMs !== null && rawSpeedMs >= 0.8) {
          computedSpeedKmh = Math.min(120, Math.round(rawSpeedMs * 3.6));
        } else if (prev && dtSec >= 1) {
          if (distMeters < 8) {
            computedSpeedKmh = 0;
          } else {
            const derivedKmh = Math.min(120, Math.round((distMeters / 1000) / (dtSec / 3600)));
            computedSpeedKmh = Math.round(derivedKmh * 0.7 + prev.speedKmh * 0.3);
          }
        }

        // 4. Compute compass heading from sensor or consecutive satellite coordinates
        let computedHeading: number | undefined =
          typeof pos.coords.heading === 'number' && Number.isFinite(pos.coords.heading) && computedSpeedKmh >= 4
            ? Math.round(pos.coords.heading)
            : prev?.heading;
        if (prev && distMeters >= 8) {
          computedHeading = computeBearingDegrees(prev, { lat, lng });
        }

        // 5. Auto-detect nearest bus stop if stop coordinates are pinned by Admin
        const currentRoute = latestStateRef.current.activeRoute;
        if (currentRoute && currentRoute.stopCoords && (currentRoute.stops || []).length > 0) {
          const nearIdx = findNearestBusStopIndex(
            { lat, lng },
            currentRoute.stops || [],
            currentRoute.stopCoords,
            220
          );
          if (nearIdx !== null && nearIdx !== latestStateRef.current.currentStopIdx) {
            latestStateRef.current.currentStopIdx = nearIdx;
            setCurrentStopIdx(nearIdx);
          }
        }

        lastGoodFixRef.current = {
          lat,
          lng,
          ts: nowTs,
          accuracy: acc,
          speedKmh: computedSpeedKmh,
          heading: computedHeading,
        };

        const nextCoords = {
          lat,
          lng,
          speedKmh: computedSpeedKmh,
          accuracyMeters: acc,
          heading: computedHeading,
        };
        setLivePosition(nextCoords);
        if (!prev) {
          setMapFocusNonce((n) => n + 1);
        }
        void pushTelemetry(nextCoords, true, !prev);
      },
      (err) => {
        setGpsError(
          err.code === 1
            ? 'GPS अनुमति अस्वीकृत है — कृपया मोबाइल ब्राउज़र में Location Allow करें।'
            : 'GPS सिग्नल नहीं मिल रहा है — कृपया मोबाइल का High-Accuracy GPS चालू रखें और खुले आसमान में प्रयास करें।'
        );
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 20000,
      }
    );
  };

  const handleSwitchToRound = async (targetRouteId: string, autoStartIfStopped = false) => {
    const targetRoute = routes.find((r) => r.id === targetRouteId);
    if (!targetRoute || (activeRoute && targetRoute.id === activeRoute.id)) return;

    // 1. If currently broadcasting on previous round, mark old round inactive cleanly before handover
    if (isBroadcasting && livePosition && activeRoute) {
      await pushTelemetry(livePosition, false, true);
    }

    // 2. Reset per-round stop, alerts, and overspeed stats
    setSelectedRouteId(targetRoute.id);
    setCurrentStopIdx(0);
    setAlertType('NONE');
    setAlertMessage('');
    speedStatsRef.current = { maxSpeedKmh: 0, overspeedCount: 0, lastOverspeedAtMs: 0 };
    setMaxSpeedKmh(0);
    setOverspeedCount(0);
    setLastOverspeedAtMs(0);

    latestStateRef.current = {
      ...latestStateRef.current,
      activeRoute: targetRoute,
      currentStopIdx: 0,
      alertType: 'NONE',
      alertMessage: '',
    };

    const nextIdxInBus = myBusRoutes.findIndex((r) => r.id === targetRoute.id);
    const roundBadge = nextIdxInBus >= 0 ? `राउंड ${nextIdxInBus + 1}` : 'नया रूट';

    // 3. If already broadcasting, immediately hand over live GPS stream to the new round without stopping watchPosition
    if (isBroadcasting) {
      if (livePosition) {
        await pushTelemetry(livePosition, true, true);
      }
      setGpsStatusMsg(
        `✅ ${roundBadge} (${targetRoute.routeName}) लाइव शुरू हो गया! पिछला राउंड स्वतः बंद हो गया।`
      );
      return;
    }

    setGpsStatusMsg(`🔄 ${roundBadge} (${targetRoute.routeName}) चुना गया है।`);
    if (autoStartIfStopped) {
      const targetPin = (targetRoute.driverPin || '').trim();
      const currentPin = (enteredPin || urlParams.pin || '').trim();
      if (!targetPin || currentPin === targetPin) {
        void handleStartTrip();
      }
    }
  };

  const handleStopChange = (delta: number) => {
    if (!activeRoute) return;
    const maxIdx = Math.max(0, (activeRoute.stops || []).length - 1);
    const nextIdx = Math.max(0, Math.min(maxIdx, currentStopIdx + delta));
    setCurrentStopIdx(nextIdx);
    latestStateRef.current.currentStopIdx = nextIdx;
    if (isBroadcasting && livePosition) {
      void pushTelemetry(livePosition, true, true);
    }
  };

  const handleAlertSelect = (preset: (typeof ALERT_PRESETS)[number]) => {
    setAlertType(preset.type);
    setAlertMessage(preset.messageHi);
    latestStateRef.current.alertType = preset.type;
    latestStateRef.current.alertMessage = preset.messageHi;
    if (isBroadcasting && livePosition) {
      void pushTelemetry(livePosition, true, true);
    }
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoute) return;
    if (enteredPin.trim() === (activeRoute.driverPin || '').trim()) {
      setPinVerified(true);
      setPinError('');
    } else {
      setPinError('गलत ड्राइवर PIN! कृपया स्कूल ऑफिस द्वारा दिया गया 4-अंकीय PIN दर्ज करें।');
    }
  };

  const stops = activeRoute?.stops || [];
  const routeSpeedLimit =
    activeRoute && Number(activeRoute.speedLimitKmh) > 0
      ? Number(activeRoute.speedLimitKmh)
      : DEFAULT_BUS_SPEED_LIMIT_KMH;
  const isCurrentlyOverspeeding =
    isBroadcasting && Boolean(livePosition && livePosition.speedKmh > routeSpeedLimit);
  const schoolName = coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora';

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-10 notranslate" translate="no">
      {/* Header */}
      <header className="bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#0F766E] text-white px-4 py-4 shadow-md sticky top-0 z-30">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow">
              <Bus className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                {broadcasterRole === 'CONDUCTOR'
                  ? 'Conductor / Helper Backup GPS · कंडक्टर बैकअप ट्रैकर'
                  : 'Driver Live GPS Mode · ड्राइवर बस ट्रैकर'}
              </div>
              <h1 className="text-sm sm:text-base font-black truncate">{schoolName}</h1>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToErp}
            className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>ERP</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {/* Installable Driver Mobile App (PWA) & Auto-Launch Device Lock Card */}
        <div className="bg-gradient-to-br from-[#0B1D51] via-[#132C7A] to-[#0F766E] text-white rounded-2xl p-4 shadow-md space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-xs">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-black leading-snug">
                  📲 ड्राइवर मोबाइल ऐप (Install Driver GPS App)
                </div>
                <p className="text-[11px] text-blue-100 leading-snug">
                  एक बार इंस्टॉल करें — रोज़ाना होम स्क्रीन आइकन से सीधे बस GPS चालू करें (Admin, Staff व Parents सभी लाइव देखेंगे)
                </p>
              </div>
            </div>

            {isInstalled ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-400/20 border border-emerald-300/60 text-emerald-100 text-[11px] font-black shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                ऐप इंस्टॉल है (Installed)
              </span>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={() => void install()}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 shadow cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>ड्राइवर ऐप इंस्टॉल करें</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setInstallHintOpen((v) => !v)}
                className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-amber-300" />
                <span>इंस्टॉल कैसे करें?</span>
              </button>
            )}
          </div>

          {!isInstalled && (!isInstallable || installHintOpen) && (
            <div className="p-2.5 rounded-xl bg-white/10 border border-white/15 text-[11px] text-blue-50 space-y-1 leading-relaxed">
              {isIOS ? (
                <div>
                  🍎 <strong>iPhone Safari:</strong> नीचे <strong>Share (↑)</strong> बटन दबाएँ →{' '}
                  <strong>"Add to Home Screen"</strong> चुनें।
                </div>
              ) : (
                <div>
                  🤖 <strong>Android Chrome:</strong> यदि लिंक WhatsApp के अंदर खुला है तो पहले ऊपर दाएँ{' '}
                  <strong>⋮ → Open in Chrome</strong> करें, फिर Chrome में <strong>⋮ → Install App / Add to Home Screen</strong> दबाएँ।
                </div>
              )}
            </div>
          )}

          {routes.length > 0 && (
            <button
              type="button"
              onClick={handleToggleDeviceLock}
              className={`w-full px-3 py-2 rounded-xl border text-left text-[11.5px] font-extrabold flex items-center justify-between gap-2 cursor-pointer transition-all ${
                deviceLockedAsDriver
                  ? 'bg-emerald-500/25 border-emerald-300/70 text-emerald-50'
                  : 'bg-white/10 border-white/20 text-blue-100 hover:bg-white/15'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <BookmarkCheck className="w-4 h-4 shrink-0 text-amber-300" />
                <span className="truncate">
                  {deviceLockedAsDriver
                    ? '✓ यह मोबाइल ड्राइवर GPS ऐप के लिए सेव है (ऐप खोलते ही यही बस खुलेगी)'
                    : 'इस मोबाइल को ड्राइवर GPS ऐप के रूप में याद रखें (Auto-Open Driver Mode)'}
                </span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 ${
                  deviceLockedAsDriver ? 'bg-emerald-400 text-slate-950' : 'bg-white/20 text-white'
                }`}
              >
                {deviceLockedAsDriver ? 'ON' : 'OFF'}
              </span>
            </button>
          )}
        </div>

        {routes.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
            <Bus className="w-10 h-10 text-slate-400 mx-auto" />
            <h2 className="text-base font-bold text-slate-900">कोई बस रूट सेट नहीं है</h2>
            <p className="text-xs text-slate-600">
              कृपया स्कूल एडमिन से Operations → बस रूट में बस रूट जोड़ने के लिए कहें।
            </p>
          </div>
        ) : (
          <>
            {/* Route & Multi-Round Selector Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                  <Repeat className="w-3.5 h-3.5 text-[#0018A8]" />
                  <span>
                    {myBusRoutes.length > 1 && !showAllRoutes
                      ? `इस बस के राउंड / रूट (${myBusRoutes.length} ट्रिप):`
                      : 'अपनी स्कूल बस / रूट चुनें (Select Bus Route):'}
                  </span>
                </label>
                <div className="flex items-center gap-1.5">
                  {routes.length > myBusRoutes.length && (
                    <button
                      type="button"
                      disabled={isBroadcasting}
                      onClick={() => setShowAllRoutes((prev) => !prev)}
                      className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold disabled:opacity-50 cursor-pointer"
                    >
                      {showAllRoutes
                        ? `सिर्फ मेरी बस (${myBusRoutes.length})`
                        : `सभी रूट (${routes.length})`}
                    </button>
                  )}
                  {isBroadcasting && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
                      <Radio className="w-3.5 h-3.5 animate-pulse" />
                      LIVE
                    </span>
                  )}
                </div>
              </div>

              {/* 1-Tap Round Chips when this bus covers multiple routes (e.g., 2 or 3 rounds) */}
              {myBusRoutes.length > 1 && !showAllRoutes ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {myBusRoutes.map((r, idx) => {
                    const isCurrent = activeRoute?.id === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => void handleSwitchToRound(r.id, false)}
                        className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isCurrent
                            ? isBroadcasting
                              ? 'bg-emerald-50 border-emerald-600 shadow-xs'
                              : 'bg-blue-50 border-[#0B1D51] shadow-xs'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[10.5px] font-black uppercase tracking-wide text-[#0018A8]">
                            राउंड {idx + 1} / {myBusRoutes.length}
                          </div>
                          <div className="text-xs font-black text-slate-900 truncate">
                            🚌 {r.routeName}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {(r.stops || []).length} स्टॉप · {r.vehicleNo || 'Bus'}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 ${
                            isCurrent
                              ? isBroadcasting
                                ? 'bg-emerald-600 text-white'
                                : 'bg-[#0B1D51] text-white'
                              : 'bg-white border border-slate-200 text-slate-600'
                          }`}
                        >
                          {isCurrent ? (isBroadcasting ? '● लाइव' : 'चयनित') : 'चुनें'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <select
                  value={activeRoute?.id || ''}
                  disabled={isBroadcasting}
                  onChange={(e) => {
                    setSelectedRouteId(e.target.value);
                    setCurrentStopIdx(0);
                  }}
                  className="w-full h-11 px-3 rounded-xl border-2 border-slate-200 bg-slate-50 text-sm font-bold text-[#0B1D51] disabled:opacity-60"
                >
                  {visibleRoutes.map((r) => (
                    <option key={r.id} value={r.id}>
                      🚌 {r.routeName} {r.vehicleNo ? `(${r.vehicleNo})` : ''}{' '}
                      {r.driverName ? `— ${r.driverName}` : ''}
                    </option>
                  ))}
                </select>
              )}

              {/* Driver vs Conductor Backup Role Toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isBroadcasting}
                  onClick={() => setBroadcasterRole('DRIVER')}
                  className={`py-2 px-3 rounded-xl text-xs font-extrabold border-2 cursor-pointer disabled:opacity-60 ${
                    broadcasterRole === 'DRIVER'
                      ? 'bg-[#0B1D51] text-white border-[#0B1D51]'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  🚗 ड्राइवर मोड ({activeRoute?.driverName || 'Driver'})
                </button>
                <button
                  type="button"
                  disabled={isBroadcasting}
                  onClick={() => setBroadcasterRole('CONDUCTOR')}
                  className={`py-2 px-3 rounded-xl text-xs font-extrabold border-2 cursor-pointer disabled:opacity-60 ${
                    broadcasterRole === 'CONDUCTOR'
                      ? 'bg-teal-700 text-white border-teal-800'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  🧑‍✈️ कंडक्टर / हेल्पर बैकअप ({activeRoute?.conductorName || 'Helper'})
                </button>
              </div>

              {activeRoute && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-100">
                    <div className="text-[10px] font-bold text-blue-700">वाहन क्र. (Bus No.)</div>
                    <div className="font-mono font-black text-blue-950 mt-0.5">
                      {activeRoute.vehicleNo || '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-100">
                    <div className="text-[10px] font-bold text-teal-700">ड्राइवर / कंडक्टर</div>
                    <div className="font-bold text-teal-950 mt-0.5 truncate">
                      {broadcasterRole === 'CONDUCTOR'
                        ? activeRoute.conductorName || activeRoute.driverName || '—'
                        : activeRoute.driverName || '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-100">
                    <div className="text-[10px] font-bold text-rose-700">गति सीमा (Limit)</div>
                    <div className="font-mono font-black text-rose-900 mt-0.5">
                      {routeSpeedLimit} km/h
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100">
                    <div className="text-[10px] font-bold text-amber-800">कुल स्टॉप (Stops)</div>
                    <div className="font-mono font-black text-amber-950 mt-0.5">
                      {stops.length} स्टॉप
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Optional 4-Digit Driver PIN Verification */}
            {activeRoute && !pinVerified ? (
              <form
                onSubmit={handlePinSubmit}
                className="bg-white rounded-2xl border-2 border-amber-300 p-5 shadow-xs space-y-3"
              >
                <div className="flex items-center gap-2 text-amber-900 font-black text-sm">
                  <Lock className="w-4 h-4" />
                  <span>ड्राइवर सुरक्षा PIN दर्ज करें (Driver PIN Required)</span>
                </div>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={enteredPin}
                  onChange={(e) => setEnteredPin(e.target.value)}
                  placeholder="4-अंकीय ड्राइवर PIN डालें..."
                  className="w-full h-11 px-4 rounded-xl border border-slate-300 text-base font-mono font-bold tracking-widest"
                />
                {pinError && <p className="text-xs font-bold text-rose-700">{pinError}</p>}
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#0B1D51] text-white font-black text-sm cursor-pointer"
                >
                  ✓ PIN सत्यापित करें (Unlock GPS Panel)
                </button>
              </form>
            ) : (
              <>
                {/* Main Start / Stop Control Card */}
                <div className="bg-white rounded-2xl border-2 border-emerald-200 p-4 sm:p-5 shadow-xs space-y-4">
                  {/* Trip Phase Selector */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTripPhase('MORNING_PICKUP')}
                      className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border-2 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                        tripPhase === 'MORNING_PICKUP'
                          ? 'bg-amber-400 text-slate-950 border-amber-600 shadow-xs'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      <Sun className="w-4 h-4" />
                      <span>सुबह स्कूल पिकअप</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTripPhase('AFTERNOON_DROP')}
                      className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border-2 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                        tripPhase === 'AFTERNOON_DROP'
                          ? 'bg-indigo-600 text-white border-indigo-800 shadow-xs'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      <Sunset className="w-4 h-4" />
                      <span>दोपहर घर ड्रॉप</span>
                    </button>
                  </div>

                  {/* Explicit Revocable Location Consent (Google Maps End User Terms Compliance) */}
                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentChecked}
                      disabled={isBroadcasting}
                      onChange={(e) => setConsentChecked(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0"
                    />
                    <span>
                      <strong className="text-slate-900">लोकेशन सहमति (GPS Consent):</strong> मैं इस
                      ट्रिप के दौरान अपनी बस की लाइव GPS लोकेशन स्कूल एडमिन और अभिभावकों के साथ साझा
                      करने की अनुमति देता हूँ। मैं नीचे <strong>ट्रिप समाप्त करें</strong> दबाकर कभी
                      भी लोकेशन बंद कर सकता हूँ।
                    </span>
                  </label>

                  {/* Big Start / Stop GPS Button */}
                  {!isBroadcasting ? (
                    <button
                      key="driver-gps-start-btn"
                      type="button"
                      onClick={() => void handleStartTrip()}
                      className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:brightness-105 text-white text-base font-black shadow-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Play className="w-5 h-5 fill-white" />
                      <span>
                        {myBusRoutes.length > 1 && currentRoundIndex >= 0
                          ? `🚌 राउंड ${currentRoundIndex + 1} लाइव GPS शुरू करें`
                          : '🚌 लाइव GPS शुरू करें (Start Live Trip)'}
                      </span>
                    </button>
                  ) : (
                    <button
                      key="driver-gps-stop-btn"
                      type="button"
                      onClick={() => void handleStopTrip()}
                      className="w-full py-4 rounded-2xl bg-gradient-to-r from-rose-600 to-red-700 hover:brightness-105 text-white text-base font-black shadow-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Square className="w-5 h-5 fill-white" />
                      <span>⏹ ट्रिप समाप्त करें (Stop Live GPS)</span>
                    </button>
                  )}

                  {/* 1-Click Next Round Switcher (for buses covering 2-3 routes) */}
                  {nextRoundRoute && (
                    <button
                      type="button"
                      onClick={() => void handleSwitchToRound(nextRoundRoute.id, true)}
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#0B1D51] to-[#0018A8] hover:brightness-110 text-white text-xs sm:text-sm font-black shadow-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4 text-amber-300 shrink-0" />
                      <span className="truncate">
                        अगला राउंड शुरू करें: राउंड {((currentRoundIndex + 1) % myBusRoutes.length) + 1} —{' '}
                        {nextRoundRoute.routeName}
                      </span>
                    </button>
                  )}

                  {gpsError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{gpsError}</span>
                    </div>
                  )}

                  {gpsStatusMsg && !gpsError && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{gpsStatusMsg}</span>
                      </span>
                      {lastPublishedMs > 0 && (
                        <span className="font-mono text-[11px] text-emerald-700 shrink-0">
                          {formatTimeAgoLabel(lastPublishedMs, lang)}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Live Overspeed Red Warning Banner */}
                  {isCurrentlyOverspeeding && livePosition && (
                    <div className="p-3.5 rounded-xl bg-rose-600 text-white border-2 border-amber-300 shadow-md animate-pulse flex items-center gap-2.5">
                      <AlertTriangle className="w-6 h-6 text-amber-300 shrink-0" />
                      <div className="text-xs">
                        <div className="text-sm font-black">
                          🚨 ओवरस्पीड चेतावनी! गति धीमी करें ({livePosition.speedKmh} km/h)
                        </div>
                        <div className="text-rose-100">
                          निर्धारित सुरक्षित सीमा {routeSpeedLimit} km/h है — स्कूल एडमिन को अलर्ट भेज दिया गया है।
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Live Speed & GPS Satellite Accuracy Strip */}
                  {livePosition && (
                    <div className="space-y-2">
                      <div
                        className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-2 ${
                          (livePosition.accuracyMeters || 999) <= 25
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : (livePosition.accuracyMeters || 999) <= 80
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-rose-50 border-rose-200 text-rose-800'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Signal className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {(livePosition.accuracyMeters || 999) <= 25
                              ? '🟢 सटीक सैटेलाइट GPS लॉक (High Accuracy)'
                              : (livePosition.accuracyMeters || 999) <= 80
                              ? '🟡 मध्यम GPS सिग्नल — खुले स्थान पर और सटीक होगा'
                              : '🟠 कमज़ोर मोबाइल टावर सिग्नल — हाई-एक्यूरेसी GPS चालू रखें'}
                          </span>
                        </span>
                        <span className="font-mono font-black shrink-0">
                          ±{livePosition.accuracyMeters || 0}m
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div
                          className={`p-2.5 rounded-xl border ${
                            isCurrentlyOverspeeding
                              ? 'bg-rose-100 border-rose-400'
                              : 'bg-emerald-50 border-emerald-200'
                          }`}
                        >
                          <div
                            className={`text-[10px] font-bold ${
                              isCurrentlyOverspeeding ? 'text-rose-800' : 'text-emerald-700'
                            }`}
                          >
                            स्पीड (सीमा {routeSpeedLimit})
                          </div>
                          <div
                            className={`text-lg font-black font-mono ${
                              isCurrentlyOverspeeding ? 'text-rose-800' : 'text-emerald-900'
                            }`}
                          >
                            {livePosition.speedKmh} <span className="text-xs">km/h</span>
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200">
                          <div className="text-[10px] font-bold text-blue-700">अधिकतम / अलर्ट</div>
                          <div className="text-sm font-black font-mono text-blue-900 mt-0.5">
                            {maxSpeedKmh} km/h · {overspeedCount}⚠️
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[10px] font-bold text-slate-600">GPS सटीकता</div>
                          <div className="text-sm font-mono font-black text-slate-800 mt-0.5">
                            ±{livePosition.accuracyMeters || 0}m
                          </div>
                          {lastOverspeedAtMs > 0 && (
                            <div className="text-[9.5px] font-bold text-rose-600">
                              अलर्ट: {formatTimeAgoLabel(lastOverspeedAtMs, lang)}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 1-Tap Route Stop Progression */}
                {stops.length > 0 && (
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-black text-[#0B1D51] flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-amber-600" />
                        <span>वर्तमान स्टॉप अपडेट करें (Current Stop Progress)</span>
                      </h2>
                      <span className="text-[11px] font-mono font-bold text-slate-500">
                        {currentStopIdx + 1} / {stops.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={currentStopIdx <= 0}
                        onClick={() => handleStopChange(-1)}
                        className="px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>पिछला</span>
                      </button>
                      <div className="flex-1 text-center px-3 py-2 rounded-xl bg-amber-50 border border-amber-300">
                        <div className="text-[10px] font-bold text-amber-800">अभी का स्टॉप</div>
                        <div className="text-sm font-black text-slate-900 truncate">
                          {stops[currentStopIdx]}
                        </div>
                        {stops[currentStopIdx + 1] && (
                          <div className="text-[10.5px] text-slate-600 mt-0.5">
                            अगला: <strong>{stops[currentStopIdx + 1]}</strong>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={currentStopIdx >= stops.length - 1}
                        onClick={() => handleStopChange(1)}
                        className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                      >
                        <span>अगला स्टॉप</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* 1-Tap Quick Driver Alerts to Parents & Admin */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-2.5">
                  <h2 className="text-xs font-black text-[#0B1D51] flex items-center gap-1.5">
                    <Navigation className="w-4 h-4 text-rose-600" />
                    <span>अभिभावकों व स्कूल को त्वरित अलर्ट भेजें (Quick Bus Alert)</span>
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ALERT_PRESETS.map((preset) => (
                      <button
                        key={preset.type}
                        type="button"
                        onClick={() => handleAlertSelect(preset)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold text-left cursor-pointer transition-all ${
                          alertType === preset.type
                            ? `${preset.tone} ring-2 ring-[#0B1D51]`
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {preset.labelHi}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Mini Google Map Preview */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-black text-[#0B1D51]">
                      🗺️ मेरी बस का लाइव मैप (Live Map Preview)
                    </h2>
                    {coreDirectory.settings.phone && (
                      <a
                        href={`tel:${coreDirectory.settings.phone}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-[11px] font-bold"
                      >
                        <Phone className="w-3 h-3" />
                        <span>स्कूल ऑफिस कॉल</span>
                      </a>
                    )}
                  </div>
                  <SchoolBusLiveMap
                    lang="hi"
                    routes={routes}
                    buses={trackingDoc.buses}
                    schoolLocation={trackingDoc.schoolLocation}
                    selectedRouteId={activeRoute?.id || null}
                    focusNonce={mapFocusNonce}
                    heightClass="h-[340px]"
                  />
                  <p className="text-[10.5px] text-slate-500 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      यह सेवा Google Maps Platform का उपयोग करती है और Google Maps End User Terms के
                      अधीन है।
                    </span>
                  </p>
                </div>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
};
