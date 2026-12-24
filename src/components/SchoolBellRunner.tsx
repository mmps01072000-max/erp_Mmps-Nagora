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
import {
  buildTeacherPersonalSchedule,
  formatTime12h,
  getTodayWeekdayName,
  resolveLoggedInTeacher,
} from '../lib/teacherAssignmentUtils';

export const BELL_DEVICE_ARMED_STORAGE_KEY = 'mmps_school_bell_device_armed';
export const STAFF_BELL_MODE_STORAGE_KEY = 'mmps_staff_mobile_bell_mode';

export type StaffBellMode =
  | 'MY_PERIODS_AND_KEY'
  | 'MY_PERIODS_ONLY'
  | 'ALL_BELLS'
  | 'MUTED';

export function isDeviceBellArmed(userRole: string): boolean {
  if (userRole === 'STUDENT') return false;
  try {
    const raw = localStorage.getItem(BELL_DEVICE_ARMED_STORAGE_KEY);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  // Armed by default for ALL Staff & Admin roles so period bells ring automatically on staff mobiles
  return (
    userRole === 'SUPER_ADMIN' ||
    userRole === 'ADMIN' ||
    userRole === 'CLERK' ||
    userRole === 'TEACHER' ||
    userRole === 'ACCOUNTANT'
  );
}

export function setDeviceBellArmed(armed: boolean): void {
  try {
    localStorage.setItem(BELL_DEVICE_ARMED_STORAGE_KEY, armed ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('erp:bell-device-armed-changed', { detail: armed }));
  } catch {
    // Ignore storage errors
  }
}

export function getStaffBellMode(userRole: string): StaffBellMode {
  try {
    const raw = localStorage.getItem(STAFF_BELL_MODE_STORAGE_KEY) as StaffBellMode | null;
    if (
      raw === 'MY_PERIODS_AND_KEY' ||
      raw === 'MY_PERIODS_ONLY' ||
      raw === 'ALL_BELLS' ||
      raw === 'MUTED'
    ) {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return userRole === 'TEACHER' ? 'MY_PERIODS_AND_KEY' : 'ALL_BELLS';
}

export function setStaffBellMode(mode: StaffBellMode): void {
  try {
    localStorage.setItem(STAFF_BELL_MODE_STORAGE_KEY, mode);
    if (mode !== 'MUTED') {
      localStorage.setItem(BELL_DEVICE_ARMED_STORAGE_KEY, 'true');
      window.dispatchEvent(new CustomEvent('erp:bell-device-armed-changed', { detail: true }));
    }
    window.dispatchEvent(new CustomEvent('erp:staff-bell-mode-changed', { detail: mode }));
  } catch {
    // Ignore storage errors
  }
}

export function vibrateMobileBell(isLong = false): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(
        isLong
          ? [500, 150, 500, 150, 900, 150, 500]
          : [400, 150, 400, 150, 550]
      );
    }
  } catch {
    // Ignore vibration errors on unsupported browsers
  }
}

export async function requestBellNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function showDeviceBellNotification(title: string, body: string): Promise<void> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          tag: `mmps_bell_${getLocalHHMM()}`,
          requireInteraction: false,
        });
        return;
      }
    }
    new Notification(title, { body });
  } catch {
    // Fallback ignored if OS blocks notifications
  }
}

function normalizeHHMM(raw?: string): string {
  if (!raw) return '';
  const m = raw.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return '';
  return `${String(Number(m[1])).padStart(2, '0')}:${m[2]}`;
}

