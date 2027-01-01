import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Bus,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  IndianRupee,
  Info,
  Lock,
  MapPin,
  Megaphone,
  MessageCircle,
  Music,
  Pause,
  Phone,
  Play,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  Notice,
  SchoolSettings,
  WebsiteActionButtonItem,
  WebsiteButtonActionType,
  WebsiteButtonColorStyle,
  WebsiteCmsConfig,
  WebsiteShowcaseCardItem,
} from '../types/erp';
import {
  DEFAULT_NAV_LABELS,
  DEFAULT_ROYAL_ACTION_BUTTONS,
  DEFAULT_SHOWCASE_CARDS,
  WebsiteThemePalette,
} from '../lib/websiteThemeUtils';
import { websiteSoundEngine } from '../lib/websiteSoundEngine';
import { PWAInstallButton } from './PWAControls';
import { buildWhatsAppUrl } from '../lib/whatsappUtils';
import { LiveCalendarWatch } from './LiveCalendarWatch';
import { DEFAULT_DOCUMENT_CREST_LOGO } from '../lib/mediaUtils';
import { resolveBrandSizing } from '../lib/brandSizingUtils';

export interface PublicWebsiteShowcaseProps {
  lang: 'en' | 'hi';
  setLang: (lang: 'en' | 'hi') => void;
  schoolLogo: string;
  roundLogo?: string;
  displayHeaderTitle: string;
  displayHeaderAddress: string;
  settings: SchoolSettings;
  webConfig: WebsiteCmsConfig;
  webTheme: WebsiteThemePalette;
  publicNotices: Notice[];
  villageCount: number;
  onOpenLogin: (mode: 'ADMIN' | 'TEACHER' | 'STUDENT') => void;
  onOpenManuals: () => void;
  onNavigateSection: (
    slug: 'about' | 'notices' | 'academics' | 'facilities' | 'admission' | 'verify' | 'contact'
  ) => void;
}

const BUTTON_COLOR_CLASSES: Record<WebsiteButtonColorStyle, string> = {
  gold: 'bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 border-yellow-200',
  emerald: 'bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 text-white border-emerald-200/80',
  crimson: 'bg-gradient-to-b from-rose-500 via-red-600 to-red-800 text-white border-rose-200/70',
  sapphire: 'bg-gradient-to-b from-sky-400 via-blue-600 to-indigo-800 text-white border-sky-200/70',
  violet: 'bg-gradient-to-b from-violet-500 via-purple-600 to-indigo-900 text-white border-violet-200/70',
  navy: 'bg-gradient-to-b from-[#0B1D51] via-[#132C7A] to-slate-950 text-amber-300 border-amber-300',
  orange: 'bg-gradient-to-b from-orange-400 via-orange-600 to-amber-800 text-white border-orange-200/80',
  magenta: 'bg-gradient-to-b from-fuchsia-500 via-pink-600 to-purple-900 text-white border-fuchsia-200/80',
};

function renderActionIcon(action: WebsiteButtonActionType, isDarkText: boolean) {
  const iconCls = isDarkText ? 'w-4 h-4 shrink-0 text-slate-950' : 'w-4 h-4 shrink-0 text-amber-200';
  switch (action) {
    case 'admission':
      return <GraduationCap className={iconCls} />;
    case 'result':
      return <Award className={iconCls} />;
    case 'student_login':
      return <IndianRupee className={iconCls} />;
    case 'teacher_login':
      return <Briefcase className={iconCls} />;
    case 'admin_login':
      return <ShieldCheck className={iconCls} />;
    case 'bus_driver':
      return <Bus className={iconCls} />;
    case 'verify':
      return <FileCheck2 className={iconCls} />;
    case 'about':
      return <Info className={iconCls} />;
    case 'academics':
      return <BookOpen className={iconCls} />;
    case 'facilities':
      return <Bus className={iconCls} />;
    case 'notices':
      return <Megaphone className={iconCls} />;
    case 'contact':
      return <Phone className={iconCls} />;
    case 'custom_url':
    default:
      return <ExternalLink className={iconCls} />;
  }
}

