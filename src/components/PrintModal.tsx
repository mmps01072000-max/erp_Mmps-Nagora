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
} from 'lucide-react';
import { toJpeg } from 'html-to-image';
import {
  PrintOrientation,
  PrintPerPage,
  chunkItemsForPages,
  getMultiUpGridMeta,
  printElementWithStyles,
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
  whatsappPhone = '',
  whatsappText = '',
  studentName = '',
}) => {
  const [orientation, setOrientation] = useState<PrintOrientation>(defaultOrientation);
  const [perPage, setPerPage] = useState<PrintPerPage>(defaultPerPage);
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isSharingCard, setIsSharingCard] = useState(false);
  const [customPhone, setCustomPhone] = useState<string>(whatsappPhone);
  const [shareNote, setShareNote] = useState<string>('');
  const printStageRef = useRef<HTMLDivElement>(null);

  const meta = getMultiUpGridMeta(orientation, perPage);

  // Build the array of cards to arrange on A4 pages:
  // - If `items` (bulk or single card list) is passed, chunk those items by `perPage` (1, 2, 3, or 4 per A4 page).
  // - If a single `children` document is passed, repeat it `perPage` times on 1 A4 page.
  const effectiveItems: React.ReactNode[] =
    items && items.length > 0
      ? items
      : children
      ? Array.from({ length: perPage }, (_, idx) => (
          <React.Fragment key={`copy_${idx}`}>{children}</React.Fragment>
        ))
      : [];

  const a4Pages = chunkItemsForPages(effectiveItems, perPage);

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

  const handleDirectPrint = () => {
    if (isPrinting) return;
    setIsPrinting(true);
    try {
      printElementWithStyles(printStageRef.current, title, {
        orientation,
        perPage,
        duplicateSingle: false,
      });
    } finally {
      setTimeout(() => setIsPrinting(false), 1200);
    }
  };

  const handleSaveToPdf = async () => {
    if (isSavingPdf) return;
    setIsSavingPdf(true);
    try {
      await saveElementToPdf(printStageRef.current, title, {
        orientation,
        perPage,
        duplicateSingle: false,
      });
    } finally {
      setIsSavingPdf(false);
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

  const getLayoutLabel = (orient: PrintOrientation, count: PrintPerPage): string => {
    if (count === 1) return '1 Full A4 Sheet (पूरे पेज पर 1)';
    if (count === 2) {
      return orient === 'LANDSCAPE'
        ? '2 Side-by-Side (बाएँ-दाएँ 2 बराबर कार्ड)'
        : '2 Top-Bottom (ऊपर-नीचे 2 बराबर कार्ड)';
    }
    if (count === 3) {
      return orient === 'LANDSCAPE'
        ? '3 Cards Fixed Landscape (2 ऊपर + 1 नीचे चौड़ा)'
        : '3 Stacked Rows Portrait (ऊपर-मध्य-नीचे 3 बराबर कार्ड)';
    }
    return '4 Quad Grid (2×2 बराबर 4 कार्ड 1 A4 पेज पर)';
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 no-print">
      <div className="bg-white border-2 border-blue-200 rounded-2xl w-full max-w-6xl max-h-[95vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Royal Header & Print Controls Bar */}
        <div className="px-4 py-3 bg-gradient-to-r from-[#0B1D51] via-[#0018A8] to-[#D90429] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <h3 className="text-sm font-extrabold tracking-wide truncate">{title}</h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Orientation Toggle: Portrait vs Landscape */}
            <div className="inline-flex items-center bg-slate-950/40 border border-white/20 rounded-xl p-1 gap-1">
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

            {/* 2. Copies / Cards per A4 Page: 1, 2, 3, 4 */}
            <div className="inline-flex items-center bg-slate-950/40 border border-white/20 rounded-xl p-1 gap-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-200 px-1.5">
                <LayoutGrid className="w-3 h-3 text-amber-300" />
                <span>1 A4 पर प्रिंट:</span>
              </span>
              {([1, 2, 3, 4] as PrintPerPage[]).map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setPerPage(num)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition-all ${
                    perPage === num
                      ? 'bg-white text-[#0B1D51] shadow-xs'
                      : 'text-white/85 hover:bg-white/15'
                  }`}
                  title={`Print ${num} document(s) on 1 single A4 page`}
                >
                  {num} / A4
                </button>
              ))}
            </div>

            {/* 3. Direct Print Button */}
            <button
              type="button"
              onClick={handleDirectPrint}
              disabled={isPrinting}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-70 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap shadow-md"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isPrinting ? 'Preparing A4...' : 'Direct Print (फिक्स A4 प्रिंट)'}</span>
            </button>

            {/* 4. Save to PDF Button */}
            <button
              type="button"
              onClick={handleSaveToPdf}
              disabled={isSavingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white border border-emerald-300 text-xs font-black cursor-pointer whitespace-nowrap shadow-md"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {isSavingPdf ? 'Generating PDF...' : 'Save to PDF (PDF डाउनलोड)'}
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
            <span className="text-[11px] font-semibold text-emerald-800">
              1-क्लिक में प्रवेश पत्र, रिजल्ट, TC या आईडी कार्ड सीधा अभिभावक के WhatsApp पर भेजें।
            </span>
          )}
        </div>

        {/* Info Banner */}
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-[11px] font-bold text-amber-950 flex flex-wrap items-center justify-between gap-2">
          <span>
            📄 सक्रिय A4 लेआउट:{' '}
            <strong className="text-[#0018A8]">
              A4 {orientation === 'LANDSCAPE' ? 'Landscape (आड़ा 297×210mm)' : 'Portrait (खड़ा 210×297mm)'}
            </strong>{' '}
            ·{' '}
            <strong className="text-[#D90429]">
              {getLayoutLabel(orientation, perPage)}
            </strong>{' '}
            · कुल A4 शीट्स: <strong>{a4Pages.length}</strong>
          </span>
          <span className="text-slate-700">
            🖨️ प्रिंटर टिप: प्रिंट डायलॉग में Paper Size = <strong>A4</strong> और Orientation ={' '}
            <strong>{orientation === 'LANDSCAPE' ? 'Landscape' : 'Portrait'}</strong> चुनें।
          </span>
        </div>

        {/* Optional Custom Toolbar (e.g. ID Card Color Theme Switcher) */}
        {toolbar && <div className="px-4 pt-3 bg-slate-100">{toolbar}</div>}

        {/* Scrollable A4 Stage Preview */}
        <div className="p-4 sm:p-6 overflow-y-auto bg-gradient-to-br from-blue-100/70 via-slate-200/80 to-rose-100/70 flex-1">
          <div ref={printStageRef} className="space-y-6">
            {a4Pages.map((pageCards, pageIdx) => {
              const isLastPage = pageIdx === a4Pages.length - 1;
              return (
                <div
                  key={`a4_page_${pageIdx}`}
                  data-per-page={perPage}
                  data-orientation={orientation}
                  className={`mmps-a4-page-sheet ${
                    !isLastPage ? 'mmps-page-break' : ''
                  } mx-auto bg-white rounded-xl shadow-lg border border-slate-300 p-3 sm:p-4 transition-all ${
                    orientation === 'LANDSCAPE' ? 'max-w-[1120px]' : 'max-w-[830px]'
                  }`}
                >
                  <div className="no-print mb-2 pb-1.5 border-b border-dashed border-slate-200 flex items-center justify-between text-[10px] font-mono font-bold text-slate-500">
                    <span>
                      A4 SHEET #{pageIdx + 1} OF {a4Pages.length} ({orientation} · {orientation === 'LANDSCAPE' ? '297mm × 210mm' : '210mm × 297mm'})
                    </span>
                    <span>
                      {perPage} PER A4 PAGE ({meta.columns}×{meta.rows} FIXED A4 GRID)
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${meta.columns}, minmax(0, 1fr))`,
                      gap: `${meta.gapPx}px`,
                      width: '100%',
                      alignItems: 'stretch',
                    }}
                  >
                    {pageCards.map((cardNode, cellIdx) => {
                      const isThirdInLandscape3Up =
                        perPage === 3 &&
                        orientation === 'LANDSCAPE' &&
                        cellIdx === 2 &&
                        pageCards.length === 3;
                      return (
                        <div
                          key={`cell_${pageIdx}_${cellIdx}`}
                          className="mmps-multi-up-cell"
                          style={{
                            zoom: meta.zoom,
                            width: '100%',
                            boxSizing: 'border-box',
                            breakInside: 'avoid',
                            pageBreakInside: 'avoid',
                            ...(isThirdInLandscape3Up
                              ? {
                                  gridColumn: 'span 2',
                                  maxWidth: '68%',
                                  margin: '0 auto',
                                }
                              : {}),
                          }}
                        >
                          {cardNode}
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
