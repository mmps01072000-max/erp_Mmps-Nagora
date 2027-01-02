import React, { useRef, useState } from 'react';
import {
  Printer,
  Download,
  X,
  Sparkles,
  FileText,
  LayoutGrid,
  MessageCircle,
  Share2,
  Phone,
  Scissors,
  Type,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Layers,
} from 'lucide-react';
import { toJpeg } from 'html-to-image';
import {
  PrintFontScale,
  PrintMarginPreset,
  PrintOrientation,
  PrintPerPage,
  chunkItemsForPages,
  getMultiUpGridMeta,
  printExactA4Sheets,
  saveElementToJpeg,
  saveElementToPdf,
} from '../lib/printUtils';

interface PrintModalProps {
  title: string;
  onClose: () => void;
  /**
   * Single printable document node. When perPage is 2, 3, or 4, this single document
   * is automatically repeated 2, 3, or 4 times on 1 A4 sheet.
   */
  children?: React.ReactNode;
  /**
   * Optional list of multiple printable cards (e.g., Bulk Admit Cards, Bulk Report Cards, Bulk ID Cards).
   * When provided, items are grouped into A4 sheets of 1, 2, 3, or 4 cards per A4 page.
   */
  items?: React.ReactNode[];
  /**
   * Optional non-printable controls (e.g. ID Card Color Theme picker) displayed above the A4 preview stage.
   */
  toolbar?: React.ReactNode;
  defaultOrientation?: PrintOrientation;
  defaultPerPage?: PrintPerPage;
  defaultFontScale?: PrintFontScale;
  /**
   * Optional pre-filled parent WhatsApp phone number & message for 1-click sharing of Admit Card, Result, TC, Receipt, etc.
   */
  whatsappPhone?: string;
  whatsappText?: string;
  studentName?: string;
}