export const PublicWebsiteShowcase: React.FC<PublicWebsiteShowcaseProps> = ({
  lang,
  setLang,
  schoolLogo,
  roundLogo = DEFAULT_DOCUMENT_CREST_LOGO,
  displayHeaderTitle,
  displayHeaderAddress,
  settings,
  webConfig,
  webTheme,
  publicNotices,
  villageCount,
  onOpenLogin,
  onOpenManuals,
  onNavigateSection,
}) => {
  const brandSizing = useMemo(() => resolveBrandSizing(settings), [settings]);
  const [musicOn, setMusicOn] = useState<boolean>(() => websiteSoundEngine.isMusicPlaying());
  const [sfxOn, setSfxOn] = useState<boolean>(() => websiteSoundEngine.isSfxEnabled());
  const [carouselPaused, setCarouselPaused] = useState<boolean>(false);

  // Sync admin's full sound, ringtone, SFX & volume config with the sound engine
  useEffect(() => {
    websiteSoundEngine.applyConfig(webConfig);
  }, [
    webConfig.defaultMelodyStyle,
    webConfig.defaultSfxStyle,
    webConfig.soundVolume,
    webConfig.customMusicDataUrl,
    webConfig.customMusicUrl,
    webConfig.customSfxDataUrl,
    webConfig.customSfxUrl,
  ]);

  // Stop background music automatically when leaving the public website (e.g., logging into ERP)
  useEffect(() => {
    return () => {
      websiteSoundEngine.stopMusic();
    };
  }, []);

  const handleToggleMusic = () => {
    const next = websiteSoundEngine.toggleMusic();
    setMusicOn(next);
  };

  const handleToggleSfx = () => {
    const next = !sfxOn;
    websiteSoundEngine.setSfxEnabled(next);
    setSfxOn(next);
  };

  const triggerWebsiteAction = useCallback(
    (action: WebsiteButtonActionType, customUrl?: string) => {
      websiteSoundEngine.playClick(action === 'result' ? 'success' : 'primary');
      switch (action) {
        case 'admission':
          onNavigateSection('admission');
          break;
        case 'result':
          window.location.href = '/?portal=result';
          break;
        case 'student_login':
          onOpenLogin('STUDENT');
          break;
        case 'teacher_login':
          onOpenLogin('TEACHER');
          break;
        case 'admin_login':
          onOpenLogin('ADMIN');
          break;
        case 'bus_driver':
          window.location.href = '/?portal=bus_driver';
          break;
        case 'about':
          onNavigateSection('about');
          break;
        case 'academics':
          onNavigateSection('academics');
          break;
        case 'facilities':
          onNavigateSection('facilities');
          break;
        case 'notices':
          onNavigateSection('notices');
          break;
        case 'verify':
          onNavigateSection('verify');
          break;
        case 'contact':
          onNavigateSection('contact');
          break;
        case 'custom_url': {
          const safeUrl = (customUrl || '').trim();
          if (safeUrl && /^(https?:\/\/|\/|mailto:|tel:)/i.test(safeUrl)) {
            window.location.href = safeUrl;
          }
          break;
        }
        default:
          break;
      }
    },
    [onNavigateSection, onOpenLogin]
  );

  const contactPhone = (webConfig.whatsappInquiryPhone || settings.phone || '').trim();
  const whatsappLink = useMemo(() => {
    if (!contactPhone) return '';
    const msg =
      lang === 'hi'
        ? `नमस्ते! मुझे ${displayHeaderTitle} में प्रवेश (Admission ${webConfig.admissionSessionLabel}) की जानकारी चाहिए।`
        : `Hello! I would like admission information for ${displayHeaderTitle} (Session ${webConfig.admissionSessionLabel}).`;
    return buildWhatsAppUrl(contactPhone, msg);
  }, [contactPhone, lang, displayHeaderTitle, webConfig.admissionSessionLabel]);

  const tickerItems = useMemo(() => {
    const items: string[] = [];
    const mainTicker = lang === 'hi' ? webConfig.marqueeTickerHi : webConfig.marqueeTickerEn;
    if (mainTicker && mainTicker.trim()) items.push(mainTicker.trim());
    publicNotices.slice(0, 5).forEach((n) => {
      const txt = lang === 'hi' ? n.titleHi : n.titleEn;
      if (txt && txt.trim()) items.push(txt.trim());
    });
    if (items.length === 0) {
      items.push(
        lang === 'hi'
          ? `${displayHeaderTitle} — सत्र ${webConfig.admissionSessionLabel} प्रवेश प्रारंभ`
          : `${displayHeaderTitle} — Admissions Open for Session ${webConfig.admissionSessionLabel}`
      );
    }
    return items;
  }, [
    lang,
    webConfig.marqueeTickerHi,
    webConfig.marqueeTickerEn,
    webConfig.admissionSessionLabel,
    publicNotices,
    displayHeaderTitle,
  ]);

  const activeActionButtons = useMemo<WebsiteActionButtonItem[]>(() => {
    const list =
      webConfig.royalActionButtons && webConfig.royalActionButtons.length > 0
        ? webConfig.royalActionButtons
        : DEFAULT_ROYAL_ACTION_BUTTONS;
    return list.filter((b) => b.enabled !== false);
  }, [webConfig.royalActionButtons]);

  const activeShowcaseCards = useMemo<WebsiteShowcaseCardItem[]>(() => {
    const list =
      webConfig.showcaseCards && webConfig.showcaseCards.length > 0
        ? webConfig.showcaseCards
        : DEFAULT_SHOWCASE_CARDS;
    return list.filter((c) => c.enabled !== false);
  }, [webConfig.showcaseCards]);

  const navLabels = useMemo(
    () => ({
      ...DEFAULT_NAV_LABELS,
      ...(webConfig.navLabels || {}),
    }),
    [webConfig.navLabels]
  );

  // Choose royal top banner gradient harmonizing with selected CMS theme while staying rich & festive
  const royalBannerGradient = useMemo(() => {
    switch (webTheme.id) {
      case 'EMERALD_ISLAMIC_ACADEMIC':
        return 'from-[#033627] via-[#065F46] to-[#78350F]';
      case 'MODERN_INDIGO_GLASS':
        return 'from-[#1E1B4B] via-[#1D4ED8] to-[#9D174D]';
      case 'GURUKUL_SAFFRON_GOLD':
        return 'from-[#7C2D12] via-[#C2410C] to-[#991B1B]';
      case 'CLASSIC_HERITAGE_OLD':
        return 'from-[#450A0A] via-[#7F1D1D] to-[#92400E]';
      case 'EXECUTIVE_DARK_LUXE':
        return 'from-[#0F172A] via-[#1E293B] to-[#78350F]';
      default:
        return 'from-[#6B0217] via-[#A90827] to-[#0B1D51]';
    }
  }, [webTheme.id]);

  const showSoundControls = webConfig.enableSoundControls !== false;
  const showRoyalHeader = webConfig.showRoyalHeader !== false;
  const showMarqueeTicker = webConfig.showMarqueeTicker !== false;
  const showShowcaseCarousel =
    webConfig.showShowcaseCarousel !== false && activeShowcaseCards.length > 0;
  const showFloatingQuickDock = webConfig.showFloatingQuickDock !== false;

  return (
    <>
      {/* 1. Compact Utility Top Bar: Session + Sound/Music Controls + Manuals + Language */}
      <div className="bg-slate-950 text-white border-b border-amber-400/40 px-3 sm:px-6 py-1.5 text-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="font-extrabold text-amber-300 truncate">
              {webConfig.admissionOpenEnabled
                ? lang === 'hi'
                  ? webConfig.topBannerTextHi
                  : webConfig.topBannerTextEn
                : lang === 'hi'
                ? `शैक्षणिक सत्र ${webConfig.admissionSessionLabel} — आधिकारिक विद्यालय पोर्टल`
                : `Academic Session ${webConfig.admissionSessionLabel} — Official School Portal`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 ml-auto">
            {showSoundControls && (
              <>
                <button
                  type="button"
                  onClick={handleToggleMusic}
                  title={
                    lang === 'hi'
                      ? 'स्वागत बैकग्राउंड म्यूज़िक चालू / बंद करें'
                      : 'Toggle Welcome Background Music'
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer whitespace-nowrap transition-colors border ${
                    musicOn
                      ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-xs'
                      : 'bg-white/10 hover:bg-white/20 text-amber-200 border-amber-400/35'
                  }`}
                >
                  <Music className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {musicOn
                      ? lang === 'hi'
                        ? 'म्यूज़िक: चालू'
                        : 'Music: ON'
                      : lang === 'hi'
                      ? 'स्वागत म्यूज़िक'
                      : 'Play Music'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleSfx}
                  title={
                    lang === 'hi'
                      ? 'बटन क्लिक साउंड चालू / बंद करें'
                      : 'Toggle Button Click Sound'
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors border ${
                    sfxOn
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40 hover:bg-emerald-500/30'
                      : 'bg-white/5 text-slate-400 border-white/15 hover:bg-white/10'
                  }`}
                >
                  {sfxOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">
                    {sfxOn
                      ? lang === 'hi'
                        ? 'साउंड ON'
                        : 'SFX ON'
                      : lang === 'hi'
                      ? 'म्यूट'
                      : 'Muted'}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                websiteSoundEngine.playClick('nav');
                onOpenManuals();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400/95 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'hi' ? 'मैनुअल PDF' : 'Manuals'}</span>
            </button>

            <PWAInstallButton lang={lang} />

            <div className="inline-flex items-center gap-0.5 p-0.5 bg-white/10 border border-white/20 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  websiteSoundEngine.playClick('nav');
                  setLang('hi');
                }}
                className={`px-2 py-0.5 text-[11px] font-extrabold rounded-md cursor-pointer ${
                  lang === 'hi' ? 'bg-amber-400 text-slate-950' : 'text-white hover:bg-white/10'
                }`}
              >
                हिन्दी
              </button>
              <button
                type="button"
                onClick={() => {
                  websiteSoundEngine.playClick('nav');
                  setLang('en');
                }}
                className={`px-2 py-0.5 text-[11px] font-extrabold rounded-md cursor-pointer ${
                  lang === 'en' ? 'bg-amber-400 text-slate-950' : 'text-white hover:bg-white/10'
                }`}
              >
                English
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. GRAND ROYAL SCHOOL HEADER BANNER */}
      {showRoyalHeader && (
        <section
          className={`relative bg-gradient-to-r ${royalBannerGradient} text-white overflow-hidden border-b-4 border-amber-400`}
        >
          <div className="absolute inset-0 mmps-royal-lattice pointer-events-none" />
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-amber-500 via-yellow-200 to-amber-500 opacity-90" />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-6">
            <div className="flex flex-col lg:flex-row items-center justify-between gap-5">
              {/* Left Ornamental Institutional Round Crest Logo */}
              <div className="hidden lg:flex flex-col items-center justify-center shrink-0">
                <div
                  style={{
                    width: `${brandSizing.websiteLogoPx}px`,
                    height: `${brandSizing.websiteLogoPx}px`,
                  }}
                  className="rounded-full p-1.5 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 shadow-2xl"
                >
                  <div className="w-full h-full rounded-full bg-white flex items-center justify-center p-1 border-2 border-red-900/20 overflow-hidden">
                    <img
                      src={roundLogo}
                      alt={`${displayHeaderTitle} Logo`}
                      className="w-full h-full rounded-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </div>
                <span className="mt-2 text-[11px] font-extrabold tracking-wide text-amber-200 text-center">
                  {lang === 'hi'
                    ? webConfig.leftEmblemLabelHi || 'मान्यता प्राप्त विद्यालय'
                    : webConfig.leftEmblemLabelEn || 'MPBSE Recognized'}
                </span>
              </div>

              {/* Center Majestic Two-Color School Name Branding (Full-Width Stretched to Page Size) */}
              <div className="flex-1 w-full text-center space-y-3 min-w-0">
                <div className="flex lg:hidden justify-center">
                  <div className="w-20 h-20 rounded-full p-1 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 shadow-xl">
                    <div className="w-full h-full rounded-full bg-white flex items-center justify-center p-0.5 overflow-hidden">
                      <img
                        src={roundLogo}
                        alt={`${displayHeaderTitle} Logo`}
                        className="w-full h-full rounded-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2 w-full">
                  <p className="text-xs sm:text-sm font-bold text-amber-200 tracking-wide">
                    {lang === 'hi'
                      ? webConfig.royalMottoHi ||
                        'ज्ञान, उत्तम संस्कार एवं आधुनिक डिजिटल शिक्षा का संगम'
                      : webConfig.royalMottoEn ||
                        settings.tagLine ||
                        'Knowledge · Character · Modern Digital Education'}
                  </p>

                  {/* Permanent Full-Page Responsive Stretched Two-Color School Name Branding Plaque */}
                  <h1 className="sr-only">{displayHeaderTitle}</h1>
                  <div className="w-full flex justify-center">
                    <div
                      style={{ width: `${brandSizing.websiteWidthPct}%` }}
                      className="bg-white/98 rounded-2xl px-3 sm:px-5 py-2 sm:py-2.5 border-2 border-amber-300 shadow-[0_10px_28px_rgba(0,0,0,0.38)] ring-2 ring-amber-400/35 max-w-full"
                    >
                      <img
                        src={schoolLogo}
                        alt={displayHeaderTitle}
                        style={{
                          width: '100%',
                          height: `clamp(64px, 10.5vw, ${brandSizing.websiteHeightPx}px)`,
                          objectFit: brandSizing.websiteFitMode === 'STRETCH' ? 'fill' : 'contain',
                        }}
                        className="block"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </div>
                  {lang === 'hi' && (
                    <p className="font-royal-hi text-sm sm:text-base font-extrabold text-amber-100 drop-shadow-xs">
                      {displayHeaderTitle}
                    </p>
                  )}

                  <p className="text-xs sm:text-sm font-semibold text-amber-100/95 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>{displayHeaderAddress}</span>
                    </span>
                    <span aria-hidden="true" className="text-amber-300/70">
                      ·
                    </span>
                    <span>
                      {lang === 'hi'
                        ? `कक्षाएं: ${webConfig.recognizedClassesText || 'Nursery – 10th'}`
                        : `Classes: ${webConfig.recognizedClassesText || 'Nursery – 10th'}`}
                    </span>
                  </p>
                </div>

                {/* Live Continuous Calendar & Watch Widget (Multi-Style) */}
                {webConfig.showWebsiteClock !== false && (
                  <div className="flex justify-center pt-1">
                    <LiveCalendarWatch
                      styleId={webConfig.websiteClockStyle || 'ROYAL_ANALOG'}
                      lang={lang}
                      use24Hour={Boolean(webConfig.clockUse24Hour)}
                      showSeconds={webConfig.clockShowSeconds !== false}
                      allowQuickCycle
                    />
                  </div>
                )}

                {/* Row 1: Editable Vibrant 3D Glossy Primary Action Buttons */}
                {activeActionButtons.length > 0 && (
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                    {activeActionButtons.map((btn) => {
                      const isGold = btn.colorStyle === 'gold';
                      const colorCls =
                        BUTTON_COLOR_CLASSES[btn.colorStyle] || BUTTON_COLOR_CLASSES.gold;
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          onClick={() => triggerWebsiteAction(btn.action, btn.customUrl)}
                          className={`mmps-btn-3d inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-full border text-xs sm:text-sm font-black cursor-pointer whitespace-nowrap ${colorCls}`}
                        >
                          {renderActionIcon(btn.action, isGold)}
                          <span>{lang === 'hi' ? btn.labelHi : btn.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right Ornamental Trust Medallion (Desktop) */}
              <div className="hidden lg:flex flex-col items-center justify-center shrink-0 w-36">
                <div className="w-28 h-28 rounded-full p-1.5 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 shadow-2xl">
                  <div className="w-full h-full rounded-full bg-gradient-to-br from-[#0B1D51] via-[#132C7A] to-[#061236] flex flex-col items-center justify-center text-center p-2 border-2 border-amber-300/60">
                    <ShieldCheck className="w-7 h-7 text-amber-300 mb-0.5" />
                    <span className="text-[11px] font-black text-white leading-tight">
                      {webConfig.rightEmblemTopText || '100% DIGITAL'}
                    </span>
                    <span className="text-[10px] font-bold text-amber-300 font-mono">
                      {webConfig.admissionSessionLabel}
                    </span>
                  </div>
                </div>
                <span className="mt-2 text-[11px] font-extrabold tracking-wide text-amber-200 text-center">
                  {lang === 'hi'
                    ? webConfig.rightEmblemLabelHi || 'सुरक्षित स्मार्ट कैंपस'
                    : webConfig.rightEmblemLabelEn || 'Smart Digital Campus'}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Fallback Live Watch strip if Royal Header is turned off */}
      {!showRoyalHeader && webConfig.showWebsiteClock !== false && (
        <div className="bg-slate-900 border-b border-amber-400/50 py-2 px-4 flex justify-center">
          <LiveCalendarWatch
            styleId={webConfig.websiteClockStyle || 'ROYAL_ANALOG'}
            lang={lang}
            use24Hour={Boolean(webConfig.clockUse24Hour)}
            showSeconds={webConfig.clockShowSeconds !== false}
            allowQuickCycle
          />
        </div>
      )}

      {/* 3. VIBRANT GOLDEN RIBBON NAVIGATION BAR (Editable Labels) */}
      <nav className="sticky top-0 z-40 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 border-b-2 border-amber-600 shadow-md px-3 sm:px-6 py-2">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {webConfig.showAboutSection && (
            <button
              type="button"
              onClick={() => {
                websiteSoundEngine.playClick('nav');
                onNavigateSection('about');
              }}
              className="mmps-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-blue-600 to-blue-800 text-white border border-blue-300/60 text-xs font-black cursor-pointer whitespace-nowrap"
            >
              <Info className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{lang === 'hi' ? navLabels.aboutHi : navLabels.aboutEn}</span>
            </button>
          )}

          {webConfig.showNoticeBoard && (
            <button
              type="button"
              onClick={() => {
                websiteSoundEngine.playClick('nav');
                onNavigateSection('notices');
              }}
              className="mmps-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-rose-600 to-red-800 text-white border border-rose-300/60 text-xs font-black cursor-pointer whitespace-nowrap"
            >
              <Megaphone className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              <span>{lang === 'hi' ? navLabels.noticesHi : navLabels.noticesEn}</span>
            </button>
          )}

          {webConfig.showAcademicWings && (
            <button
              type="button"
              onClick={() => {
                websiteSoundEngine.playClick('nav');
                onNavigateSection('academics');
              }}
              className="mmps-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-emerald-600 to-teal-800 text-white border border-emerald-300/60 text-xs font-black cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              <span>{lang === 'hi' ? navLabels.academicsHi : navLabels.academicsEn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              websiteSoundEngine.playClick('primary');
              onOpenLogin('STUDENT');
            }}
            className="mmps-btn-3d inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-b from-[#0B1D51] to-slate-950 text-amber-300 border border-amber-300 text-xs font-black cursor-pointer whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>{lang === 'hi' ? navLabels.loginHi : navLabels.loginEn}</span>
          </button>

          {webConfig.showTransportStrip && (
            <button
              type="button"
              onClick={() => {
                websiteSoundEngine.playClick('nav');
                onNavigateSection('facilities');
              }}
              className="mmps-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-orange-600 to-amber-800 text-white border border-orange-300/60 text-xs font-black cursor-pointer whitespace-nowrap"
            >
              <Bus className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              <span>{lang === 'hi' ? navLabels.facilitiesHi : navLabels.facilitiesEn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              websiteSoundEngine.playClick('nav');
              onNavigateSection('contact');
            }}
            className="mmps-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-fuchsia-700 to-purple-900 text-white border border-fuchsia-300/60 text-xs font-black cursor-pointer whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5 text-amber-200 shrink-0" />
            <span>{lang === 'hi' ? navLabels.contactHi : navLabels.contactEn}</span>
          </button>
        </div>
      </nav>

      {/* 4. CONTINUOUS CRIMSON "LATEST UPDATES" LIVE MARQUEE TICKER */}
      {showMarqueeTicker && (
        <div className="bg-gradient-to-r from-[#99031C] via-[#C80728] to-[#99031C] text-white border-b-2 border-amber-400/70 shadow-sm">
          <div className="max-w-7xl mx-auto flex items-center overflow-hidden">
            <button
              type="button"
              onClick={() => {
                websiteSoundEngine.playClick('nav');
                onNavigateSection('notices');
              }}
              className="shrink-0 z-10 bg-slate-950 text-amber-300 px-3.5 sm:px-5 py-2.5 text-[11px] sm:text-xs font-black uppercase tracking-wider flex items-center gap-1.5 border-r-2 border-amber-400 cursor-pointer whitespace-nowrap"
            >
              <Megaphone className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {lang === 'hi'
                  ? webConfig.marqueeBadgeHi || 'ताज़ा अपडेट'
                  : webConfig.marqueeBadgeEn || 'LATEST UPDATES'}
              </span>
            </button>

            <div className="mmps-marquee-wrap flex-1 overflow-hidden py-2">
              <div className="mmps-marquee-track items-center gap-10">
                {[...tickerItems, ...tickerItems].map((item, idx) => (
                  <button
                    key={`${idx}-${item.slice(0, 12)}`}
                    type="button"
                    onClick={() => {
                      websiteSoundEngine.playClick('nav');
                      onNavigateSection('notices');
                    }}
                    className="inline-flex items-center gap-2.5 text-xs sm:text-[13px] font-bold text-amber-50 hover:text-amber-300 whitespace-nowrap cursor-pointer px-2"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>{item}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. AUTO-SCROLLING INTERACTIVE CAMPUS & DIGITAL FEATURES SHOWCASE CAROUSEL */}
      {showShowcaseCarousel && (
        <section className="bg-gradient-to-b from-amber-50 via-white to-slate-50 border-b border-amber-200/80 py-6 overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-3 flex items-center justify-between gap-3">
            <div>
              <h2
                className={`${
                  lang === 'hi' ? 'font-royal-hi' : 'font-royal-en'
                } text-lg sm:text-2xl font-extrabold text-[#0B1D51]`}
              >
                {lang === 'hi'
                  ? webConfig.showcaseTitleHi ||
                    'मदनी मेमोरियल पब्लिक स्कूल — प्रमुख विशेषताएं एवं डिजिटल सेवाएं'
                  : webConfig.showcaseTitleEn || 'Campus Highlights & Digital School Services'}
              </h2>
              <p className="text-xs text-slate-600">
                {lang === 'hi'
                  ? webConfig.showcaseSubtitleHi ||
                    'किसी भी कार्ड पर क्लिक करें — माउस ले जाने पर स्क्रॉल रुक जाएगा'
                  : webConfig.showcaseSubtitleEn ||
                    'Click any showcase card to explore — hover or press Pause to stop scrolling'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                websiteSoundEngine.playClick('nav');
                setCarouselPaused((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer whitespace-nowrap shadow-2xs"
            >
              {carouselPaused ? (
                <Play className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Pause className="w-3.5 h-3.5 text-rose-700" />
              )}
              <span>
                {carouselPaused
                  ? lang === 'hi'
                    ? 'स्लाइड चलाएं'
                    : 'Resume'
                  : lang === 'hi'
                  ? 'रोकें'
                  : 'Pause'}
              </span>
            </button>
          </div>

          <div
            className="mmps-showcase-wrap overflow-hidden py-2"
            data-paused={carouselPaused ? 'true' : 'false'}
          >
            <div className="mmps-showcase-track gap-4 sm:gap-5 px-4">
              {[...activeShowcaseCards, ...activeShowcaseCards].map((card, index) => {
                const badgeText = (lang === 'hi' ? card.badgeHi : card.badgeEn).replace(
                  /\{routes\}/gi,
                  `${villageCount}+`
                );
                return (
                  <button
                    key={`${card.id}-${index}`}
                    type="button"
                    onClick={() => triggerWebsiteAction(card.action, card.customUrl)}
                    className="group relative w-[290px] sm:w-[340px] h-[205px] sm:h-[225px] shrink-0 rounded-2xl overflow-hidden border-2 border-amber-400/80 shadow-lg hover:shadow-2xl transition-transform duration-200 hover:-translate-y-1 text-left cursor-pointer bg-slate-900"
                  >
                    {card.image ? (
                      <img
                        src={card.image}
                        alt={lang === 'hi' ? card.titleHi : card.titleEn}
                        className={`absolute inset-0 w-full h-full object-cover ${
                          card.imagePosition || 'object-center'
                        } transition-transform duration-500 group-hover:scale-105`}
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div
                        className={`absolute inset-0 bg-gradient-to-br ${
                          card.accentGradient || 'from-[#0B1D51] via-[#1D4ED8] to-[#0E7490]'
                        } mmps-royal-lattice`}
                      />
                    )}

                    <div
                      className={`absolute inset-0 ${
                        card.image
                          ? 'bg-gradient-to-t from-slate-950/95 via-slate-950/45 to-slate-950/20'
                          : 'bg-gradient-to-t from-slate-950/75 via-transparent to-black/15'
                      }`}
                    />

                    <div className="relative h-full p-4 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-block px-2.5 py-1 rounded-md bg-amber-400 text-slate-950 text-[10.5px] font-black tracking-wide shadow-xs">
                          {badgeText}
                        </span>
                        <span className="text-[11px] font-extrabold text-amber-200 group-hover:text-white transition-colors">
                          {lang === 'hi' ? `${card.ctaHi} →` : `${card.ctaEn} →`}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-base sm:text-lg font-black text-white leading-snug drop-shadow-sm">
                          {lang === 'hi' ? card.titleHi : card.titleEn}
                        </h3>
                        <p className="text-xs text-amber-100/90 font-medium line-clamp-2">
                          {lang === 'hi' ? card.subHi : card.subEn}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 6. FLOATING QUICK-ACTION DOCK (WhatsApp, Call, & Background Music Orb) */}
      {showFloatingQuickDock && (
        <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2.5 no-print">
          {showSoundControls && (
            <button
              type="button"
              onClick={handleToggleMusic}
              title={lang === 'hi' ? 'स्वागत म्यूज़िक चालू/बंद करें' : 'Toggle Welcome Music'}
              className={`mmps-btn-3d w-11 h-11 rounded-full flex items-center justify-center border-2 cursor-pointer ${
                musicOn
                  ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-white'
                  : 'bg-gradient-to-b from-[#0B1D51] to-slate-950 text-amber-300 border-amber-300/80'
              }`}
            >
              {musicOn ? <Volume2 className="w-5 h-5" /> : <Music className="w-5 h-5" />}
            </button>
          )}

          {whatsappLink && (
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => websiteSoundEngine.playClick('success')}
              title={lang === 'hi' ? 'WhatsApp पर स्कूल से संपर्क करें' : 'Chat on WhatsApp'}
              className="mmps-btn-3d w-12 h-12 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-600 text-white border-2 border-white flex items-center justify-center"
            >
              <MessageCircle className="w-6 h-6" />
            </a>
          )}

          {contactPhone ? (
            <a
              href={`tel:${contactPhone.replace(/[^0-9+]/g, '')}`}
              onClick={() => websiteSoundEngine.playClick('primary')}
              title={lang === 'hi' ? 'विद्यालय में कॉल करें' : 'Call School Office'}
              className="mmps-btn-3d w-12 h-12 rounded-full bg-gradient-to-b from-sky-400 to-blue-700 text-white border-2 border-white flex items-center justify-center"
            >
              <Phone className="w-5 h-5" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                websiteSoundEngine.playClick('primary');
                onNavigateSection('contact');
              }}
              title={lang === 'hi' ? 'संपर्क जानकारी देखें' : 'Contact School'}
              className="mmps-btn-3d w-12 h-12 rounded-full bg-gradient-to-b from-sky-400 to-blue-700 text-white border-2 border-white flex items-center justify-center cursor-pointer"
            >
              <Phone className="w-5 h-5" />
            </button>
          )}
        </div>
      )}
    </>
  );
};
