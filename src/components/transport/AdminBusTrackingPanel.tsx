import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  Check,
  Copy,
  Crosshair,
  ExternalLink,
  LocateFixed,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Play,
  Radio,
  School,
  Square,
  UserCheck,
  Users,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import {
  BusLiveTelemetry,
  BusLiveTrackingDoc,
  BusStopCoord,
  TransportRoute,
} from '../../types/erp';
import {
  acquireHighAccuracyGps,
  buildDriverTrackingUrl,
  createEmptyTrackingDoc,
  DEFAULT_BUS_SPEED_LIMIT_KMH,
  formatTimeAgoLabel,
  isBusTelemetryLive,
  parseCoordinatesOrGoogleMapsUrl,
  publishBusTelemetryUpdate,
  saveSchoolCampusLocation,
  subscribeLiveBusTracking,
} from '../../lib/busTrackingSync';
import { SCHOOL_ID } from '../../lib/firebase';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import {
  BusNavigationBadge,
  DraftPinLocation,
  SchoolBusLiveMap,
} from './SchoolBusLiveMap';

export const AdminBusTrackingPanel: React.FC = () => {
  const {
    lang,
    activeSchoolId,
    coreDirectory,
    studentsData,
    updateCoreDirectory,
  } = useErp();

  const schoolId = activeSchoolId || SCHOOL_ID;
  const routes = coreDirectory.transportRoutes || [];

  const [trackingDoc, setTrackingDoc] = useState<BusLiveTrackingDoc>(() =>
    createEmptyTrackingDoc(schoolId)
  );
  const [selectedRouteId, setSelectedRouteId] = useState<string>(routes[0]?.id || '');
  const [pinMode, setPinMode] = useState<'NONE' | 'SCHOOL' | 'STOP'>('NONE');
  const [pinStopName, setPinStopName] = useState<string>('');
  const [draftPin, setDraftPin] = useState<DraftPinLocation | null>(null);
  const [focusNonce, setFocusNonce] = useState<number>(0);
  const [manualCoordInput, setManualCoordInput] = useState<string>('');
  const [gpsSampling, setGpsSampling] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copiedRouteId, setCopiedRouteId] = useState<string | null>(null);
  const [demoRouteId, setDemoRouteId] = useState<string | null>(null);

  const demoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!selectedRouteId && routes.length > 0) {
      setSelectedRouteId(routes[0].id);
    }
  }, [routes, selectedRouteId]);

  useEffect(() => {
    return subscribeLiveBusTracking(schoolId, (nextDoc) => {
      setTrackingDoc(nextDoc);
    });
  }, [schoolId]);

  useEffect(() => {
    return () => {
      if (demoTimerRef.current !== null) {
        window.clearInterval(demoTimerRef.current);
        demoTimerRef.current = null;
      }
    };
  }, []);

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) || routes[0] || null,
    [routes, selectedRouteId]
  );

  const liveBusesCount = useMemo(
    () => Object.values(trackingDoc.buses).filter((b) => isBusTelemetryLive(b)).length,
    [trackingDoc.buses]
  );

  const overspeedingBuses = useMemo(() => {
    return Object.values(trackingDoc.buses).filter((b) => {
      if (!isBusTelemetryLive(b)) return false;
      const limit = b.speedLimitKmh || DEFAULT_BUS_SPEED_LIMIT_KMH;
      return Boolean(b.isOverspeeding || (b.speedKmh || 0) > limit);
    });
  }, [trackingDoc.buses]);

  const studentsUsingBusCount = useMemo(() => {
    const activeStudents = studentsData.students.filter(
      (s) => (s.status || 'ACTIVE') === 'ACTIVE'
    );
    return activeStudents.filter((s) =>
      Boolean(studentsData.studentRouteMap?.[s.id] || s.busRouteId)
    ).length;
  }, [studentsData.students, studentsData.studentRouteMap]);

  const gpsConfiguredRoutesCount = useMemo(
    () => routes.filter((r) => (r.stopCoords || []).length > 0).length,
    [routes]
  );

  const handleUseMyGpsForSchool = async () => {
    if (!('geolocation' in navigator)) {
      setStatusNotice(
        'इस ब्राउज़र में GPS उपलब्ध नहीं है — कृपया Google Maps लिंक / Lat, Lng पेस्ट करें या सैटेलाइट मैप पर स्कूल पिन करें।'
      );
      return;
    }
    setGpsSampling(true);
    setPinMode('SCHOOL');
    setStatusNotice('📡 हाई-एक्यूरेसी GPS सैटेलाइट लॉक लिया जा रहा है (5-8 सेकंड)...');
    try {
      const sample = await acquireHighAccuracyGps({
        targetAccuracyMeters: 25,
        maxWaitMs: 7500,
        onProgress: (best) => {
          setDraftPin({
            lat: best.lat,
            lng: best.lng,
            label: coreDirectory.settings.schoolName || 'School Campus',
            accuracyMeters: best.accuracyMeters,
          });
          setFocusNonce((n) => n + 1);
        },
      });
      setDraftPin({
        lat: sample.lat,
        lng: sample.lng,
        label: coreDirectory.settings.schoolName || 'School Campus',
        accuracyMeters: sample.accuracyMeters,
      });
      setManualCoordInput(`${sample.lat.toFixed(6)}, ${sample.lng.toFixed(6)}`);
      setFocusNonce((n) => n + 1);

      if (sample.isCoarseNetworkFix) {
        setStatusNotice(
          `⚠️ आपके डिवाइस (कंप्यूटर/वाई-फाई) की GPS सटीकता ±${sample.accuracyMeters}m (कमज़ोर) है! कृपया सेव करने से पहले लाल पिन को सैटेलाइट मैप पर स्कूल की छत पर खींचें (Drag करें) या मोबाइल Google Maps से Lat, Lng पेस्ट करें।`
        );
      } else {
        setStatusNotice(
          `✅ सटीक सैटेलाइट GPS लॉक मिल गया (±${sample.accuracyMeters}m)! सैटेलाइट मैप पर लाल पिन जाँचें और नीचे "✅ स्कूल लोकेशन सेव करें" दबाएँ।`
        );
      }
    } catch {
      setStatusNotice(
        'GPS अनुमति नहीं मिली या समय समाप्त — कृपया नीचे Google Maps लिंक / Lat, Lng पेस्ट करें या सैटेलाइट मैप पर स्कूल क्लिक करें।'
      );
    } finally {
      setGpsSampling(false);
    }
  };

  const handleApplyManualCoords = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseCoordinatesOrGoogleMapsUrl(manualCoordInput);
    if (!parsed) {
      setStatusNotice(
        '⚠️ मान्य कोऑर्डिनेट या Google Maps लिंक नहीं मिला। उदाहरण: 23.02251, 75.21894 या पूरा Google Maps लिंक पेस्ट करें।'
      );
      return;
    }
    const targetMode = pinMode === 'STOP' ? 'STOP' : 'SCHOOL';
    setPinMode(targetMode);
    setDraftPin({
      lat: parsed.lat,
      lng: parsed.lng,
      label:
        targetMode === 'STOP'
          ? pinStopName || 'Bus Stop'
          : coreDirectory.settings.schoolName || 'School Campus',
      accuracyMeters: 10,
    });
    setFocusNonce((n) => n + 1);
    setStatusNotice(
      `🎯 पिन मैप पर सेट हो गया (${parsed.lat.toFixed(6)}, ${parsed.lng.toFixed(6)})! सैटेलाइट व्यू में देखकर ज़रूरत हो तो थोड़ा खींचें, फिर "✅ पक्की सेव करें" दबाएँ।`
    );
  };

  const handleConfirmSaveDraftPin = async () => {
    if (!draftPin) return;
    if (pinMode === 'STOP' && selectedRoute) {
      const stopLabel =
        (pinStopName || draftPin.label || '').trim() ||
        `Stop ${(selectedRoute.stopCoords?.length || 0) + 1}`;
      updateCoreDirectory((prev) => ({
        ...prev,
        transportRoutes: prev.transportRoutes.map((r) => {
          if (r.id !== selectedRoute.id) return r;
          const existingCoords: BusStopCoord[] = r.stopCoords ? [...r.stopCoords] : [];
          const idx = existingCoords.findIndex(
            (sc) => sc.name.trim().toLowerCase() === stopLabel.toLowerCase()
          );
          const nextEntry: BusStopCoord = {
            name: stopLabel,
            lat: draftPin.lat,
            lng: draftPin.lng,
          };
          if (idx >= 0) existingCoords[idx] = nextEntry;
          else existingCoords.push(nextEntry);
          const nextStops =
            r.stops && r.stops.some((s) => s.toLowerCase() === stopLabel.toLowerCase())
              ? r.stops
              : [...(r.stops || []), stopLabel];
          return { ...r, stops: nextStops, stopCoords: existingCoords };
        }),
      }));
      setPinMode('NONE');
      setDraftPin(null);
      setPinStopName('');
      setStatusNotice(
        `✅ बस स्टॉप "${stopLabel}" की सटीक लोकेशन सेव हो गई (${draftPin.lat.toFixed(6)}, ${draftPin.lng.toFixed(6)})!`
      );
      return;
    }

    const label = coreDirectory.settings.schoolName || draftPin.label || 'School Campus';
    const updated = await saveSchoolCampusLocation(schoolId, draftPin.lat, draftPin.lng, label);
    setTrackingDoc(updated);
    setPinMode('NONE');
    setDraftPin(null);
    setFocusNonce((n) => n + 1);
    setStatusNotice(
      `✅ विद्यालय कैम्पस की सटीक लोकेशन पक्की सेव हो गई (${draftPin.lat.toFixed(6)}, ${draftPin.lng.toFixed(6)})!`
    );
  };

  const handleMapPickLocation = async (coords: {
    lat: number;
    lng: number;
    label?: string;
  }) => {
    const effectiveMode = pinMode === 'STOP' ? 'STOP' : 'SCHOOL';
    if (pinMode === 'NONE') {
      setPinMode('SCHOOL');
    }
    setDraftPin({
      lat: coords.lat,
      lng: coords.lng,
      label:
        effectiveMode === 'STOP'
          ? pinStopName || coords.label || 'Bus Stop'
          : coords.label || coreDirectory.settings.schoolName || 'School Campus',
    });
    setManualCoordInput(`${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`);
    setFocusNonce((n) => n + 1);
    setStatusNotice(
      effectiveMode === 'STOP'
        ? `📍 स्टॉप पिन (${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}) — सही जगह पर खींचकर नीचे "✅ सेव करें" दबाएँ।`
        : `🏫 स्कूल पिन (${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}) — सैटेलाइट में स्कूल की छत पर खींचकर नीचे "✅ स्कूल लोकेशन सेव करें" दबाएँ।`
    );
  };

  const stopDemoSimulation = async (route: TransportRoute) => {
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    setDemoRouteId(null);
    const existing = trackingDoc.buses[route.id];
    if (existing) {
      const res = await publishBusTelemetryUpdate(schoolId, {
        ...existing,
        isActive: false,
        speedKmh: 0,
        updatedAtMs: Date.now(),
      });
      setTrackingDoc(res.doc);
    }
    setStatusNotice(`⏹ "${route.routeName}" का डेमो लाइव ट्रिप बंद कर दिया गया।`);
  };

  const startDemoSimulation = (route: TransportRoute) => {
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }

    const launchWithOrigin = (baseLat: number, baseLng: number) => {
      setDemoRouteId(route.id);
      setSelectedRouteId(route.id);

      // Build waypoints either from real pinned stops + school location, or a gentle 1.2 km test loop around real anchor
      const waypoints: Array<{ lat: number; lng: number; stopName?: string }> = [];
      if (route.stopCoords && route.stopCoords.length >= 2) {
        route.stopCoords.forEach((sc) =>
          waypoints.push({ lat: sc.lat, lng: sc.lng, stopName: sc.name })
        );
        if (trackingDoc.schoolLocation) {
          waypoints.push({
            lat: trackingDoc.schoolLocation.lat,
            lng: trackingDoc.schoolLocation.lng,
            stopName: trackingDoc.schoolLocation.label || 'School',
          });
        }
      } else {
        const stopNames = route.stops && route.stops.length > 0 ? route.stops : ['Start Point', 'Mid Stop', 'School Gate'];
        for (let i = 0; i < 12; i += 1) {
          const angle = (i / 12) * Math.PI * 2;
          waypoints.push({
            lat: baseLat + Math.sin(angle) * 0.008,
            lng: baseLng + Math.cos(angle) * 0.008,
            stopName: stopNames[Math.floor((i / 12) * stopNames.length)],
          });
        }
      }

      let step = 0;
      let maxSpeed = 0;
      let overspeedCount = 0;
      let lastOverspeedAtMs: number | undefined;
      const speedLimit = route.speedLimitKmh || DEFAULT_BUS_SPEED_LIMIT_KMH;

      const emitStep = () => {
        const curr = waypoints[step % waypoints.length];
        const next = waypoints[(step + 1) % waypoints.length];
        const nowMs = Date.now();
        // Trigger a brief realistic overspeed spike on step 2, 7, 12... so Admin can test Overspeed Alert live
        const isSpikeStep = step % 5 === 2;
        const speedKmh = isSpikeStep ? speedLimit + 9 : Math.min(speedLimit - 8, 28 + (step % 5) * 4);
        const isOverspeeding = speedKmh > speedLimit;
        if (speedKmh > maxSpeed) maxSpeed = speedKmh;
        if (isOverspeeding) {
          overspeedCount += 1;
          lastOverspeedAtMs = nowMs;
        }

        const telemetry: BusLiveTelemetry = {
          routeId: route.id,
          routeName: route.routeName,
          vehicleNo: route.vehicleNo,
          driverName: route.driverName,
          driverPhone: route.driverPhone,
          conductorName: route.conductorName,
          conductorPhone: route.conductorPhone,
          broadcasterRole: 'DRIVER',
          broadcasterName: route.driverName || 'Demo Driver',
          isActive: true,
          lat: curr.lat,
          lng: curr.lng,
          speedKmh,
          speedLimitKmh: speedLimit,
          isOverspeeding,
          maxSpeedKmh: maxSpeed,
          overspeedCount,
          lastOverspeedAtMs,
          tripPhase: new Date().getHours() < 12 ? 'MORNING_PICKUP' : 'AFTERNOON_DROP',
          currentStopIndex: route.stops?.length ? step % route.stops.length : 0,
          currentStopName: curr.stopName,
          nextStopName: next.stopName,
          alertType: isOverspeeding ? 'OVERSPEED' : 'NONE',
          alertMessage: isOverspeeding
            ? `ओवरस्पीड चेतावनी: ${speedKmh} km/h (सीमा ${speedLimit} km/h)`
            : undefined,
          updatedAtMs: nowMs,
          isDemoMode: true,
        };
        void publishBusTelemetryUpdate(schoolId, telemetry).then((res) => {
          setTrackingDoc(res.doc);
        });
        step += 1;
      };

      emitStep();
      demoTimerRef.current = window.setInterval(emitStep, 3500);
      setStatusNotice(
        `🧪 "${route.routeName}" का लाइव डेमो टेस्ट चालू है! हर कुछ सेकंड में सामान्य गति व ओवरस्पीड अलर्ट (सीमा ${speedLimit} km/h) दोनों का लाइव परीक्षण होगा।`
      );
    };

    if (trackingDoc.schoolLocation) {
      launchWithOrigin(trackingDoc.schoolLocation.lat, trackingDoc.schoolLocation.lng);
      return;
    }
    if (route.stopCoords && route.stopCoords.length > 0) {
      launchWithOrigin(route.stopCoords[0].lat, route.stopCoords[0].lng);
      return;
    }
    if ('geolocation' in navigator) {
      setStatusNotice('डेमो टेस्ट के लिए आपकी GPS लोकेशन ली जा रही है...');
      navigator.geolocation.getCurrentPosition(
        (pos) => launchWithOrigin(pos.coords.latitude, pos.coords.longitude),
        () => {
          setStatusNotice(
            'कृपया पहले ऊपर "स्कूल लोकेशन पिन करें" या Google Search से अपने स्कूल की लोकेशन सेट करें, फिर डेमो टेस्ट चलाएं।'
          );
        },
        { enableHighAccuracy: false, timeout: 8000 }
      );
    } else {
      setStatusNotice(
        'कृपया पहले ऊपर Google Search या मैप क्लिक से स्कूल की लोकेशन सेट करें, फिर डेमो टेस्ट चलाएं।'
      );
    }
  };

  const handleCopyDriverLink = async (
    route: TransportRoute,
    role: 'DRIVER' | 'CONDUCTOR' = 'DRIVER'
  ) => {
    const link = buildDriverTrackingUrl(route.id, route.driverPin, role);
    const key = `${route.id}_${role}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedRouteId(key);
      window.setTimeout(() => setCopiedRouteId(null), 2500);
    } catch {
      setStatusNotice(`${role === 'CONDUCTOR' ? 'कंडक्टर बैकअप लिंक' : 'ड्राइवर लिंक'}: ${link}`);
    }
  };

  const totalRoutes = routes.length;
  const activePct = totalRoutes > 0 ? Math.round((liveBusesCount / totalRoutes) * 100) : 0;
  const mappedPct = totalRoutes > 0 ? Math.round((gpsConfiguredRoutesCount / totalRoutes) * 100) : 0;
  const busStudentPct =
    studentsData.students.length > 0
      ? Math.round((studentsUsingBusCount / studentsData.students.length) * 100)
      : 0;

  return (
    <div className="space-y-4">
      {/* Live Overspeed Alert Banner (Auto-appears when any active bus crosses configured speed limit) */}
      {overspeedingBuses.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 text-white p-4 shadow-md border-2 border-rose-300 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-300 animate-bounce shrink-0" />
              <span className="text-sm font-black tracking-tight">
                🚨 लाइव ओवरस्पीड सुरक्षा चेतावनी ({overspeedingBuses.length} बस निर्धारित गति सीमा से तेज़ चल रही है!)
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-white/15 text-[11px] font-bold">
              तुरंत ड्राइवर / कंडक्टर से संपर्क करें
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {overspeedingBuses.map((bus) => {
              const limit = bus.speedLimitKmh || DEFAULT_BUS_SPEED_LIMIT_KMH;
              const matchedRoute = routes.find((r) => r.id === bus.routeId);
              const driverPhone = bus.driverPhone || matchedRoute?.driverPhone || '';
              const conductorPhone = bus.conductorPhone || matchedRoute?.conductorPhone || '';
              const warnWaMsg =
                `🚨 *ओवरस्पीड चेतावनी (${coreDirectory.settings.schoolName || 'MMPS Nagora'})*\n` +
                `बस: *${bus.routeName}* (${bus.vehicleNo || '—'})\n` +
                `वर्तमान गति: *${bus.speedKmh} km/h* (अधिकतम अनुमति: *${limit} km/h*)\n` +
                `कृपया बच्चों की सुरक्षा हेतु तुरंत बस की गति ${limit} km/h से कम रखें।`;
              return (
                <div
                  key={bus.routeId}
                  onClick={() => setSelectedRouteId(bus.routeId)}
                  className="rounded-xl bg-white/12 border border-white/25 p-3 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-white/18"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black">
                      🚌 {bus.routeName} ({bus.vehicleNo || '—'})
                    </div>
                    <div className="text-[11px] text-rose-100 font-semibold mt-0.5">
                      गति: <strong className="text-amber-200 font-mono">{bus.speedKmh} km/h</strong> / सीमा{' '}
                      <span className="font-mono">{limit} km/h</span>
                      {bus.overspeedCount ? ` · अलर्ट: ${bus.overspeedCount} बार` : ''}
                      {' · '}
                      {bus.broadcasterRole === 'CONDUCTOR'
                        ? `🧑‍✈️ कंडक्टर (${bus.broadcasterName || bus.conductorName || 'हेल्पर'})`
                        : `🚗 ड्राइवर (${bus.broadcasterName || bus.driverName || '—'})`}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    {driverPhone && (
                      <a
                        href={`tel:${driverPhone}`}
                        className="px-2.5 py-1 rounded-lg bg-white text-rose-800 hover:bg-rose-50 text-[11px] font-black inline-flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3" />
                        <span>ड्राइवर कॉल</span>
                      </a>
                    )}
                    {conductorPhone && (
                      <a
                        href={`tel:${conductorPhone}`}
                        className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-950 hover:bg-white text-[11px] font-black inline-flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3" />
                        <span>कंडक्टर कॉल</span>
                      </a>
                    )}
                    {(driverPhone || conductorPhone) && (
                      <a
                        href={buildWhatsAppUrl(driverPhone || conductorPhone, warnWaMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>WA चेतावनी</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Top 4 Colorful Fleet KPI Cards with Filled vs Blank Progress Lines */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-emerald-50/40 border border-emerald-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-emerald-900">अभी लाइव बसें</span>
            <Radio className={`w-4 h-4 text-emerald-600 ${liveBusesCount > 0 ? 'animate-pulse' : ''}`} />
          </div>
          <div className="mt-1.5 text-2xl font-black font-mono text-emerald-800">
            {liveBusesCount} <span className="text-xs font-bold text-slate-500">/ {totalRoutes}</span>
          </div>
          <div className="w-full h-1.5 bg-emerald-200/70 rounded-full overflow-hidden mt-2">
            <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${activePct}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[10px] font-mono font-bold">
            <span className="text-emerald-800">सक्रिय: {liveBusesCount}</span>
            <span className="text-slate-500">ऑफ़लाइन: {Math.max(0, totalRoutes - liveBusesCount)}</span>
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-blue-50 via-white to-blue-50/40 border border-blue-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-blue-900">कुल बस रूट</span>
            <Bus className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-1.5 text-2xl font-black font-mono text-blue-900">{totalRoutes}</div>
          <div className="w-full h-1.5 bg-blue-200/70 rounded-full overflow-hidden mt-2">
            <div
              className="h-full bg-blue-600 rounded-full"
              style={{ width: `${totalRoutes > 0 ? 100 : 0}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between text-[10px] font-mono font-bold">
            <span className="text-blue-800">
              स्कूल पिन: {trackingDoc.schoolLocation ? 'सेट ✓' : 'बाकी'}
            </span>
            <span className="text-slate-500">GPS तैयार</span>
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-amber-50 via-white to-amber-50/40 border border-amber-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-amber-950">GPS स्टॉप मैपिंग</span>
            <MapPin className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-2xl font-black font-mono text-amber-900">
            {gpsConfiguredRoutesCount}{' '}
            <span className="text-xs font-bold text-slate-500">/ {totalRoutes}</span>
          </div>
          <div className="w-full h-1.5 bg-amber-200/70 rounded-full overflow-hidden mt-2">
            <div className="h-full bg-amber-600 rounded-full" style={{ width: `${mappedPct}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[10px] font-mono font-bold">
            <span className="text-amber-800">सेट: {gpsConfiguredRoutesCount}</span>
            <span className="text-slate-500">शेष: {Math.max(0, totalRoutes - gpsConfiguredRoutesCount)}</span>
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-violet-50 via-white to-violet-50/40 border border-violet-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-violet-950">बस सुविधा छात्र</span>
            <Users className="w-4 h-4 text-violet-600" />
          </div>
          <div className="mt-1.5 text-2xl font-black font-mono text-violet-900">
            {studentsUsingBusCount}
          </div>
          <div className="w-full h-1.5 bg-violet-200/70 rounded-full overflow-hidden mt-2">
            <div className="h-full bg-violet-600 rounded-full" style={{ width: `${busStudentPct}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[10px] font-mono font-bold">
            <span className="text-violet-800">{busStudentPct}% छात्र</span>
            <span className="text-slate-500">पेरेंट पोर्टल लिंक</span>
          </div>
        </div>
      </div>

      {/* Main Live Bus Google Map + Setup Toolbar */}
      <div className="bg-white border-2 border-teal-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm sm:text-base font-black text-[#0B1D51] flex items-center gap-2">
              <Navigation className="w-4 h-4 text-emerald-600" />
              <span>लाइव स्कूल बस GPS कंट्रोल रूम (Live Google Maps Fleet Tracker)</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              बिना किसी महँगे GPS हार्डवेयर के — ड्राइवर के मोबाइल से लाइव बस लोकेशन, स्पीड, स्टॉप व
              देरी अलर्ट सीधे एडमिन और अभिभावक पोर्टल पर देखें।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={gpsSampling}
              onClick={() => void handleUseMyGpsForSchool()}
              className="px-3 py-1.5 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <LocateFixed className={`w-3.5 h-3.5 text-amber-300 ${gpsSampling ? 'animate-spin' : ''}`} />
              <span>{gpsSampling ? 'सैटेलाइट GPS ले रहे हैं...' : 'मेरी GPS से स्कूल लें'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (pinMode === 'SCHOOL') {
                  setPinMode('NONE');
                  setDraftPin(null);
                } else {
                  setPinMode('SCHOOL');
                  if (trackingDoc.schoolLocation) {
                    setDraftPin({
                      lat: trackingDoc.schoolLocation.lat,
                      lng: trackingDoc.schoolLocation.lng,
                      label: trackingDoc.schoolLocation.label,
                    });
                    setManualCoordInput(
                      `${trackingDoc.schoolLocation.lat.toFixed(6)}, ${trackingDoc.schoolLocation.lng.toFixed(6)}`
                    );
                    setFocusNonce((n) => n + 1);
                  }
                }
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                pinMode === 'SCHOOL'
                  ? 'bg-blue-600 text-white border-blue-700'
                  : 'bg-blue-50 text-blue-900 border-blue-200 hover:bg-blue-100'
              }`}
            >
              <School className="w-3.5 h-3.5" />
              <span>{pinMode === 'SCHOOL' ? 'पिन मोड बंद करें' : '🛰️ सैटेलाइट से स्कूल पिन करें'}</span>
            </button>
            {selectedRoute && (
              <button
                type="button"
                onClick={() => {
                  if (pinMode === 'STOP') {
                    setPinMode('NONE');
                    setDraftPin(null);
                  } else {
                    const unmapped = (selectedRoute.stops || []).find(
                      (st) =>
                        !(selectedRoute.stopCoords || []).some(
                          (c) => c.name.trim().toLowerCase() === st.trim().toLowerCase()
                        )
                    );
                    setPinStopName(unmapped || selectedRoute.stops?.[0] || '');
                    setDraftPin(null);
                    setPinMode('STOP');
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                  pinMode === 'STOP'
                    ? 'bg-amber-500 text-slate-950 border-amber-700'
                    : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>{pinMode === 'STOP' ? 'पिन मोड बंद करें' : 'बस स्टॉप GPS पिन करें'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Exact School Coordinate & Google Maps Link Bar (100% Pinpoint Accuracy even on PC) */}
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-[#0B1D51]">
                🏫 वर्तमान सेव स्कूल लोकेशन:
              </span>
              {trackingDoc.schoolLocation ? (
                <>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-mono text-[11px] font-bold">
                    {trackingDoc.schoolLocation.lat.toFixed(6)}, {trackingDoc.schoolLocation.lng.toFixed(6)}
                  </span>
                  <a
                    href={`https://www.google.com/maps?q=${trackingDoc.schoolLocation.lat},${trackingDoc.schoolLocation.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Google Maps में जाँचें</span>
                  </a>
                </>
              ) : (
                <span className="text-amber-700 font-bold">
                  अभी सेट नहीं है — नीचे Lat, Lng पेस्ट करें या सैटेलाइट पर स्कूल पिन करें
                </span>
              )}
            </div>
          </div>

          <form onSubmit={handleApplyManualCoords} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              value={manualCoordInput}
              onChange={(e) => setManualCoordInput(e.target.value)}
              placeholder="सटीक लोकेशन हेतु Google Maps लिंक या Lat, Lng पेस्ट करें (उदा. 23.02251, 75.21894)"
              className="flex-1 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>मैप पर पिन दिखाएँ</span>
            </button>
          </form>
        </div>

        {/* Live Draft Pin Confirmation Bar (Drag pin on Satellite Map → 1-Click Confirm Save) */}
        {draftPin && (
          <div className="p-3 rounded-xl bg-gradient-to-r from-rose-50 via-amber-50 to-emerald-50 border-2 border-emerald-500 flex flex-wrap items-center justify-between gap-2.5 text-xs shadow-xs">
            <div className="space-y-0.5">
              <div className="font-black text-[#0B1D51] flex flex-wrap items-center gap-1.5">
                <span>
                  🎯 {pinMode === 'STOP' ? `स्टॉप पिन तैयार (${pinStopName || 'Bus Stop'})` : 'स्कूल कैम्पस पिन तैयार'}
                </span>
                <span className="px-2 py-0.5 rounded bg-white border border-slate-300 font-mono text-[11px]">
                  {draftPin.lat.toFixed(6)}, {draftPin.lng.toFixed(6)}
                </span>
                {typeof draftPin.accuracyMeters === 'number' && draftPin.accuracyMeters > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded text-[10.5px] font-mono font-black ${
                      draftPin.accuracyMeters <= 35
                        ? 'bg-emerald-100 text-emerald-900'
                        : draftPin.accuracyMeters <= 150
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    ±{draftPin.accuracyMeters}m
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-700 font-semibold">
                सैटेलाइट मैप पर लाल पिन को उंगली/माउस से खींचकर (Drag) बिल्कुल स्कूल गेट या छत पर रखें, फिर सेव करें दबाएँ।
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleConfirmSaveDraftPin()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{pinMode === 'STOP' ? 'स्टॉप लोकेशन सेव करें' : 'स्कूल लोकेशन सेव करें'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftPin(null);
                  setPinMode('NONE');
                }}
                className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold cursor-pointer"
              >
                रद्द करें
              </button>
            </div>
          </div>
        )}

        {/* Optional Stop Picker when Pinning a Stop */}
        {pinMode === 'STOP' && selectedRoute && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-extrabold text-amber-950">
              रूट &ldquo;{selectedRoute.routeName}&rdquo; का स्टॉप चुनें / लिखें:
            </span>
            <input
              type="text"
              value={pinStopName}
              onChange={(e) => setPinStopName(e.target.value)}
              placeholder="स्टॉप का नाम (उदा. बड़नगर चौराहा)"
              className="h-8 px-2.5 rounded-lg border border-amber-400 bg-white font-bold text-slate-900 min-w-[180px]"
            />
            {(selectedRoute.stops || []).slice(0, 6).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setPinStopName(st)}
                className={`px-2 py-1 rounded-md text-[11px] font-bold border cursor-pointer ${
                  pinStopName === st
                    ? 'bg-amber-500 text-slate-950 border-amber-700'
                    : 'bg-white text-slate-700 border-amber-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}

        {statusNotice && (
          <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between gap-2">
            <span>{statusNotice}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-emerald-700 hover:underline text-[11px] cursor-pointer shrink-0"
            >
              बंद करें
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left 8 Cols: Interactive Google Map */}
          <div className="lg:col-span-8">
            <SchoolBusLiveMap
              lang={lang}
              routes={routes}
              buses={trackingDoc.buses}
              schoolLocation={trackingDoc.schoolLocation}
              selectedRouteId={selectedRouteId}
              onSelectRoute={(id) => {
                setSelectedRouteId(id);
                setFocusNonce((n) => n + 1);
              }}
              pinMode={pinMode}
              draftPin={draftPin}
              focusNonce={focusNonce}
              pinModeHint={
                pinMode === 'SCHOOL'
                  ? 'सैटेलाइट मैप पर विद्यालय की इमारत पर क्लिक करें या लाल पिन को खींचकर (Drag) बिल्कुल सटीक स्थान पर रखें, फिर "स्कूल लोकेशन सेव करें" दबाएँ।'
                  : pinMode === 'STOP'
                  ? `स्टॉप "${pinStopName || 'Bus Stop'}" के लिए सैटेलाइट मैप पर क्लिक/ड्रैग करें, फिर सेव करें दबाएँ।`
                  : undefined
              }
              onMapPickLocation={(coords) => void handleMapPickLocation(coords)}
              showSearchBar={true}
              heightClass="h-[460px] sm:h-[520px]"
            />
          </div>

          {/* Right 4 Cols: Fleet Live Cards & 1-Click Driver Sharing */}
          <div className="lg:col-span-4 space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            <div className="text-xs font-black text-slate-700 uppercase tracking-wide">
              सभी बस रूट व ड्राइवर ट्रैकिंग लिंक ({routes.length})
            </div>

            {routes.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                नीचे बाईं ओर से पहले अपना पहला बस रूट जोड़ें।
              </div>
            ) : (
              routes.map((r) => {
                const bus = trackingDoc.buses[r.id];
                const live = isBusTelemetryLive(bus);
                const isSelected = r.id === selectedRouteId;
                const normVeh = (r.vehicleNo || '').replace(/[\s-]+/g, '').toUpperCase();
                const sameBusRoutes = normVeh
                  ? routes.filter(
                      (x) => (x.vehicleNo || '').replace(/[\s-]+/g, '').toUpperCase() === normVeh
                    )
                  : [];
                const roundIdx =
                  sameBusRoutes.length > 1
                    ? sameBusRoutes.findIndex((x) => x.id === r.id) + 1
                    : 0;
                const speedLimit = r.speedLimitKmh || DEFAULT_BUS_SPEED_LIMIT_KMH;
                const isBusOverspeeding =
                  live &&
                  Boolean(bus?.isOverspeeding || (bus?.speedKmh || 0) > (bus?.speedLimitKmh || speedLimit));
                const driverUrl = buildDriverTrackingUrl(r.id, r.driverPin, 'DRIVER');
                const conductorUrl = buildDriverTrackingUrl(r.id, r.driverPin, 'CONDUCTOR');
                const schoolTitle = coreDirectory.settings.schoolName || 'Madani Memorial Public School, Nagora';

                const waDriverMsg =
                  `🚌 *लाइव स्कूल बस GPS ट्रैकिंग लिंक (ड्राइवर)*\n` +
                  `🏫 *${schoolTitle}*\n\n` +
                  `रूट: *${r.routeName}*\n` +
                  `वाहन क्र.: *${r.vehicleNo || '—'}*` +
                  (sameBusRoutes.length > 1 ? ` (कुल ${sameBusRoutes.length} राउंड)\n` : '\n') +
                  `ड्राइवर: *${r.driverName || '—'}*\n` +
                  `🚦 निर्धारित गति सीमा: *${speedLimit} km/h*\n` +
                  (r.driverPin ? `🔑 सुरक्षा PIN: *${r.driverPin}*\n` : '') +
                  `\nकृपया सुबह/दोपहर बस चलाते समय नीचे दिए लिंक को खोलें और *“लाइव GPS शुरू करें”* बटन दबाएँ:\n${driverUrl}`;

                const waConductorMsg =
                  `🧑‍✈️ *लाइव स्कूल बस बैकअप GPS लिंक (कंडक्टर / हेल्पर)*\n` +
                  `🏫 *${schoolTitle}*\n\n` +
                  `रूट: *${r.routeName}*\n` +
                  `वाहन क्र.: *${r.vehicleNo || '—'}*\n` +
                  `कंडक्टर / हेल्पर: *${r.conductorName || 'बैकअप स्टाफ'}*\n` +
                  `🚦 निर्धारित गति सीमा: *${speedLimit} km/h*\n` +
                  (r.driverPin ? `🔑 सुरक्षा PIN: *${r.driverPin}*\n` : '') +
                  `\nयदि ड्राइवर का फोन बंद हो या नेटवर्क न हो, तो कृपया इस बैकअप लिंक को खोलकर *“लाइव GPS शुरू करें”* दबाएँ:\n${conductorUrl}`;

                return (
                  <div
                    key={r.id}
                    onClick={() => setSelectedRouteId(r.id)}
                    className={`rounded-xl p-3 border-2 transition-all cursor-pointer space-y-2 ${
                      isBusOverspeeding
                        ? 'bg-rose-50/85 border-rose-500 shadow-sm'
                        : isSelected
                        ? 'bg-blue-50/70 border-[#0B1D51] shadow-xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[#0B1D51] flex flex-wrap items-center gap-1.5">
                          <span className="truncate">🚌 {r.routeName}</span>
                          {roundIdx > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-100 text-[#0018A8] text-[9.5px] font-black shrink-0">
                              राउंड {roundIdx}/{sameBusRoutes.length}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-600">
                          {r.vehicleNo || 'No Vehicle No'} · {r.driverName || 'Driver'}
                        </div>
                        <div className="text-[10.5px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="font-mono font-bold text-rose-700">
                            🚦 सीमा {speedLimit} km/h
                          </span>
                          {(r.conductorName || r.conductorPhone) && (
                            <span className="text-indigo-800 font-semibold">
                              · 🧑‍✈️ {r.conductorName || 'कंडक्टर'}
                            </span>
                          )}
                        </div>
                      </div>
                      <BusNavigationBadge bus={bus} lang={lang} />
                    </div>

                    {live && bus && (
                      <div
                        className={`p-2 rounded-lg border text-[11px] space-y-0.5 ${
                          isBusOverspeeding
                            ? 'bg-rose-100/90 border-rose-300'
                            : 'bg-emerald-50 border-emerald-200'
                        }`}
                      >
                        <div
                          className={`flex items-center justify-between font-bold ${
                            isBusOverspeeding ? 'text-rose-900' : 'text-emerald-900'
                          }`}
                        >
                          <span>
                            {bus.tripPhase === 'MORNING_PICKUP'
                              ? '🌅 सुबह पिकअप'
                              : '🌇 दोपहर ड्रॉप'}
                            {bus.isDemoMode ? ' (Demo)' : ''}
                          </span>
                          <span className="font-mono">
                            {formatTimeAgoLabel(bus.updatedAtMs, lang)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px]">
                          <span
                            className={`font-bold ${
                              bus.broadcasterRole === 'CONDUCTOR' ? 'text-indigo-800' : 'text-slate-700'
                            }`}
                          >
                            {bus.broadcasterRole === 'CONDUCTOR'
                              ? `🧑‍✈️ कंडक्टर बैकअप GPS`
                              : `🚗 ड्राइवर GPS`}
                          </span>
                          {typeof bus.maxSpeedKmh === 'number' && bus.maxSpeedKmh > 0 && (
                            <span className="font-mono text-slate-700">
                              अधिकतम: <strong>{bus.maxSpeedKmh}</strong> km/h
                              {bus.overspeedCount ? ` · ⚠️ ${bus.overspeedCount}` : ''}
                            </span>
                          )}
                        </div>
                        {bus.currentStopName && (
                          <div className={isBusOverspeeding ? 'text-rose-900' : 'text-emerald-800'}>
                            वर्तमान स्टॉप: <strong>{bus.currentStopName}</strong>
                            {bus.nextStopName ? ` → अगला: ${bus.nextStopName}` : ''}
                          </div>
                        )}
                        {bus.alertType && bus.alertType !== 'NONE' && bus.alertMessage && (
                          <div className="text-rose-800 font-black">⚠️ {bus.alertMessage}</div>
                        )}
                      </div>
                    )}

                    {/* Driver & Conductor Backup Links + Quick Controls */}
                    <div
                      className="flex flex-wrap items-center gap-1.5 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <a
                        href={buildWhatsAppUrl(r.driverPhone || '', waDriverMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>ड्राइवर WA</span>
                      </a>
                      <a
                        href={buildWhatsAppUrl(r.conductorPhone || '', waConductorMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="कंडक्टर / हेल्पर को बैकअप GPS ट्रैकिंग लिंक भेजें"
                        className="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10.5px] font-bold inline-flex items-center gap-1"
                      >
                        <UserCheck className="w-3 h-3" />
                        <span>कंडक्टर WA</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyDriverLink(r, 'DRIVER')}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedRouteId === `${r.id}_DRIVER` ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>कॉपी हुआ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>लिंक कॉपी</span>
                          </>
                        )}
                      </button>
                      <a
                        href={driverUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-[10.5px] font-bold inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>ड्राइवर मोड</span>
                      </a>
                      <a
                        href={conductorUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-[10.5px] font-bold inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>कंडक्टर मोड</span>
                      </a>
                      {demoRouteId === r.id ? (
                        <button
                          type="button"
                          onClick={() => void stopDemoSimulation(r)}
                          className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Square className="w-3 h-3 fill-white" />
                          <span>डेमो बंद</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startDemoSimulation(r)}
                          className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          <span>डेमो टेस्ट</span>
                        </button>
                      )}
                      {r.driverPhone && (
                        <a
                          href={`tel:${r.driverPhone}`}
                          className="px-2 py-1 rounded-lg bg-teal-50 border border-teal-200 text-teal-900 text-[10.5px] font-bold inline-flex items-center gap-1"
                        >
                          <Phone className="w-3 h-3" />
                          <span>ड्राइवर कॉल</span>
                        </a>
                      )}
                      {r.conductorPhone && (
                        <a
                          href={`tel:${r.conductorPhone}`}
                          className="px-2 py-1 rounded-lg bg-violet-50 border border-violet-200 text-violet-900 text-[10.5px] font-bold inline-flex items-center gap-1"
                        >
                          <Phone className="w-3 h-3" />
                          <span>कंडक्टर कॉल</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
