import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bell,
  BookOpenText,
  Building2,
  Bus,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit2,
  FileText,
  Gauge,
  Globe,
  IndianRupee,
  Layers,
  LayoutGrid,
  Link2,
  LogOut,
  Megaphone,
  MessageCircle,
  Package,
  Palette,
  Printer,
  QrCode,
  Receipt,
  Scale,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ActiveTab } from '../types/erp';
import { dispatchModuleSubTab } from '../lib/erpNavigation';
import { isSubTabAllowedForRole } from '../lib/permissionsUtils';
import { websiteSoundEngine } from '../lib/websiteSoundEngine';
import {
  buildRoyalModuleHubConfig,
  RoyalColorTone,
  RoyalHubTile,
} from '../lib/royalModuleHubs';
import {
  DEFAULT_DOCUMENT_CREST_LOGO,
  DEFAULT_SCHOOL_CREST,
  resolveDocumentLogo,
  resolveMediaUri,
} from '../lib/mediaUtils';
import { resolveBrandSizing } from '../lib/brandSizingUtils';

const KPI_GRADIENTS: Record<string, string> = {
  teal: 'bg-gradient-to-b from-[#17969e] to-[#0e6b73]',
  crimson: 'bg-gradient-to-b from-[#d9365f] to-[#a81c40]',
  emerald: 'bg-gradient-to-b from-[#1ca460] to-[#117341]',
  amber: 'bg-gradient-to-b from-[#e0a224] to-[#b57a0d]',
  blue: 'bg-gradient-to-b from-[#2f66cc] to-[#1c4496]',
  purple: 'bg-gradient-to-b from-[#8b40c9] to-[#632499]',
};

const COL_HEADER_GRADIENTS: Record<'emerald' | 'blue' | 'teal', string> = {
  emerald: 'bg-gradient-to-r from-[#128a52] to-[#23a668]',
  blue: 'bg-gradient-to-r from-[#1f56b5] to-[#2c72d6]',
  teal: 'bg-gradient-to-r from-[#0f8574] to-[#1aa18e]',
};

const TILE_STYLES: Record<
  RoyalColorTone,
  { border: string; bg: string; iconBg: string; title: string; arrow: string }
> = {
  emerald: {
    border: 'border-[#118c54]',
    bg: 'bg-gradient-to-r from-[#f1fbf6] via-white to-[#def5ea]',
    iconBg: 'bg-[#118c54] text-white',
    title: 'text-[#0c663d]',
    arrow: 'bg-[#c9efd6] text-[#0c663d]',
  },
  crimson: {
    border: 'border-[#cc234d]',
    bg: 'bg-gradient-to-r from-[#fff3f6] via-white to-[#fadce5]',
    iconBg: 'bg-[#cc234d] text-white',
    title: 'text-[#9e1637]',
    arrow: 'bg-[#f4c0cf] text-[#9e1637]',
  },
  rose: {
    border: 'border-[#b92b27]',
    bg: 'bg-gradient-to-r from-[#fff5f5] via-white to-[#fae0e0]',
    iconBg: 'bg-[#b92b27] text-white',
    title: 'text-[#8c1d1a]',
    arrow: 'bg-[#f6cccc] text-[#8c1d1a]',
  },
  blue: {
    border: 'border-[#2157b8]',
    bg: 'bg-gradient-to-r from-[#f0f6ff] via-white to-[#dce8ff]',
    iconBg: 'bg-[#2157b8] text-white',
    title: 'text-[#18418c]',
    arrow: 'bg-[#d0e1ff] text-[#18418c]',
  },
  amber: {
    border: 'border-[#c98412]',
    bg: 'bg-gradient-to-r from-[#fffbf0] via-white to-[#faecc8]',
    iconBg: 'bg-[#c98412] text-white',
    title: 'text-[#8c5a06]',
    arrow: 'bg-[#f5dfa4] text-[#8c5a06]',
  },
  purple: {
    border: 'border-[#7c30b5]',
    bg: 'bg-gradient-to-r from-[#faf3ff] via-white to-[#ebd6fc]',
    iconBg: 'bg-[#7c30b5] text-white',
    title: 'text-[#5b1f8a]',
    arrow: 'bg-[#e3c4fa] text-[#5b1f8a]',
  },
  indigo: {
    border: 'border-[#3e42a8]',
    bg: 'bg-gradient-to-r from-[#f4f5ff] via-white to-[#dfe1fc]',
    iconBg: 'bg-[#3e42a8] text-white',
    title: 'text-[#2b2e7d]',
    arrow: 'bg-[#d4d6fa] text-[#2b2e7d]',
  },
  teal: {
    border: 'border-[#0f8699]',
    bg: 'bg-gradient-to-r from-[#f0fbfd] via-white to-[#d6f2f7]',
    iconBg: 'bg-[#0f8699] text-white',
    title: 'text-[#0b5e6c]',
    arrow: 'bg-[#c5ecf3] text-[#0b5e6c]',
  },
  slate: {
    border: 'border-[#334e68]',
    bg: 'bg-gradient-to-r from-[#f4f7fa] via-white to-[#dde6ef]',
    iconBg: 'bg-[#334e68] text-white',
    title: 'text-[#1f3447]',
    arrow: 'bg-[#cbd8e6] text-[#1f3447]',
  },
  maroon: {
    border: 'border-[#8f2424]',
    bg: 'bg-gradient-to-r from-[#fff5f5] via-white to-[#f5d7d7]',
    iconBg: 'bg-[#8f2424] text-white',
    title: 'text-[#6e1717]',
    arrow: 'bg-[#ecc3c3] text-[#6e1717]',
  },
};

