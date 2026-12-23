import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, VolumeX } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { DEFAULT_MP_SCHOOL_HOLIDAYS, isSundayOrHoliday } from '../lib/academicAutoGenerators';
import {
  ActiveBellRingDetail,
  BELL_RING_EVENT_NAME,
  BELL_TYPE_META,
  getLocalHHMM,
  getLocalIsoDate,
  playSchoolBell,
  resolveBellConfig,
  stopSchoolBell,
  unlockBellAudio,
} from '../lib/schoolBellEngine';
import { formatTime12h } from '../lib/teacherAssignmentUtils';

export const BELL_DEVICE_ARMED_STORAGE_KEY = 'mmps_school_bell_device_armed';

export function isDeviceBellArmed(userRole: string): boolean {
  try {
    const raw = localStorage.getItem(BELL_DEVICE_ARMED_STORAGE_KEY);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  // By default, office Admin / Super Admin / Clerk PCs are armed; Teachers/Accountants opt-in manually
  return userRole === 'SUPER_ADMIN' || userRole === 'ADMIN' || userRole === 'CLERK';
}

export function setDeviceBellArmed(armed: boolean): void {
  try {
    localStorage.setItem(BELL_DEVICE_ARMED_STORAGE_KEY, armed ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('erp:bell-device-armed-changed', { detail: armed }));
  } catch {
    // Ignore storage errors
  }
}

export const SchoolBellRunner: React.FC = () => {
  const { userRole, academicOps } = useErp();
  const [activeBell, setActiveBell] = useState<ActiveBellRingDetail | null>(null);
  const [deviceArmed, setDeviceArmed] = useState<boolean>(() => isDeviceBellArmed(userRole));
  const firedKeysRef = useRef<Set<string>>(new Set());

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

  useEffect(() => {
    setDeviceArmed(isDeviceBellArmed(userRole));
  }, [userRole]);

  // Listen to device arm/disarm changes
  useEffect(() => {
    const onArmChange = (e: Event) => {
      const custom = e as CustomEvent<boolean>;
      setDeviceArmed(Boolean(custom.detail));
    };
    window.addEventListener('erp:bell-device-armed-changed', onArmChange);
    return () => window.removeEventListener('erp:bell-device-armed-changed', onArmChange);
  }, []);

  // Automatically unlock Web Audio API on first user click/keydown so scheduled bells can ring reliably
  useEffect(() => {
    if (userRole === 'STUDENT') return;
    const handleFirstGesture = () => {
      void unlockBellAudio();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [userRole]);

  // Listen for live ringing state from manual, test, or auto triggers
  useEffect(() => {
    const onBellEvent = (e: Event) => {
      const custom = e as CustomEvent<ActiveBellRingDetail | null>;
      setActiveBell(custom.detail);
    };
    window.addEventListener(BELL_RING_EVENT_NAME, onBellEvent);
    return () => window.removeEventListener(BELL_RING_EVENT_NAME, onBellEvent);
  }, []);

  // 1-second background automatic school bell scheduler
  useEffect(() => {
    if (userRole === 'STUDENT' || !bellConfig.autoEnabled || !deviceArmed) return;

    const checkAndRing = () => {
      const now = new Date();
      // Only trigger during the first 12 seconds of a matching minute to avoid late surprises after waking laptop
      if (now.getSeconds() > 12) return;

      const todayIso = getLocalIsoDate(now);
      const offCheck = isSundayOrHoliday(todayIso, holidays);
      if (bellConfig.skipSundays && now.getDay() === 0) return;
      if (bellConfig.skipHolidays && offCheck.isOff && !offCheck.isSunday) return;

      const hhmm = getLocalHHMM(now);
      const matchingSlot = bellConfig.slots.find(
        (s) => s.enabled && s.time === hhmm
      );
      if (!matchingSlot) return;

      const dedupKey = `${todayIso}__${matchingSlot.id}__${hhmm}`;
      if (firedKeysRef.current.has(dedupKey)) return;

      try {
        const storageKey = `mmps_bell_fired_${dedupKey}`;
        if (sessionStorage.getItem(storageKey)) {
          firedKeysRef.current.add(dedupKey);
          return;
        }
        sessionStorage.setItem(storageKey, '1');
      } catch {
        // Ignore sessionStorage errors
      }
      firedKeysRef.current.add(dedupKey);

      void playSchoolBell({
        id: matchingSlot.id,
        titleHi: matchingSlot.labelHi,
        titleEn: matchingSlot.labelEn,
        type: matchingSlot.type,
        tone: matchingSlot.tone,
        ringCount: matchingSlot.ringCount,
        volume: bellConfig.volume,
        voiceEnabled: bellConfig.voiceEnabled,
        voiceAnnouncement: matchingSlot.voiceAnnouncement,
        timeLabel: formatTime12h(matchingSlot.time),
        source: 'AUTO',
      });
    };

    const timer = window.setInterval(checkAndRing, 1000);
    return () => window.clearInterval(timer);
  }, [userRole, bellConfig, deviceArmed, holidays]);

  if (!activeBell) return null;

  const meta = BELL_TYPE_META[activeBell.type] || BELL_TYPE_META.PERIOD;

  return (
    <div className="fixed bottom-4 right-4 z-[90] max-w-sm w-[calc(100vw-2rem)] animate-bounce">
      <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-[#0B1D51] via-[#312E81] to-[#991B1B] text-white shadow-2xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
            <BellRing className="w-6 h-6 animate-pulse" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
              <span>{meta.icon}</span>
              <span>
                {activeBell.source === 'AUTO'
                  ? 'AUTO SCHOOL BELL RINGING'
                  : activeBell.source === 'TEST'
                  ? 'BELL SOUND TEST'
                  : 'MANUAL SCHOOL BELL'}
              </span>
              <span className="font-mono text-white/90">· {activeBell.timeLabel}</span>
            </div>
            <p className="text-sm font-extrabold text-white truncate mt-0.5">
              {activeBell.titleHi}
            </p>
            <p className="text-[11px] text-blue-100 truncate">{activeBell.titleEn}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={stopSchoolBell}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 border border-rose-300 text-white text-xs font-extrabold cursor-pointer shrink-0 shadow-sm"
        >
          <VolumeX className="w-4 h-4" />
          <span>रोकें</span>
        </button>
      </div>
    </div>
  );
};
