import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Maximize2,
  Minimize2,
  Move,
  RotateCcw,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { LiveWatchStyleId } from '../types/erp';

export interface LiveWatchStyleOption {
  id: LiveWatchStyleId;
  nameHi: string;
  nameEn: string;
  descHi: string;
}

export const LIVE_WATCH_STYLE_OPTIONS: LiveWatchStyleOption[] = [
  {
    id: 'ROYAL_ANALOG',
    nameHi: '1. रॉयल एनालॉग सुई वाली घड़ी (Royal Analog)',
    nameEn: '1. Royal Analog Watch + Calendar',
    descHi: 'चलती हुई सुइयों वाली गोल्डन एनालॉग घड़ी व तारीख',
  },
  {
    id: 'LED_DIGITAL',
    nameHi: '2. डिजिटल LED स्मार्ट वॉच (LED Digital)',
    nameEn: '2. Neon LED Digital Smart Clock',
    descHi: 'चमकदार डिजिटल LED डिस्प्ले व लाइव कैलेंडर',
  },
  {
    id: 'FLIP_DESK',
    nameHi: '3. क्लासिक फ्लिप डेस्क क्लॉक (Flip Clock)',
    nameEn: '3. Classic Split-Flap Flip Clock',
    descHi: 'स्टाइलिश फ्लिप टाइल घड़ी और लाइव डेट',
  },
  {
    id: 'GLASS_MODERN',
    nameHi: '4. मॉडर्न ग्लास स्मार्टवॉच (Modern Smartwatch)',
    nameEn: '4. Modern Ring Smartwatch + Date',
    descHi: 'सेकंड रिंग प्रोग्रेस के साथ आधुनिक स्मार्टवॉच',
  },
  {
    id: 'HERITAGE_GOLD',
    nameHi: '5. हेरिटेज रॉयल गोल्ड घड़ी (Heritage Gold)',
    nameEn: '5. Heritage Crimson & Gold Plaque',
    descHi: 'स्कूल बैनर से मैच करती शाही गोल्डन घड़ी',
  },
  {
    id: 'MINIMAL_COMPACT',
    nameHi: '6. कॉम्पैक्ट एग्जीक्यूटिव घड़ी (Compact Pro)',
    nameEn: '6. Executive Minimal Watch & Date',
    descHi: 'साफ़-सुथरा प्रोफेशनल टाइम व कैलेंडर बार',
  },
];

const HI_WEEKDAYS = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
const EN_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const HI_MONTHS = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
];
const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const EN_SHORT_DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const HI_SHORT_DAYS = ['रवि', 'सोम', 'मंग', 'बुध', 'गुरु', 'शुक्र', 'शनि'];

export interface LiveCalendarWatchProps {
  styleId: LiveWatchStyleId;
  lang: 'en' | 'hi';
  use24Hour?: boolean;
  showSeconds?: boolean;
  compact?: boolean;
  allowQuickCycle?: boolean;
  onCycleStyle?: (nextStyle: LiveWatchStyleId) => void;
  disableCalendarPopover?: boolean;
}

