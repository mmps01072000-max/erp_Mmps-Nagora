import React, { useEffect, useMemo, useState } from 'react';
import { Bell, BellOff, BellRing, Smartphone, Volume2 } from 'lucide-react';
import {
  StaffBellMode,
  getStaffBellMode,
  requestBellNotificationPermission,
  setStaffBellMode,
  showDeviceBellNotification,
  vibrateMobileBell,
} from './SchoolBellRunner';
import {
  isBellAudioUnlocked,
  playSchoolBell,
  unlockBellAudio,
} from '../lib/schoolBellEngine';
import { TeacherDisplaySlot, formatTime12h } from '../lib/teacherAssignmentUtils';

interface StaffMobileBellBarProps {
  lang: 'hi' | 'en';
  userRole: string;
  todaySlots: TeacherDisplaySlot[];
  teacherName?: string;
}

function toSecondsFromHHMM(hhmm?: string): number | null {
  if (!hhmm) return null;
  const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60;
}

function formatCountdown(diffSec: number): string {
  if (diffSec <= 0) return 'अभी';
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`;
  return `${s}s`;
}

export const StaffMobileBellBar: React.FC<StaffMobileBellBarProps> = ({
  lang,
  userRole,
  todaySlots,
  teacherName,
}) => {
  const [mode, setMode] = useState<StaffBellMode>(() => getStaffBellMode(userRole));
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(() => isBellAudioUnlocked());
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && typeof Notification !== 'undefined'
      ? Notification.permission
      : 'unsupported'
  );
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => {
      setNowTick(Date.now());
      setAudioUnlocked(isBellAudioUnlocked());
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const nextPeriodInfo = useMemo(() => {
    const now = new Date(nowTick);
    const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const upcoming = todaySlots
      .map((slot) => ({
        slot,
        sec: toSecondsFromHHMM(slot.startTime),
      }))
      .filter((x): x is { slot: TeacherDisplaySlot; sec: number } => x.sec !== null && x.sec > nowSec)
      .sort((a, b) => a.sec - b.sec);

    if (upcoming.length === 0) return null;
    const first = upcoming[0];
    return {
      slot: first.slot,
      diffSec: first.sec - nowSec,
    };
  }, [todaySlots, nowTick]);

  const handleActivateMobileRing = async () => {
    const ok = await unlockBellAudio();
    setAudioUnlocked(ok);
    if (mode === 'MUTED') {
      setMode('MY_PERIODS_AND_KEY');
      setStaffBellMode('MY_PERIODS_AND_KEY');
    }
    if (notifPerm === 'default') {
      const perm = await requestBellNotificationPermission();
      setNotifPerm(perm);
    }
    vibrateMobileBell(false);
    await playSchoolBell({
      id: 'staff_mobile_test',
      titleHi: `मोबाइल पीरियड रिंग चालू है${teacherName ? ` (${teacherName})` : ''}`,
      titleEn: 'Staff Mobile Period Bell Activated',
      type: 'PERIOD',
      tone: 'ELECTRIC_SCHOOL_BELL',
      ringCount: 1,
      volume: 85,
      voiceEnabled: true,
      voiceAnnouncement: 'मोबाइल पीरियड बेल चालू हो गई है। अब आपके हर पीरियड पर घंटी बजेगी।',
      source: 'TEST',
    });
    if (notifPerm === 'granted') {
      void showDeviceBellNotification(
        '🔔 Mobile Period Bell Active',
        'आपके हर पीरियड के समय मोबाइल में ऑटोमैटिक रिंग बजेगी।'
      );
    }
    setStatusMsg(
      lang === 'hi'
        ? '✅ मोबाइल रिंग व वाइब्रेशन सक्रिय हो गया!'
        : '✅ Mobile period ring & vibration activated!'
    );
    window.setTimeout(() => setStatusMsg(null), 4000);
  };

  const handleModeChange = (next: StaffBellMode) => {
    setMode(next);
    setStaffBellMode(next);
    if (next !== 'MUTED') {
      void unlockBellAudio().then(setAudioUnlocked);
    }
  };

  const handleRequestNotif = async () => {
    const perm = await requestBellNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      void showDeviceBellNotification(
        '🔔 MMPS Period Bell Alerts Enabled',
        'अब हर पीरियड पर आपको मोबाइल नोटिफिकेशन अलर्ट मिलेगा।'
      );
    }
  };

  const isMuted = mode === 'MUTED';

  return (
    <div
      className={`rounded-2xl border-2 p-3.5 sm:p-4 shadow-xs transition-colors ${
        isMuted
          ? 'bg-slate-50 border-slate-300'
          : 'bg-gradient-to-r from-amber-50 via-white to-indigo-50 border-amber-300'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
              isMuted
                ? 'bg-slate-200 text-slate-500'
                : 'bg-gradient-to-br from-amber-500 to-rose-600 text-white'
            }`}
          >
            {isMuted ? (
              <BellOff className="w-5 h-5" />
            ) : (
              <BellRing className="w-5 h-5 animate-pulse" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs sm:text-sm font-black text-[#0B1D51] flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
                <span>
                  {lang === 'hi'
                    ? 'ऑटो मोबाइल पीरियड रिंग (Staff Auto Period Bell)'
                    : 'Staff Mobile Auto Period Ring'}
                </span>
              </h3>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                  isMuted
                    ? 'bg-slate-200 text-slate-600'
                    : audioUnlocked
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-amber-100 text-amber-900 border border-amber-300'
                }`}
              >
                {isMuted
                  ? lang === 'hi' ? 'म्यूट (बंद)' : 'Muted'
                  : audioUnlocked
                  ? lang === 'hi' ? '● साउंड तैयार (Active)' : '● Sound Ready'
                  : lang === 'hi' ? 'टैप कर साउंड चालू करें' : 'Tap to Unlock Sound'}
              </span>
            </div>

            {nextPeriodInfo ? (
              <p className="text-[11px] font-bold text-indigo-900 mt-0.5">
                {lang === 'hi' ? 'अगला पीरियड:' : 'Next Period:'}{' '}
                <span className="text-[#D90429] font-extrabold">
                  P-{nextPeriodInfo.slot.periodNo} · {nextPeriodInfo.slot.className} (
                  {nextPeriodInfo.slot.subject === 'ALL'
                    ? 'All Sub'
                    : nextPeriodInfo.slot.subject}
                  )
                </span>{' '}
                · {formatTime12h(nextPeriodInfo.slot.startTime)} ·{' '}
                <span className="font-mono bg-indigo-100 text-indigo-900 px-1.5 py-0.5 rounded">
                  {formatCountdown(nextPeriodInfo.diffSec)}
                </span>
              </p>
            ) : (
              <p className="text-[11px] text-slate-600 mt-0.5">
                {lang === 'hi'
                  ? 'पीरियड का समय होते ही आपके मोबाइल में स्कूल घंटी जैसी रिंग, वाइब्रेशन और हिंदी अनाउंसमेंट बजेगी।'
                  : 'Plays bell ring, vibration, and announcement automatically on your phone when your period starts.'}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={mode}
            onChange={(e) => handleModeChange(e.target.value as StaffBellMode)}
            aria-label="Mobile Bell Mode"
            className="h-8 px-2.5 rounded-lg border border-indigo-200 bg-white text-[11px] font-bold text-slate-800 cursor-pointer"
          >
            <option value="MY_PERIODS_AND_KEY">
              {lang === 'hi' ? '🔔 मेरे पीरियड + लंच/छुट्टी' : '🔔 My Periods + Chutti'}
            </option>
            <option value="MY_PERIODS_ONLY">
              {lang === 'hi' ? '📚 सिर्फ मेरे पीरियड' : '📚 Only My Periods'}
            </option>
            <option value="ALL_BELLS">
              {lang === 'hi' ? '🏫 सभी स्कूल घंटी + मेरे पीरियड' : '🏫 All School Bells'}
            </option>
            <option value="MUTED">
              {lang === 'hi' ? '🔇 इस मोबाइल पर बंद रखें' : '🔇 Mute on This Phone'}
            </option>
          </select>

          {notifPerm === 'default' && (
            <button
              type="button"
              onClick={handleRequestNotif}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'नोटिफिकेशन Allow' : 'Allow Alerts'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleActivateMobileRing}
            className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-600 hover:to-rose-700 text-white text-[11px] font-extrabold cursor-pointer shadow-xs"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>
              {audioUnlocked
                ? lang === 'hi' ? 'रिंग टेस्ट करें' : 'Test Ring'
                : lang === 'hi' ? 'रिंग चालू व टेस्ट करें' : 'Activate & Test'}
            </span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="mt-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-bold">
          {statusMsg}
        </div>
      )}

      <p className="text-[10px] text-slate-500 mt-2">
        {lang === 'hi'
          ? 'टिप: मोबाइल में ऑटो रिंग के लिए इस पोर्टल को Chrome/Home Screen ऐप में खुला रखें और एक बार "रिंग चालू व टेस्ट करें" दबा दें।'
          : 'Tip: Keep the portal open in Chrome or installed PWA and tap "Activate & Test" once so mobile audio stays unlocked.'}
      </p>
    </div>
  );
};
