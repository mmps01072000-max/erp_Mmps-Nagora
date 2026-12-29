import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  Clock,
  LocateFixed,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import { BusLiveTrackingDoc, TransportRoute } from '../../types/erp';
import {
  createEmptyTrackingDoc,
  DEFAULT_BUS_SPEED_LIMIT_KMH,
  estimateEtaMinutes,
  formatTimeAgoLabel,
  haversineDistanceKm,
  isBusTelemetryLive,
  subscribeLiveBusTracking,
} from '../../lib/busTrackingSync';
import { SCHOOL_ID } from '../../lib/firebase';
import { buildWhatsAppUrl } from '../../lib/whatsappUtils';
import { BusNavigationBadge, SchoolBusLiveMap } from './SchoolBusLiveMap';

interface StudentBusTrackingTabProps {
  lang: 'hi' | 'en';
  schoolId?: string;
  schoolName: string;
  schoolPhone?: string;
  routes: TransportRoute[];
  assignedRoute: TransportRoute | null;
  studentName: string;
  studentClass: string;
}

export const StudentBusTrackingTab: React.FC<StudentBusTrackingTabProps> = ({
  lang,
  schoolId,
  schoolName,
  schoolPhone,
  routes,
  assignedRoute,
  studentName,
  studentClass,
}) => {
  const cleanSchoolId = schoolId || SCHOOL_ID;
  const [trackingDoc, setTrackingDoc] = useState<BusLiveTrackingDoc>(() =>
    createEmptyTrackingDoc(cleanSchoolId)
  );
  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    assignedRoute?.id || routes[0]?.id || ''
  );
  const [parentLocation, setParentLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingParent, setLocatingParent] = useState(false);
  const [locNotice, setLocNotice] = useState<string | null>(null);

  useEffect(() => {
    if (assignedRoute?.id) {
      setSelectedRouteId(assignedRoute.id);
    } else if (!selectedRouteId && routes.length > 0) {
      setSelectedRouteId(routes[0].id);
    }
  }, [assignedRoute, routes, selectedRouteId]);

  useEffect(() => {
    return subscribeLiveBusTracking(cleanSchoolId, (nextDoc) => {
      setTrackingDoc(nextDoc);
    });
  }, [cleanSchoolId]);

  const activeRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) || assignedRoute || routes[0] || null,
    [routes, selectedRouteId, assignedRoute]
  );

  const busTelemetry = activeRoute ? trackingDoc.buses[activeRoute.id] || null : null;
  const isLive = isBusTelemetryLive(busTelemetry);
  const speedLimit =
    busTelemetry?.speedLimitKmh || activeRoute?.speedLimitKmh || DEFAULT_BUS_SPEED_LIMIT_KMH;
  const isOverspeeding =
    isLive && Boolean(busTelemetry?.isOverspeeding || (busTelemetry?.speedKmh || 0) > speedLimit);

  const distanceToParentKm = useMemo(() => {
    if (!parentLocation || !busTelemetry || !isLive) return null;
    return haversineDistanceKm(
      { lat: busTelemetry.lat, lng: busTelemetry.lng },
      parentLocation
    );
  }, [parentLocation, busTelemetry, isLive]);

  const etaMinutes = useMemo(() => {
    if (distanceToParentKm === null || !busTelemetry) return null;
    return estimateEtaMinutes(distanceToParentKm, busTelemetry.speedKmh);
  }, [distanceToParentKm, busTelemetry]);

  const handleLocateParent = () => {
    if (!('geolocation' in navigator)) {
      setLocNotice('इस डिवाइस पर GPS उपलब्ध नहीं है।');
      return;
    }
    setLocatingParent(true);
    setLocNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setParentLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocatingParent(false);
        setLocNotice('✅ आपकी लोकेशन मैप पर दिख रही है — बस से दूरी व अनुमानित समय ऊपर देखें।');
      },
      () => {
        setLocatingParent(false);
        setLocNotice('लोकेशन अनुमति अस्वीकृत है — कृपया मोबाइल/ब्राउज़र में Location Allow करें।');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const stops = activeRoute?.stops || [];
  const currentStopIdx =
    isLive && typeof busTelemetry?.currentStopIndex === 'number'
      ? busTelemetry.currentStopIndex
      : -1;

  return (
    <div className="space-y-4">
      {/* Top Hero Header */}
      <div className="bg-gradient-to-r from-[#0B1D51] via-[#0F766E] to-[#059669] text-white rounded-2xl p-4 sm:p-5 shadow-md flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/25 text-amber-200 text-[10px] font-black uppercase tracking-wider mb-1">
            <Radio className={`w-3 h-3 ${isLive ? 'animate-pulse text-emerald-300' : ''}`} />
            <span>Live School Bus GPS Tracking · लाइव बस लोकेशन</span>
          </span>
          <h2 className="text-base sm:text-lg font-black">
            {activeRoute
              ? `🚌 ${activeRoute.routeName} (${activeRoute.vehicleNo || 'School Bus'})`
              : 'स्कूल बस लाइव ट्रैकिंग'}
          </h2>
          <p className="text-xs text-teal-100 mt-0.5">
            छात्र: <strong className="text-white">{studentName}</strong> ({studentClass}) ·{' '}
            {assignedRoute
              ? 'आपका आवंटित बस रूट स्वतः चुना गया है।'
              : 'नीचे से किसी भी स्कूल बस रूट की लाइव लोकेशन देखें।'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {routes.length > 1 && (
            <select
              value={activeRoute?.id || ''}
              onChange={(e) => setSelectedRouteId(e.target.value)}
              className="h-9 px-3 rounded-xl bg-white text-[#0B1D51] text-xs font-extrabold border border-white/40 cursor-pointer"
            >
              {routes.map((r) => {
                const rLive = isBusTelemetryLive(trackingDoc.buses[r.id]);
                return (
                  <option key={r.id} value={r.id}>
                    {rLive ? '🟢 ' : '⚪ '}
                    {r.routeName} {r.vehicleNo ? `(${r.vehicleNo})` : ''}
                  </option>
                );
              })}
            </select>
          )}
          <button
            type="button"
            onClick={handleLocateParent}
            disabled={locatingParent}
            className="h-9 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>
              {locatingParent
                ? 'खोज रहे हैं...'
                : parentLocation
                ? 'मेरी लोकेशन अपडेट करें'
                : 'मेरी लोकेशन से दूरी/ETA देखें'}
            </span>
          </button>
        </div>
      </div>

      {/* Active Driver Delay / Overspeed / Breakdown Alert Banner */}
      {isLive && busTelemetry?.alertType && busTelemetry.alertType !== 'NONE' && busTelemetry.alertMessage && (
        <div
          className={`rounded-2xl p-3.5 border-2 flex items-start gap-2.5 text-xs font-bold shadow-xs ${
            busTelemetry.alertType === 'ARRIVING_SOON'
              ? 'bg-blue-50 border-blue-300 text-blue-950'
              : busTelemetry.alertType === 'OVERSPEED'
              ? 'bg-rose-600 border-rose-300 text-white'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-black text-sm">
              {busTelemetry.alertType === 'ARRIVING_SOON'
                ? '🔔 बस स्टॉप पर पहुँच रही है!'
                : busTelemetry.alertType === 'OVERSPEED'
                ? '🚨 बस गति सुरक्षा चेतावनी (Overspeed Alert)'
                : '⚠️ ड्राइवर द्वारा भेजा गया लाइव बस अलर्ट'}
            </div>
            <p className="mt-0.5">{busTelemetry.alertMessage}</p>
          </div>
        </div>
      )}

      {locNotice && (
        <div className="px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold">
          {locNotice}
        </div>
      )}

      {/* 4 Colorful Live Telemetry KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-emerald-50/40 border border-emerald-200 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-emerald-900">
            <span>लाइव स्थिति</span>
            <BusNavigationBadge bus={busTelemetry} lang={lang} />
          </div>
          <div className="mt-2 text-sm font-black text-emerald-950">
            {isLive
              ? busTelemetry?.tripPhase === 'MORNING_PICKUP'
                ? '🌅 सुबह स्कूल पिकअप'
                : '🌇 दोपहर घर ड्रॉप'
              : 'ट्रिप अभी बंद है'}
          </div>
          <div className="text-[10.5px] text-slate-600 mt-0.5">
            {isLive && busTelemetry ? (
              <span className="font-bold text-emerald-800">
                {busTelemetry.broadcasterRole === 'CONDUCTOR'
                  ? '🧑‍✈️ कंडक्टर बैकअप GPS'
                  : '🚗 ड्राइवर GPS'}{' '}
                · {formatTimeAgoLabel(busTelemetry.updatedAtMs, lang)}
              </span>
            ) : busTelemetry?.updatedAtMs ? (
              `अपडेट: ${formatTimeAgoLabel(busTelemetry.updatedAtMs, lang)}`
            ) : (
              'ड्राइवर द्वारा ट्रिप शुरू होते ही लाइव दिखेगा'
            )}
          </div>
        </div>

        <div
          className={`rounded-2xl border p-3.5 shadow-2xs ${
            isOverspeeding
              ? 'bg-gradient-to-br from-rose-100 via-rose-50 to-white border-rose-400'
              : 'bg-gradient-to-br from-blue-50 via-white to-blue-50/40 border-blue-200'
          }`}
        >
          <div
            className={`flex items-center justify-between text-[11px] font-extrabold ${
              isOverspeeding ? 'text-rose-900' : 'text-blue-900'
            }`}
          >
            <span>वर्तमान गति (Speed)</span>
            <Navigation
              className={`w-4 h-4 ${isOverspeeding ? 'text-rose-600 animate-pulse' : 'text-blue-600'}`}
            />
          </div>
          <div
            className={`mt-1.5 text-2xl font-black font-mono ${
              isOverspeeding ? 'text-rose-700' : 'text-blue-900'
            }`}
          >
            {isLive ? busTelemetry?.speedKmh || 0 : 0}{' '}
            <span className="text-xs font-bold text-slate-500">km/h</span>
          </div>
          <div
            className={`text-[10.5px] font-bold mt-0.5 truncate ${
              isOverspeeding ? 'text-rose-800' : 'text-emerald-700'
            }`}
          >
            {isOverspeeding
              ? `⚠️ ओवरस्पीड! सीमा ${speedLimit} km/h`
              : `🟢 सुरक्षित गति (सीमा ${speedLimit} km/h)`}
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-amber-50 via-white to-amber-50/40 border border-amber-200 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-950">
            <span>आपसे दूरी व ETA</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-xl font-black font-mono text-amber-900">
            {distanceToParentKm !== null && etaMinutes !== null
              ? `${distanceToParentKm.toFixed(1)} km · ~${etaMinutes} min`
              : '—'}
          </div>
          <div className="text-[10.5px] text-slate-600 mt-0.5">
            {parentLocation
              ? isLive
                ? 'आपकी वर्तमान लोकेशन के अनुसार'
                : 'बस लाइव होने पर दूरी दिखेगी'
              : 'ऊपर “दूरी/ETA देखें” बटन दबाएँ'}
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-teal-50 via-white to-teal-50/40 border border-teal-200 p-3.5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="text-[11px] font-extrabold text-teal-950">ड्राइवर व कंडक्टर संपर्क</div>
            <div className="mt-1 text-xs font-black text-slate-900 truncate">
              🚗 {activeRoute?.driverName || '—'}
            </div>
            {(activeRoute?.conductorName || activeRoute?.conductorPhone) && (
              <div className="text-[10.5px] font-bold text-indigo-800 truncate">
                🧑‍✈️ {activeRoute.conductorName || 'कंडक्टर / हेल्पर'}
              </div>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {activeRoute?.driverPhone ? (
              <>
                <a
                  href={`tel:${activeRoute.driverPhone}`}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[10.5px] font-bold inline-flex items-center justify-center gap-1"
                >
                  <Phone className="w-3 h-3" />
                  <span>ड्राइवर</span>
                </a>
                <a
                  href={buildWhatsAppUrl(
                    activeRoute.driverPhone,
                    `नमस्ते ${activeRoute.driverName || 'जी'}, मैं ${studentName} (${studentClass}) का अभिभावक हूँ। कृपया स्कूल बस (${activeRoute.routeName}) की जानकारी दें।`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold inline-flex items-center justify-center gap-1"
                >
                  <MessageCircle className="w-3 h-3" />
                  <span>WA</span>
                </a>
              </>
            ) : (
              <span className="text-[11px] text-slate-500">नंबर उपलब्ध नहीं</span>
            )}
            {activeRoute?.conductorPhone && (
              <a
                href={`tel:${activeRoute.conductorPhone}`}
                className="w-full py-1 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10.5px] font-bold inline-flex items-center justify-center gap-1"
              >
                <Phone className="w-3 h-3" />
                <span>कंडक्टर कॉल ({activeRoute.conductorName || 'हेल्पर'})</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Grid: Left 8 Cols Live Map | Right 4 Cols Stop Timeline */}
      {routes.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <Bus className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-800">
            अभी कोई स्कूल बस रूट दर्ज नहीं किया गया है।
          </p>
          <p className="text-xs text-slate-500">
            जैसे ही विद्यालय प्रशासन बस रूट जोड़ेगा, यहाँ लाइव लोकेशन उपलब्ध हो जाएगी।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Interactive Live Google Map */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 shadow-2xs space-y-2.5">
            <SchoolBusLiveMap
              lang={lang}
              routes={routes}
              buses={trackingDoc.buses}
              schoolLocation={trackingDoc.schoolLocation}
              selectedRouteId={activeRoute?.id || null}
              onSelectRoute={(id) => setSelectedRouteId(id)}
              viewerLocation={parentLocation}
              heightClass="h-[400px] sm:h-[470px]"
            />
            <p className="text-[10.5px] text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                लाइव मैप Google Maps Platform द्वारा संचालित है — हर कुछ सेकंड में बस की स्थिति
                स्वतः अपडेट होती है।
              </span>
            </p>
          </div>

          {/* Route Stops Timeline & Helpline */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-xs font-black text-[#0B1D51] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-amber-600" />
                <span>बस रूट स्टॉप प्रगति (Stops Timeline)</span>
              </h3>
              <span className="text-[11px] font-mono font-bold text-slate-500">
                {stops.length} स्टॉप
              </span>
            </div>

            {stops.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                इस रूट के लिए स्टॉप सूची अभी अपडेट नहीं हुई है।
              </p>
            ) : (
              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {stops.map((stop, idx) => {
                  const isPassed = currentStopIdx > idx;
                  const isCurrent = currentStopIdx === idx;
                  return (
                    <div
                      key={`${stop}_${idx}`}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                        isCurrent
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-black shadow-2xs'
                          : isPassed
                          ? 'bg-slate-50 border-slate-200 text-slate-500'
                          : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                            isCurrent
                              ? 'bg-emerald-600 text-white'
                              : isPassed
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {isPassed ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                        </span>
                        <span className="truncate">{stop}</span>
                      </div>
                      <span className="text-[10px] font-bold shrink-0">
                        {isCurrent ? '🚌 अभी यहाँ' : isPassed ? 'पार ✓' : 'आगामी'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {schoolPhone && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="text-[11px] font-bold text-slate-600">
                  स्कूल परिवहन सहायता ({schoolName})
                </div>
                <a
                  href={`tel:${schoolPhone}`}
                  className="w-full py-2 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>स्कूल ऑफिस कॉल: {schoolPhone}</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
