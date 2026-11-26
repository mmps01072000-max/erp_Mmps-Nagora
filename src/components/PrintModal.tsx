import React, { useRef, useState } from 'react';
import {
  Printer,
  Download,
  X,
  Sparkles,
  FileText,
  LayoutGrid,
} from 'lucide-react';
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
}

export const PrintModal: React.FC<PrintModalProps> = ({
  title,
  onClose,
  children,
  items,
  toolbar,
  defaultOrientation = 'PORTRAIT',
  defaultPerPage = 1,
}) => {
  const [orientation, setOrientation] = useState<PrintOrientation>(defaultOrientation);
  const [perPage, setPerPage] = useState<PrintPerPage>(defaultPerPage);
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const printStageRef = useRef<HTMLDivElement>(null);

  const meta = getMultiUpGridMeta(orientation, perPage);

  // Build the array of cards to arrange on A4 pages:
  // - If `items` (bulk mode) is passed, chunk those items by `perPage` (1, 2, 3, or 4 per A4 page).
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

  const handleDirectPrint = () => {
    printElementWithStyles(printStageRef.current, title, {
      orientation,
      perPage,
      duplicateSingle: false,
    });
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
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap shadow-md"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Direct Print (सीधा प्रिंट)</span>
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

        {/* Info Banner */}
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-[11px] font-bold text-amber-950 flex flex-wrap items-center justify-between gap-2">
          <span>
            📄 सक्रिय सेटिंग:{' '}
            <strong className="text-[#0018A8]">
              A4 {orientation === 'LANDSCAPE' ? 'Landscape (आड़ा पेज)' : 'Portrait (खड़ा पेज)'}
            </strong>{' '}
            ·{' '}
            <strong className="text-[#D90429]">
              1 A4 पेपर पर {perPage} {items && items.length > 0 ? 'कार्ड/डॉक्यूमेंट' : 'प्रिंट (Copies)'}
            </strong>{' '}
            · कुल A4 शीट्स: <strong>{a4Pages.length}</strong>
          </span>
          <span className="text-slate-600">
            Tip: &ldquo;Direct Print&rdquo; से सीधा प्रिंटर खुलेगा, और &ldquo;Save to PDF&rdquo; से तुरंत A4 PDF फ़ाइल आपके कंप्यूटर/मोबाइल में सेव होगी।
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
                  className={`mmps-a4-page-sheet ${
                    !isLastPage ? 'mmps-page-break' : ''
                  } mx-auto bg-white rounded-xl shadow-lg border border-slate-300 p-3 sm:p-4 transition-all ${
                    orientation === 'LANDSCAPE' ? 'max-w-[1100px]' : 'max-w-[820px]'
                  }`}
                >
                  <div className="no-print mb-2 pb-1.5 border-b border-dashed border-slate-200 flex items-center justify-between text-[10px] font-mono font-bold text-slate-500">
                    <span>
                      A4 SHEET #{pageIdx + 1} OF {a4Pages.length} ({orientation})
                    </span>
                    <span>
                      {perPage} PER A4 PAGE ({meta.columns} COL GRID)
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${meta.columns}, minmax(0, 1fr))`,
                      gap: `${meta.gapPx}px`,
                      width: '100%',
                      alignItems: 'start',
                    }}
                  >
                    {pageCards.map((cardNode, cellIdx) => (
                      <div
                        key={`cell_${pageIdx}_${cellIdx}`}
                        className="mmps-multi-up-cell"
                        style={{
                          zoom: meta.zoom,
                          width: '100%',
                          boxSizing: 'border-box',
                          breakInside: 'avoid',
                          pageBreakInside: 'avoid',
                        }}
                      >
                        {cardNode}
                      </div>
                    ))}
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
