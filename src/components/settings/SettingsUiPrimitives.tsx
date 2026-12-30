import React from 'react';
import { Check, Minus } from 'lucide-react';
import { ToggleColorTheme } from '../../types/erp';

export type AccentTone =
  | 'indigo'
  | 'sky'
  | 'rose'
  | 'emerald'
  | 'amber'
  | 'teal'
  | 'purple'
  | 'crimson'
  | 'navy';

export const ACCENT_TONE_STYLES: Record<
  AccentTone,
  {
    activeTab: string;
    activeTabShadow: string;
    softBg: string;
    softBorder: string;
    iconBg: string;
    iconText: string;
    toggleOn: string;
    toggleRing: string;
    badgeText: string;
    headerGradient: string;
  }
> = {
  indigo: {
    activeTab: 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white',
    activeTabShadow: 'shadow-md shadow-indigo-500/25',
    softBg: 'bg-indigo-50/70',
    softBorder: 'border-indigo-200',
    iconBg: 'bg-indigo-100',
    iconText: 'text-indigo-700',
    toggleOn: 'bg-gradient-to-r from-indigo-600 to-violet-600',
    toggleRing: 'focus-visible:ring-indigo-500',
    badgeText: 'text-indigo-700',
    headerGradient: 'from-indigo-700 via-violet-700 to-purple-700',
  },
  sky: {
    activeTab: 'bg-gradient-to-r from-sky-600 to-blue-600 text-white',
    activeTabShadow: 'shadow-md shadow-sky-500/25',
    softBg: 'bg-sky-50/70',
    softBorder: 'border-sky-200',
    iconBg: 'bg-sky-100',
    iconText: 'text-sky-700',
    toggleOn: 'bg-gradient-to-r from-sky-500 to-blue-600',
    toggleRing: 'focus-visible:ring-sky-500',
    badgeText: 'text-sky-700',
    headerGradient: 'from-sky-700 via-blue-700 to-indigo-800',
  },
  rose: {
    activeTab: 'bg-gradient-to-r from-pink-600 to-rose-600 text-white',
    activeTabShadow: 'shadow-md shadow-rose-500/25',
    softBg: 'bg-rose-50/70',
    softBorder: 'border-rose-200',
    iconBg: 'bg-rose-100',
    iconText: 'text-rose-700',
    toggleOn: 'bg-gradient-to-r from-pink-500 to-rose-600',
    toggleRing: 'focus-visible:ring-rose-500',
    badgeText: 'text-rose-700',
    headerGradient: 'from-pink-700 via-rose-600 to-red-700',
  },
  emerald: {
    activeTab: 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white',
    activeTabShadow: 'shadow-md shadow-emerald-500/25',
    softBg: 'bg-emerald-50/70',
    softBorder: 'border-emerald-200',
    iconBg: 'bg-emerald-100',
    iconText: 'text-emerald-700',
    toggleOn: 'bg-gradient-to-r from-emerald-500 to-teal-600',
    toggleRing: 'focus-visible:ring-emerald-500',
    badgeText: 'text-emerald-700',
    headerGradient: 'from-emerald-700 via-teal-700 to-cyan-800',
  },
  amber: {
    activeTab: 'bg-gradient-to-r from-amber-500 to-orange-600 text-white',
    activeTabShadow: 'shadow-md shadow-amber-500/25',
    softBg: 'bg-amber-50/70',
    softBorder: 'border-amber-200',
    iconBg: 'bg-amber-100',
    iconText: 'text-amber-800',
    toggleOn: 'bg-gradient-to-r from-amber-500 to-orange-600',
    toggleRing: 'focus-visible:ring-amber-500',
    badgeText: 'text-amber-800',
    headerGradient: 'from-amber-600 via-orange-600 to-red-600',
  },
  teal: {
    activeTab: 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white',
    activeTabShadow: 'shadow-md shadow-teal-500/25',
    softBg: 'bg-teal-50/70',
    softBorder: 'border-teal-200',
    iconBg: 'bg-teal-100',
    iconText: 'text-teal-700',
    toggleOn: 'bg-gradient-to-r from-teal-500 to-cyan-600',
    toggleRing: 'focus-visible:ring-teal-500',
    badgeText: 'text-teal-700',
    headerGradient: 'from-teal-700 via-cyan-700 to-sky-800',
  },
  purple: {
    activeTab: 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white',
    activeTabShadow: 'shadow-md shadow-purple-500/25',
    softBg: 'bg-purple-50/70',
    softBorder: 'border-purple-200',
    iconBg: 'bg-purple-100',
    iconText: 'text-purple-700',
    toggleOn: 'bg-gradient-to-r from-purple-600 to-fuchsia-600',
    toggleRing: 'focus-visible:ring-purple-500',
    badgeText: 'text-purple-700',
    headerGradient: 'from-purple-700 via-fuchsia-700 to-pink-700',
  },
  crimson: {
    activeTab: 'bg-gradient-to-r from-red-600 to-rose-700 text-white',
    activeTabShadow: 'shadow-md shadow-red-500/25',
    softBg: 'bg-red-50/70',
    softBorder: 'border-red-200',
    iconBg: 'bg-red-100',
    iconText: 'text-red-700',
    toggleOn: 'bg-gradient-to-r from-red-600 to-rose-600',
    toggleRing: 'focus-visible:ring-red-500',
    badgeText: 'text-red-700',
    headerGradient: 'from-red-700 via-rose-700 to-slate-900',
  },
  navy: {
    activeTab: 'bg-gradient-to-r from-slate-800 to-blue-800 text-white',
    activeTabShadow: 'shadow-md shadow-slate-700/25',
    softBg: 'bg-slate-50',
    softBorder: 'border-slate-200',
    iconBg: 'bg-slate-200/80',
    iconText: 'text-slate-800',
    toggleOn: 'bg-gradient-to-r from-slate-800 to-indigo-700',
    toggleRing: 'focus-visible:ring-slate-600',
    badgeText: 'text-slate-800',
    headerGradient: 'from-slate-900 via-blue-900 to-indigo-900',
  },
};