function renderTileIcon(key: RoyalHubTile['iconKey']) {
  const cls = 'w-4 h-4';
  switch (key) {
    case 'users': return <Users className={cls} />;
    case 'edit': return <Edit2 className={cls} />;
    case 'link': return <Link2 className={cls} />;
    case 'globe': return <Globe className={cls} />;
    case 'message': return <MessageCircle className={cls} />;
    case 'award': return <Award className={cls} />;
    case 'trending': return <TrendingUp className={cls} />;
    case 'check': return <CheckCircle2 className={cls} />;
    case 'calendar': return <Calendar className={cls} />;
    case 'qr': return <QrCode className={cls} />;
    case 'wallet': return <Wallet className={cls} />;
    case 'receipt': return <Receipt className={cls} />;
    case 'rupee': return <IndianRupee className={cls} />;
    case 'layers': return <Layers className={cls} />;
    case 'book': return <BookOpenText className={cls} />;
    case 'file': return <FileText className={cls} />;
    case 'scale': return <Scale className={cls} />;
    case 'printer': return <Printer className={cls} />;
    case 'bus': return <Bus className={cls} />;
    case 'bell': return <Bell className={cls} />;
    case 'megaphone': return <Megaphone className={cls} />;
    case 'shield': return <ShieldCheck className={cls} />;
    case 'settings': return <Settings className={cls} />;
    case 'palette': return <Palette className={cls} />;
    case 'sparkles': return <Sparkles className={cls} />;
    case 'share': return <Share2 className={cls} />;
    case 'building': return <Building2 className={cls} />;
    case 'package': return <Package className={cls} />;
    case 'clock': return <Clock className={cls} />;
    case 'logout': return <LogOut className={cls} />;
    default: return <LayoutGrid className={cls} />;
  }
}

interface RoyalModuleLauncherProps {
  moduleId: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  children: React.ReactNode;
}