export const SchoolBellRunner: React.FC = () => {
  const { userRole, member, coreDirectory, academicOps } = useErp();
  const [activeBell, setActiveBell] = useState<ActiveBellRingDetail | null>(null);
  const [deviceArmed, setDeviceArmed] = useState<boolean>(() => isDeviceBellArmed(userRole));
  const [staffMode, setStaffMode] = useState<StaffBellMode>(() => getStaffBellMode(userRole));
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

  const currentTeacher = useMemo(
    () =>
      userRole === 'TEACHER'
        ? resolveLoggedInTeacher(coreDirectory.teachers, member)
        : null,
    [userRole, coreDirectory.teachers, member]
  );

  const teacherScheduleSlots = useMemo(
    () =>
      currentTeacher
        ? buildTeacherPersonalSchedule(currentTeacher, academicOps.timetableEntries)
        : [],
    [currentTeacher, academicOps.timetableEntries]
  );

  useEffect(() => {
    setDeviceArmed(isDeviceBellArmed(userRole));
    setStaffMode(getStaffBellMode(userRole));
  }, [userRole]);

  // Listen to device arm/disarm & staff mode changes
  useEffect(() => {
    const onArmChange = (e: Event) => {
      const custom = e as CustomEvent<boolean>;
      setDeviceArmed(Boolean(custom.detail));
    };
    const onModeChange = (e: Event) => {
      const custom = e as CustomEvent<StaffBellMode>;
      setStaffMode(custom.detail);
    };
    window.addEventListener('erp:bell-device-armed-changed', onArmChange);
    window.addEventListener('erp:staff-bell-mode-changed', onModeChange);
    return () => {
      window.removeEventListener('erp:bell-device-armed-changed', onArmChange);
      window.removeEventListener('erp:staff-bell-mode-changed', onModeChange);
    };
  }, []);

  // Automatically unlock Web Audio API on first user touch/click/keydown so scheduled bells can ring reliably on mobile
  useEffect(() => {
    if (userRole === 'STUDENT') return;
    const handleFirstGesture = () => {
      void unlockBellAudio();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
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

  // 1-second background automatic school + personal teacher period bell scheduler
  useEffect(() => {
    if (userRole === 'STUDENT' || !deviceArmed || staffMode === 'MUTED') return;

    const claimDedupKey = (dedupKey: string): boolean => {
      if (firedKeysRef.current.has(dedupKey)) return false;
      try {
        const storageKey = `mmps_bell_fired_${dedupKey}`;
        if (sessionStorage.getItem(storageKey)) {
          firedKeysRef.current.add(dedupKey);
          return false;
        }
        sessionStorage.setItem(storageKey, '1');
      } catch {
        // Ignore sessionStorage errors
      }
      firedKeysRef.current.add(dedupKey);
      return true;
    };

    const checkAndRing = () => {
      const now = new Date();
      // Trigger within first 20s of the minute so slightly throttled mobile tabs still catch the exact minute
      if (now.getSeconds() > 20) return;

      const todayIso = getLocalIsoDate(now);
      const offCheck = isSundayOrHoliday(todayIso, holidays);
      if (bellConfig.skipSundays && now.getDay() === 0) return;
      if (bellConfig.skipHolidays && offCheck.isOff && !offCheck.isSunday) return;

      const hhmm = getLocalHHMM(now);
      const weekday = getTodayWeekdayName();

      // 1. PRIORITY FOR STAFF / TEACHER: Personal Assigned Period Bell (exact class + subject ring!)
      if (userRole === 'TEACHER' && teacherScheduleSlots.length > 0) {
        const matchingPeriods = teacherScheduleSlots.filter(
          (slot) =>
            (slot.day === 'ALL_DAYS' || slot.day === weekday) &&
            normalizeHHMM(slot.startTime) === hhmm
        );
        if (matchingPeriods.length > 0) {
          const primary = matchingPeriods[0];
          const dedupKey = `${todayIso}__teacher_period_${primary.periodNo}__${hhmm}`;
          if (claimDedupKey(dedupKey)) {
            const clsLabel = primary.combinedGroupLabel || primary.className;
            const secText =
              primary.section && primary.section !== 'ALL' ? `-${primary.section}` : '';
            const subLabel = primary.subject === 'ALL' ? 'सभी विषय' : primary.subject;
            const titleHi = `पीरियड ${primary.periodNo}: ${clsLabel}${secText} (${subLabel})`;
            const titleEn = `Period ${primary.periodNo} Starting · ${clsLabel}${secText} — ${subLabel}`;
            const voiceText = `ध्यान दें! पीरियड ${primary.periodNo} शुरू हो गया है। ${clsLabel} में ${subLabel} पढ़ाने का समय हो गया है।`;

            vibrateMobileBell(false);
            void showDeviceBellNotification(`🔔 ${titleHi}`, `${formatTime12h(hhmm)} · कक्षा में जाएं`);
            void playSchoolBell({
              id: `tp_${primary.id}`,
              titleHi,
              titleEn,
              type: 'PERIOD',
              tone: 'ELECTRIC_SCHOOL_BELL',
              ringCount: 2,
              volume: bellConfig.volume,
              voiceEnabled: bellConfig.voiceEnabled,
              voiceAnnouncement: voiceText,
              timeLabel: formatTime12h(hhmm),
              source: 'AUTO',
            });
            return; // Avoid double-ringing with generic school bell on same minute
          }
        }
      }

      // 2. SCHOOL MASTER BELL (Assembly / Period / Recess / Chutti)
      if (!bellConfig.autoEnabled) return;
      if (userRole === 'TEACHER' && staffMode === 'MY_PERIODS_ONLY') return;

      const matchingSlot = bellConfig.slots.find(
        (s) => s.enabled && normalizeHHMM(s.time) === hhmm
      );
      if (!matchingSlot) return;

      // In MY_PERIODS_AND_KEY mode, ring school master bell for Assembly, Recess, Warning & Chutti (skip other classes' periods)
      if (
        userRole === 'TEACHER' &&
        staffMode === 'MY_PERIODS_AND_KEY' &&
        matchingSlot.type === 'PERIOD'
      ) {
        return;
      }

      const dedupKey = `${todayIso}__${matchingSlot.id}__${hhmm}`;
      if (!claimDedupKey(dedupKey)) return;

      vibrateMobileBell(matchingSlot.type === 'DISMISSAL');
      void showDeviceBellNotification(
        `🔔 ${matchingSlot.labelHi}`,
        `${formatTime12h(matchingSlot.time)} · ${matchingSlot.labelEn}`
      );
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
  }, [userRole, bellConfig, deviceArmed, staffMode, holidays, teacherScheduleSlots]);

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
