import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  FileText,
  Globe,
  LayoutDashboard,
  LogIn,
  Maximize2,
  Move,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { BrandFitMode, SchoolBrandSizingConfig } from '../types/erp';
import {
  BRAND_SIZING_PRESETS,
  DEFAULT_BRAND_SIZING,
  resolveBrandSizing,
} from '../lib/brandSizingUtils';
import {
  DEFAULT_DOCUMENT_CREST_LOGO,
  DEFAULT_SCHOOL_CREST,
  resolveDocumentLogo,
  resolveMediaUri,
} from '../lib/mediaUtils';

interface BrandSizeCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSection?: 'website' | 'dashboard' | 'login' | 'documents';
}

type SectionTab = 'website' | 'dashboard' | 'login' | 'documents';

export const BrandSizeCustomizerModal: React.FC<BrandSizeCustomizerModalProps> = ({
  isOpen,
  onClose,
  initialSection = 'website',
}) => {
  const { lang, coreDirectory, updateCoreDirectory, mediaCache } = useErp();
  const [section, setSection] = useState<SectionTab>(initialSection);
  const [savedFlash, setSavedFlash] = useState(false);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSection(initialSection);
    }
  }, [isOpen, initialSection]);

  if (!isOpen) return null;

  const sizing = resolveBrandSizing(coreDirectory.settings);
  const roundLogo =
    resolveDocumentLogo(coreDirectory.settings, mediaCache) || DEFAULT_DOCUMENT_CREST_LOGO;
  const brandBanner =
    resolveMediaUri(coreDirectory.settings.logoPath, mediaCache, DEFAULT_SCHOOL_CREST) ||
    DEFAULT_SCHOOL_CREST;

  const updateSizing = (patch: Partial<SchoolBrandSizingConfig>) => {
    updateCoreDirectory((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        brandSizing: {
          ...(prev.settings.brandSizing || {}),
          ...patch,
        },
      },
    }));
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1200);
  };

  const applyPreset = (presetKey: keyof typeof BRAND_SIZING_PRESETS) => {
    updateSizing(BRAND_SIZING_PRESETS[presetKey]);
  };

  // Interactive Pointer Drag-to-Stretch directly on the live preview box
  const startDragResize = (e: React.PointerEvent, axis: 'x' | 'y' | 'both') => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const containerWidth = previewContainerRef.current?.clientWidth || 540;

    const initialW =
      section === 'website'
        ? sizing.websiteWidthPct
        : section === 'dashboard'
        ? sizing.dashboardWidthPct
        : section === 'login'
        ? sizing.loginWidthPct
        : sizing.docWidthPct;

    const initialH =
      section === 'website'
        ? sizing.websiteHeightPx
        : section === 'dashboard'
        ? sizing.dashboardHeightPx
        : section === 'login'
        ? sizing.loginHeightPx
        : sizing.docHeightPx;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const patch: Partial<SchoolBrandSizingConfig> = {};

      if (axis === 'x' || axis === 'both') {
        const deltaPct = Math.round((dx / Math.max(240, containerWidth)) * 100);
        const nextW = Math.min(100, Math.max(40, initialW + deltaPct));
        if (section === 'website') patch.websiteWidthPct = nextW;
        else if (section === 'dashboard') patch.dashboardWidthPct = nextW;
        else if (section === 'login') patch.loginWidthPct = nextW;
        else patch.docWidthPct = nextW;
      }

      if (axis === 'y' || axis === 'both') {
        const maxH = section === 'website' ? 220 : 160;
        const minH = section === 'dashboard' ? 44 : 50;
        const nextH = Math.min(maxH, Math.max(minH, Math.round(initialH + dy)));
        if (section === 'website') patch.websiteHeightPx = nextH;
        else if (section === 'dashboard') patch.dashboardHeightPx = nextH;
        else if (section === 'login') patch.loginHeightPx = nextH;
        else patch.docHeightPx = nextH;
      }

      if (Object.keys(patch).length > 0) {
        updateSizing(patch);
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const activeWidthPct =
    section === 'website'
      ? sizing.websiteWidthPct
      : section === 'dashboard'
      ? sizing.dashboardWidthPct
      : section === 'login'
      ? sizing.loginWidthPct
      : sizing.docWidthPct;

  const activeHeightPx =
    section === 'website'
      ? sizing.websiteHeightPx
      : section === 'dashboard'
      ? sizing.dashboardHeightPx
      : section === 'login'
      ? sizing.loginHeightPx
      : sizing.docHeightPx;

  const activeFitMode: BrandFitMode =
    section === 'website'
      ? sizing.websiteFitMode
      : section === 'dashboard'
      ? sizing.dashboardFitMode
      : section === 'login'
      ? sizing.loginFitMode
      : sizing.docFitMode;

  const activeLogoPx = section === 'website' ? sizing.websiteLogoPx : sizing.docLogoPx;

  const setActiveFit = (mode: BrandFitMode) => {
    if (section === 'website') updateSizing({ websiteFitMode: mode });
    else if (section === 'dashboard') updateSizing({ dashboardFitMode: mode });
    else if (section === 'login') updateSizing({ loginFitMode: mode });
    else updateSizing({ docFitMode: mode });
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'hi' ? 'स्कूल नाम और लोगो साइज़ / स्ट्रेच कंट्रोल' : 'School Brand Size & Stretch Control'}
    >
      <div className="w-full max-w-4xl max-h-[92vh] bg-[#fffdf8] border-2 border-[#d6b67c] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Top Royal Header */}
        <div className="mmps-cashbook-header px-4 sm:px-5 py-3.5 text-white flex items-center justify-between gap-3 border-b-2 border-[#f5c46b]/70 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-white p-0.5 border-2 border-amber-300 shrink-0 overflow-hidden">
              <img src={roundLogo} alt="Logo" className="w-full h-full rounded-full object-contain" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-amber-100 flex items-center gap-1.5 truncate">
                <SlidersHorizontal className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  {lang === 'hi'
                    ? 'स्कूल नाम ब्रांडिंग साइज़ व स्ट्रेच कंट्रोल (Live Resize)'
                    : 'School Name Branding Size & Stretch Studio (Live Resize)'}
                </span>
              </h2>
              <p className="text-[11px] text-amber-100/90 truncate">
                {lang === 'hi'
                  ? 'वेबसाइट, डैशबोर्ड, लॉगिन और हर डॉक्यूमेंट के अनुसार नाम को स्ट्रेच कर छोटा या बड़ा करें — बदलाव तुरंत सेव होते हैं।'
                  : 'Drag corners or sliders to stretch/resize the 2-color school name for Website, Dashboard, Login & Documents — auto-saved live.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {savedFlash && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500 text-white text-[11px] font-black shadow-xs">
                <Check className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'सेव हुआ' : 'Saved'}</span>
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Quick 1-Click Presets */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50/90 border border-amber-200 rounded-xl p-2.5">
            <span className="text-xs font-black text-[#7a1e14] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>{lang === 'hi' ? '1-क्लिक साइज़ प्रीसेट:' : '1-Click Presets:'}</span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset('FULL_STRETCH')}
                className="mmps-btn-3d-sm mmps-no-3d px-3 py-1 rounded-full bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 text-white border border-emerald-200 text-[11px] font-black cursor-pointer"
              >
                {lang === 'hi' ? 'फुल पेज स्ट्रेच (Auto)' : 'Full Page Stretch'}
              </button>
              <button
                type="button"
                onClick={() => applyPreset('EXTRA_LARGE')}
                className="mmps-btn-3d-sm mmps-no-3d px-3 py-1 rounded-full bg-gradient-to-b from-rose-500 via-red-600 to-red-800 text-white border border-rose-200 text-[11px] font-black cursor-pointer"
              >
                {lang === 'hi' ? 'एक्स्ट्रा बड़ा (XL)' : 'Extra Large (XL)'}
              </button>
              <button
                type="button"
                onClick={() => applyPreset('BALANCED')}
                className="mmps-btn-3d-sm mmps-no-3d px-3 py-1 rounded-full bg-gradient-to-b from-sky-400 via-blue-600 to-indigo-800 text-white border border-sky-200 text-[11px] font-black cursor-pointer"
              >
                {lang === 'hi' ? 'संतुलित (Fit)' : 'Balanced Fit'}
              </button>
              <button
                type="button"
                onClick={() => updateSizing(DEFAULT_BRAND_SIZING)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-bold cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{lang === 'hi' ? 'रीसेट' : 'Reset'}</span>
              </button>
            </div>
          </div>

          {/* Section Switcher Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'website', icon: Globe, hi: 'स्कूल वेबसाइट हेडर', en: 'School Website' },
                { id: 'documents', icon: FileText, hi: 'सभी डॉक्यूमेंट्स / प्रिंट', en: 'All Documents' },
                { id: 'dashboard', icon: LayoutDashboard, hi: 'डैशबोर्ड व ERP बार', en: 'Dashboard & Top Bar' },
                { id: 'login', icon: LogIn, hi: 'लॉगिन व पोर्टल', en: 'Login & Portals' },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSection(tab.id)}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border-2 text-xs font-black cursor-pointer transition-all ${
                    active
                      ? 'bg-gradient-to-b from-[#9b2615] to-[#5e1410] text-amber-100 border-[#f5c46b] shadow-md'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-amber-300'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{lang === 'hi' ? tab.hi : tab.en}</span>
                </button>
              );
            })}
          </div>

          {/* LIVE DRAG-TO-STRETCH PREVIEW STAGE */}
          <div className="rounded-2xl border-2 border-[#d6b67c] overflow-hidden shadow-inner">
            <div className="px-3.5 py-2 bg-[#f8edd5] border-b border-[#e2caa0] flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#7a1e14]">
              <span className="inline-flex items-center gap-1.5">
                <Move className="w-3.5 h-3.5 text-[#b54513]" />
                <span>
                  {lang === 'hi'
                    ? 'लाइव प्रीव्यू — नीचे दाईं तरफ के पीले हैंडल को माउस/उंगली से खींचकर (Drag & Stretch) छोटा या बड़ा करें!'
                    : 'Live Interactive Preview — Drag the gold side/corner handles directly to stretch wider or taller!'}
                </span>
              </span>
              <span className="font-mono text-[#0B1D51] bg-white px-2 py-0.5 rounded border border-amber-300">
                W: {activeWidthPct}% × H: {activeHeightPx}px ({activeFitMode})
              </span>
            </div>

            <div
              ref={previewContainerRef}
              className={`p-4 sm:p-6 flex items-center gap-4 min-h-[170px] ${
                section === 'documents'
                  ? 'bg-white'
                  : 'mmps-cashbook-header'
              }`}
            >
              {/* Round Crest Logo Preview */}
              <div
                style={{
                  width: `${Math.min(110, Math.round((section === 'website' ? sizing.websiteLogoPx : sizing.docLogoPx) * 0.78))}px`,
                  height: `${Math.min(110, Math.round((section === 'website' ? sizing.websiteLogoPx : sizing.docLogoPx) * 0.78))}px`,
                }}
                className="rounded-full bg-white p-1 border-2 border-amber-400 shadow-md shrink-0 flex items-center justify-center overflow-hidden"
              >
                <img
                  src={roundLogo}
                  alt="Round Crest Logo"
                  className="w-full h-full rounded-full object-contain"
                />
              </div>

              {/* Draggable Two-Color School Name Plaque */}
              <div className="flex-1 min-w-0 flex justify-center">
                <div
                  style={{ width: `${activeWidthPct}%` }}
                  className="relative group bg-white rounded-xl p-2 border-2 border-amber-400 shadow-lg select-none"
                >
                  <img
                    src={brandBanner}
                    alt="Two-Color School Name"
                    style={{
                      width: '100%',
                      height: `${activeHeightPx}px`,
                      objectFit: activeFitMode === 'STRETCH' ? 'fill' : 'contain',
                    }}
                    className="block pointer-events-none"
                  />

                  {/* Right Drag Handle (Width Stretch) */}
                  <div
                    onPointerDown={(e) => startDragResize(e, 'x')}
                    title={lang === 'hi' ? 'चौड़ाई खींचें (Drag Width)' : 'Drag to stretch width'}
                    className="absolute top-1/2 -right-2.5 -translate-y-1/2 w-5 h-10 rounded-full bg-amber-400 hover:bg-amber-300 border-2 border-[#5e1410] shadow-md cursor-ew-resize flex items-center justify-center text-[10px] font-black text-[#5e1410]"
                  >
                    ↔
                  </div>

                  {/* Bottom Drag Handle (Height Stretch) */}
                  <div
                    onPointerDown={(e) => startDragResize(e, 'y')}
                    title={lang === 'hi' ? 'ऊँचाई खींचें (Drag Height)' : 'Drag to stretch height'}
                    className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 h-5 w-10 rounded-full bg-amber-400 hover:bg-amber-300 border-2 border-[#5e1410] shadow-md cursor-ns-resize flex items-center justify-center text-[10px] font-black text-[#5e1410]"
                  >
                    ↕
                  </div>

                  {/* Bottom-Right Corner Drag Handle (Free Stretch X + Y) */}
                  <div
                    onPointerDown={(e) => startDragResize(e, 'both')}
                    title={lang === 'hi' ? 'कोने से खींचकर बड़ा/छोटा करें' : 'Drag corner to stretch width & height'}
                    className="absolute -bottom-3 -right-3 w-7 h-7 rounded-full bg-gradient-to-br from-amber-300 to-orange-500 border-2 border-[#5e1410] shadow-lg cursor-nwse-resize flex items-center justify-center text-[#5e1410]"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* PRECISION SLIDERS & FIT MODE TOGGLE */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 bg-white border border-slate-200 rounded-2xl p-4">
            {/* Width % Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                <span>{lang === 'hi' ? 'नाम की चौड़ाई (Stretch Width %)' : 'Name Banner Width (%)'}</span>
                <span className="font-mono text-[#D90429]">{activeWidthPct}%</span>
              </div>
              <input
                type="range"
                min={40}
                max={100}
                value={activeWidthPct}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (section === 'website') updateSizing({ websiteWidthPct: v });
                  else if (section === 'dashboard') updateSizing({ dashboardWidthPct: v });
                  else if (section === 'login') updateSizing({ loginWidthPct: v });
                  else updateSizing({ docWidthPct: v });
                }}
                className="w-full accent-[#D90429] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                <span>40% ({lang === 'hi' ? 'छोटा' : 'Compact'})</span>
                <span>100% ({lang === 'hi' ? 'पूरा पेज चौड़ा' : 'Full Page Width'})</span>
              </div>
            </div>

            {/* Height px Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                <span>{lang === 'hi' ? 'नाम की ऊँचाई (Height px)' : 'Name Banner Height (px)'}</span>
                <span className="font-mono text-[#0018A8]">{activeHeightPx}px</span>
              </div>
              <input
                type="range"
                min={section === 'dashboard' ? 44 : 50}
                max={section === 'website' ? 220 : 160}
                value={activeHeightPx}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (section === 'website') updateSizing({ websiteHeightPx: v });
                  else if (section === 'dashboard') updateSizing({ dashboardHeightPx: v });
                  else if (section === 'login') updateSizing({ loginHeightPx: v });
                  else updateSizing({ docHeightPx: v });
                }}
                className="w-full accent-[#0018A8] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                <span>{lang === 'hi' ? 'पतला / छोटा' : 'Slim'}</span>
                <span>{lang === 'hi' ? 'बहुत बड़ा व स्पष्ट' : 'Extra Bold & Tall'}</span>
              </div>
            </div>

            {/* Stretch vs Contain Fit Mode */}
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-slate-800 block">
                {lang === 'hi' ? 'स्ट्रेच मोड (Stretch Mode)' : 'Stretch / Proportion Mode'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setActiveFit('STRETCH')}
                  className={`py-2 px-3 rounded-xl border-2 text-xs font-black cursor-pointer transition-all ${
                    activeFitMode === 'STRETCH'
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {lang === 'hi' ? '↔ पूरा पेज स्ट्रेच करें (Stretch)' : '↔ Full Stretch to Width'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFit('CONTAIN')}
                  className={`py-2 px-3 rounded-xl border-2 text-xs font-black cursor-pointer transition-all ${
                    activeFitMode === 'CONTAIN'
                      ? 'bg-[#0018A8] text-white border-[#0B1D51] shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {lang === 'hi' ? '⬜ ओरिजिनल अनुपात (Fit)' : '⬜ Keep Original Ratio'}
                </button>
              </div>
            </div>

            {/* Contextual Extra Slider: Round Logo Diameter OR Top Header Bar Width */}
            {section === 'website' || section === 'documents' ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                  <span>
                    {lang === 'hi' ? 'गोल लोगो का आकार (Round Logo Size)' : 'Round Crest Logo Size (px)'}
                  </span>
                  <span className="font-mono text-amber-700">{activeLogoPx}px</span>
                </div>
                <input
                  type="range"
                  min={section === 'website' ? 68 : 48}
                  max={section === 'website' ? 160 : 120}
                  value={activeLogoPx}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (section === 'website') updateSizing({ websiteLogoPx: v });
                    else updateSizing({ docLogoPx: v });
                  }}
                  className="w-full accent-amber-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                  <span>{lang === 'hi' ? 'छोटा गोल लोगो' : 'Small Crest'}</span>
                  <span>{lang === 'hi' ? 'बड़ा गोल लोगो' : 'Large Crest'}</span>
                </div>
              </div>
            ) : section === 'dashboard' ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                  <span>
                    {lang === 'hi' ? 'टॉप हेडर बार चौड़ाई (Top Bar Width)' : 'ERP Top Bar & Module Width'}
                  </span>
                  <span className="font-mono text-amber-700">
                    {sizing.headerBarWidthPx}px × {sizing.headerBarHeightPx}px
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="range"
                    min={120}
                    max={380}
                    value={sizing.headerBarWidthPx}
                    onChange={(e) => updateSizing({ headerBarWidthPx: Number(e.target.value) })}
                    className="w-full accent-amber-600 cursor-pointer"
                  />
                  <input
                    type="range"
                    min={28}
                    max={64}
                    value={sizing.headerBarHeightPx}
                    onChange={(e) => updateSizing({ headerBarHeightPx: Number(e.target.value) })}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                  <span>{lang === 'hi' ? 'चौड़ाई (120–380px)' : 'Width (120–380px)'}</span>
                  <span>{lang === 'hi' ? 'ऊँचाई (28–64px)' : 'Height (28–64px)'}</span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-[11px] text-blue-900 font-semibold">
                {lang === 'hi'
                  ? 'यह सेटिंग लॉगिन स्क्रीन, ऑनलाइन एडमिशन पोर्टल, ऑनलाइन रिज़ल्ट पोर्टल और स्टूडेंट पोर्टल पर लागू होती है।'
                  : 'Applies to the ERP Login Screen, Public Admission Portal, Online Result Portal & Student Portal.'}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 bg-[#f7ebd1] border-t border-[#dfc494] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <p className="text-[11px] font-bold text-[#6e3a16]">
            {lang === 'hi'
              ? '✅ सभी बदलाव अपने-आप क्लाउड में सेव हो रहे हैं और वेबसाइट, डैशबोर्ड व डॉक्यूमेंट्स पर तुरंत दिखेंगे।'
              : '✅ All changes auto-save to cloud & immediately update Website, Dashboard, ERP & Documents.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mmps-btn-3d-sm mmps-no-3d px-5 py-2 rounded-full bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 text-white border border-emerald-200 text-xs font-black cursor-pointer"
          >
            {lang === 'hi' ? 'हो गया (Done)' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
};