export const LiveCalendarWatch: React.FC<LiveCalendarWatchProps> = ({
  styleId,
  lang,
  use24Hour = false,
  showSeconds = true,
  compact = false,
  allowQuickCycle = false,
  onCycleStyle,
  disableCalendarPopover = false,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [localStyleOverride, setLocalStyleOverride] = useState<LiveWatchStyleId | null>(null);
  const [calendarOpen, setCalendarOpen] = useState<boolean>(false);
  const [popoverAlign, setPopoverAlign] = useState<{ openUp: boolean; alignLeft: boolean }>({
    openUp: false,
    alignLeft: false,
  });
  const [calMonth, setCalMonth] = useState<number>(() => new Date().getMonth());
  const [calYear, setCalYear] = useState<number>(() => new Date().getFullYear());
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLocalStyleOverride(null);
  }, [styleId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!calendarOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [calendarOpen]);

  const activeStyle = localStyleOverride || styleId || 'ROYAL_ANALOG';

  const pad = (n: number) => String(n).padStart(2, '0');
  const rawHours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const ampm = rawHours >= 12 ? 'PM' : 'AM';
  const displayHour = use24Hour ? rawHours : rawHours % 12 === 0 ? 12 : rawHours % 12;

  const hh = pad(displayHour);
  const mm = pad(minutes);
  const ss = pad(seconds);

  const dayOfWeek = lang === 'hi' ? HI_WEEKDAYS[now.getDay()] : EN_WEEKDAYS[now.getDay()];
  const monthName = lang === 'hi' ? HI_MONTHS[now.getMonth()] : EN_MONTHS[now.getMonth()];
  const dateNum = pad(now.getDate());
  const yearNum = now.getFullYear();
  const dateLabel = `${dayOfWeek}, ${dateNum} ${monthName} ${yearNum}`;
  const shortDateLabel = `${dateNum} ${monthName.slice(0, lang === 'hi' ? 6 : 3)} ${yearNum}`;

  // Analog hand angles
  const secAngle = seconds * 6;
  const minAngle = minutes * 6 + seconds * 0.1;
  const hourAngle = (rawHours % 12) * 30 + minutes * 0.5;

  const handleCycleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const order = LIVE_WATCH_STYLE_OPTIONS.map((o) => o.id);
    const idx = order.indexOf(activeStyle);
    const next = order[(idx + 1) % order.length];
    if (onCycleStyle) {
      onCycleStyle(next);
    } else {
      setLocalStyleOverride(next);
    }
  };

  const handleToggleCalendar = () => {
    if (disableCalendarPopover) return;
    if (!calendarOpen && containerRef.current && typeof window !== 'undefined') {
      const rect = containerRef.current.getBoundingClientRect();
      setPopoverAlign({
        openUp: rect.bottom + 310 > window.innerHeight && rect.top > 280,
        alignLeft: rect.left < window.innerWidth / 2,
      });
    }
    setCalMonth(now.getMonth());
    setCalYear(now.getFullYear());
    setCalendarOpen((prev) => !prev);
  };

  const monthCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
    return cells;
  }, [calMonth, calYear]);

  const shiftMonth = (delta: number) => {
    let m = calMonth + delta;
    let y = calYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setCalMonth(m);
    setCalYear(y);
  };

  const renderAnalogDial = (sizeClass: string) => (
    <svg viewBox="0 0 64 64" className={`${sizeClass} shrink-0`} aria-hidden="true">
      <defs>
        <linearGradient id="mmpsGoldRim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#mmpsGoldRim)" />
      <circle cx="32" cy="32" r="26.5" fill="#0B1D51" stroke="#FDE68A" strokeWidth="1" />
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
        const rad = ((deg - 90) * Math.PI) / 180;
        const isMajor = deg % 90 === 0;
        const r1 = isMajor ? 20.5 : 22.5;
        const r2 = 24.5;
        return (
          <line
            key={deg}
            x1={32 + r1 * Math.cos(rad)}
            y1={32 + r1 * Math.sin(rad)}
            x2={32 + r2 * Math.cos(rad)}
            y2={32 + r2 * Math.sin(rad)}
            stroke={isMajor ? '#FBBF24' : '#93C5FD'}
            strokeWidth={isMajor ? '2.2' : '1.2'}
            strokeLinecap="round"
          />
        );
      })}
      {/* Hour Hand */}
      <line
        x1="32"
        y1="32"
        x2="32"
        y2="18"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
        transform={`rotate(${hourAngle} 32 32)`}
      />
      {/* Minute Hand */}
      <line
        x1="32"
        y1="32"
        x2="32"
        y2="12"
        stroke="#FDE68A"
        strokeWidth="2"
        strokeLinecap="round"
        transform={`rotate(${minAngle} 32 32)`}
      />
      {/* Second Hand */}
      {showSeconds && (
        <line
          x1="32"
          y1="36"
          x2="32"
          y2="10"
          stroke="#FB7185"
          strokeWidth="1.2"
          strokeLinecap="round"
          transform={`rotate(${secAngle} 32 32)`}
        />
      )}
      <circle cx="32" cy="32" r="2.4" fill="#FBBF24" />
    </svg>
  );

  const renderWatchBody = () => {
    switch (activeStyle) {
      case 'ROYAL_ANALOG':
        return (
          <div
            className={`inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-[#061236] via-[#0B1D51] to-[#1E3A8A] text-white border border-amber-400/80 shadow-sm ${
              compact ? 'px-2.5 py-1' : 'px-3.5 py-1.5'
            }`}
          >
            {renderAnalogDial(compact ? 'w-7 h-7' : 'w-10 h-10')}
            <div className="leading-tight text-left">
              <div
                className={`font-mono font-black text-amber-300 tracking-wide ${
                  compact ? 'text-[11px]' : 'text-sm'
                }`}
              >
                {hh}:{mm}
                {showSeconds && <span className="text-rose-300">:{ss}</span>}
                {!use24Hour && <span className="ml-1 text-[9px] text-amber-200">{ampm}</span>}
              </div>
              <div
                className={`font-bold text-blue-100 flex items-center gap-1 ${
                  compact ? 'text-[9px]' : 'text-[11px]'
                }`}
              >
                <Calendar className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                <span className="whitespace-nowrap">{compact ? shortDateLabel : dateLabel}</span>
              </div>
            </div>
          </div>
        );

      case 'LED_DIGITAL':
        return (
          <div
            className={`inline-flex items-center gap-2.5 rounded-xl bg-slate-950 text-emerald-300 border border-emerald-400/70 shadow-sm ${
              compact ? 'px-2.5 py-1' : 'px-3.5 py-1.5'
            }`}
          >
            <div className="flex flex-col leading-tight text-left">
              <div className="flex items-baseline gap-1 font-mono font-black tracking-widest">
                <span className={compact ? 'text-xs text-emerald-300' : 'text-base text-emerald-300'}>
                  {hh}
                </span>
                <span className="text-amber-400 animate-pulse">:</span>
                <span className={compact ? 'text-xs text-emerald-300' : 'text-base text-emerald-300'}>
                  {mm}
                </span>
                {showSeconds && (
                  <>
                    <span className="text-amber-400">:</span>
                    <span className={compact ? 'text-[10px] text-cyan-300' : 'text-xs text-cyan-300'}>
                      {ss}
                    </span>
                  </>
                )}
                {!use24Hour && (
                  <span className="ml-0.5 px-1 py-0.2 rounded bg-emerald-500/20 text-amber-300 text-[9px] font-extrabold">
                    {ampm}
                  </span>
                )}
              </div>
              <div
                className={`font-bold text-slate-300 flex items-center gap-1 ${
                  compact ? 'text-[9px]' : 'text-[10.5px]'
                }`}
              >
                <Calendar className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                <span className="whitespace-nowrap">{compact ? `${dayOfWeek.slice(0, 3)}, ${shortDateLabel}` : dateLabel}</span>
              </div>
            </div>
          </div>
        );

      case 'FLIP_DESK':
        return (
          <div
            className={`inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-slate-800 to-slate-950 text-white border border-slate-600 shadow-sm ${
              compact ? 'px-2 py-1' : 'px-3 py-1.5'
            }`}
          >
            <div className="flex items-center gap-1 font-mono font-black">
              {[hh, mm, ...(showSeconds ? [ss] : [])].map((unit, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span className="text-amber-400 text-xs">:</span>}
                  <span
                    className={`relative rounded-md bg-gradient-to-b from-slate-700 via-slate-900 to-black border border-slate-500/70 text-amber-300 shadow-inner ${
                      compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-sm'
                    }`}
                  >
                    {unit}
                  </span>
                </React.Fragment>
              ))}
              {!use24Hour && (
                <span className="text-[9px] font-black text-amber-200 ml-0.5">{ampm}</span>
              )}
            </div>
            <div
              className={`border-l border-slate-600 pl-2 leading-tight text-left ${
                compact ? 'text-[9px]' : 'text-[10.5px]'
              }`}
            >
              <div className="font-extrabold text-amber-300 whitespace-nowrap">{dayOfWeek}</div>
              <div className="text-slate-200 font-semibold whitespace-nowrap">{shortDateLabel}</div>
            </div>
          </div>
        );

      case 'GLASS_MODERN': {
        const radius = 13;
        const circ = 2 * Math.PI * radius;
        const offset = circ * (1 - seconds / 60);
        return (
          <div
            className={`inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-900/95 via-blue-800/95 to-cyan-700/95 text-white border border-cyan-300/60 shadow-sm ${
              compact ? 'px-2.5 py-1' : 'px-3.5 py-1.5'
            }`}
          >
            <div className={`relative flex items-center justify-center shrink-0 ${compact ? 'w-7 h-7' : 'w-9 h-9'}`}>
              <svg viewBox="0 0 32 32" className="w-full h-full -rotate-90">
                <circle cx="16" cy="16" r={radius} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2.5" />
                <circle
                  cx="16"
                  cy="16"
                  r={radius}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                  strokeDasharray={circ}
                  strokeDashoffset={offset}
                  strokeLinecap="round"
                />
              </svg>
              <span className="absolute text-[9px] font-mono font-black text-amber-200">{ss}</span>
            </div>
            <div className="leading-tight text-left">
              <div className={`font-mono font-black text-white ${compact ? 'text-[11px]' : 'text-sm'}`}>
                {hh}:{mm}
                {!use24Hour && <span className="ml-1 text-[9px] text-cyan-200">{ampm}</span>}
              </div>
              <div className={`text-cyan-100 font-bold whitespace-nowrap ${compact ? 'text-[9px]' : 'text-[10.5px]'}`}>
                {compact ? shortDateLabel : dateLabel}
              </div>
            </div>
          </div>
        );
      }

      case 'HERITAGE_GOLD':
        return (
          <div
            className={`inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#7F1D1D] via-[#991B1B] to-[#78350F] text-amber-50 border-2 border-amber-400 shadow-sm ${
              compact ? 'px-2.5 py-1' : 'px-3.5 py-1.5'
            }`}
          >
            <div className="w-7 h-7 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-xs">
              <Clock className="w-4 h-4" />
            </div>
            <div className="leading-tight text-left">
              <div className={`font-mono font-black text-amber-300 ${compact ? 'text-[11px]' : 'text-sm'}`}>
                {hh}:{mm}
                {showSeconds && <span>:{ss}</span>}
                {!use24Hour && <span className="ml-1 text-[9px] text-white">{ampm}</span>}
              </div>
              <div className={`font-bold text-amber-100 whitespace-nowrap ${compact ? 'text-[9px]' : 'text-[10.5px]'}`}>
                {compact ? `${dayOfWeek.slice(0, 3)}, ${shortDateLabel}` : dateLabel}
              </div>
            </div>
          </div>
        );

      case 'MINIMAL_COMPACT':
      default:
        return (
          <div
            className={`inline-flex items-center gap-2 rounded-lg bg-white text-slate-900 border border-slate-300 shadow-2xs ${
              compact ? 'px-2.5 py-1' : 'px-3 py-1.5'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-[#D90429] shrink-0" />
            <span className={`font-bold text-slate-700 whitespace-nowrap ${compact ? 'text-[10px]' : 'text-xs'}`}>
              {compact ? shortDateLabel : dateLabel}
            </span>
            <span className="text-slate-300">|</span>
            <Clock className="w-3.5 h-3.5 text-[#0018A8] shrink-0" />
            <span className={`font-mono font-black text-[#0B1D51] whitespace-nowrap ${compact ? 'text-[10.5px]' : 'text-xs'}`}>
              {hh}:{mm}
              {showSeconds && `:${ss}`}
              {!use24Hour && ` ${ampm}`}
            </span>
          </div>
        );
    }
  };

  return (
    <div ref={containerRef} className="relative inline-flex items-center gap-1">
      <button
        type="button"
        onClick={handleToggleCalendar}
        title={lang === 'hi' ? 'मासिक कैलेंडर खोलने के लिए क्लिक करें' : 'Click to open Live Monthly Calendar'}
        className="cursor-pointer transition-transform hover:scale-[1.01] focus:outline-none"
      >
        {renderWatchBody()}
      </button>

      {allowQuickCycle && (
        <button
          type="button"
          onClick={handleCycleClick}
          title={lang === 'hi' ? 'घड़ी की स्टाइल बदलें (Change Watch Style)' : 'Switch Watch Style'}
          className="p-1 rounded-lg bg-amber-400/90 hover:bg-amber-300 text-slate-950 border border-amber-500/60 shadow-2xs cursor-pointer"
        >
          <Sparkles className="w-3 h-3" />
        </button>
      )}

      {/* Interactive Live Monthly Calendar Popover (Auto-Aligns Within Viewport) */}
      {calendarOpen && (
        <div
          className={`absolute z-50 w-72 rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-2 border-[#0B1D51] dark:border-amber-400/70 shadow-2xl overflow-hidden ${
            popoverAlign.openUp ? 'bottom-full mb-2' : 'top-full mt-2'
          } ${popoverAlign.alignLeft ? 'left-0' : 'right-0'}`}
        >
          <div className="bg-gradient-to-r from-[#0B1D51] via-[#132C7A] to-[#D90429] text-white px-3.5 py-2.5 flex items-center justify-between">
            <div>
              <div className="text-xs font-black text-amber-300">
                {lang === 'hi' ? HI_MONTHS[calMonth] : EN_MONTHS[calMonth]} {calYear}
              </div>
              <div className="text-[10px] text-amber-100 font-mono">
                {dateLabel} • {hh}:{mm}:{ss} {!use24Hour ? ampm : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCalendarOpen(false)}
              className="p-1 rounded-md hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 space-y-2">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalMonth(now.getMonth());
                  setCalYear(now.getFullYear());
                }}
                className="px-2.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 text-[11px] font-black cursor-pointer"
              >
                {lang === 'hi' ? 'आज (Today)' : 'Today'}
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-black text-slate-500 dark:text-slate-400">
              {(lang === 'hi' ? HI_SHORT_DAYS : EN_SHORT_DAYS).map((d, i) => (
                <div key={d} className={i === 0 ? 'text-red-600 dark:text-rose-400' : ''}>
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {monthCells.map((day, idx) => {
                if (day === null) {
                  return <div key={`empty-${idx}`} className="h-7" />;
                }
                const isToday =
                  day === now.getDate() &&
                  calMonth === now.getMonth() &&
                  calYear === now.getFullYear();
                const isSunday = idx % 7 === 0;
                return (
                  <div
                    key={day}
                    className={`h-7 flex items-center justify-center rounded-lg font-bold ${
                      isToday
                        ? 'bg-[#D90429] text-white font-black ring-2 ring-amber-400 shadow-xs'
                        : isSunday
                        ? 'text-red-600 dark:text-rose-400 bg-rose-50/70 dark:bg-rose-950/40'
                        : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {day}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Floating Draggable / Movable Live Calendar Watch (Shown Across ALL Logins)
// ============================================================================
const FLOATING_WATCH_STORAGE_KEY = 'mmps_floating_watch_pos_v1';
const LOCAL_WATCH_STYLE_KEY = 'mmps_local_watch_style_v1';

interface SavedFloatingWatchState {
  x: number;
  y: number;
  locked: boolean;
  minimized: boolean;
}

export interface FloatingDraggableLiveWatchProps {
  styleId: LiveWatchStyleId;
  lang: 'en' | 'hi';
  use24Hour?: boolean;
  showSeconds?: boolean;
  onPersistSchoolStyle?: (nextStyle: LiveWatchStyleId) => void;
}

export const FloatingDraggableLiveWatch: React.FC<FloatingDraggableLiveWatchProps> = ({
  styleId,
  lang,
  use24Hour = false,
  showSeconds = true,
  onPersistSchoolStyle,
}) => {
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const dragMetaRef = useRef<{
    active: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const getDefaultPos = useCallback((): { x: number; y: number } => {
    if (typeof window === 'undefined') return { x: 24, y: 80 };
    const w = Math.min(285, window.innerWidth - 20);
    return {
      x: Math.max(12, window.innerWidth - w - 18),
      y: Math.max(12, window.innerHeight - 66),
    };
  }, []);

  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 24, y: 80 };
    try {
      const raw = window.localStorage.getItem(FLOATING_WATCH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedFloatingWatchState>;
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return {
            x: Math.max(8, Math.min(parsed.x, window.innerWidth - 110)),
            y: Math.max(8, Math.min(parsed.y, window.innerHeight - 54)),
          };
        }
      }
    } catch {
      // Ignore storage error
    }
    return getDefaultPos();
  });

  const [locked, setLocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const raw = window.localStorage.getItem(FLOATING_WATCH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedFloatingWatchState>;
        return Boolean(parsed.locked);
      }
    } catch {
      // Ignore
    }
    return false;
  });

  const [minimized, setMinimized] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const raw = window.localStorage.getItem(FLOATING_WATCH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedFloatingWatchState>;
        return Boolean(parsed.minimized);
      }
    } catch {
      // Ignore
    }
    return false;
  });

  const [isDragging, setIsDragging] = useState(false);
  const [userLocalStyle, setUserLocalStyle] = useState<LiveWatchStyleId | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = window.localStorage.getItem(LOCAL_WATCH_STYLE_KEY) as LiveWatchStyleId | null;
      if (saved && LIVE_WATCH_STYLE_OPTIONS.some((o) => o.id === saved)) return saved;
    } catch {
      // Ignore
    }
    return null;
  });

  const effectiveStyleId: LiveWatchStyleId = userLocalStyle || styleId || 'LED_DIGITAL';

  const clampToViewport = useCallback((nextX: number, nextY: number) => {
    if (typeof window === 'undefined') return { x: nextX, y: nextY };
    const rect = widgetRef.current?.getBoundingClientRect();
    const width = rect?.width || 250;
    const height = rect?.height || 50;
    const maxX = Math.max(8, window.innerWidth - width - 8);
    const maxY = Math.max(8, window.innerHeight - height - 8);
    return {
      x: Math.max(8, Math.min(nextX, maxX)),
      y: Math.max(8, Math.min(nextY, maxY)),
    };
  }, []);

  // Persist position/lock/minimized state
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const payload: SavedFloatingWatchState = { x: pos.x, y: pos.y, locked, minimized };
      window.localStorage.setItem(FLOATING_WATCH_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore
    }
  }, [pos, locked, minimized]);

  // Keep inside viewport on screen resize or mobile rotation
  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampToViewport(prev.x, prev.y));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampToViewport]);

  const handleDragPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (locked) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragMetaRef.current = {
      active: true,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleDragPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || !meta.active || meta.pointerId !== e.pointerId) return;
    const dx = e.clientX - meta.startClientX;
    const dy = e.clientY - meta.startClientY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      meta.moved = true;
    }
    const clamped = clampToViewport(meta.originX + dx, meta.originY + dy);
    setPos(clamped);
  };

  const handleDragPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    dragMetaRef.current = null;
    setIsDragging(false);
  };

  const handleResetPos = () => {
    const def = getDefaultPos();
    setPos(clampToViewport(def.x, def.y));
  };

  const handleCycleWatchStyle = (nextStyle: LiveWatchStyleId) => {
    setUserLocalStyle(nextStyle);
    try {
      window.localStorage.setItem(LOCAL_WATCH_STYLE_KEY, nextStyle);
    } catch {
      // Ignore
    }
    if (onPersistSchoolStyle) {
      onPersistSchoolStyle(nextStyle);
    }
  };

  return (
    <div
      ref={widgetRef}
      style={{
        transform: `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)`,
      }}
      className={`fixed top-0 left-0 z-40 no-print select-none ${
        isDragging ? 'opacity-95 shadow-2xl scale-[1.02]' : 'shadow-lg'
      } rounded-2xl bg-white/92 dark:bg-slate-900/92 backdrop-blur-md border border-amber-400/80 dark:border-amber-400/60 p-1 flex items-center gap-1 transition-shadow`}
    >
      {/* Dedicated Drag / Move Handle (Mouse & Touch) */}
      <button
        type="button"
        onPointerDown={handleDragPointerDown}
        onPointerMove={handleDragPointerMove}
        onPointerUp={handleDragPointerUp}
        onPointerCancel={handleDragPointerUp}
        title={
          locked
            ? lang === 'hi'
              ? 'घड़ी लॉक है — खिसकाने के लिए पहले अनलॉक करें'
              : 'Watch is locked — unlock to move'
            : lang === 'hi'
            ? 'पकड़कर स्क्रीन पर कहीं भी खाली जगह पर ले जाएँ (Drag to Move)'
            : 'Drag & Move Watch to any empty space on screen'
        }
        style={{ touchAction: 'none' }}
        className={`mmps-no-3d inline-flex items-center justify-center w-6 h-8 rounded-xl border transition-colors shrink-0 ${
          locked
            ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 cursor-not-allowed'
            : isDragging
            ? 'bg-amber-400 border-amber-500 text-slate-950 cursor-grabbing'
            : 'bg-amber-50 dark:bg-slate-800 border-amber-300/80 dark:border-slate-600 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-slate-700 cursor-grab'
        }`}
        aria-label={lang === 'hi' ? 'घड़ी खिसकाएँ' : 'Drag to move live watch'}
      >
        <Move className="w-3.5 h-3.5" />
      </button>

      {minimized ? (
        <button
          type="button"
          onClick={() => setMinimized(false)}
          title={lang === 'hi' ? 'लाइव कैलेंडर घड़ी खोलें' : 'Expand Live Calendar Watch'}
          className="mmps-no-3d inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0B1D51] text-amber-300 text-[11px] font-black cursor-pointer"
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{lang === 'hi' ? 'घड़ी' : 'Watch'}</span>
          <Maximize2 className="w-3 h-3 text-white/80" />
        </button>
      ) : (
        <>
          <LiveCalendarWatch
            styleId={effectiveStyleId}
            lang={lang}
            use24Hour={use24Hour}
            showSeconds={showSeconds}
            compact
            allowQuickCycle
            onCycleStyle={handleCycleWatchStyle}
          />

          <div className="flex flex-col gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setLocked((prev) => !prev)}
              title={
                locked
                  ? lang === 'hi'
                    ? 'अनलॉक करें (घड़ी मूव करने के लिए)'
                    : 'Unlock Watch Position'
                  : lang === 'hi'
                  ? 'इस जगह पर लॉक / पिन करें'
                  : 'Lock / Pin Watch Here'
              }
              className={`mmps-no-3d p-1 rounded-md border text-[10px] cursor-pointer transition-colors ${
                locked
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
            </button>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={handleResetPos}
                title={lang === 'hi' ? 'डिफ़ॉल्ट स्थान पर वापस लाएँ' : 'Reset Position'}
                className="mmps-no-3d p-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
              </button>
              <button
                type="button"
                onClick={() => setMinimized(true)}
                title={lang === 'hi' ? 'छोटा करें' : 'Minimize Watch'}
                className="mmps-no-3d p-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Minimize2 className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