export const RoyalModuleLauncher: React.FC<RoyalModuleLauncherProps> = ({
  moduleId,
  onNavigate,
  children,
}) => {
  const {
    lang,
    setLang,
    activeSession,
    userRole,
    coreDirectory,
    studentsData,
    financeData,
    academicOps,
    accessControl,
    schoolsRegistry,
    mediaCache,
  } = useErp();

  const roundLogoSrc =
    resolveDocumentLogo(coreDirectory.settings, mediaCache) || DEFAULT_DOCUMENT_CREST_LOGO;
  const brandNameBannerSrc =
    resolveMediaUri(coreDirectory.settings.logoPath, mediaCache, DEFAULT_SCHOOL_CREST) ||
    DEFAULT_SCHOOL_CREST;
  const brandSizing = resolveBrandSizing(coreDirectory.settings);

  // Track the currently active sub-tab so the multi-color glossy sub-menu ribbon highlights it accurately
  const [activeSubTab, setActiveSubTab] = useState<string>(() => {
    try {
      const raw = sessionStorage.getItem('mmps_pending_subtab');
      if (raw) {
        const parsed = JSON.parse(raw) as { tab?: string; subTab?: string };
        if (parsed.tab === moduleId && parsed.subTab) {
          return parsed.subTab;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return '';
  });

  // If sidebar already queued a specific subTab for this module, jump directly into workspace!
  const [viewMode, setViewMode] = useState<'hub' | 'workspace'>(() => {
    try {
      const raw = sessionStorage.getItem('mmps_pending_subtab');
      if (raw) {
        const parsed = JSON.parse(raw) as { tab?: string; subTab?: string };
        if (parsed.tab === moduleId && parsed.subTab) {
          return 'workspace';
        }
      }
    } catch {
      // Ignore storage errors
    }
    return 'hub';
  });

  const [menuSearch, setMenuSearch] = useState('');
  const searchRef = useRef<HTMLInputElement | null>(null);

  // Listen for both outbound sub-tab selection and inbound active sub-tab reports from inner modules
  useEffect(() => {
    const onSubSelect = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (custom.detail?.tab === moduleId && custom.detail?.subTab) {
        setActiveSubTab(custom.detail.subTab);
        setViewMode('workspace');
      }
    };
    const onSubChanged = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (custom.detail?.tab === moduleId && custom.detail?.subTab) {
        setActiveSubTab(custom.detail.subTab);
      }
    };
    window.addEventListener('erp:select-subtab', onSubSelect);
    window.addEventListener('erp:subtab-changed', onSubChanged);
    return () => {
      window.removeEventListener('erp:select-subtab', onSubSelect);
      window.removeEventListener('erp:subtab-changed', onSubChanged);
    };
  }, [moduleId]);

  // "/" keyboard shortcut to search tiles on the Hub
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (viewMode !== 'hub') return;
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (e.key === '/' && !isInput) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode]);

  const hubConfig = useMemo(
    () =>
      buildRoyalModuleHubConfig({
        moduleId,
        lang,
        activeSession,
        coreDirectory,
        studentsData,
        financeData,
        academicOps,
        accessControl,
        schoolsCount: schoolsRegistry?.length || 1,
      }),
    [
      moduleId,
      lang,
      activeSession,
      coreDirectory,
      studentsData,
      financeData,
      academicOps,
      accessControl,
      schoolsRegistry?.length,
    ]
  );

  const schoolName = coreDirectory.settings.schoolName || 'Madani Memorial Public School';
  const formattedTodayPill = useMemo(() => {
    const d = new Date();
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }, []);

  const playClick = () => {
    try {
      websiteSoundEngine.playClick('primary');
    } catch {
      // Ignore audio errors
    }
  };

  const openAction = (targetModule?: ActiveTab, targetSubTab?: string, isExit?: boolean) => {
    playClick();
    if (isExit) {
      onNavigate('dashboard');
      return;
    }
    if (targetModule && targetModule !== moduleId) {
      if (targetSubTab) {
        dispatchModuleSubTab(targetModule, targetSubTab);
      }
      onNavigate(targetModule);
      return;
    }
    setViewMode('workspace');
    if (targetSubTab && targetSubTab !== 'main') {
      setActiveSubTab(targetSubTab);
      // Dispatch immediately + on next frame so newly mounted module receives it reliably
      dispatchModuleSubTab(moduleId, targetSubTab);
      window.setTimeout(() => {
        dispatchModuleSubTab(moduleId, targetSubTab);
      }, 40);
    }
  };

  const filterTiles = (tiles: RoyalHubTile[]) => {
    const q = menuSearch.trim().toLowerCase();
    return tiles.filter((tile) => {
      // Respect role sub-tab permissions if targeting a sub-tab of this module
      if (
        !tile.isExitToDashboard &&
        !tile.targetModule &&
        tile.targetSubTab &&
        tile.targetSubTab !== 'main' &&
        !isSubTabAllowedForRole(userRole, accessControl.permissions, moduleId, tile.targetSubTab)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        tile.titleHi.toLowerCase().includes(q) ||
        tile.titleEn.toLowerCase().includes(q) ||
        tile.subtitle.toLowerCase().includes(q) ||
        tile.keywords.toLowerCase().includes(q)
      );
    });
  };

  const maxBarVal = useMemo(() => {
    return Math.max(
      1,
      ...hubConfig.quickGlance.bars.map((b) => Math.max(b.primary || 0, b.secondary || 0))
    );
  }, [hubConfig.quickGlance.bars]);

  // =========================================================================
  // WORKSPACE MODE: Full Cashbook Heritage Layout + 6 Stitched KPIs + Multi-Color 3D Glossy Sub-Menu Ribbon
  // =========================================================================
  if (viewMode === 'workspace') {
    const seenSubKeys = new Set<string>();
    const quickSubTiles = hubConfig.columns
      .flatMap((c) => c.tiles)
      .filter((t) => {
        if (t.isExitToDashboard) return false;
        if (!t.targetModule && t.targetSubTab && t.targetSubTab !== 'main') {
          if (!isSubTabAllowedForRole(userRole, accessControl.permissions, moduleId, t.targetSubTab)) {
            return false;
          }
          const key = `local:${t.targetSubTab}`;
          if (seenSubKeys.has(key)) return false;
          seenSubKeys.add(key);
          return true;
        }
        if (t.targetModule && t.targetModule !== moduleId) {
          const key = `ext:${t.targetModule}:${t.targetSubTab || ''}`;
          if (seenSubKeys.has(key)) return false;
          seenSubKeys.add(key);
          return true;
        }
        return false;
      });

    const activeTileMeta = quickSubTiles.find(
      (t) => !t.targetModule && t.targetSubTab && t.targetSubTab === activeSubTab
    );

    const GLOSSY_MIX_PALETTES = [
      'from-[#34d399] via-[#10b981] to-[#047857] text-white border-[#a7f3d0]/85',
      'from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] text-white border-[#bae6fd]/85',
      'from-[#fde047] via-[#f59e0b] to-[#b45309] text-[#3b1506] border-[#fef08a]',
      'from-[#fb7185] via-[#e11d48] to-[#9f1239] text-white border-[#fecdd3]/85',
      'from-[#c084fc] via-[#9333ea] to-[#581c87] text-white border-[#e9d5ff]/85',
      'from-[#2dd4bf] via-[#0d9488] to-[#115e59] text-white border-[#99f6e4]/85',
      'from-[#fb923c] via-[#ea580c] to-[#9a3412] text-white border-[#fed7aa]/85',
      'from-[#818cf8] via-[#4f46e5] to-[#312e81] text-white border-[#c7d2fe]/85',
      'from-[#f472b6] via-[#db2777] to-[#831843] text-white border-[#fbcfe8]/85',
      'from-[#ef4444] via-[#991b1b] to-[#5e1410] text-amber-50 border-[#f5c46b]/85',
    ];

    return (
      <div className="mmps-cashbook-canvas mmps-royal-module-workspace rounded-2xl border border-[#e7d4b3] p-2.5 sm:p-4 space-y-3 relative overflow-hidden">
        {/* Subtle decorative royal sparkles matching Hub & Cashbook */}
        <div className="pointer-events-none select-none absolute inset-0 overflow-hidden opacity-15 no-print" aria-hidden="true">
          <span className="mmps-coin-float absolute top-20 left-[12%] text-amber-600 font-black text-base">✦</span>
          <span className="mmps-coin-float absolute top-36 right-[18%] text-emerald-600 font-black text-base" style={{ animationDelay: '1.6s' }}>✦</span>
        </div>

        {/* 1. ROYAL HERITAGE HEADER BAR (Identical to Cashbook & Module Hub) */}
        <header className="mmps-cashbook-header relative z-10 rounded-xl px-3.5 py-2.5 border border-[#f5c46b]/55 shadow-md flex flex-wrap items-center justify-between gap-2.5 text-white no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                playClick();
                setViewMode('hub');
              }}
              className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-b from-[#ffe28a] via-[#f7c04a] to-[#d99116] text-[#4a1806] border border-[#fff2bf] text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#7a1e14]" />
              <span>{lang === 'hi' ? hubConfig.centerTitleHi : hubConfig.centerTitleEn}</span>
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-full bg-white p-0.5 border-2 border-amber-300 shadow-sm shrink-0 overflow-hidden">
                <img
                  src={roundLogoSrc}
                  alt="School Logo"
                  className="w-full h-full rounded-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="hidden md:flex bg-white rounded-lg px-2 py-0.5 border border-amber-300/90 shadow-xs shrink-0">
                <img
                  src={brandNameBannerSrc}
                  alt={schoolName}
                  style={{
                    width: `${brandSizing.headerBarWidthPx}px`,
                    height: `${brandSizing.headerBarHeightPx}px`,
                    objectFit: brandSizing.headerBarFitMode === 'STRETCH' ? 'fill' : 'contain',
                  }}
                  className="block max-w-[280px]"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="min-w-0">
                <h1 className="font-royal-en text-sm sm:text-base font-black tracking-wide text-amber-100 leading-tight truncate">
                  {hubConfig.headerTitleEn}
                </h1>
                <p className="text-[10.5px] font-semibold text-amber-100/90 truncate">
                  {activeTileMeta
                    ? `${lang === 'hi' ? activeTileMeta.titleHi : activeTileMeta.titleEn} · ${hubConfig.headerTitleHi}`
                    : hubConfig.headerTitleHi}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 border border-amber-300/35 text-[11px] font-bold text-amber-50 whitespace-nowrap">
              <Calendar className="w-3.5 h-3.5 text-amber-300" />
              <span>{lang === 'hi' ? `सत्र: ${activeSession}` : `Session: ${activeSession}`}</span>
            </span>

            <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 border border-amber-300/35 text-[11px] font-mono font-bold text-amber-50 whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-amber-300" />
              <span>{formattedTodayPill}</span>
            </span>

            <button
              type="button"
              onClick={() => {
                playClick();
                onNavigate('dashboard');
              }}
              className="mmps-btn-3d-sm mmps-no-3d px-3 py-1.5 rounded-full bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 text-white border border-emerald-200/80 text-[11px] font-black cursor-pointer whitespace-nowrap"
            >
              {lang === 'hi' ? 'मुख्य डैशबोर्ड' : 'Dashboard'}
            </button>

            <div className="inline-flex items-center rounded-full bg-black/35 p-0.5 border border-amber-200/45">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setLang('hi');
                }}
                className={`mmps-no-3d px-2.5 py-0.5 rounded-full text-[10px] font-black cursor-pointer ${
                  lang === 'hi' ? 'bg-amber-300 text-[#5e1410]' : 'text-amber-100'
                }`}
              >
                HI
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setLang('en');
                }}
                className={`mmps-no-3d px-2.5 py-0.5 rounded-full text-[10px] font-black cursor-pointer ${
                  lang === 'en' ? 'bg-amber-300 text-[#5e1410]' : 'text-amber-100'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </header>

        {/* 2. PERSISTENT 6 STITCHED-BORDER COLORFUL KPI CARDS (Exact Income & Expense Cashbook Continuity) */}
        <div className="relative z-10 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2 no-print">
          {hubConfig.kpis.map((kpi) => (
            <button
              key={kpi.id}
              type="button"
              onClick={() => openAction(kpi.targetModule, kpi.targetSubTab)}
              className={`mmps-stitched-kpi text-center px-2.5 py-2 text-white cursor-pointer ${KPI_GRADIENTS[kpi.tone]}`}
            >
              <div className="text-[10.5px] font-bold text-white/90 flex items-center justify-center gap-1 whitespace-nowrap truncate">
                <span>{kpi.prefixIcon}</span>
                <span className="truncate">{lang === 'hi' ? kpi.labelHi : kpi.labelEn}</span>
              </div>
              <div className="text-sm sm:text-base font-black font-mono tabular-nums tracking-tight mt-0.5 truncate">
                {kpi.value}
              </div>
            </button>
          ))}
        </div>

        {/* 3. MULTI-COLOR MIXED WEBSITE-STYLE 3D GLOSSY SUB-MENU TAB RIBBON */}
        {quickSubTiles.length > 0 && (
          <div className="relative z-10 bg-white/95 border-2 border-[#dfc79c] rounded-2xl p-2.5 sm:p-3 shadow-sm space-y-2 no-print">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[#efe0c2]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#c98412] shrink-0" />
                <span className="text-xs sm:text-sm font-black text-[#7a1e14] truncate">
                  {activeTileMeta
                    ? lang === 'hi'
                      ? `${hubConfig.centerTitleHi} ▸ ${activeTileMeta.titleHi}`
                      : `${hubConfig.centerTitleEn} ▸ ${activeTileMeta.titleEn}`
                    : lang === 'hi'
                    ? `${hubConfig.centerTitleHi} — सभी उप-मेन्यू टैब`
                    : `${hubConfig.centerTitleEn} — Sub-Menu Tabs`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setViewMode('hub');
                }}
                className="mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-b from-[#9b2615] via-[#7a1e14] to-[#5e1410] text-amber-100 border border-[#f5c46b]/80 text-[10.5px] font-extrabold cursor-pointer whitespace-nowrap"
              >
                <LayoutGrid className="w-3 h-3 text-amber-300" />
                <span>{lang === 'hi' ? '4-कॉलम हब देखें' : 'View 4-Col Hub'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {quickSubTiles.map((tile, idx) => {
                const palette = GLOSSY_MIX_PALETTES[idx % GLOSSY_MIX_PALETTES.length];
                const isCurrentSub =
                  !tile.targetModule &&
                  Boolean(tile.targetSubTab) &&
                  activeSubTab === tile.targetSubTab;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => openAction(tile.targetModule, tile.targetSubTab)}
                    className={`mmps-btn-3d-sm mmps-no-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-b border text-[11px] font-black cursor-pointer whitespace-nowrap transition-all ${palette} ${
                      isCurrentSub
                        ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#fdf7e9] scale-[1.03] brightness-110'
                        : 'opacity-92 hover:opacity-100'
                    }`}
                  >
                    <span className="w-4 h-4 flex items-center justify-center shrink-0">
                      {renderTileIcon(tile.iconKey)}
                    </span>
                    <span>{lang === 'hi' ? tile.titleHi : tile.titleEn}</span>
                    {isCurrentSub && (
                      <span
                        className="w-2 h-2 rounded-full bg-amber-200 ring-2 ring-white/80 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. ROYAL HERITAGE FRAMED SUB-MODULE WORKSPACE STAGE */}
        <div className="relative z-10 mmps-module-inner-stage bg-white/90 border-2 border-[#e2caa0] rounded-2xl p-2.5 sm:p-4 shadow-sm">
          {children}
        </div>
      </div>
    );
  }

  // =========================================================================
  // HUB MODE: Royal Heritage 4-Column Dashboard (Exact Cashbook Style)
  // =========================================================================
  const qg = hubConfig.quickGlance;

  return (
    <div className="mmps-cashbook-canvas rounded-2xl border border-[#e7d4b3] p-3 sm:p-4 space-y-3.5 relative overflow-hidden">
      {/* Subtle decorative floating coins / sparkles */}
      <div className="pointer-events-none select-none absolute inset-0 overflow-hidden opacity-20" aria-hidden="true">
        <span className="mmps-coin-float absolute top-24 left-[18%] text-amber-600 font-black text-lg">✦</span>
        <span
          className="mmps-coin-float absolute top-44 right-[26%] text-emerald-600 font-black text-base"
          style={{ animationDelay: '1.8s' }}
        >
          ✦
        </span>
        <span
          className="mmps-coin-float absolute bottom-20 left-[44%] text-amber-700 font-black text-xl"
          style={{ animationDelay: '3.2s' }}
        >
          ✦
        </span>
      </div>

      {/* ROYAL HEADER BAR */}
      <header className="mmps-cashbook-header relative z-10 rounded-xl px-3.5 py-2.5 border border-[#f5c46b]/45 shadow-md flex flex-wrap items-center justify-between gap-2.5 text-white">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              playClick();
              onNavigate('dashboard');
            }}
            className="mmps-btn-3d-sm inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 border border-yellow-200 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'डैशबोर्ड' : 'Dashboard'}</span>
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-white p-0.5 border-2 border-amber-300 shadow-sm shrink-0 overflow-hidden">
              <img
                src={roundLogoSrc}
                alt="School Logo"
                className="w-full h-full rounded-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="hidden md:flex bg-white rounded-lg px-2 py-0.5 border border-amber-300/90 shadow-xs shrink-0">
              <img
                src={brandNameBannerSrc}
                alt={schoolName}
                style={{
                  width: `${brandSizing.headerBarWidthPx}px`,
                  height: `${brandSizing.headerBarHeightPx}px`,
                  objectFit: brandSizing.headerBarFitMode === 'STRETCH' ? 'fill' : 'contain',
                }}
                className="block max-w-[280px]"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-royal-en text-base sm:text-lg font-black tracking-wide text-amber-100 leading-tight truncate">
                {hubConfig.headerTitleEn}
              </h1>
              <p className="text-[11px] font-semibold text-amber-100/90 truncate">
                {hubConfig.headerTitleHi}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="hidden xl:inline-flex items-center px-3 py-1 rounded-full bg-[#6d1b10]/75 border border-amber-300/35 text-[11px] font-bold text-amber-100 whitespace-nowrap">
            {lang === 'hi' ? 'नमस्कार जी · स्वागत' : 'Welcome · ERP'}
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 border border-amber-300/35 text-[11px] font-bold text-amber-50 whitespace-nowrap">
            <Calendar className="w-3.5 h-3.5 text-amber-300" />
            <span>{lang === 'hi' ? `सत्र: ${activeSession}` : `Session: ${activeSession}`}</span>
          </span>

          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 border border-amber-300/35 text-[11px] font-mono font-bold text-amber-50 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 text-amber-300" />
            <span>{formattedTodayPill}</span>
          </span>

          <div className="inline-flex items-center rounded-full bg-black/35 p-0.5 border border-amber-200/40 shrink-0">
            <button
              type="button"
              onClick={() => {
                playClick();
                setLang('hi');
              }}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-black cursor-pointer transition-colors ${
                lang === 'hi' ? 'bg-amber-300 text-[#5e1410]' : 'text-amber-100 hover:text-white'
              }`}
            >
              HI
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                setLang('en');
              }}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-black cursor-pointer transition-colors ${
                lang === 'en' ? 'bg-amber-300 text-[#5e1410]' : 'text-amber-100 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      {/* 6 STITCHED-BORDER COLORFUL KPI CARDS */}
      <div className="relative z-10 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {hubConfig.kpis.map((kpi) => (
          <button
            key={kpi.id}
            type="button"
            onClick={() => openAction(kpi.targetModule, kpi.targetSubTab)}
            className={`mmps-stitched-kpi text-center px-3 py-3 text-white cursor-pointer ${KPI_GRADIENTS[kpi.tone]}`}
          >
            <div className="text-[11px] font-bold text-white/90 flex items-center justify-center gap-1 whitespace-nowrap truncate">
              <span>{kpi.prefixIcon}</span>
              <span className="truncate">{lang === 'hi' ? kpi.labelHi : kpi.labelEn}</span>
            </div>
            <div className="text-base sm:text-lg font-black font-mono tabular-nums tracking-tight mt-0.5 truncate">
              {kpi.value}
            </div>
          </button>
        ))}
      </div>

      {/* SECTION TITLE + KEYBOARD SHORTCUT SEARCH BAR */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 flex-1">
          <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#c98412] shrink-0" />
          <h2 className="text-base sm:text-lg font-black text-[#7a1e14] whitespace-nowrap">
            {lang === 'hi' ? hubConfig.centerTitleHi : hubConfig.centerTitleEn}
          </h2>
          <div className="h-[2px] flex-1 bg-gradient-to-r from-[#d69f3a]/70 via-[#e8c67d]/50 to-transparent rounded-full" />
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#9b6a24] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            ref={searchRef}
            type="text"
            value={menuSearch}
            onChange={(e) => setMenuSearch(e.target.value)}
            placeholder={
              lang === 'hi'
                ? 'नाम से मेन्यू खोजें... ( / दबाएँ )'
                : 'Search module menu... ( press / )'
            }
            className="w-full h-9 pl-9 pr-8 rounded-full bg-white/95 border border-[#dbb56b] text-xs font-semibold text-slate-800 placeholder:text-[#9c7b46] focus:outline-none focus:ring-2 focus:ring-amber-400 shadow-sm"
          />
          {menuSearch && (
            <button
              type="button"
              onClick={() => setMenuSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 4-COLUMN ROYAL HUB GRID */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
        {hubConfig.columns.map((col) => {
          const visibleTiles = filterTiles(col.tiles);
          return (
            <section
              key={col.id}
              className="bg-white/95 rounded-2xl border border-[#d6c29d] shadow-sm overflow-hidden"
            >
              <div
                className={`${COL_HEADER_GRADIENTS[col.headerTone]} text-white px-3.5 py-2.5 flex items-center gap-2 border-b-2 border-[#e0b868]`}
              >
                <Sparkles className="w-4 h-4 text-amber-200 shrink-0" />
                <h3 className="text-xs sm:text-sm font-extrabold tracking-wide truncate">
                  {lang === 'hi' ? col.titleHi : col.titleEn}
                </h3>
              </div>
              <div className="p-2.5 space-y-2.5">
                {visibleTiles.map((tile) => {
                  const st = TILE_STYLES[tile.tone];
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() =>
                        openAction(tile.targetModule, tile.targetSubTab, tile.isExitToDashboard)
                      }
                      className={`mmps-cashbook-tile w-full text-left rounded-xl border-2 ${st.border} ${st.bg} px-3 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl ${st.iconBg} flex items-center justify-center shadow-sm shrink-0`}
                        >
                          {renderTileIcon(tile.iconKey)}
                        </span>
                        <div className="min-w-0">
                          <div className={`text-[13px] font-extrabold leading-tight truncate ${st.title}`}>
                            {lang === 'hi' ? tile.titleHi : tile.titleEn}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-600 truncate mt-0.5">
                            {tile.subtitle}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full ${st.arrow} flex items-center justify-center shrink-0`}
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
                {visibleTiles.length === 0 && (
                  <p className="text-center text-xs text-slate-400 py-4">No matching menu</p>
                )}
              </div>
            </section>
          );
        })}

        {/* COLUMN 4: त्वरित झलक (QUICK GLANCE) */}
        <section className="bg-white/95 rounded-2xl border border-[#d6c29d] shadow-sm overflow-hidden flex flex-col">
          <div className="bg-gradient-to-r from-[#78171c] to-[#9e262c] text-white px-3.5 py-2.5 flex items-center gap-2 border-b-2 border-[#e0b868]">
            <Gauge className="w-4 h-4 text-amber-200 shrink-0" />
            <h3 className="text-xs sm:text-sm font-extrabold tracking-wide">
              {lang === 'hi' ? 'त्वरित झलक' : 'Quick Glance'}
            </h3>
          </div>

          <div className="p-3 space-y-3">
            {/* Mini Bar Chart */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1 text-emerald-800">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#169156]" />
                    {lang === 'hi' ? qg.legendPrimaryHi : qg.legendPrimaryEn}
                  </span>
                  {qg.legendSecondaryHi && (
                    <span className="inline-flex items-center gap-1 text-rose-900">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#9e262c]" />
                      {lang === 'hi' ? qg.legendSecondaryHi : qg.legendSecondaryEn}
                    </span>
                  )}
                </div>
                <span className="text-slate-500">
                  {lang === 'hi' ? qg.chartCaptionHi : qg.chartCaptionEn}
                </span>
              </div>

              <div className="bg-[#fffdf8] border border-[#eadbc0] rounded-xl p-2.5">
                <div className="h-28 flex items-end justify-between gap-1.5 pt-4">
                  {qg.bars.map((b) => {
                    const pH = b.primary > 0 ? Math.max(12, Math.round((b.primary / maxBarVal) * 100)) : 4;
                    const sH =
                      b.secondary !== undefined && b.secondary > 0
                        ? Math.max(12, Math.round((b.secondary / maxBarVal) * 100))
                        : 0;
                    return (
                      <div key={b.label} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                        <div className="w-full h-20 flex items-end justify-center gap-1 relative">
                          <div
                            title={`${b.label}: ${b.valueLabel || b.primary}`}
                            className="w-3 sm:w-3.5 rounded-t bg-[#169156] relative"
                            style={{ height: `${pH}%` }}
                          >
                            {b.valueLabel && (
                              <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[9px] font-mono font-extrabold text-emerald-800 whitespace-nowrap">
                                {b.valueLabel}
                              </span>
                            )}
                          </div>
                          {b.secondary !== undefined && (
                            <div
                              title={`${b.label}: ${b.secondary}`}
                              className="w-2.5 sm:w-3 rounded-t bg-[#9e262c]"
                              style={{ height: `${Math.max(4, sH)}%` }}
                            />
                          )}
                        </div>
                        <span className="text-[10px] font-bold text-slate-600 truncate max-w-full">
                          {b.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Recent Activity List */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#9b2615]" />
                  <span>{lang === 'hi' ? qg.recentTitleHi : qg.recentTitleEn}</span>
                </div>
                <button
                  type="button"
                  onClick={() => openAction(undefined, qg.viewAllSubTab)}
                  className="text-[11px] font-extrabold text-blue-700 hover:underline cursor-pointer"
                >
                  {lang === 'hi' ? 'सभी देखें >' : 'View All >'}
                </button>
              </div>

              <div className="divide-y divide-[#f1e6d2] border border-[#eadbc0] rounded-xl bg-white overflow-hidden">
                {qg.recentRows.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => openAction(undefined, row.targetSubTab || qg.viewAllSubTab)}
                    className="w-full text-left px-2.5 py-1.5 hover:bg-amber-50/70 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                        {row.leftTag}
                      </span>
                      <span className="text-[11px] font-bold text-slate-800 truncate">
                        {row.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`text-[11px] font-mono tabular-nums font-extrabold ${
                          row.rightTone === 'emerald'
                            ? 'text-emerald-700'
                            : row.rightTone === 'rose'
                            ? 'text-rose-700'
                            : row.rightTone === 'amber'
                            ? 'text-amber-700'
                            : 'text-blue-700'
                        }`}
                      >
                        {row.rightText}
                      </span>
                      {row.badge && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {row.badge}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
                {qg.recentRows.length === 0 && (
                  <div className="py-5 text-center text-[11px] text-slate-400">
                    {lang === 'hi' ? 'अभी कोई रिकॉर्ड नहीं है' : 'No records yet'}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom 2 Comparison Tiles */}
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <div className="rounded-xl bg-[#ecf9f2] border border-[#b7e6cd] p-2.5">
                <div className="text-[10px] font-extrabold text-emerald-900 truncate">
                  {lang === 'hi' ? qg.bottomLeft.titleHi : qg.bottomLeft.titleEn}
                </div>
                <div className="text-sm font-black font-mono tabular-nums text-emerald-800 mt-0.5 truncate">
                  {qg.bottomLeft.value}
                </div>
                <div className="text-[10px] text-slate-600 mt-0.5 truncate">
                  {lang === 'hi' ? qg.bottomLeft.subHi : qg.bottomLeft.subEn}
                </div>
              </div>

              <div className="rounded-xl bg-[#fff2f4] border border-[#f2c6cf] p-2.5">
                <div className="text-[10px] font-extrabold text-rose-900 truncate">
                  {lang === 'hi' ? qg.bottomRight.titleHi : qg.bottomRight.titleEn}
                </div>
                <div className="text-sm font-black font-mono tabular-nums text-rose-800 mt-0.5 truncate">
                  {qg.bottomRight.value}
                </div>
                <div className="text-[10px] text-slate-600 mt-0.5 truncate">
                  {lang === 'hi' ? qg.bottomRight.subHi : qg.bottomRight.subEn}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