export const PrintModal: React.FC<PrintModalProps> = ({
  title,
  onClose,
  children,
  items,
  toolbar,
  defaultOrientation = 'PORTRAIT',
  defaultPerPage = 1,
  defaultFontScale = 'LARGE',
  whatsappPhone = '',
  whatsappText = '',
  studentName = '',
}) => {
  const [orientation, setOrientation] = useState<PrintOrientation>(defaultOrientation);
  const [perPage, setPerPage] = useState<PrintPerPage>(defaultPerPage);
  const [fontScale, setFontScale] = useState<PrintFontScale>(defaultFontScale);
  const [marginPreset, setMarginPreset] = useState<PrintMarginPreset>('STANDARD');
  const [showCutLines, setShowCutLines] = useState<boolean>(true);
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [logoScalePct, setLogoScalePct] = useState<number>(100);
  const [logoTransparentBlend, setLogoTransparentBlend] = useState<boolean>(true);
  const [fontOverride, setFontOverride] = useState<'DEFAULT' | 'SERIF' | 'SANS' | 'CALLIGRAPHY' | 'MONO'>('DEFAULT');
  const [slotFitMode, setSlotFitMode] = useState<'PROPORTIONAL' | 'FILL_SLOT'>('PROPORTIONAL');
  const [repeatEachCopy, setRepeatEachCopy] = useState<1 | 2 | 3 | 6>(1);
  const [activeSheetFilter, setActiveSheetFilter] = useState<'ALL' | number>('ALL');
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const [isSavingJpeg, setIsSavingJpeg] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isSharingCard, setIsSharingCard] = useState(false);
  const [customPhone, setCustomPhone] = useState<string>(whatsappPhone);
  const [shareNote, setShareNote] = useState<string>('');
  const printStageRef = useRef<HTMLDivElement>(null);

  const meta = getMultiUpGridMeta(orientation, perPage, fontScale, marginPreset);

  // Build the array of cards to arrange on A4 pages:
  // - If `items` (bulk list) is passed, repeat each item `repeatEachCopy` times (1x default, or 2x/3x/6x for sticker/ID sheets) and chunk by `perPage` (1,2,3,4,6,8,9,10).
  // - If a single `children` document is passed, repeat it `perPage` times on 1 A4 page (e.g., 6/A4 = 6 identical cards with scissor cutlines!).
  const effectiveItems: React.ReactNode[] =
    items && items.length > 0
      ? repeatEachCopy === 1
        ? items
        : items.flatMap((node, idx) =>
            Array.from({ length: repeatEachCopy }, (_, copyIdx) => (
              <React.Fragment key={`item_${idx}_copy_${copyIdx}`}>{node}</React.Fragment>
            ))
          )
      : children
      ? Array.from({ length: perPage }, (_, idx) => (
          <React.Fragment key={`copy_${idx}`}>{children}</React.Fragment>
        ))
      : [];

  const a4Pages = chunkItemsForPages(effectiveItems, perPage);

  // Ensure activeSheetFilter stays within bounds when perPage changes
  const safeSheetFilter: 'ALL' | number =
    typeof activeSheetFilter === 'number' && activeSheetFilter >= a4Pages.length
      ? 'ALL'
      : activeSheetFilter;

  const cleanDigits = (customPhone || '').replace(/\D/g, '');
  const formattedWaPhone =
    cleanDigits.length === 10
      ? `91${cleanDigits}`
      : cleanDigits.length > 10
      ? cleanDigits
      : '';

  const defaultShareMessage =
    whatsappText ||
    `🏫 *मदनी मेमोरियल पब्लिक स्कूल (नागोरा)*\n📄 *डॉक्यूमेंट / प्रमाण-पत्र:* ${title}${
      studentName ? `\n👦 *विद्यार्थी:* ${studentName}` : ''
    }\nकृपया संलग्न विद्यालय डॉक्यूमेंट / कार्ड देखें।`;

  const waDirectUrl = formattedWaPhone
    ? `https://wa.me/${formattedWaPhone}?text=${encodeURIComponent(defaultShareMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(defaultShareMessage)}`;

  const handleDirectPrint = async () => {
    if (isPrinting || isSavingPdf || isSavingJpeg) return;
    setIsPrinting(true);
    try {
      await printExactA4Sheets(printStageRef.current, title, {
        orientation,
        perPage,
        fontScale,
        marginPreset,
        showCutLines,
        duplicateSingle: false,
        slotFitMode,
        zoomPct,
      });
    } finally {
      setIsPrinting(false);
    }
  };

  const handleSaveToPdf = async () => {
    if (isSavingPdf || isSavingJpeg || isPrinting) return;
    setIsSavingPdf(true);
    try {
      await saveElementToPdf(printStageRef.current, title, {
        orientation,
        perPage,
        fontScale,
        marginPreset,
        showCutLines,
        duplicateSingle: false,
        slotFitMode,
        zoomPct,
      });
    } finally {
      setIsSavingPdf(false);
    }
  };

  const handleSaveToJpeg = async () => {
    if (isSavingJpeg || isSavingPdf || isPrinting) return;
    setIsSavingJpeg(true);
    try {
      await saveElementToJpeg(printStageRef.current, title, {
        orientation,
        perPage,
        fontScale,
        marginPreset,
        showCutLines,
        duplicateSingle: false,
        slotFitMode,
        zoomPct,
      });
    } finally {
      setIsSavingJpeg(false);
    }
  };

  const handleShareCardImageOrDownload = async () => {
    if (isSharingCard || !printStageRef.current) return;
    setIsSharingCard(true);
    setShareNote('');
    try {
      const firstSheet =
        (printStageRef.current.querySelector('.mmps-a4-page-sheet') as HTMLElement) ||
        printStageRef.current;
      const dataUrl = await toJpeg(firstSheet, {
        quality: 0.95,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
      });

      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const safeName =
        title
          .replace(/[^a-zA-Z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 50) || 'MMPS_Document';
      const file = new File([blob], `${safeName}.jpg`, { type: 'image/jpeg' });

      if (
        typeof navigator !== 'undefined' &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title,
          text: defaultShareMessage,
          files: [file],
        });
        setShareNote('✅ डॉक्यूमेंट कार्ड सीधा शेयर किया गया!');
      } else {
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `${safeName}.jpg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setShareNote(
          '✅ कार्ड की HD फोटो डाउनलोड हो गई है! अब "WhatsApp पर भेजें" बटन दबाकर चैट में फोटो अटैच कर दें।'
        );
      }
    } catch {
      setShareNote('⚠️ कृपया "Save to PDF" से डाउनलोड करके WhatsApp पर भेजें।');
    } finally {
      setIsSharingCard(false);
    }
  };

  const renderMiniGridIcon = (num: PrintPerPage, orient: PrintOrientation, active: boolean) => {
    const boxColor = active ? 'bg-[#0B1D51]' : 'bg-white/80';
    if (num === 1) {
      return (
        <span className="inline-flex w-3.5 h-3.5 p-0.5 border border-current rounded-[2px]">
          <span className={`w-full h-full rounded-[1px] ${boxColor}`} />
        </span>
      );
    }
    if (num === 2) {
      return orient === 'LANDSCAPE' ? (
        <span className="inline-grid grid-cols-2 gap-[1.5px] w-4 h-3.5 p-0.5 border border-current rounded-[2px]">
          <span className={`rounded-[1px] ${boxColor}`} />
          <span className={`rounded-[1px] ${boxColor}`} />
        </span>
      ) : (
        <span className="inline-grid grid-rows-2 gap-[1.5px] w-3.5 h-4 p-0.5 border border-current rounded-[2px]">
          <span className={`rounded-[1px] ${boxColor}`} />
          <span className={`rounded-[1px] ${boxColor}`} />
        </span>
      );
    }
    if (num === 3) {
      return orient === 'LANDSCAPE' ? (
        <span className="inline-grid grid-cols-3 gap-[1px] w-4 h-3.5 p-0.5 border border-current rounded-[2px]">
          <span className={`rounded-[1px] ${boxColor}`} />
          <span className={`rounded-[1px] ${boxColor}`} />
          <span className={`rounded-[1px] ${boxColor}`} />
        </span>
      ) : (
        <span className="inline-grid grid-rows-3 gap-[1px] w-3.5 h-4 p-0.5 border border-current rounded-[2px]">
          <span className={`rounded-[1px] ${boxColor}`} />
          <span className={`rounded-[1px] ${boxColor}`} />
          <span className={`rounded-[1px] ${boxColor}`} />
        </span>
      );
    }
    if (num === 4) {
      return (
        <span className="inline-grid grid-cols-2 grid-rows-2 gap-[1.5px] w-4 h-4 p-0.5 border border-current rounded-[2px]">
          <span className={`rounded-[1px] ${boxColor}`} />
          <span className={`rounded-[1px] ${boxColor}`} />
          <span className={`rounded-[1px] ${boxColor}`} />
          <span className={`rounded-[1px] ${boxColor}`} />
        </span>
      );
    }
    if (num === 6) {
      return (
        <span
          className={`inline-grid ${
            orient === 'LANDSCAPE' ? 'grid-cols-3 grid-rows-2 w-4 h-3.5' : 'grid-cols-2 grid-rows-3 w-3.5 h-4'
          } gap-[1px] p-[1.5px] border border-current rounded-[2px]`}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className={`rounded-[0.5px] ${boxColor}`} />
          ))}
        </span>
      );
    }
    if (num === 8 || num === 9 || num === 10) {
      return (
        <span className="inline-grid grid-cols-3 grid-rows-3 gap-[1px] w-4 h-4 p-[1.5px] border border-current rounded-[2px]">
          {Array.from({ length: 9 }).map((_, i) => (
            <span key={i} className={`rounded-[0.5px] ${boxColor}`} />
          ))}
        </span>
      );
    }
    return null;
  };

  const sheetPaddingPx =
    marginPreset === 'TIGHT' ? 8 : marginPreset === 'WIDE' ? 18 : 12;

  const fontBoostClass =
    fontScale === 'XLARGE'
      ? 'mmps-print-card-boost mmps-print-card-boost-xl'
      : fontScale === 'LARGE'
      ? 'mmps-print-card-boost'
      : '';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-3 no-print">
      <div className="bg-white border-2 border-blue-200 rounded-2xl w-full max-w-7xl max-h-[96vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Royal Header & Primary A4 Print Controls Bar */}
        <div className="px-4 py-2.5 bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold tracking-wide truncate">{title}</h3>
              <p className="text-[10px] text-amber-200 font-semibold truncate">
                A4 Precision Full-Width Print Preview ({meta.pageWidthMm}mm × {meta.pageHeightMm}mm)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Orientation Toggle: Portrait vs Landscape */}
            <div className="inline-flex items-center bg-slate-950/45 border border-white/25 rounded-xl p-1 gap-1">
              <span className="text-[10px] font-bold text-amber-200 px-1.5 hidden sm:inline">
                Orientation:
              </span>
              {(
                [
                  ['PORTRAIT', 'Portrait (खड़ा A4)'],
                  ['LANDSCAPE', 'Landscape (आड़ा A4)'],
                ] as Array<[PrintOrientation, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setOrientation(val)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-all ${
                    orientation === val
                      ? 'bg-amber-400 text-slate-950 shadow-xs'
                      : 'text-white/85 hover:bg-white/15'
                  }`}
                >
                  <FileText
                    className={`w-3 h-3 ${val === 'LANDSCAPE' ? 'rotate-90' : ''}`}
                  />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* 2. Documents per A4 Page Toggle: 1, 2, 3, 4, 6, 8, 9, or 10 */}
            <div className="inline-flex flex-wrap items-center bg-slate-950/45 border border-white/25 rounded-xl p-1 gap-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-200 px-1.5 whitespace-nowrap">
                <LayoutGrid className="w-3 h-3 text-amber-300" />
                <span>Multi-Print / A4:</span>
              </span>
              {([1, 2, 3, 4, 6, 8, 9, 10] as PrintPerPage[]).map((num) => {
                const active = perPage === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPerPage(num)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-black cursor-pointer transition-all whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#0B1D51] shadow-xs ring-2 ring-amber-300'
                        : 'text-white/90 hover:bg-white/15'
                    }`}
                    title={`Print ${num} cards/documents on 1 single A4 page`}
                  >
                    {renderMiniGridIcon(num, orientation, active)}
                    <span>{num}/A4</span>
                  </button>
                );
              })}
            </div>

            {/* 3. Direct Print Button */}
            <button
              type="button"
              onClick={() => void handleDirectPrint()}
              disabled={isPrinting || isSavingPdf || isSavingJpeg}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-70 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap shadow-md"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>
                {isPrinting ? 'Printing...' : 'Direct Print (फिक्स A4 प्रिंट)'}
              </span>
            </button>

            {/* 4. Save to PDF Button */}
            <button
              type="button"
              onClick={() => void handleSaveToPdf()}
              disabled={isSavingPdf || isSavingJpeg || isPrinting}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white border border-emerald-300 text-xs font-black cursor-pointer whitespace-nowrap shadow-md"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {isSavingPdf ? 'PDF बन रहा है...' : 'Save to PDF (PDF डाउनलोड)'}
              </span>
            </button>

            {/* 5. Save as HD JPEG Button */}
            <button
              type="button"
              onClick={() => void handleSaveToJpeg()}
              disabled={isSavingJpeg || isSavingPdf || isPrinting}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white border border-sky-300 text-xs font-black cursor-pointer whitespace-nowrap shadow-md"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>
                {isSavingJpeg ? 'JPEG बन रहा है...' : 'HD JPEG (फोटो डाउनलोड)'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Second Precision Bar: Font Size Boost, Printer Margin Spacing, Scissor Cut-Lines & Page Navigator */}
        <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Font Scale Boost */}
            <div className="inline-flex items-center gap-1 bg-white border border-slate-300 rounded-xl p-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0B1D51] px-2">
                <Type className="w-3.5 h-3.5 text-[#D90429]" />
                <span>अक्षर साइज (Font):</span>
              </span>
              {(
                [
                  ['NORMAL', 'A (सामान्य)'],
                  ['LARGE', 'A+ (बड़ा बोल्ड)'],
                  ['XLARGE', 'A++ (अतिरिक्त बड़ा)'],
                ] as Array<[PrintFontScale, string]>
              ).map(([sc, lbl]) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setFontScale(sc)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition ${
                    fontScale === sc
                      ? 'bg-[#0B1D51] text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {/* Printer Margin & Spacing Preset */}
            <div className="inline-flex items-center gap-1 bg-white border border-slate-300 rounded-xl p-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-slate-700 px-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0018A8]" />
                <span>पेपर मार्जिन (Spacing):</span>
              </span>
              {(
                [
                  ['TIGHT', 'Tight (3mm)'],
                  ['STANDARD', 'Standard (4mm)'],
                  ['WIDE', 'Wide (7mm)'],
                ] as Array<[PrintMarginPreset, string]>
              ).map(([preset, lbl]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMarginPreset(preset)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                    marginPreset === preset
                      ? 'bg-[#0018A8] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {/* Scissor Cut-Lines Toggle */}
            {perPage > 1 && (
              <button
                type="button"
                onClick={() => setShowCutLines((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-extrabold cursor-pointer transition ${
                  showCutLines
                    ? 'bg-amber-100 border-amber-400 text-amber-950'
                    : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Scissors className="w-3.5 h-3.5 text-[#D90429]" />
                <span>Cut Lines: {showCutLines ? 'ON (कैंची बॉर्डर)' : 'OFF'}</span>
              </button>
            )}

            {/* Repeat Each Card Multiplier (Bulk Mode: 1x, 2x, 3x, or 6x copies per person) */}
            {items && items.length > 0 && (
              <div className="inline-flex items-center gap-1 bg-white border border-emerald-300 rounded-xl p-1">
                <span className="text-[11px] font-extrabold text-emerald-900 px-1.5 whitespace-nowrap">
                  प्रत्येक की कॉपी:
                </span>
                {([1, 2, 3, 6] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setRepeatEachCopy(cnt)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-black cursor-pointer transition ${
                      repeatEachCopy === cnt
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-700 hover:bg-emerald-50'
                    }`}
                    title={`Repeat each card ${cnt} time(s)`}
                  >
                    ×{cnt}
                  </button>
                ))}
              </div>
            )}

            {/* Aspect Ratio Lock vs Full-Slot Fill Toggle */}
            {perPage > 1 && (
              <div className="inline-flex items-center gap-1 bg-white border border-blue-200 rounded-xl p-1">
                <span className="text-[11px] font-extrabold text-[#0B1D51] px-1.5">
                  Card Fit:
                </span>
                <button
                  type="button"
                  onClick={() => setSlotFitMode('PROPORTIONAL')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                    slotFitMode === 'PROPORTIONAL'
                      ? 'bg-[#0B1D51] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Keep original card proportions without vertical stretching"
                >
                  Proportional (No Stretch)
                </button>
                <button
                  type="button"
                  onClick={() => setSlotFitMode('FILL_SLOT')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                    slotFitMode === 'FILL_SLOT'
                      ? 'bg-[#0B1D51] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Stretch card to fill 100% of slot height"
                >
                  Full Slot Stretch
                </button>
              </div>
            )}

            {/* Live Zoom In / Zoom Out Controls */}
            <div className="inline-flex items-center gap-1.5 bg-white border border-blue-200 rounded-xl px-2.5 py-1">
              <span className="text-[11px] font-extrabold text-[#0B1D51]">
                🔍 Zoom:
              </span>
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.max(75, z - 5))}
                className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs cursor-pointer"
                title="Zoom Out (-5%)"
              >
                −
              </button>
              <input
                type="range"
                min={75}
                max={120}
                step={5}
                value={zoomPct}
                onChange={(e) => setZoomPct(Number(e.target.value))}
                className="w-20 accent-[#D90429] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.min(120, z + 5))}
                className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs cursor-pointer"
                title="Zoom In (+5%)"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setZoomPct(100)}
                className="text-[11px] font-mono font-black text-[#D90429] hover:underline cursor-pointer"
                title="Click to reset zoom to 100%"
              >
                {zoomPct}%
              </button>
            </div>

            {/* Live Logo Size & Transparent Background Controls */}
            <div className="inline-flex items-center gap-1.5 bg-white border border-blue-200 rounded-xl px-2.5 py-1">
              <span className="text-[11px] font-extrabold text-[#0B1D51]">
                🏛️ Logo Zoom:
              </span>
              <input
                type="range"
                min={65}
                max={145}
                step={5}
                value={logoScalePct}
                onChange={(e) => setLogoScalePct(Number(e.target.value))}
                className="w-18 accent-[#0018A8] cursor-pointer"
              />
              <span className="text-[11px] font-mono font-bold text-[#0018A8]">
                {logoScalePct}%
              </span>
              <button
                type="button"
                onClick={() => setLogoTransparentBlend((v) => !v)}
                className={`px-2 py-0.5 rounded text-[10px] font-extrabold cursor-pointer ${
                  logoTransparentBlend
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
                title="Make white background around logos transparent"
              >
                {logoTransparentBlend ? 'Transparent ON' : 'Transparent OFF'}
              </button>
            </div>

            {/* Live Font Style Switcher */}
            <div className="inline-flex items-center gap-1 bg-white border border-blue-200 rounded-xl px-2 py-1">
              <span className="text-[11px] font-extrabold text-[#0B1D51]">
                Font:
              </span>
              <select
                value={fontOverride}
                onChange={(e) =>
                  setFontOverride(
                    e.target.value as 'DEFAULT' | 'SERIF' | 'SANS' | 'CALLIGRAPHY' | 'MONO'
                  )
                }
                className="text-[11px] font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="DEFAULT">Default Font</option>
                <option value="SERIF">Classic Formal Serif</option>
                <option value="SANS">Modern Clean Sans</option>
                <option value="CALLIGRAPHY">Royal Calligraphy</option>
                <option value="MONO">Crisp Tabular Mono</option>
              </select>
            </div>
          </div>

          {/* Multi-Sheet Page Filter & Stepper */}
          {a4Pages.length > 1 && (
            <div className="inline-flex items-center gap-1.5 bg-white border border-blue-200 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setActiveSheetFilter('ALL')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                  safeSheetFilter === 'ALL'
                    ? 'bg-[#D90429] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>All {a4Pages.length} A4 Sheets</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveSheetFilter((prev) =>
                    prev === 'ALL' ? 0 : Math.max(0, prev - 1)
                  )
                }
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                title="Previous A4 Sheet"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono font-bold text-[#0B1D51] px-1">
                {safeSheetFilter === 'ALL'
                  ? `1–${a4Pages.length} / ${a4Pages.length}`
                  : `Sheet ${safeSheetFilter + 1} / ${a4Pages.length}`}
              </span>
              <button
                type="button"
                onClick={() =>
                  setActiveSheetFilter((prev) =>
                    prev === 'ALL'
                      ? Math.min(1, a4Pages.length - 1)
                      : Math.min(a4Pages.length - 1, prev + 1)
                  )
                }
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                title="Next A4 Sheet"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Direct WhatsApp Share Bar for Any Document */}
        <div className="px-4 py-2 bg-gradient-to-r from-emerald-50 via-green-50 to-teal-50 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-900">
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              <span>📲 WhatsApp पर सीधा भेजें:</span>
            </span>
            <div className="inline-flex items-center gap-1 bg-white border border-emerald-300 rounded-xl px-2.5 py-1">
              <Phone className="w-3.5 h-3.5 text-emerald-700" />
              <input
                type="text"
                value={customPhone}
                onChange={(e) => setCustomPhone(e.target.value)}
                placeholder="अभिभावक का WhatsApp नं. (10 अंक)"
                className="w-44 text-xs font-mono font-bold text-slate-900 focus:outline-none"
              />
            </div>
            <a
              href={waDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>
                {formattedWaPhone
                  ? `WhatsApp पर भेजें (${cleanDigits.slice(-10)})`
                  : 'WhatsApp पर भेजें'}
              </span>
            </a>
            <button
              type="button"
              onClick={handleShareCardImageOrDownload}
              disabled={isSharingCard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold cursor-pointer transition"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>
                {isSharingCard
                  ? 'तैयार हो रहा है...'
                  : '📎 कार्ड फोटो शेयर / डाउनलोड करें'}
              </span>
            </button>
          </div>
          {shareNote ? (
            <span className="text-[11px] font-bold text-emerald-800">{shareNote}</span>
          ) : (
            <span className="text-[11px] font-bold text-amber-950">
              📄 सक्रिय A4 ग्रिड:{' '}
              <strong className="text-[#0018A8]">
                A4 {orientation} ({meta.pageWidthMm}×{meta.pageHeightMm}mm)
              </strong>{' '}
              · <strong className="text-[#D90429]">{meta.gridLabelHi}</strong> · कुल A4 पेज:{' '}
              <strong>{a4Pages.length}</strong> (प्रत्येक कार्ड: {meta.slotWidthMm}×{meta.slotHeightMm}mm · 100% Full Width)
            </span>
          )}
        </div>

        {/* Optional Custom Toolbar (e.g. ID Card Color Theme Switcher) */}
        {toolbar && <div className="px-4 pt-2.5 bg-slate-100">{toolbar}</div>}

        {/* Scrollable A4 Stage Preview */}
        <div className="p-3 sm:p-5 overflow-y-auto bg-gradient-to-br from-slate-300 via-blue-100/80 to-rose-100/80 flex-1">
          <div
            ref={printStageRef}
            id="mmps-print-modal-stage"
            className={`space-y-6 ${fontBoostClass}`}
          >
            <style>{`
              #mmps-print-modal-stage img {
                object-fit: contain !important;
                ${logoTransparentBlend ? 'mix-blend-mode: multiply;' : ''}
              }
              ${
                logoScalePct !== 100
                  ? `#mmps-print-modal-stage header img, #mmps-print-modal-stage .mmps-multi-up-cell img[alt*="School"], #mmps-print-modal-stage .mmps-multi-up-cell img[alt*="Logo"] { transform: scale(${(
                      logoScalePct / 100
                    ).toFixed(2)}); transform-origin: left center; }`
                  : ''
              }
              ${
                fontOverride === 'SERIF'
                  ? `#mmps-print-modal-stage, #mmps-print-modal-stage * { font-family: Georgia, "Times New Roman", "Noto Serif Devanagari", serif !important; }`
                  : fontOverride === 'SANS'
                  ? `#mmps-print-modal-stage, #mmps-print-modal-stage * { font-family: "Plus Jakarta Sans", "DM Sans", "Noto Sans Devanagari", sans-serif !important; }`
                  : fontOverride === 'CALLIGRAPHY'
                  ? `#mmps-print-modal-stage, #mmps-print-modal-stage * { font-family: "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif !important; }`
                  : fontOverride === 'MONO'
                  ? `#mmps-print-modal-stage, #mmps-print-modal-stage * { font-family: "JetBrains Mono", "Courier New", monospace !important; }`
                  : ''
              }
              ${
                zoomPct !== 100
                  ? `#mmps-print-modal-stage .mmps-multi-up-cell > * { zoom: ${(
                      zoomPct / 100
                    ).toFixed(2)}; }`
                  : ''
              }
            `}</style>
            {a4Pages.map((pageCards, pageIdx) => {
              const isLastPage = pageIdx === a4Pages.length - 1;
              const isHiddenInPreview =
                safeSheetFilter !== 'ALL' && safeSheetFilter !== pageIdx;

              return (
                <div
                  key={`a4_page_${pageIdx}`}
                  data-per-page={perPage}
                  data-orientation={orientation}
                  style={{
                    padding: `${sheetPaddingPx}px`,
                    ...(isHiddenInPreview ? { display: 'none' } : {}),
                  }}
                  className={`mmps-a4-page-sheet ${
                    !isLastPage ? 'mmps-page-break' : ''
                  } relative mx-auto bg-white rounded-xl shadow-2xl border-2 border-slate-400/80 transition-all w-full ${
                    orientation === 'LANDSCAPE' ? 'max-w-[1160px]' : 'max-w-[920px]'
                  }`}
                >
                  {/* Non-printing A4 Paper Header Ruler */}
                  <div className="no-print mb-2 pb-1.5 border-b border-dashed border-slate-300 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono font-extrabold text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-[#0B1D51] text-white">
                        A4 SHEET #{pageIdx + 1} / {a4Pages.length}
                      </span>
                      <span>
                        {orientation} ({meta.pageWidthMm}mm × {meta.pageHeightMm}mm · 100% Full Paper Coverage)
                      </span>
                    </span>
                    <span className="text-[#D90429]">
                      {perPage} DOCS / A4 ({meta.columns}×{meta.rows} FULL-WIDTH GRID · {meta.slotWidthMm}×{meta.slotHeightMm}mm SLOT)
                    </span>
                  </div>

                  {/* Automatic CSS Grid Container for 1, 2, 3, 4, 6, 8, 9, or 10 Documents per A4 Page */}
                  <div
                    className="relative w-full"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${meta.columns}, minmax(0, 1fr))`,
                      gap: `${showCutLines && perPage > 1 ? Math.max(12, meta.gapPx) : meta.gapPx}px`,
                      width: '100%',
                      alignItems: 'stretch',
                    }}
                  >
                    {pageCards.map((cardNode, cellIdx) => {
                      const showCutBox = showCutLines && perPage > 1;
                      return (
                        <div
                          key={`cell_${pageIdx}_${cellIdx}`}
                          className="mmps-multi-up-cell relative w-full"
                          style={{
                            width: '100%',
                            boxSizing: 'border-box',
                            breakInside: 'avoid',
                            pageBreakInside: 'avoid',
                            ...(showCutBox
                              ? {
                                  padding: perPage >= 6 ? '6px' : '8px',
                                  border: '1.5px dashed #7f8c8d',
                                  borderRadius: '10px',
                                  backgroundColor: '#ffffff',
                                }
                              : {}),
                          }}
                        >
                          {showCutBox && (
                            <span
                              aria-hidden="true"
                              className="no-print absolute -top-2.5 left-3.5 px-1 bg-white text-slate-600 text-[12px] leading-none font-bold select-none"
                            >
                              ✂
                            </span>
                          )}
                          <div data-card-content="true" className="w-full h-full">
                            {cardNode}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