function resolveToggleTrackClass(tone: AccentTone, styleTheme: ToggleColorTheme): string {
  if (styleTheme === 'ROYAL_INDIGO') return 'bg-gradient-to-r from-indigo-600 to-blue-600';
  if (styleTheme === 'EMERALD_MINT') return 'bg-gradient-to-r from-emerald-500 to-teal-600';
  if (styleTheme === 'SUNSET_GOLD') return 'bg-gradient-to-r from-amber-500 to-rose-600';
  return ACCENT_TONE_STYLES[tone].toggleOn;
}

interface ColorToggleRowProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  title?: string;
  label?: string;
  description?: string;
  tone?: AccentTone;
  toggleStyle?: ToggleColorTheme;
  disabled?: boolean;
  lang?: 'hi' | 'en';
}

export const ColorToggleRow: React.FC<ColorToggleRowProps> = ({
  checked,
  onChange,
  title,
  label,
  description,
  tone = 'indigo',
  toggleStyle = 'VIBRANT_SPECTRUM',
  disabled = false,
  lang = 'hi',
}) => {
  const palette = ACCENT_TONE_STYLES[tone];
  const onTrack = resolveToggleTrackClass(tone, toggleStyle);
  const heading = title ?? label ?? '';

  return (
    <div
      className={`flex items-center justify-between gap-3 px-3 py-2 rounded-xl border transition-colors ${
        checked
          ? `${palette.softBg} ${palette.softBorder}`
          : 'bg-white border-slate-200 hover:border-slate-300'
      } ${disabled ? 'opacity-55 pointer-events-none' : ''}`}
    >
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-slate-900 leading-snug">{heading}</div>
        {description && (
          <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{description}</p>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span
          className={`text-[10px] font-extrabold tracking-wide uppercase select-none tabular-nums ${
            checked ? palette.badgeText : 'text-slate-400'
          }`}
        >
          {checked ? (lang === 'hi' ? 'चालू' : 'ON') : lang === 'hi' ? 'बंद' : 'OFF'}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${palette.toggleRing} ${
            checked ? `${onTrack} shadow-inner` : 'bg-slate-300'
          }`}
        >
          <span
            className={`flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm transform transition-transform duration-200 ${
              checked ? 'translate-x-5' : 'translate-x-0'
            }`}
          >
            {checked ? (
              <Check className={`w-3 h-3 stroke-[3] ${palette.badgeText}`} />
            ) : (
              <Minus className="w-2.5 h-2.5 text-slate-400 stroke-[2.5]" />
            )}
          </span>
        </button>
      </div>
    </div>
  );
};

interface SettingsSectionCardProps {
  title: string;
  subtitle?: string;
  tone?: AccentTone;
  icon?: React.ReactNode;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

export const SettingsSectionCard: React.FC<SettingsSectionCardProps> = ({
  title,
  subtitle,
  tone = 'indigo',
  icon,
  headerRight,
  children,
}) => {
  const palette = ACCENT_TONE_STYLES[tone];
  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 bg-slate-50/70">
        <div className="flex items-center gap-2.5 min-w-0">
          {icon && (
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${palette.iconBg} ${palette.iconText}`}
            >
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-slate-900 leading-tight">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{subtitle}</p>
            )}
          </div>
        </div>
        {headerRight && <div className="shrink-0">{headerRight}</div>}
      </div>
      <div className="p-4 space-y-3">{children}</div>
    </section>
  );
};
