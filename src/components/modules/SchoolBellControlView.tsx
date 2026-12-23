import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import {
  SchoolBellConfig,
  SchoolBellPresetId,
  SchoolBellSlot,
  SchoolBellTone,
  SchoolBellType,
} from '../../types/erp';
import { DEFAULT_MP_SCHOOL_HOLIDAYS } from '../../lib/academicAutoGenerators';
import {
  ActiveBellRingDetail,
  BELL_PRESET_META,
  BELL_RING_EVENT_NAME,
  BELL_TONE_LABELS,
  BELL_TYPE_META,
  formatCountdown,
  getDefaultBellConfig,
  getNextScheduledBell,
  getPresetBellSlots,
  isBellAudioUnlocked,
  playSchoolBell,
  resolveBellConfig,
  stopSchoolBell,
  unlockBellAudio,
} from '../../lib/schoolBellEngine';
import { formatTime12h } from '../../lib/teacherAssignmentUtils';
import { generateId } from '../../lib/mediaUtils';
import { isDeviceBellArmed, setDeviceBellArmed } from '../SchoolBellRunner';

interface BellHistoryItem {
  id: string;
  at: string;
  title: string;
  source: 'AUTO' | 'MANUAL' | 'TEST';
  type: SchoolBellType;
}

export const SchoolBellControlView: React.FC = () => {
  const { userRole, academicOps, updateAcademicOps } = useErp();
  const isAdminUser =
    userRole === 'SUPER_ADMIN' || userRole === 'ADMIN' || userRole === 'CLERK';

  const bellConfig = useMemo(
    () => resolveBellConfig(academicOps.bellConfig),
    [academicOps.bellConfig]
  );

  const holidays = useMemo(
    () =>
      Array.isArray(academicOps.holidays)
        ? academicOps.holidays
        : DEFAULT_MP_SCHOOL_HOLIDAYS,
    [academicOps.holidays]
  );

  const [now, setNow] = useState<Date>(() => new Date());
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(() => isBellAudioUnlocked());
  const [deviceArmed, setDeviceArmed] = useState<boolean>(() => isDeviceBellArmed(userRole));
  const [activeBell, setActiveBell] = useState<ActiveBellRingDetail | null>(null);
  const [ringLog, setRingLog] = useState<BellHistoryItem[]>([]);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  // Add new custom bell slot form state
  const [newTime, setNewTime] = useState('10:20');
  const [newLabelHi, setNewLabelHi] = useState('');
  const [newLabelEn, setNewLabelEn] = useState('');
  const [newType, setNewType] = useState<SchoolBellType>('PERIOD');
  const [newTone, setNewTone] = useState<SchoolBellTone>('ELECTRIC_SCHOOL_BELL');
  const [newRingCount, setNewRingCount] = useState<number>(2);
  const [newVoiceText, setNewVoiceText] = useState('');

  // Live 1-second wall clock
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
      setAudioUnlocked(isBellAudioUnlocked());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Track ringing events for live badge & history log
  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<ActiveBellRingDetail | null>;
      setActiveBell(custom.detail);
      if (custom.detail) {
        setRingLog((prev) => [
          {
            id: `${Date.now()}_${Math.random()}`,
            at: new Date().toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: true,
            }),
            title: custom.detail!.titleHi,
            source: custom.detail!.source,
            type: custom.detail!.type,
          },
          ...prev.slice(0, 14),
        ]);
      }
    };
    window.addEventListener(BELL_RING_EVENT_NAME, handler);
    return () => window.removeEventListener(BELL_RING_EVENT_NAME, handler);
  }, []);

  const nextInfo = useMemo(
    () => getNextScheduledBell(bellConfig, now, holidays),
    [bellConfig, now, holidays]
  );

  const saveBellConfig = (updater: (curr: SchoolBellConfig) => SchoolBellConfig) => {
    updateAcademicOps((prev) => {
      const base = resolveBellConfig(prev.bellConfig);
      const next = updater(base);
      return {
        ...prev,
        bellConfig: {
          ...next,
          slots: [...next.slots].sort((a, b) => a.time.localeCompare(b.time)),
          lastUpdated: new Date().toISOString(),
        },
      };
    });
  };

  const handleEnableAudioClick = async () => {
    const ok = await unlockBellAudio();
    setAudioUnlocked(ok);
    setDeviceBellArmed(true);
    setDeviceArmed(true);
    setBannerMsg(
      ok
        ? '🔊 स्पीकर ऑडियो अनलॉक हो गया है! अब तय समय पर पीरियड व छुट्टी की घंटी अपने आप बजेगी।'
        : '⚠️ ब्राउज़र में स्पीकर अनुमति जाँचें और पुनः क्लिक करें।'
    );
  };

  const handleToggleDeviceArmed = async () => {
    const next = !deviceArmed;
    if (next) {
      const ok = await unlockBellAudio();
      setAudioUnlocked(ok);
    }
    setDeviceBellArmed(next);
    setDeviceArmed(next);
  };

  const handleApplyPreset = (presetId: SchoolBellPresetId) => {
    const slots = getPresetBellSlots(presetId);
    saveBellConfig((curr) => ({
      ...curr,
      activePreset: presetId,
      slots,
    }));
    setBannerMsg(
      `✅ "${BELL_PRESET_META[presetId].hi}" टाइम-टेबल (${slots.length} घंटियाँ) लागू होकर सेव हो गया!`
    );
  };

  const handleManualRing = async (params: {
    titleHi: string;
    titleEn: string;
    type: SchoolBellType;
    tone: SchoolBellTone;
    ringCount: number;
    voiceAnnouncement: string;
    source?: 'MANUAL' | 'TEST';
  }) => {
    const ok = await playSchoolBell({
      ...params,
      volume: bellConfig.volume,
      voiceEnabled: bellConfig.voiceEnabled,
      source: params.source || 'MANUAL',
    });
    setAudioUnlocked(isBellAudioUnlocked());
    if (!ok) {
      setBannerMsg('⚠️ कृपया पहले "🔊 Enable Speaker Audio" बटन दबाएं ताकि घंटी की आवाज़ बज सके।');
    }
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTime) return;
    const labelHiClean =
      newLabelHi.trim() || `${BELL_TYPE_META[newType].hi} (${formatTime12h(newTime)})`;
    const labelEnClean =
      newLabelEn.trim() || `${BELL_TYPE_META[newType].en} (${formatTime12h(newTime)})`;

    const slot: SchoolBellSlot = {
      id: generateId('bell'),
      time: newTime,
      labelHi: labelHiClean,
      labelEn: labelEnClean,
      type: newType,
      tone: newTone,
      ringCount: Math.max(1, Math.min(5, Number(newRingCount) || 1)),
      voiceAnnouncement: newVoiceText.trim() || labelHiClean,
      enabled: true,
    };

    saveBellConfig((curr) => ({
      ...curr,
      slots: [...curr.slots, slot],
    }));

    setNewLabelHi('');
    setNewLabelEn('');
    setNewVoiceText('');
    setBannerMsg(`✅ नई घंटी "${labelHiClean}" (${formatTime12h(newTime)}) जोड़ दी गई है!`);
  };

  const handleUpdateSlot = <K extends keyof SchoolBellSlot>(
    slotId: string,
    field: K,
    value: SchoolBellSlot[K]
  ) => {
    saveBellConfig((curr) => ({
      ...curr,
      slots: curr.slots.map((s) => (s.id === slotId ? { ...s, [field]: value } : s)),
    }));
  };

  const handleDeleteSlot = (slotId: string) => {
    saveBellConfig((curr) => ({
      ...curr,
      slots: curr.slots.filter((s) => s.id !== slotId),
    }));
  };

  const handleResetDefault = () => {
    const fresh = getDefaultBellConfig(bellConfig.activePreset || 'REGULAR');
    saveBellConfig(() => fresh);
    setBannerMsg('✓ डिफ़ॉल्ट स्कूल घंटी शेड्यूल रीसेट कर दिया गया है।');
  };

  const liveClockStr = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  const liveDateStr = now.toLocaleDateString('hi-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-5">
      {/* =====================================================================
          1. LIVE SCHOOL BELL WALL CLOCK, NEXT BELL COUNTDOWN & MASTER CONTROLS
         ===================================================================== */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0B1D51] via-[#312E81] to-[#6D28D9] text-white p-5 shadow-lg border-2 border-amber-400/70 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider">
              <BellRing className="w-3.5 h-3.5" />
              <span>Advanced Automatic School Bell &amp; PA Voice System</span>
            </span>
            <h2 className="text-lg sm:text-xl font-black text-white">
              🔔 स्वचालित स्कूल घंटी सिस्टम (Period &amp; Chutti Auto Bell)
            </h2>
            <p className="text-xs text-indigo-100">{liveDateStr}</p>
          </div>

          {/* Live Digital Clock + Next Bell Countdown */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 backdrop-blur-xs text-center">
              <div className="text-[10px] uppercase tracking-wider text-amber-200 font-bold">
                Live School Time
              </div>
              <div className="text-2xl sm:text-3xl font-mono font-black tracking-tight text-white">
                {liveClockStr}
              </div>
            </div>

            <div className="px-4 py-2.5 rounded-xl bg-amber-400/15 border border-amber-300/50 text-center min-w-[190px]">
              <div className="text-[10px] uppercase tracking-wider text-amber-300 font-extrabold">
                {nextInfo.isOffDay
                  ? 'Holiday / Sunday Auto-Skip'
                  : nextInfo.nextSlot
                  ? `अगली घंटी: ${formatTime12h(nextInfo.nextSlot.time)}`
                  : 'आज की सभी घंटियाँ पूर्ण'}
              </div>
              {nextInfo.nextSlot ? (
                <>
                  <div className="text-xl sm:text-2xl font-mono font-black text-amber-300">
                    {formatCountdown(nextInfo.secondsUntilNext)}
                  </div>
                  <div className="text-[11px] font-bold text-white truncate max-w-[210px]">
                    {BELL_TYPE_META[nextInfo.nextSlot.type]?.icon} {nextInfo.nextSlot.labelHi}
                  </div>
                </>
              ) : (
                <div className="text-xs font-bold text-indigo-100 mt-1 max-w-[220px]">
                  {nextInfo.isOffDay
                    ? nextInfo.offReason
                    : 'सभी निर्धारित पीरियड व छुट्टी की घंटी पूरी हो चुकी हैं।'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Master Audio, Auto-Schedule, Voice & Holiday Skip Controls */}
        <div className="pt-3 border-t border-white/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleEnableAudioClick}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer shadow-sm transition-all ${
                audioUnlocked && deviceArmed
                  ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                  : 'bg-amber-400 hover:bg-amber-300 text-slate-950 ring-2 ring-white/60'
              }`}
            >
              <Volume2 className="w-4 h-4" />
              <span>
                {audioUnlocked && deviceArmed
                  ? '🔊 Speaker Ready (घंटी चालू है)'
                  : '🔊 Enable Speaker Audio (स्पीकर चालू करें)'}
              </span>
            </button>

            {isAdminUser && (
              <button
                type="button"
                onClick={() =>
                  saveBellConfig((c) => ({ ...c, autoEnabled: !c.autoEnabled }))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                  bellConfig.autoEnabled
                    ? 'bg-white/15 border-emerald-300 text-emerald-200'
                    : 'bg-rose-500/30 border-rose-300 text-rose-100'
                }`}
              >
                {bellConfig.autoEnabled ? (
                  <Bell className="w-3.5 h-3.5" />
                ) : (
                  <BellOff className="w-3.5 h-3.5" />
                )}
                <span>
                  Auto Schedule: {bellConfig.autoEnabled ? 'ON (चालू)' : 'PAUSED (बंद)'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleDeviceArmed}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                deviceArmed
                  ? 'bg-white/15 border-white/30 text-white'
                  : 'bg-slate-900/40 border-white/20 text-slate-300'
              }`}
            >
              <span>इस डिवाइस पर ऑटो घंटी: {deviceArmed ? 'ON' : 'OFF'}</span>
            </button>

            {activeBell && (
              <button
                type="button"
                onClick={stopSchoolBell}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 border border-rose-200 text-white text-xs font-black cursor-pointer animate-pulse"
              >
                <VolumeX className="w-4 h-4" />
                <span>🔇 Stop Ringing (घंटी रोकें)</span>
              </button>
            )}
          </div>

          {/* Volume + Voice + Holiday Skip Switches */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl border border-white/20">
              <Volume2 className="w-3.5 h-3.5 text-amber-300" />
              <span className="font-bold text-[11px]">Vol {bellConfig.volume}%</span>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={bellConfig.volume}
                onChange={(e) =>
                  saveBellConfig((c) => ({ ...c, volume: Number(e.target.value) }))
                }
                className="w-20 accent-amber-400 cursor-pointer"
              />
            </div>

            {isAdminUser && (
              <>
                <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer bg-white/10 px-2.5 py-1.5 rounded-xl border border-white/20">
                  <input
                    type="checkbox"
                    checked={bellConfig.voiceEnabled}
                    onChange={(e) =>
                      saveBellConfig((c) => ({ ...c, voiceEnabled: e.target.checked }))
                    }
                    className="w-3.5 h-3.5 accent-amber-400"
                  />
                  <span>🗣️ हिंदी/Eng Voice</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer bg-white/10 px-2.5 py-1.5 rounded-xl border border-white/20">
                  <input
                    type="checkbox"
                    checked={bellConfig.skipSundays}
                    onChange={(e) =>
                      saveBellConfig((c) => ({ ...c, skipSundays: e.target.checked }))
                    }
                    className="w-3.5 h-3.5 accent-amber-400"
                  />
                  <span>Skip Sunday</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer bg-white/10 px-2.5 py-1.5 rounded-xl border border-white/20">
                  <input
                    type="checkbox"
                    checked={bellConfig.skipHolidays}
                    onChange={(e) =>
                      saveBellConfig((c) => ({ ...c, skipHolidays: e.target.checked }))
                    }
                    className="w-3.5 h-3.5 accent-amber-400"
                  />
                  <span>Skip Holidays</span>
                </label>
              </>
            )}
          </div>
        </div>
      </div>

      {bannerMsg && (
        <div className="bg-emerald-50 border-2 border-emerald-300 text-emerald-950 px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-between gap-2">
          <span>{bannerMsg}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="text-emerald-700 hover:text-emerald-950 font-black cursor-pointer px-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* =====================================================================
          2. ONE-CLICK INSTANT MANUAL BELL RING CONSOLE (तुरंत घंटी बजाएं)
         ===================================================================== */}
      <div className="bg-white border-2 border-indigo-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
              <BellRing className="w-4 h-4 text-[#D90429]" />
              <span>⚡ तुरंत घंटी बजाएं (1-Click Manual Bell Console)</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              ऑफिस स्पीकर / PA सिस्टम से तुरंत पीरियड, प्रार्थना, लंच, छुट्टी या आपातकालीन घंटी बजाएं
            </p>
          </div>
          <button
            type="button"
            onClick={stopSchoolBell}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-extrabold cursor-pointer"
          >
            <VolumeX className="w-3.5 h-3.5" />
            <span>Stop All Sound</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <button
            type="button"
            onClick={() =>
              void handleManualRing({
                titleHi: 'पीरियड परिवर्तन घंटी',
                titleEn: 'Period Change Bell',
                type: 'PERIOD',
                tone: 'ELECTRIC_SCHOOL_BELL',
                ringCount: 2,
                voiceAnnouncement:
                  'कृपया ध्यान दें। पीरियड समाप्त हो गया है। अगला पीरियड प्रारंभ हो रहा है।',
              })
            }
            className="p-3 rounded-xl border-2 border-blue-200 bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-950 text-left transition-all cursor-pointer group"
          >
            <div className="text-lg">🔔</div>
            <div className="text-xs font-black mt-1">Period Bell</div>
            <div className="text-[10px] opacity-80">पीरियड घंटी (2 Ring)</div>
          </button>

          <button
            type="button"
            onClick={() =>
              void handleManualRing({
                titleHi: 'प्रार्थना सभा घंटी',
                titleEn: 'Morning Assembly Bell',
                type: 'ASSEMBLY',
                tone: 'BRASS_HAND_BELL',
                ringCount: 2,
                voiceAnnouncement:
                  'कृपया ध्यान दें। प्रार्थना सभा प्रारंभ हो रही है। सभी विद्यार्थी पंक्तिबद्ध हों।',
              })
            }
            className="p-3 rounded-xl border-2 border-amber-200 bg-amber-50 hover:bg-amber-500 hover:text-slate-950 text-amber-950 text-left transition-all cursor-pointer"
          >
            <div className="text-lg">🙏</div>
            <div className="text-xs font-black mt-1">Assembly Bell</div>
            <div className="text-[10px] opacity-80">प्रार्थना / पीतल घंटी</div>
          </button>

          <button
            type="button"
            onClick={() =>
              void handleManualRing({
                titleHi: 'मध्यांतर / लंच ब्रेक',
                titleEn: 'Lunch / Recess Bell',
                type: 'RECESS',
                tone: 'DIGITAL_CHIME',
                ringCount: 2,
                voiceAnnouncement:
                  'कृपया ध्यान दें। मध्यांतर अवकाश प्रारंभ हो गया है। Lunch break has started.',
              })
            }
            className="p-3 rounded-xl border-2 border-emerald-200 bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-950 text-left transition-all cursor-pointer"
          >
            <div className="text-lg">🍱</div>
            <div className="text-xs font-black mt-1">Lunch / Recess</div>
            <div className="text-[10px] opacity-80">लंच ब्रेक चाइम</div>
          </button>

          <button
            type="button"
            onClick={() =>
              void handleManualRing({
                titleHi: 'विद्यालय छुट्टी की लंबी घंटी',
                titleEn: 'Final School Dismissal (Chutti)',
                type: 'DISMISSAL',
                tone: 'LONG_DISMISSAL_BELL',
                ringCount: 3,
                voiceAnnouncement:
                  'कृपया ध्यान दें। विद्यालय की छुट्टी हो गई है। सभी विद्यार्थी शांतिपूर्वक पंक्ति में बाहर निकलें। School is over for today.',
              })
            }
            className="p-3 rounded-xl border-2 border-rose-300 bg-gradient-to-br from-rose-50 to-orange-50 hover:from-[#D90429] hover:to-rose-700 hover:text-white text-rose-950 text-left transition-all cursor-pointer shadow-xs"
          >
            <div className="text-lg">🏫</div>
            <div className="text-xs font-black mt-1">Chutti (छुट्टी बेल)</div>
            <div className="text-[10px] opacity-85 font-bold">लंबी छुट्टी की घंटी</div>
          </button>

          <button
            type="button"
            onClick={() =>
              void handleManualRing({
                titleHi: 'परीक्षा घंटी (Exam Bell)',
                titleEn: 'Examination Bell',
                type: 'EXAM',
                tone: 'BRASS_HAND_BELL',
                ringCount: 3,
                voiceAnnouncement:
                  'कृपया ध्यान दें। परीक्षा निर्देश घंटी बज चुकी है। सभी परीक्षार्थी शांत रहें।',
              })
            }
            className="p-3 rounded-xl border-2 border-purple-200 bg-purple-50 hover:bg-purple-700 hover:text-white text-purple-950 text-left transition-all cursor-pointer"
          >
            <div className="text-lg">📝</div>
            <div className="text-xs font-black mt-1">Exam Bell</div>
            <div className="text-[10px] opacity-80">परीक्षा अलार्म</div>
          </button>

          <button
            type="button"
            onClick={() =>
              void handleManualRing({
                titleHi: 'आपातकालीन / विशेष सभा अलर्ट',
                titleEn: 'Emergency / Urgent Assembly Alert',
                type: 'WARNING',
                tone: 'EMERGENCY_SIREN',
                ringCount: 4,
                voiceAnnouncement:
                  'आवश्यक सूचना। सभी शिक्षक एवं विद्यार्थी तुरंत मुख्य प्रांगण में एकत्रित हों।',
              })
            }
            className="p-3 rounded-xl border-2 border-red-300 bg-red-50 hover:bg-red-700 hover:text-white text-red-950 text-left transition-all cursor-pointer"
          >
            <div className="text-lg">🚨</div>
            <div className="text-xs font-black mt-1">Emergency Alert</div>
            <div className="text-[10px] opacity-80">आपातकालीन घंटी</div>
          </button>
        </div>
      </div>

      {/* =====================================================================
          3. SHIFT PRESET SWITCHER (1-CLICK SCHOOL TIMING TEMPLATES)
         ===================================================================== */}
      {isAdminUser && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-700" />
              <span>📅 1-Click Shift Presets (मौसम / परीक्षा के अनुसार बेल शेड्यूल चुनें)</span>
            </h3>
            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Reset Current Preset</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {(Object.keys(BELL_PRESET_META) as SchoolBellPresetId[]).map((presetKey) => {
              const meta = BELL_PRESET_META[presetKey];
              const isActive = bellConfig.activePreset === presetKey;
              return (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => handleApplyPreset(presetKey)}
                  className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    isActive
                      ? 'border-indigo-600 bg-indigo-50/90 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black text-[#0B1D51]">{meta.hi}</span>
                    {isActive && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                  <div className="text-[11px] font-bold text-indigo-700">{meta.en}</div>
                  <div className="text-[10px] text-slate-500 mt-1">{meta.timingHint}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          4. ADD CUSTOM BELL SLOT + FULL EDITABLE BELL SCHEDULE TABLE
         ===================================================================== */}
      <div className="bg-white border-2 border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-[#0B1D51] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0018A8]" />
              <span>
                ⏰ संपूर्ण पीरियड एवं छुट्टी घंटी समय-सारणी ({bellConfig.slots.length} Bells Configured)
              </span>
            </h3>
            <p className="text-[11px] text-slate-500">
              हर पीरियड और छुट्टी का समय, घंटी की आवाज़ (Tone), रिंग संख्या और Voice Announcement सीधे बदलें — Cloud में तुरंत सेव होगा
            </p>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
            {bellConfig.slots.filter((s) => s.enabled).length} Active Bells
          </span>
        </div>

        {/* Add Custom Bell Form (Admin/Super Admin/Clerk) */}
        {isAdminUser && (
          <form
            onSubmit={handleAddSlot}
            className="p-4 bg-indigo-50/50 border-b border-indigo-100 space-y-3"
          >
            <div className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-indigo-700" />
              <span>नई पीरियड / छुट्टी / कस्टम घंटी जोड़ें (Add New Scheduled Bell)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Time (समय) *
                </label>
                <input
                  required
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="w-full h-9 px-2 text-xs font-mono font-bold border border-indigo-200 rounded-lg bg-white"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Bell Title (हिंदी / English नाम)
                </label>
                <input
                  value={newLabelHi}
                  onChange={(e) => setNewLabelHi(e.target.value)}
                  placeholder="उदा. पीरियड 5 प्रारंभ / छुट्टी की घंटी"
                  className="w-full h-9 px-2.5 text-xs border border-indigo-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Type (प्रकार)
                </label>
                <select
                  value={newType}
                  onChange={(e) => {
                    const nextType = e.target.value as SchoolBellType;
                    setNewType(nextType);
                    if (nextType === 'DISMISSAL') {
                      setNewTone('LONG_DISMISSAL_BELL');
                      setNewRingCount(3);
                    } else if (nextType === 'RECESS') {
                      setNewTone('DIGITAL_CHIME');
                      setNewRingCount(2);
                    } else if (nextType === 'ASSEMBLY') {
                      setNewTone('BRASS_HAND_BELL');
                      setNewRingCount(2);
                    }
                  }}
                  className="w-full h-9 px-2 text-xs font-semibold border border-indigo-200 rounded-lg bg-white"
                >
                  {(Object.keys(BELL_TYPE_META) as SchoolBellType[]).map((tp) => (
                    <option key={tp} value={tp}>
                      {BELL_TYPE_META[tp].icon} {BELL_TYPE_META[tp].hi}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Bell Tone (आवाज़)
                </label>
                <select
                  value={newTone}
                  onChange={(e) => setNewTone(e.target.value as SchoolBellTone)}
                  className="w-full h-9 px-2 text-xs font-semibold border border-indigo-200 rounded-lg bg-white"
                >
                  {(Object.keys(BELL_TONE_LABELS) as SchoolBellTone[]).map((tn) => (
                    <option key={tn} value={tn}>
                      {BELL_TONE_LABELS[tn].hi}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Rings (बार)
                </label>
                <select
                  value={newRingCount}
                  onChange={(e) => setNewRingCount(Number(e.target.value))}
                  className="w-full h-9 px-2 text-xs font-mono font-bold border border-indigo-200 rounded-lg bg-white"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} Ring{n > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                value={newLabelEn}
                onChange={(e) => setNewLabelEn(e.target.value)}
                placeholder="English Subtitle (optional, e.g. Period 5 Starts)"
                className="flex-1 min-w-[200px] h-9 px-2.5 text-xs border border-indigo-200 rounded-lg bg-white"
              />
              <input
                value={newVoiceText}
                onChange={(e) => setNewVoiceText(e.target.value)}
                placeholder="Voice Announcement Text (बोलने का संदेश — optional)"
                className="flex-[2] min-w-[240px] h-9 px-2.5 text-xs border border-indigo-200 rounded-lg bg-white"
              />
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ घंटी जोड़ें</span>
              </button>
            </div>
          </form>
        )}

        {/* Editable Bell Schedule Rows */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-extrabold text-slate-700 uppercase">
                <th className="py-2.5 px-3 text-center">On</th>
                <th className="py-2.5 px-3">Time (समय)</th>
                <th className="py-2.5 px-3">Event &amp; Voice Message</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Bell Tone &amp; Rings</th>
                <th className="py-2.5 px-3 text-right">Test / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bellConfig.slots.map((slot) => {
                const isNext = nextInfo.nextSlot?.id === slot.id;
                const typeMeta = BELL_TYPE_META[slot.type] || BELL_TYPE_META.PERIOD;
                return (
                  <tr
                    key={slot.id}
                    className={`${
                      isNext
                        ? 'bg-amber-50/80 ring-1 ring-inset ring-amber-300'
                        : !slot.enabled
                        ? 'bg-slate-50/70 opacity-60'
                        : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <td className="py-2.5 px-3 text-center">
                      <input
                        type="checkbox"
                        disabled={!isAdminUser}
                        checked={slot.enabled}
                        onChange={(e) =>
                          handleUpdateSlot(slot.id, 'enabled', e.target.checked)
                        }
                        className="w-4 h-4 accent-emerald-600 cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {isAdminUser ? (
                        <div className="space-y-0.5">
                          <input
                            type="time"
                            value={slot.time}
                            onChange={(e) =>
                              handleUpdateSlot(slot.id, 'time', e.target.value)
                            }
                            className="h-8 px-2 font-mono font-extrabold text-xs border border-slate-300 rounded-lg bg-white text-[#0B1D51]"
                          />
                          <div className="text-[10px] font-mono font-bold text-indigo-700 pl-0.5">
                            {formatTime12h(slot.time)}
                            {isNext && (
                              <span className="ml-1.5 px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 font-black">
                                NEXT
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="font-mono font-black text-indigo-950">
                          {formatTime12h(slot.time)}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 min-w-[230px]">
                      {isAdminUser ? (
                        <div className="space-y-1">
                          <input
                            value={slot.labelHi}
                            onChange={(e) =>
                              handleUpdateSlot(slot.id, 'labelHi', e.target.value)
                            }
                            className="w-full h-7 px-2 text-xs font-bold border border-slate-200 rounded bg-white text-slate-900"
                          />
                          <input
                            value={slot.voiceAnnouncement || ''}
                            onChange={(e) =>
                              handleUpdateSlot(slot.id, 'voiceAnnouncement', e.target.value)
                            }
                            placeholder="Voice announcement text..."
                            className="w-full h-6 px-2 text-[10px] border border-slate-200 rounded bg-slate-50 text-slate-600"
                          />
                        </div>
                      ) : (
                        <div>
                          <div className="font-bold text-slate-900">{slot.labelHi}</div>
                          <div className="text-[11px] text-slate-500">{slot.labelEn}</div>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${typeMeta.badgeClass}`}
                      >
                        <span>{typeMeta.icon}</span>
                        <span>{typeMeta.hi}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {isAdminUser ? (
                        <div className="flex items-center gap-1.5">
                          <select
                            value={slot.tone}
                            onChange={(e) =>
                              handleUpdateSlot(
                                slot.id,
                                'tone',
                                e.target.value as SchoolBellTone
                              )
                            }
                            className="h-7 px-1.5 text-[11px] font-semibold border border-slate-200 rounded bg-white"
                          >
                            {(Object.keys(BELL_TONE_LABELS) as SchoolBellTone[]).map((tn) => (
                              <option key={tn} value={tn}>
                                {BELL_TONE_LABELS[tn].en}
                              </option>
                            ))}
                          </select>
                          <select
                            value={slot.ringCount}
                            onChange={(e) =>
                              handleUpdateSlot(slot.id, 'ringCount', Number(e.target.value))
                            }
                            className="h-7 px-1 text-[11px] font-mono font-bold border border-slate-200 rounded bg-white"
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={n}>
                                {n}×
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-700">
                          {BELL_TONE_LABELS[slot.tone]?.en} ({slot.ringCount}×)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void handleManualRing({
                              titleHi: slot.labelHi,
                              titleEn: slot.labelEn,
                              type: slot.type,
                              tone: slot.tone,
                              ringCount: slot.ringCount,
                              voiceAnnouncement: slot.voiceAnnouncement || slot.labelHi,
                              source: 'TEST',
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 hover:text-white border border-emerald-300 text-emerald-800 text-[11px] font-extrabold cursor-pointer transition-colors"
                        >
                          <Play className="w-3 h-3" />
                          <span>Test</span>
                        </button>
                        {isAdminUser && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSlot(slot.id)}
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* =====================================================================
          5. TODAY'S BELL RING HISTORY & OFFICE PA SETUP TIP
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-2.5">
          <h3 className="text-xs font-black text-[#0B1D51] flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-indigo-700" />
            <span>बजी हुई घंटियों का लाइव लॉग (Recent Bell Ring Log)</span>
          </h3>
          {ringLog.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              अभी कोई घंटी नहीं बजी है। ऊपर से किसी भी घंटी का &ldquo;Test&rdquo; या &ldquo;Manual Bell&rdquo; दबाकर जाँच करें।
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-44 overflow-y-auto text-xs">
              {ringLog.map((item) => (
                <div
                  key={item.id}
                  className="py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span>{BELL_TYPE_META[item.type]?.icon || '🔔'}</span>
                    <span className="font-bold text-slate-800 truncate">{item.title}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                      {item.source}
                    </span>
                    <span className="font-mono text-[11px] text-indigo-800 font-bold">
                      {item.at}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-amber-50/90 border-2 border-amber-200 rounded-2xl p-4 space-y-2 text-xs text-amber-950">
          <h3 className="font-black flex items-center gap-1.5 text-amber-950">
            <ShieldAlert className="w-4 h-4 text-amber-700" />
            <span>ऑफिस स्पीकर / PA सिस्टम उपयोग टिप</span>
          </h3>
          <ul className="space-y-1 text-[11px] text-amber-900 list-disc pl-4">
            <li>
              विद्यालय ऑफिस के कंप्यूटर या टैबलेट को स्कूल स्पीकर (AUX / Bluetooth) से जोड़कर इस ERP पोर्टल को खुला रखें।
            </li>
            <li>
              सुबह एक बार <b>&ldquo;🔊 Enable Speaker Audio&rdquo;</b> बटन दबा दें — उसके बाद सभी पीरियड, लंच और <b>छुट्टी की लंबी घंटी</b> अपने समय पर खुद बजेंगी।
            </li>
            <li>
              रविवार (Sunday) व घोषित अवकाश (School Holidays) पर घंटी अपने आप बंद रहती है।
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
