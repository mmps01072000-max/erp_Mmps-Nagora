import { toJpeg } from 'html-to-image';
import { jsPDF } from 'jspdf';

export type PrintOrientation = 'PORTRAIT' | 'LANDSCAPE';
export type PrintPerPage = 1 | 2 | 3 | 4 | 6 | 8 | 9 | 10;
export type PrintFontScale = 'NORMAL' | 'LARGE' | 'XLARGE';
export type PrintMarginPreset = 'TIGHT' | 'STANDARD' | 'WIDE';

export interface PrintLayoutOptions {
  orientation?: PrintOrientation;
  perPage?: PrintPerPage;
  /**
   * Font scale preset so printed text is large, crisp, and legible even in 3/A4 or 4/A4 mode.
   */
  fontScale?: PrintFontScale;
  /**
   * Printer outer margin & inter-card gap preset.
   */
  marginPreset?: PrintMarginPreset;
  /**
   * Whether to render dashed scissor cut lines between multi-up cards.
   */
  showCutLines?: boolean;
  /**
   * When true and printing a single document/element with perPage > 1,
   * automatically repeats the document 2, 3, or 4 times on 1 single A4 sheet.
   */
  duplicateSingle?: boolean;
  /**
   * Optional raw @page size override (e.g. 'A5 portrait' or 'legal portrait')
   */
  pageSizeCss?: string;
  /**
   * When true, embeds PDF OpenAction /Print instruction into the generated PDF
   */
  autoPrintPdf?: boolean;
  /**
   * Optional content zoom percentage (70 to 125, default 100).
   * Zooming out (< 100) adds extra margin around the card/document so borders & logos never clip.
   */
  zoomPct?: number;
  /**
   * Controls how multi-up cards fit into A4 grid slots:
   * - 'PROPORTIONAL' (default): Preserves card aspect ratio so horizontal ID cards/slips never stretch vertically.
   * - 'FILL_SLOT': Stretches card to fill 100% of slot width and height.
   */
  slotFitMode?: 'PROPORTIONAL' | 'FILL_SLOT';
}

export interface MultiUpGridMeta {
  columns: number;
  rows: number;
  gapPx: number;
  marginMm: number;
  gapMm: number;
  pageSizeCss: string;
  pageWidthMm: number;
  pageHeightMm: number;
  slotWidthMm: number;
  slotHeightMm: number;
  gridLabelEn: string;
  gridLabelHi: string;
  /**
   * Optimal offscreen layout width (in px) for capturing each card so its aspect ratio
   * matches the target A4 slot in Portrait or Landscape and fills 100% of the card box.
   */
  cardCanvasWidthPx: number;
}

/**
 * Computes the exact grid columns, rows, millimeter dimensions, and offscreen card width so that
 * 1, 2, 3, or 4 full-featured school documents (Admit Cards, Report Cards, ID Cards, Fee Receipts,
 * Certificates) fit cleanly on 1 single A4 page in Portrait or Landscape.
 */
export function getMultiUpGridMeta(
  orientation: PrintOrientation = 'PORTRAIT',
  perPage: PrintPerPage = 1,
  fontScale: PrintFontScale = 'LARGE',
  marginPreset: PrintMarginPreset = 'STANDARD'
): MultiUpGridMeta {
  const isLandscape = orientation === 'LANDSCAPE';
  const pageSizeCss = isLandscape ? 'A4 landscape' : 'A4 portrait';
  const pageWidthMm = isLandscape ? 297 : 210;
  const pageHeightMm = isLandscape ? 210 : 297;

  const marginMm = marginPreset === 'TIGHT' ? 3 : marginPreset === 'WIDE' ? 7 : 4;
  const gapMm = perPage === 1 ? 0 : marginPreset === 'TIGHT' ? 2.5 : marginPreset === 'WIDE' ? 5 : 3.5;
  const gapPx = perPage === 1 ? 0 : marginPreset === 'TIGHT' ? 8 : marginPreset === 'WIDE' ? 16 : 12;

  // Smaller capture canvas width = larger relative font size when scaled into the A4 slot
  const fontWidthFactor = fontScale === 'XLARGE' ? 0.9 : fontScale === 'NORMAL' ? 1.1 : 1.0;

  const usableW = pageWidthMm - marginMm * 2;
  const usableH = pageHeightMm - marginMm * 2;

  if (perPage === 1) {
    return {
      columns: 1,
      rows: 1,
      gapPx: 0,
      marginMm,
      gapMm: 0,
      pageSizeCss,
      pageWidthMm,
      pageHeightMm,
      slotWidthMm: Number(usableW.toFixed(1)),
      slotHeightMm: Number(usableH.toFixed(1)),
      gridLabelEn: `1×1 Full A4 ${isLandscape ? 'Landscape' : 'Portrait'}`,
      gridLabelHi: `पूरे A4 पेज पर 1 डॉक्यूमेंट (${Math.round(usableW)}×${Math.round(usableH)}mm)`,
      cardCanvasWidthPx: Math.round((isLandscape ? 1020 : 790) * fontWidthFactor),
    };
  }

  if (perPage === 2) {
    if (isLandscape) {
      const slotW = Number(((usableW - gapMm) / 2).toFixed(1));
      const slotH = Number(usableH.toFixed(1));
      return {
        columns: 2,
        rows: 1,
        gapPx,
        marginMm,
        gapMm,
        pageSizeCss,
        pageWidthMm,
        pageHeightMm,
        slotWidthMm: slotW,
        slotHeightMm: slotH,
        gridLabelEn: '2×1 Side-by-Side Landscape Grid',
        gridLabelHi: `बाएँ-दाएँ 2 बराबर कार्ड (${slotW}×${slotH}mm)`,
        cardCanvasWidthPx: Math.round(620 * fontWidthFactor),
      };
    } else {
      const slotW = Number(usableW.toFixed(1));
      const slotH = Number(((usableH - gapMm) / 2).toFixed(1));
      return {
        columns: 1,
        rows: 2,
        gapPx,
        marginMm,
        gapMm,
        pageSizeCss,
        pageWidthMm,
        pageHeightMm,
        slotWidthMm: slotW,
        slotHeightMm: slotH,
        gridLabelEn: '1×2 Top-Bottom Portrait Grid (Full Page Width)',
        gridLabelHi: `पूरे A4 की चौड़ाई में ऊपर-नीचे 2 बराबर कार्ड (${slotW}×${slotH}mm)`,
        cardCanvasWidthPx: Math.round(820 * fontWidthFactor),
      };
    }
  }

  if (perPage === 3) {
    if (isLandscape) {
      const slotW = Number(((usableW - gapMm * 2) / 3).toFixed(1));
      const slotH = Number(usableH.toFixed(1));
      return {
        columns: 3,
        rows: 1,
        gapPx,
        marginMm,
        gapMm,
        pageSizeCss,
        pageWidthMm,
        pageHeightMm,
        slotWidthMm: slotW,
        slotHeightMm: slotH,
        gridLabelEn: '3×1 Full-Width Landscape Grid (3 Equal Columns)',
        gridLabelHi: `पूरे A4 लैंडस्केप पर 3 बराबर कॉलम (${slotW}×${slotH}mm)`,
        cardCanvasWidthPx: Math.round(560 * fontWidthFactor),
      };
    } else {
      const slotW = Number(usableW.toFixed(1));
      const slotH = Number(((usableH - gapMm * 2) / 3).toFixed(1));
      return {
        columns: 1,
        rows: 3,
        gapPx: Math.max(6, gapPx - 2),
        marginMm,
        gapMm,
        pageSizeCss,
        pageWidthMm,
        pageHeightMm,
        slotWidthMm: slotW,
        slotHeightMm: slotH,
        gridLabelEn: '1×3 Full-Width Stacked Portrait Grid (100% A4 Width)',
        gridLabelHi: `पूरे A4 की 100% चौड़ाई में ऊपर-मध्य-नीचे 3 बराबर कार्ड (${slotW}×${slotH}mm)`,
        cardCanvasWidthPx: Math.round(920 * fontWidthFactor),
      };
    }
  }

  // perPage === 4, 6, 8, 9, or 10 -> Precision Multi-Up Grid on 1 A4 Sheet
  const gridMap: Record<4 | 6 | 8 | 9 | 10, { cols: number; rows: number; canvasWPortrait: number; canvasWLandscape: number }> = {
    4: { cols: 2, rows: 2, canvasWPortrait: 620, canvasWLandscape: 720 },
    6: { cols: isLandscape ? 3 : 2, rows: isLandscape ? 2 : 3, canvasWPortrait: 540, canvasWLandscape: 560 },
    8: { cols: isLandscape ? 4 : 2, rows: isLandscape ? 2 : 4, canvasWPortrait: 520, canvasWLandscape: 500 },
    9: { cols: 3, rows: 3, canvasWPortrait: 480, canvasWLandscape: 520 },
    10: { cols: isLandscape ? 5 : 2, rows: isLandscape ? 2 : 5, canvasWPortrait: 500, canvasWLandscape: 470 },
  };
  const chosen = gridMap[perPage as 4 | 6 | 8 | 9 | 10] || gridMap[4];
  const denseGapMm = perPage >= 6 ? Math.max(2, gapMm - 0.5) : gapMm;
  const denseGapPx = perPage >= 6 ? Math.max(8, gapPx - 2) : gapPx;
  const slotW = Number(((usableW - denseGapMm * (chosen.cols - 1)) / chosen.cols).toFixed(1));
  const slotH = Number(((usableH - denseGapMm * (chosen.rows - 1)) / chosen.rows).toFixed(1));
  return {
    columns: chosen.cols,
    rows: chosen.rows,
    gapPx: denseGapPx,
    marginMm,
    gapMm: denseGapMm,
    pageSizeCss,
    pageWidthMm,
    pageHeightMm,
    slotWidthMm: slotW,
    slotHeightMm: slotH,
    gridLabelEn: `${chosen.cols}×${chosen.rows} Multi-Print A4 ${isLandscape ? 'Landscape' : 'Portrait'} (${perPage}/A4)`,
    gridLabelHi: `पूरे A4 पर ${chosen.cols}×${chosen.rows} बराबर ${perPage} कार्ड (${slotW}×${slotH}mm प्रत्येक)`,
    cardCanvasWidthPx: Math.round((isLandscape ? chosen.canvasWLandscape : chosen.canvasWPortrait) * fontWidthFactor),
  };
}

/**
 * Helper to split an array of items into A4 page chunks of size `perPage` (1, 2, 3, or 4).
 */
export function chunkItemsForPages<T>(items: T[], perPage: number): T[][] {
  const size = Math.max(1, perPage);
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    pages.push(items.slice(i, i + size));
  }
  return pages;
}

/**
 * Wraps an array of HTML strings into chunked A4 page sheets with automatic page breaks.
 * Zero CSS `zoom` is used here so every card fills 100% of its grid slot!
 */
export function buildMultiUpPagesHtml(
  itemHtmlList: string[],
  orientation: PrintOrientation = 'PORTRAIT',
  perPage: PrintPerPage = 1
): string {
  const meta = getMultiUpGridMeta(orientation, perPage);
  const pages = chunkItemsForPages(itemHtmlList, perPage);

  return pages
    .map((pageItems, pageIdx) => {
      const isLastPage = pageIdx === pages.length - 1;
      const gridStyle = [
        'display: grid',
        `grid-template-columns: repeat(${meta.columns}, minmax(0, 1fr))`,
        `gap: ${meta.gapPx}px`,
        'width: 100%',
        'align-items: stretch',
        'box-sizing: border-box',
      ].join('; ');

      const cellsHtml = pageItems
        .map((itemHtml) => {
          return `
          <div class="mmps-multi-up-cell" style="width: 100%; box-sizing: border-box; break-inside: avoid; page-break-inside: avoid;">
            ${itemHtml}
          </div>`;
        })
        .join('\n');

      return `
        <div class="mmps-a4-page-sheet ${!isLastPage ? 'mmps-page-break' : ''}" data-per-page="${perPage}" data-orientation="${orientation}" style="${gridStyle}">
          ${cellsHtml}
        </div>
      `;
    })
    .join('\n');
}

/**
 * Shows a non-blocking floating toast notification for Print & PDF actions.
 */
export function showPrintStatusBanner(
  message: string,
  tone: 'loading' | 'success' | 'info' = 'info',
  durationMs: number = 4500
): void {
  let banner = document.getElementById('mmps-print-status-toast') as HTMLDivElement | null;
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'mmps-print-status-toast';
    banner.className = 'no-print';
    document.body.appendChild(banner);
  }

  const bg =
    tone === 'loading'
      ? 'linear-gradient(90deg, #0B1D51, #0018A8)'
      : tone === 'success'
      ? 'linear-gradient(90deg, #065F46, #047857)'
      : 'linear-gradient(90deg, #0B1D51, #D90429)';

  banner.style.cssText = [
    'position: fixed',
    'bottom: 20px',
    'right: 20px',
    'z-index: 99999',
    `background: ${bg}`,
    'color: #ffffff',
    'padding: 12px 18px',
    'border-radius: 14px',
    'border: 2px solid #FCD34D',
    'box-shadow: 0 12px 30px rgba(11, 29, 81, 0.35)',
    'font-family: Inter, sans-serif',
    'font-size: 12px',
    'font-weight: 800',
    'max-width: 440px',
    'line-height: 1.45',
    'display: flex',
    'align-items: center',
    'gap: 10px',
    'transition: all 0.2s ease',
  ].join('; ');

  banner.innerHTML = `
    <span style="font-size: 16px;">${
      tone === 'loading' ? '⏳' : tone === 'success' ? '✅' : '🖨️'
    }</span>
    <div style="flex: 1;">${message}</div>
    <button type="button" id="mmps-print-toast-close" style="background: rgba(255,255,255,0.2); border: none; color: #fff; border-radius: 6px; padding: 2px 7px; cursor: pointer; font-weight: 900;">✕</button>
  `;

  const closeBtn = document.getElementById('mmps-print-toast-close');
  if (closeBtn) {
    closeBtn.onclick = () => {
      if (banner) banner.style.display = 'none';
    };
  }

  if (durationMs > 0) {
    setTimeout(() => {
      if (banner && banner.innerHTML.includes(message)) {
        banner.style.display = 'none';
      }
    }, durationMs);
  }
}

export interface PdfSlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Computes the exact millimeter slot rectangles on an A4 page (210x297mm or 297x210mm)
 * for 1, 2, 3, or 4 documents per single A4 page.
 */
export function getPdfPageSlots(
  orientation: PrintOrientation,
  perPage: PrintPerPage,
  marginPreset: PrintMarginPreset = 'STANDARD'
): { pageW: number; pageH: number; slots: PdfSlotRect[] } {
  const isLandscape = orientation === 'LANDSCAPE';
  const pageW = isLandscape ? 297 : 210;
  const pageH = isLandscape ? 210 : 297;
  const margin = marginPreset === 'TIGHT' ? 3 : marginPreset === 'WIDE' ? 7 : 4;
  const gap = marginPreset === 'TIGHT' ? 2.5 : marginPreset === 'WIDE' ? 5 : 3.5;
  const usableW = pageW - margin * 2;
  const usableH = pageH - margin * 2;

  if (perPage === 1) {
    return {
      pageW,
      pageH,
      slots: [{ x: margin, y: margin, w: usableW, h: usableH }],
    };
  }

  if (perPage === 2) {
    if (isLandscape) {
      // 2 side-by-side halves on A4 Landscape covering 100% width
      const slotW = (usableW - gap) / 2;
      return {
        pageW,
        pageH,
        slots: [
          { x: margin, y: margin, w: slotW, h: usableH },
          { x: margin + slotW + gap, y: margin, w: slotW, h: usableH },
        ],
      };
    } else {
      // 2 top & bottom halves on A4 Portrait covering 100% width
      const slotH = (usableH - gap) / 2;
      return {
        pageW,
        pageH,
        slots: [
          { x: margin, y: margin, w: usableW, h: slotH },
          { x: margin, y: margin + slotH + gap, w: usableW, h: slotH },
        ],
      };
    }
  }

  if (perPage === 3) {
    if (isLandscape) {
      // 3 equal full-height columns across 100% of A4 Landscape width
      const slotW = (usableW - gap * 2) / 3;
      return {
        pageW,
        pageH,
        slots: [
          { x: margin, y: margin, w: slotW, h: usableH },
          { x: margin + slotW + gap, y: margin, w: slotW, h: usableH },
          { x: margin + (slotW + gap) * 2, y: margin, w: slotW, h: usableH },
        ],
      };
    } else {
      // 3 stacked horizontal slots (Top, Middle, Bottom) covering 100% width of A4 Portrait
      const slotH = (usableH - gap * 2) / 3;
      return {
        pageW,
        pageH,
        slots: [
          { x: margin, y: margin, w: usableW, h: slotH },
          { x: margin, y: margin + slotH + gap, w: usableW, h: slotH },
          { x: margin, y: margin + (slotH + gap) * 2, w: usableW, h: slotH },
        ],
      };
    }
  }

  // perPage === 4, 6, 8, 9, 10 -> Exact multi-up slots using grid meta
  const gridMeta = getMultiUpGridMeta(orientation, perPage, 'LARGE', marginPreset);
  const cols = gridMeta.columns;
  const rows = gridMeta.rows;
  const g = gridMeta.gapMm;
  const slotW = (usableW - g * (cols - 1)) / cols;
  const slotH = (usableH - g * (rows - 1)) / rows;
  const slots: PdfSlotRect[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({
        x: margin + c * (slotW + g),
        y: margin + r * (slotH + g),
        w: slotW,
        h: slotH,
      });
    }
  }
  return { pageW, pageH, slots };
}

/**
 * Captures a DOM node into a high-resolution JPEG data URL inside an isolated offscreen
 * container of exact width `targetCanvasWidthPx`.
 */
async function captureNodeToJpeg(
  node: HTMLElement,
  targetCanvasWidthPx: number = 840,
  fontScale: PrintFontScale = 'LARGE'
): Promise<{ dataUrl: string; width: number; height: number }> {
  let stage = document.getElementById('mmps-capture-offscreen-host') as HTMLDivElement | null;
  if (!stage) {
    stage = document.createElement('div');
    stage.id = 'mmps-capture-offscreen-host';
    stage.className = 'no-print';
    document.body.appendChild(stage);
  }

  const targetW = Math.max(460, Math.round(targetCanvasWidthPx));
  stage.style.cssText = [
    'position: fixed',
    'left: -12000px',
    'top: 0',
    `width: ${targetW}px`,
    'background: #ffffff',
    'margin: 0',
    'padding: 0',
    'z-index: -9999',
    'pointer-events: none',
  ].join('; ');

  const clone = node.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.no-print').forEach((el) => el.remove());
  if (fontScale === 'XLARGE') {
    clone.classList.add('mmps-print-card-boost', 'mmps-print-card-boost-xl');
  } else if (fontScale === 'LARGE') {
    clone.classList.add('mmps-print-card-boost');
  }

  // Strip any residual zoom or restrictive max-width on the root cloned card
  clone.style.zoom = '1';
  clone.style.width = `${targetW}px`;
  clone.style.maxWidth = `${targetW}px`;
  clone.style.minHeight = '0px';
  clone.style.margin = '0';
  clone.style.boxSizing = 'border-box';

  // Ensure no logo or banner inside the cloned card uses object-fill distortion
  clone.querySelectorAll('img').forEach((imgEl) => {
    if (imgEl.classList.contains('object-fill')) {
      imgEl.classList.remove('object-fill');
      imgEl.classList.add('object-contain');
    }
    if (imgEl.style.objectFit === 'fill') {
      imgEl.style.objectFit = 'contain';
    }
  });

  stage.innerHTML = '';
  stage.appendChild(clone);

  // Wait one frame for browser layout & any cached data/blob images inside clone
  await new Promise<void>((r) => requestAnimationFrame(() => r()));

  const rect = clone.getBoundingClientRect();
  const width = targetW;
  const height = Math.max(clone.scrollHeight, clone.offsetHeight, Math.round(rect.height), 180);

  const hiResRatio = targetW >= 900 ? 2.6 : 2.3;
  try {
    const dataUrl = await toJpeg(clone, {
      quality: 0.97,
      pixelRatio: hiResRatio,
      width,
      height,
      backgroundColor: '#ffffff',
      cacheBust: false,
      skipFonts: true,
    });
    stage.innerHTML = '';
    return { dataUrl, width, height };
  } catch {
    const dataUrl = await toJpeg(clone, {
      quality: 0.93,
      pixelRatio: 1.8,
      width,
      height,
      backgroundColor: '#ffffff',
      cacheBust: false,
      skipFonts: true,
    });
    stage.innerHTML = '';
    return { dataUrl, width, height };
  }
}

/**
 * Computes the exact (x, y, w, h) in mm for drawing a captured card inside its A4 slot.
 * Ensures every card fills 100% of its allocated slot width (`slot.w`) and slot height (`slot.h`)
 * so there is NEVER any blank space on the left or right of the A4 page!
 */
function computeSlotDrawBox(
  capture: { width: number; height: number },
  slot: PdfSlotRect,
  perPage: PrintPerPage,
  slotFitMode: 'PROPORTIONAL' | 'FILL_SLOT' = 'PROPORTIONAL',
  zoomPct: number = 100
): PdfSlotRect {
  const imgW = Math.max(1, capture.width);
  const imgH = Math.max(1, capture.height);
  const zoomScale = Math.min(1.25, Math.max(0.65, zoomPct / 100));

  const applyZoom = (box: PdfSlotRect): PdfSlotRect => {
    if (Math.abs(zoomScale - 1) < 0.01) return box;
    const scaledW = Math.min(slot.w, box.w * zoomScale);
    const scaledH = Math.min(slot.h, box.h * zoomScale);
    return {
      x: slot.x + (slot.w - scaledW) / 2,
      y: slot.y + (slot.h - scaledH) / 2,
      w: scaledW,
      h: scaledH,
    };
  };

  if (perPage > 1 && slotFitMode === 'FILL_SLOT') {
    return applyZoom({
      x: slot.x,
      y: slot.y,
      w: slot.w,
      h: slot.h,
    });
  }

  const imgRatio = imgW / imgH;
  const widthFitW = slot.w;
  const naturalH = widthFitW / imgRatio;

  if (naturalH <= slot.h) {
    // Allow gentle vertical fill (up to 14%) for certificates, while keeping horizontal ID cards proportional
    const maxGentleStretch = perPage > 1 ? 1.12 : 1.15;
    const drawH = Math.min(slot.h, naturalH * maxGentleStretch);
    const offsetY = perPage > 1 ? (slot.h - drawH) / 2 : 0;
    return applyZoom({
      x: slot.x,
      y: slot.y + offsetY,
      w: widthFitW,
      h: drawH,
    });
  }

  // If height exceeds slot.h, scale down proportionally so bottom/logos never get clipped
  const heightFitH = slot.h;
  const heightFitW = heightFitH * imgRatio;
  const drawW = Math.min(slot.w, heightFitW * 1.12);
  return applyZoom({
    x: slot.x + (slot.w - drawW) / 2,
    y: slot.y,
    w: drawW,
    h: heightFitH,
  });
}

/**
 * Draws a captured image inside a target A4 PDF slot.
 */
function drawImageInPdfSlot(
  pdf: jsPDF,
  capture: { dataUrl: string; width: number; height: number },
  slot: PdfSlotRect,
  perPage: PrintPerPage,
  slotFitMode: 'PROPORTIONAL' | 'FILL_SLOT' = 'PROPORTIONAL',
  zoomPct: number = 100
): void {
  const box = computeSlotDrawBox(capture, slot, perPage, slotFitMode, zoomPct);
  pdf.addImage(capture.dataUrl, 'JPEG', box.x, box.y, box.w, box.h, undefined, 'FAST');
}

/**
 * Generates high-resolution A4 page images (one dataUrl per A4 sheet) AND a jsPDF instance
 * from a live DOM element, respecting Portrait / Landscape orientation and 1, 2, 3, or 4 documents per A4 page.
 */
async function buildA4PdfAndSheetImages(
  element: HTMLElement,
  orientation: PrintOrientation,
  perPage: PrintPerPage,
  duplicateSingle: boolean,
  fontScale: PrintFontScale = 'LARGE',
  marginPreset: PrintMarginPreset = 'STANDARD',
  showCutLines: boolean = true,
  slotFitMode: 'PROPORTIONAL' | 'FILL_SLOT' = 'PROPORTIONAL',
  zoomPct: number = 100,
  sheetCanvasScale: number = 4.2
): Promise<{ pdf: jsPDF; pagePreviewImages: string[]; pageW: number; pageH: number }> {
  const isLandscape = orientation === 'LANDSCAPE';
  const meta = getMultiUpGridMeta(orientation, perPage, fontScale, marginPreset);
  const { pageW, pageH, slots } = getPdfPageSlots(orientation, perPage, marginPreset);

  const pdf = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const canvasScale = sheetCanvasScale; // 4.2 for print/PDF (~1247x882), 6.8 for HD JPEG (~2020x1428)
  const pageCanvasW = Math.round(pageW * canvasScale);
  const pageCanvasH = Math.round(pageH * canvasScale);
  const pagePreviewImages: string[] = [];

  const createBlankPageCanvas = () => {
    const c = document.createElement('canvas');
    c.width = pageCanvasW;
    c.height = pageCanvasH;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pageCanvasW, pageCanvasH);
    }
    return { canvas: c, ctx };
  };

  const loadImageElement = (src: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(e);
      img.src = src;
    });

  const drawSlotOnCanvas = async (
    ctx: CanvasRenderingContext2D | null,
    capture: { dataUrl: string; width: number; height: number },
    slot: PdfSlotRect
  ) => {
    if (!ctx) return;
    try {
      const img = await loadImageElement(capture.dataUrl);
      const box = computeSlotDrawBox(capture, slot, perPage, slotFitMode, zoomPct);
      ctx.drawImage(
        img,
        box.x * canvasScale,
        box.y * canvasScale,
        box.w * canvasScale,
        box.h * canvasScale
      );
    } catch {
      // Ignore canvas draw fallback error
    }
  };

  const drawCutLinesOnPdfAndCanvas = (ctx: CanvasRenderingContext2D | null, drawnCount: number = slots.length) => {
    if (perPage <= 1 || !showCutLines) return;
    const count = Math.min(Math.max(1, drawnCount), slots.length);
    pdf.setDrawColor(127, 140, 141);
    pdf.setLineWidth(0.28);
    if (typeof (pdf as unknown as { setLineDashPattern?: (p: number[], ph: number) => void }).setLineDashPattern === 'function') {
      (pdf as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([1.6, 1.2], 0);
    }

    if (ctx) {
      ctx.save();
      ctx.strokeStyle = '#7f8c8d';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([7, 5]);
    }

    const padMm = perPage >= 6 ? 0.9 : 1.1;
    for (let i = 0; i < count; i++) {
      const s = slots[i];
      const rx = Math.max(1, s.x - padMm);
      const ry = Math.max(1, s.y - padMm);
      const rw = Math.min(pageW - rx - 1, s.w + padMm * 2);
      const rh = Math.min(pageH - ry - 1, s.h + padMm * 2);

      // Draw crisp rounded dashed cut-box around each card (just like studio multi-print sheet)
      pdf.roundedRect(rx, ry, rw, rh, 2, 2, 'S');

      if (ctx) {
        ctx.beginPath();
        const xPx = rx * canvasScale;
        const yPx = ry * canvasScale;
        const wPx = rw * canvasScale;
        const hPx = rh * canvasScale;
        const rad = 8;
        ctx.moveTo(xPx + rad, yPx);
        ctx.lineTo(xPx + wPx - rad, yPx);
        ctx.quadraticCurveTo(xPx + wPx, yPx, xPx + wPx, yPx + rad);
        ctx.lineTo(xPx + wPx, yPx + hPx - rad);
        ctx.quadraticCurveTo(xPx + wPx, yPx + hPx, xPx + wPx - rad, yPx + hPx);
        ctx.lineTo(xPx + rad, yPx + hPx);
        ctx.quadraticCurveTo(xPx, yPx + hPx, xPx, yPx + hPx - rad);
        ctx.lineTo(xPx, yPx + rad);
        ctx.quadraticCurveTo(xPx, yPx, xPx + rad, yPx);
        ctx.closePath();
        ctx.stroke();

        // Draw crisp scissors badge sitting on top-left dashed cutline
        ctx.save();
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(xPx + 14, yPx - 8, 22, 16);
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✂', xPx + 25, yPx + 1);
        ctx.restore();
      }
    }

    if (typeof (pdf as unknown as { setLineDashPattern?: (p: number[], ph: number) => void }).setLineDashPattern === 'function') {
      (pdf as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([], 0);
    }

    if (ctx) {
      ctx.restore();
    }
  };

  const captureCache = new Map<string, { dataUrl: string; width: number; height: number }>();

  const getCachedCapture = async (targetEl: HTMLElement, canvasW: number) => {
    const signature = `${canvasW}_${fontScale}_${targetEl.innerHTML}`;
    const existing = captureCache.get(signature);
    if (existing) return existing;
    const captured = await captureNodeToJpeg(targetEl, canvasW, fontScale);
    captureCache.set(signature, captured);
    return captured;
  };

  const pageSheetNodes = element.classList.contains('mmps-a4-page-sheet')
    ? [element]
    : (Array.from(element.querySelectorAll('.mmps-a4-page-sheet')) as HTMLElement[]);

  if (pageSheetNodes.length > 0) {
    for (let pageIdx = 0; pageIdx < pageSheetNodes.length; pageIdx++) {
      if (pageIdx > 0) {
        pdf.addPage('a4', isLandscape ? 'landscape' : 'portrait');
      }

      const { canvas, ctx } = createBlankPageCanvas();
      const sheetEl = pageSheetNodes[pageIdx];
      const isPrecomposedSheet = sheetEl.getAttribute('data-precomposed-sheet') === 'true';
      const multiCells = isPrecomposedSheet
        ? []
        : (Array.from(sheetEl.querySelectorAll('.mmps-multi-up-cell')) as HTMLElement[]);

      if (multiCells.length > 0) {
        const drawnSlots = Math.min(multiCells.length, slots.length);
        for (let cIdx = 0; cIdx < drawnSlots; cIdx++) {
          const cell = multiCells[cIdx];
          const cardTarget =
            (cell.querySelector('[data-card-content="true"]') as HTMLElement) ||
            (cell.firstElementChild as HTMLElement) ||
            cell;
          const captured = await getCachedCapture(cardTarget, meta.cardCanvasWidthPx);

          drawImageInPdfSlot(pdf, captured, slots[cIdx], perPage, slotFitMode, zoomPct);
          await drawSlotOnCanvas(ctx, captured, slots[cIdx]);
        }
        drawCutLinesOnPdfAndCanvas(ctx, drawnSlots);
      } else {
        const singleSlot = getPdfPageSlots(orientation, 1, marginPreset).slots[0];
        const captured = await getCachedCapture(sheetEl, meta.cardCanvasWidthPx);
        drawImageInPdfSlot(pdf, captured, singleSlot, 1, slotFitMode, zoomPct);
        await drawSlotOnCanvas(ctx, captured, singleSlot);
      }

      pagePreviewImages.push(canvas.toDataURL('image/jpeg', 0.95));
    }
  } else {
    const { canvas, ctx } = createBlankPageCanvas();
    const captured = await getCachedCapture(element, meta.cardCanvasWidthPx);
    if (perPage > 1 && duplicateSingle) {
      for (let i = 0; i < slots.length; i++) {
        drawImageInPdfSlot(pdf, captured, slots[i], perPage, slotFitMode, zoomPct);
        await drawSlotOnCanvas(ctx, captured, slots[i]);
      }
      drawCutLinesOnPdfAndCanvas(ctx);
    } else {
      const singleSlot = getPdfPageSlots(orientation, 1, marginPreset).slots[0];
      drawImageInPdfSlot(pdf, captured, singleSlot, 1, slotFitMode, zoomPct);
      await drawSlotOnCanvas(ctx, captured, singleSlot);
    }
    pagePreviewImages.push(canvas.toDataURL('image/jpeg', 0.95));
  }

  return { pdf, pagePreviewImages, pageW, pageH };
}

/**
 * Generates and downloads a real multi-page A4 PDF (.pdf) from a live DOM element,
 * respecting Portrait / Landscape orientation and 1, 2, 3, or 4 documents per A4 page.
 */
export async function saveElementToPdf(
  element: HTMLElement | null,
  title: string,
  options?: PrintLayoutOptions
): Promise<boolean> {
  if (!element) return false;

  const orientation: PrintOrientation = options?.orientation || 'PORTRAIT';
  const perPage: PrintPerPage = options?.perPage || 1;
  const duplicateSingle = Boolean(options?.duplicateSingle);
  const fontScale: PrintFontScale = options?.fontScale || 'LARGE';
  const marginPreset: PrintMarginPreset = options?.marginPreset || 'STANDARD';
  const showCutLines = options?.showCutLines !== false;
  const slotFitMode = options?.slotFitMode || 'PROPORTIONAL';
  const zoomPct = options?.zoomPct ?? 100;

  showPrintStatusBanner(
    `📄 उच्च-गुणवत्ता A4 PDF तैयार हो रही है (${orientation === 'LANDSCAPE' ? 'Landscape' : 'Portrait'} · ${perPage}/A4)... कृपया प्रतीक्षा करें।`,
    'info',
    0
  );

  try {
    const { pdf } = await buildA4PdfAndSheetImages(
      element,
      orientation,
      perPage,
      duplicateSingle,
      fontScale,
      marginPreset,
      showCutLines,
      slotFitMode,
      zoomPct
    );

    if (options?.autoPrintPdf) {
      pdf.autoPrint();
    }

    const safeFileName =
      (title || 'MMPS_School_Document')
        .replace(/[^a-zA-Z0-9_\-\u0900-\u097F\s]/g, '')
        .trim()
        .replace(/\s+/g, '_')
        .slice(0, 80) || 'MMPS_Document';

    pdf.save(`${safeFileName}.pdf`);

    showPrintStatusBanner(
      options?.autoPrintPdf
        ? `✅ प्रिंट-रेडी PDF ("${safeFileName}.pdf") डाउनलोड हो गई है! इसे खोलकर सीधा प्रिंट करें।`
        : `✅ A4 PDF फ़ाइल ("${safeFileName}.pdf") सफलतापूर्वक डाउनलोड हो गई!`,
      'success',
      5000
    );
    return true;
  } catch (err) {
    console.error('PDF generation failed:', err);
    showPrintStatusBanner(
      '⚠️ PDF बनाते समय त्रुटि आई। कृपया पुनः प्रयास करें।',
      'info',
      4500
    );
    return false;
  }
}

/**
 * Generates and downloads a crisp high-resolution JPEG (.jpg) image (or 1 HD JPEG per A4 sheet for multi-page documents)
 * from any live DOM element across the ERP.
 */
export async function saveElementToJpeg(
  element: HTMLElement | null,
  title: string,
  options?: PrintLayoutOptions
): Promise<boolean> {
  if (!element) return false;

  const orientation: PrintOrientation = options?.orientation || 'PORTRAIT';
  const perPage: PrintPerPage = options?.perPage || 1;
  const duplicateSingle = Boolean(options?.duplicateSingle);
  const fontScale: PrintFontScale = options?.fontScale || 'LARGE';
  const marginPreset: PrintMarginPreset = options?.marginPreset || 'STANDARD';
  const showCutLines = options?.showCutLines !== false;
  const slotFitMode = options?.slotFitMode || 'PROPORTIONAL';
  const zoomPct = options?.zoomPct ?? 100;

  const safeFileName =
    (title || 'MMPS_School_Document')
      .replace(/[^a-zA-Z0-9_\-\u0900-\u097F\s]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 80) || 'MMPS_Document';

  showPrintStatusBanner(
    '🖼️ उच्च-गुणवत्ता HD JPEG इमेज तैयार हो रही है... कृपया प्रतीक्षा करें।',
    'info',
    0
  );

  try {
    const pageSheetNodes = element.classList.contains('mmps-a4-page-sheet')
      ? [element]
      : (Array.from(element.querySelectorAll('.mmps-a4-page-sheet')) as HTMLElement[]);

    const isSimpleSingleDoc = pageSheetNodes.length === 0 && perPage === 1 && !duplicateSingle;

    if (isSimpleSingleDoc) {
      const targetWidth = orientation === 'LANDSCAPE' ? 1240 : 940;
      const captured = await captureNodeToJpeg(element, targetWidth, fontScale);
      const blob = dataUrlToBlob(captured.dataUrl);
      downloadBlobFile(blob, `${safeFileName}.jpg`);
      showPrintStatusBanner(
        `✅ HD JPEG फ़ाइल ("${safeFileName}.jpg") सफलतापूर्वक डाउनलोड हो गई!`,
        'success',
        4500
      );
      return true;
    }

    const { pagePreviewImages } = await buildA4PdfAndSheetImages(
      element,
      orientation,
      perPage,
      duplicateSingle,
      fontScale,
      marginPreset,
      showCutLines,
      slotFitMode,
      zoomPct,
      6.8
    );

    if (pagePreviewImages.length === 0) {
      throw new Error('No JPEG sheets generated');
    }

    for (let i = 0; i < pagePreviewImages.length; i += 1) {
      const fileName =
        pagePreviewImages.length === 1
          ? `${safeFileName}.jpg`
          : `${safeFileName}_Page_${i + 1}.jpg`;
      const blob = dataUrlToBlob(pagePreviewImages[i]);
      downloadBlobFile(blob, fileName);
      if (pagePreviewImages.length > 1 && i < pagePreviewImages.length - 1) {
        await new Promise((r) => setTimeout(r, 260));
      }
    }

    showPrintStatusBanner(
      pagePreviewImages.length === 1
        ? `✅ HD JPEG फ़ाइल ("${safeFileName}.jpg") सफलतापूर्वक डाउनलोड हो गई!`
        : `✅ सभी ${pagePreviewImages.length} पेज की HD JPEG फ़ाइलें डाउनलोड हो गईं!`,
      'success',
      4500
    );
    return true;
  } catch (err) {
    console.error('HD JPEG generation failed:', err);
    showPrintStatusBanner(
      '⚠️ HD JPEG बनाते समय त्रुटि आई। कृपया पुनः प्रयास करें।',
      'info',
      4500
    );
    return false;
  }
}

/**
 * Generates and downloads an A4 PDF from raw HTML string (used by FinanceView receipts, demand bills, salary slips).
 */
export async function saveHtmlToPdf(
  title: string,
  bodyHtml: string,
  options?: PrintLayoutOptions
): Promise<boolean> {
  let offscreen = document.getElementById('mmps-pdf-offscreen-stage') as HTMLDivElement | null;
  if (!offscreen) {
    offscreen = document.createElement('div');
    offscreen.id = 'mmps-pdf-offscreen-stage';
    offscreen.className = 'no-print';
    document.body.appendChild(offscreen);
  }

  const orientation: PrintOrientation = options?.orientation || 'PORTRAIT';
  const perPage: PrintPerPage = options?.perPage || 1;
  const duplicateSingle = options?.duplicateSingle !== false;

  offscreen.style.cssText = [
    'position: fixed',
    'left: -10000px',
    'top: 0',
    `width: ${orientation === 'LANDSCAPE' ? '1060px' : '794px'}`,
    'background: #ffffff',
    'padding: 12px',
    'z-index: -1',
  ].join('; ');

  const isPrecomposedHtml = bodyHtml.includes('data-precomposed-sheet="true"');
  if (isPrecomposedHtml && perPage === 1) {
    offscreen.innerHTML = bodyHtml;
  } else if (perPage > 1 && duplicateSingle) {
    const copies = Array.from({ length: perPage }, () => bodyHtml);
    offscreen.innerHTML = buildMultiUpPagesHtml(copies, orientation, perPage);
  } else {
    offscreen.innerHTML = `<div class="mmps-a4-page-sheet"><div class="mmps-multi-up-cell">${bodyHtml}</div></div>`;
  }

  const imgs = Array.from(offscreen.querySelectorAll('img'));
  await Promise.race([
    Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((res) => {
              img.onload = () => res();
              img.onerror = () => res();
            })
      )
    ),
    new Promise<void>((res) => setTimeout(res, 250)),
  ]);

  const result = await saveElementToPdf(offscreen, title, {
    ...options,
    orientation,
    perPage,
    duplicateSingle: false,
  });

  offscreen.innerHTML = '';
  return result;
}

/**
 * Precision Fixed-A4 Printer Runner:
 * Renders each card in an unconstrained offscreen canvas at its ideal width, places 1, 2, 3, or 4
 * cards onto exact A4 sheets (Portrait 210x297mm or Landscape 297x210mm), and sends the locked A4
 * sheets to the printer.
 */
export async function printExactA4Sheets(
  element: HTMLElement | null,
  title: string,
  options?: PrintLayoutOptions
): Promise<void> {
  if (!element) return;
  const orientation: PrintOrientation = options?.orientation || 'PORTRAIT';
  const perPage: PrintPerPage = options?.perPage || 1;
  const duplicateSingle = Boolean(options?.duplicateSingle);
  const fontScale: PrintFontScale = options?.fontScale || 'LARGE';
  const marginPreset: PrintMarginPreset = options?.marginPreset || 'STANDARD';
  const showCutLines = options?.showCutLines !== false;
  const slotFitMode = options?.slotFitMode || 'PROPORTIONAL';
  const zoomPct = options?.zoomPct ?? 100;
  const isLandscape = orientation === 'LANDSCAPE';

  showPrintStatusBanner(
    `🖨️ सटीक A4 प्रिंट शीट तैयार हो रही है (${isLandscape ? 'Landscape' : 'Portrait'} · ${perPage}/A4)... कृपया प्रतीक्षा करें।`,
    'info',
    0
  );

  try {
    const { pdf, pagePreviewImages, pageW, pageH } = await buildA4PdfAndSheetImages(
      element,
      orientation,
      perPage,
      duplicateSingle,
      fontScale,
      marginPreset,
      showCutLines,
      slotFitMode,
      zoomPct
    );

    const lockedSheetsHtml = pagePreviewImages
      .map((imgUrl, idx) => {
        const isLast = idx === pagePreviewImages.length - 1;
        return `
          <div class="mmps-a4-page-sheet ${!isLast ? 'mmps-page-break' : ''}" style="width: ${pageW}mm; height: ${pageH}mm; margin: 0; padding: 0; overflow: hidden; page-break-inside: avoid; break-inside: avoid;">
            <img src="${imgUrl}" alt="A4 Sheet ${idx + 1}" style="width: 100%; height: 100%; object-fit: fill; display: block; margin: 0;" />
          </div>
        `;
      })
      .join('\n');

    let styleEl = document.getElementById('mmps-dynamic-page-style') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'mmps-dynamic-page-style';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `
      @page {
        size: ${isLandscape ? 'A4 landscape' : 'A4 portrait'};
        margin: 0mm;
      }
    `;

    let stageEl = document.getElementById('mmps-global-print-stage') as HTMLDivElement | null;
    if (!stageEl) {
      stageEl = document.createElement('div');
      stageEl.id = 'mmps-global-print-stage';
      document.body.appendChild(stageEl);
    }
    stageEl.innerHTML = lockedSheetsHtml;

    const stageImgs = Array.from(stageEl.querySelectorAll('img'));
    await Promise.all(
      stageImgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((res) => {
              img.onload = () => res();
              img.onerror = () => res();
            })
      )
    );

    const toast = document.getElementById('mmps-print-status-toast');
    if (toast) toast.style.display = 'none';

    const previousTitle = document.title;
    document.title = title;
    document.body.classList.add('mmps-printing-now');

    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    window.addEventListener('beforeprint', onBeforePrint, { once: true });

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      document.body.classList.remove('mmps-printing-now');
      document.title = previousTitle;
      window.removeEventListener('afterprint', cleanup);
      window.removeEventListener('beforeprint', onBeforePrint);
    };
    window.addEventListener('afterprint', cleanup);

    const t0 = performance.now();
    try {
      window.focus();
      window.print();
    } catch (err) {
      console.warn('window.print error:', err);
    }
    const elapsed = performance.now() - t0;

    if (!beforePrintFired && elapsed < 80) {
      cleanup();
      pdf.autoPrint();
      const safeFileName =
        (title || 'MMPS_School_Document')
          .replace(/[^a-zA-Z0-9_\-\u0900-\u097F\s]/g, '')
          .trim()
          .replace(/\s+/g, '_')
          .slice(0, 80) || 'MMPS_Document';
      pdf.save(`${safeFileName}.pdf`);
      showPrintStatusBanner(
        `प्रिंट-रेडी फिक्स A4 PDF ("${safeFileName}.pdf") डाउनलोड हो गई है! इसे खोलकर सीधा प्रिंट करें।`,
        'success',
        6000
      );
    } else {
      setTimeout(cleanup, 1500);
    }
  } catch (err) {
    console.error('printExactA4Sheets error:', err);
  }
}

/**
 * Interactive Global Print & Save-to-PDF Preview Modal for raw HTML documents
 * (Fee Receipts, Sibling Combined Receipts, Demand Notices, Salary Slips).
 */
export function openHtmlPrintPreviewModal(
  title: string,
  bodyHtml: string,
  initialOptions?: PrintLayoutOptions
): void {
  let modalRoot = document.getElementById('mmps-html-print-modal-root') as HTMLDivElement | null;
  if (!modalRoot) {
    modalRoot = document.createElement('div');
    modalRoot.id = 'mmps-html-print-modal-root';
    modalRoot.className = 'no-print';
    document.body.appendChild(modalRoot);
  }

  let currentOrientation: PrintOrientation = initialOptions?.orientation || 'PORTRAIT';
  let currentPerPage: PrintPerPage = initialOptions?.perPage || 1;
  let currentFontScale: PrintFontScale = initialOptions?.fontScale || 'LARGE';
  let currentMarginPreset: PrintMarginPreset = initialOptions?.marginPreset || 'STANDARD';
  let currentShowCutLines: boolean = initialOptions?.showCutLines !== false;
  const duplicateSingle = initialOptions?.duplicateSingle !== false;

  const renderModal = () => {
    if (!modalRoot) return;
    const meta = getMultiUpGridMeta(
      currentOrientation,
      currentPerPage,
      currentFontScale,
      currentMarginPreset
    );
    const isPrecomposedHtml = bodyHtml.includes('data-precomposed-sheet="true"');
    const copies =
      currentPerPage > 1 && duplicateSingle
        ? Array.from({ length: currentPerPage }, () => bodyHtml)
        : [bodyHtml];
    const sheetHtml =
      isPrecomposedHtml && currentPerPage === 1
        ? bodyHtml
        : buildMultiUpPagesHtml(copies, currentOrientation, currentPerPage);

    modalRoot.innerHTML = `
      <div style="position: fixed; inset: 0; z-index: 9999; background: rgba(2, 6, 23, 0.78); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; padding: 12px; font-family: Inter, sans-serif;">
        <div style="background: #ffffff; border: 2px solid #93C5FD; border-radius: 18px; width: 100%; max-width: 1180px; max-height: 95vh; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.45);">
          <!-- Header -->
          <div style="padding: 12px 16px; background: linear-gradient(90deg, #0B1D51, #0018A8, #D90429); color: #ffffff; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;">
            <div style="font-size: 14px; font-weight: 900; display: flex; align-items: center; gap: 8px;">
              <span>🖨️</span>
              <span>${title}</span>
            </div>

            <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px;">
              <!-- Orientation Selector -->
              <div style="display: inline-flex; align-items: center; background: rgba(2,6,23,0.4); border: 1px solid rgba(255,255,255,0.25); border-radius: 10px; padding: 3px; gap: 4px;">
                <span style="font-size: 10px; font-weight: 800; color: #FDE68A; padding: 0 6px;">Orientation:</span>
                <button type="button" data-orient="PORTRAIT" style="padding: 4px 10px; border-radius: 7px; border: none; font-size: 11px; font-weight: 800; cursor: pointer; background: ${
                  currentOrientation === 'PORTRAIT' ? '#FBBF24' : 'transparent'
                }; color: ${currentOrientation === 'PORTRAIT' ? '#020617' : '#ffffff'};">
                  Portrait (खड़ा A4)
                </button>
                <button type="button" data-orient="LANDSCAPE" style="padding: 4px 10px; border-radius: 7px; border: none; font-size: 11px; font-weight: 800; cursor: pointer; background: ${
                  currentOrientation === 'LANDSCAPE' ? '#FBBF24' : 'transparent'
                }; color: ${currentOrientation === 'LANDSCAPE' ? '#020617' : '#ffffff'};">
                  Landscape (आड़ा A4)
                </button>
              </div>

              <!-- Per Page Selector (1 to 10 Multi-Print per A4) -->
              <div style="display: inline-flex; flex-wrap: wrap; align-items: center; background: rgba(2,6,23,0.4); border: 1px solid rgba(255,255,255,0.25); border-radius: 10px; padding: 3px; gap: 3px;">
                <span style="font-size: 10px; font-weight: 800; color: #FDE68A; padding: 0 6px;">1 A4 पर प्रिंट:</span>
                ${([1, 2, 3, 4, 6, 8, 9, 10] as PrintPerPage[])
                  .map(
                    (num) => `
                  <button type="button" data-perpage="${num}" style="padding: 4px 8px; border-radius: 7px; border: none; font-size: 11px; font-weight: 900; cursor: pointer; background: ${
                      currentPerPage === num ? '#ffffff' : 'transparent'
                    }; color: ${currentPerPage === num ? '#0B1D51' : '#ffffff'};">
                    ${num} / A4
                  </button>`
                  )
                  .join('')}
              </div>

              <!-- Font Scale Selector -->
              <div style="display: inline-flex; align-items: center; background: rgba(2,6,23,0.4); border: 1px solid rgba(255,255,255,0.25); border-radius: 10px; padding: 3px; gap: 3px;">
                <span style="font-size: 10px; font-weight: 800; color: #FDE68A; padding: 0 5px;">अक्षर (Font):</span>
                ${(
                  [
                    ['NORMAL', 'A'],
                    ['LARGE', 'A+ (बड़ा)'],
                    ['XLARGE', 'A++ (सबसे बड़ा)'],
                  ] as Array<[PrintFontScale, string]>
                )
                  .map(
                    ([sc, lbl]) => `
                  <button type="button" data-fontscale="${sc}" style="padding: 4px 8px; border-radius: 7px; border: none; font-size: 10.5px; font-weight: 900; cursor: pointer; background: ${
                      currentFontScale === sc ? '#34D399' : 'transparent'
                    }; color: ${currentFontScale === sc ? '#020617' : '#ffffff'};">
                    ${lbl}
                  </button>`
                  )
                  .join('')}
              </div>

              <!-- Direct Print Button -->
              <button type="button" id="mmps-modal-direct-print-btn" style="display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 10px; border: none; background: #FBBF24; color: #020617; font-size: 12px; font-weight: 900; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.2);">
                🖨️ Direct Print (फिक्स A4 प्रिंट)
              </button>

              <!-- Save to PDF Button -->
              <button type="button" id="mmps-modal-save-pdf-btn" style="display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 10px; border: 1.5px solid #6EE7B7; background: #059669; color: #ffffff; font-size: 12px; font-weight: 900; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.2);">
                📥 Save to PDF (PDF सेव करें)
              </button>

              <!-- Save as HD JPEG Button -->
              <button type="button" id="mmps-modal-save-jpeg-btn" style="display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 10px; border: 1.5px solid #93C5FD; background: #0284C7; color: #ffffff; font-size: 12px; font-weight: 900; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.2);">
                🖼️ HD JPEG डाउनलोड
              </button>

              <!-- Close -->
              <button type="button" id="mmps-modal-close-btn" style="padding: 6px 10px; border-radius: 10px; border: none; background: rgba(255,255,255,0.2); color: #ffffff; font-size: 13px; font-weight: 900; cursor: pointer;">
                ✕
              </button>
            </div>
          </div>

          <!-- Sub-banner -->
          <div style="padding: 7px 16px; background: #FFFBEB; border-bottom: 1px solid #FDE68A; font-size: 11px; font-weight: 700; color: #78350F; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px;">
            <span>📄 सक्रिय A4 ग्रिड: <strong style="color:#0018A8;">A4 ${currentOrientation} (${meta.pageWidthMm}×${meta.pageHeightMm}mm)</strong> · <strong style="color:#D90429;">${meta.gridLabelHi} (${meta.columns}×${meta.rows} Grid)</strong></span>
            <span>🖨️ प्रिंटर के लिए परफेक्ट स्पेसिंग (Margin: ${meta.marginMm}mm · Gap: ${meta.gapMm}mm)</span>
          </div>

          <!-- Preview Stage -->
          <div style="padding: 20px; overflow-y: auto; background: linear-gradient(135deg, #DBEAFE 0%, #F1F5F9 50%, #FFE4E6 100%); flex: 1;">
            <div id="mmps-modal-stage-content" class="${
              currentFontScale === 'XLARGE'
                ? 'mmps-print-card-boost mmps-print-card-boost-xl'
                : currentFontScale === 'LARGE'
                ? 'mmps-print-card-boost'
                : ''
            }" style="max-width: ${
      currentOrientation === 'LANDSCAPE' ? '1100px' : '830px'
    }; margin: 0 auto; background: #ffffff; padding: 16px; border-radius: 14px; border: 2px solid #94A3B8; box-shadow: 0 12px 30px rgba(15, 23, 42, 0.14);">
              ${sheetHtml}
            </div>
          </div>
        </div>
      </div>
    `;

    modalRoot.querySelectorAll('[data-orient]').forEach((btn) => {
      (btn as HTMLButtonElement).onclick = () => {
        currentOrientation = (btn.getAttribute('data-orient') as PrintOrientation) || 'PORTRAIT';
        renderModal();
      };
    });

    modalRoot.querySelectorAll('[data-perpage]').forEach((btn) => {
      (btn as HTMLButtonElement).onclick = () => {
        currentPerPage = (Number(btn.getAttribute('data-perpage')) as PrintPerPage) || 1;
        renderModal();
      };
    });

    modalRoot.querySelectorAll('[data-fontscale]').forEach((btn) => {
      (btn as HTMLButtonElement).onclick = () => {
        currentFontScale = (btn.getAttribute('data-fontscale') as PrintFontScale) || 'LARGE';
        renderModal();
      };
    });

    const directPrintBtn = document.getElementById('mmps-modal-direct-print-btn');
    const stageContent = document.getElementById('mmps-modal-stage-content');
    if (directPrintBtn && stageContent) {
      directPrintBtn.onclick = () => {
        void printExactA4Sheets(stageContent, title, {
          orientation: currentOrientation,
          perPage: currentPerPage,
          fontScale: currentFontScale,
          marginPreset: currentMarginPreset,
          showCutLines: currentShowCutLines,
          duplicateSingle: false,
        });
      };
    }

    const savePdfBtn = document.getElementById('mmps-modal-save-pdf-btn');
    if (savePdfBtn && stageContent) {
      savePdfBtn.onclick = () => {
        void saveElementToPdf(stageContent, title, {
          orientation: currentOrientation,
          perPage: currentPerPage,
          fontScale: currentFontScale,
          marginPreset: currentMarginPreset,
          showCutLines: currentShowCutLines,
          duplicateSingle: false,
        });
      };
    }

    const saveJpegBtn = document.getElementById('mmps-modal-save-jpeg-btn');
    if (saveJpegBtn && stageContent) {
      saveJpegBtn.onclick = () => {
        void saveElementToJpeg(stageContent, title, {
          orientation: currentOrientation,
          perPage: currentPerPage,
          fontScale: currentFontScale,
          marginPreset: currentMarginPreset,
          showCutLines: currentShowCutLines,
          duplicateSingle: false,
        });
      };
    }

    const closeBtn = document.getElementById('mmps-modal-close-btn');
    if (closeBtn) {
      closeBtn.onclick = () => {
        if (modalRoot) modalRoot.innerHTML = '';
      };
    }
  };

  renderModal();
}

export function printHtmlDocument(
  title: string,
  bodyHtml: string,
  options?: PrintLayoutOptions
): void {
  openHtmlPrintPreviewModal(title, bodyHtml, options);
}

export function printElementWithStyles(
  element: HTMLElement | null,
  title: string,
  pageSizeOrOptions: string | PrintLayoutOptions = 'A4 portrait'
): void {
  if (!element) return;

  let orientation: PrintOrientation = 'PORTRAIT';
  let perPage: PrintPerPage = 1;
  let duplicateSingle = false;
  let fontScale: PrintFontScale = 'LARGE';
  let marginPreset: PrintMarginPreset = 'STANDARD';
  let showCutLines = true;
  let pageSizeCss = 'A4 portrait';

  let slotFitMode: 'PROPORTIONAL' | 'FILL_SLOT' = 'PROPORTIONAL';
  let zoomPct = 100;

  if (typeof pageSizeOrOptions === 'string') {
    pageSizeCss = pageSizeOrOptions;
    orientation = pageSizeOrOptions.toLowerCase().includes('landscape')
      ? 'LANDSCAPE'
      : 'PORTRAIT';
  } else {
    orientation = pageSizeOrOptions.orientation || 'PORTRAIT';
    perPage = pageSizeOrOptions.perPage || 1;
    duplicateSingle = Boolean(pageSizeOrOptions.duplicateSingle);
    fontScale = pageSizeOrOptions.fontScale || 'LARGE';
    marginPreset = pageSizeOrOptions.marginPreset || 'STANDARD';
    showCutLines = pageSizeOrOptions.showCutLines !== false;
    slotFitMode = pageSizeOrOptions.slotFitMode || 'PROPORTIONAL';
    zoomPct = pageSizeOrOptions.zoomPct ?? 100;
    const meta = getMultiUpGridMeta(orientation, perPage, fontScale, marginPreset);
    pageSizeCss = pageSizeOrOptions.pageSizeCss || meta.pageSizeCss;
  }

  void printExactA4Sheets(element, title, {
    orientation,
    perPage,
    duplicateSingle,
    fontScale,
    marginPreset,
    showCutLines,
    pageSizeCss,
    slotFitMode,
    zoomPct,
  });
}

export function downloadCsv(filename: string, rows: Record<string, unknown>[]): void {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] ?? '';
          const str = String(val).replace(/"/g, '""');
          return `"${str}"`;
        })
        .join(',')
    ),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Produces a safe, readable download filename without OS-forbidden characters.
 */
export function sanitizeFileName(raw: string): string {
  return (raw || 'document')
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, ' ')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96) || 'document';
}

/**
 * Converts a base64 Data URL (e.g. image/jpeg) into a binary Blob cleanly without fetch.
 */
export function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(parts[1] || '');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Downloads any Blob as a named file without using window.open.
 */
export function downloadBlobFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Checks whether the current browser/device supports sharing real File attachments (e.g. WhatsApp on Android/iOS).
 */
export function canNativeShareFiles(): boolean {
  if (typeof navigator === 'undefined') return false;
  return typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
}

/**
 * Attempts to open the native OS Share Sheet with an actual attached PDF or JPEG file.
 * Returns 'shared' on success, 'cancelled' if user dismissed sheet, or 'unsupported' if unavailable.
 */
export async function shareFileViaNativeSheet(
  file: File,
  title: string,
  text: string
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canNativeShareFiles()) return 'unsupported';
  try {
    const shareData: ShareData = { files: [file], title, text };
    if (!navigator.canShare || !navigator.canShare(shareData)) {
      return 'unsupported';
    }
    await navigator.share(shareData);
    return 'shared';
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') return 'cancelled';
    return 'unsupported';
  }
}

/**
 * Public wrapper to capture any rendered document card DOM node into a crisp high-res JPEG data URL.
 */
export async function captureElementToJpegData(
  node: HTMLElement,
  targetCanvasWidthPx: number = 880
): Promise<{ dataUrl: string; width: number; height: number }> {
  return captureNodeToJpeg(node, targetCanvasWidthPx, 'NORMAL');
}

/**
 * Exports a single document DOM node into a crisp JPEG File & Blob ready to download or share.
 */
export async function exportNodeToJpegFile(
  node: HTMLElement,
  fileBaseName: string,
  targetCanvasWidthPx: number = 880
): Promise<{
  file: File;
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  fileName: string;
}> {
  const capture = await captureNodeToJpeg(node, targetCanvasWidthPx, 'NORMAL');
  const fileName = `${sanitizeFileName(fileBaseName)}.jpg`;
  const blob = dataUrlToBlob(capture.dataUrl);
  const file = new File([blob], fileName, { type: 'image/jpeg' });
  return { file, blob, dataUrl: capture.dataUrl, width: capture.width, height: capture.height, fileName };
}

/**
 * Builds a clean multi-page A4 PDF (1 crisp student document per page, centered with safe margins so borders/logos never clip)
 * from an array of captured JPEG frames.
 */
export function createCombinedPdfFromJpegs(
  captures: Array<{ dataUrl: string; width: number; height: number }>,
  fileBaseName: string,
  orientation: PrintOrientation = 'PORTRAIT'
): { file: File; blob: Blob; fileName: string } {
  const isLandscape = orientation === 'LANDSCAPE';
  const pdf = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = isLandscape ? 297 : 210;
  const pageH = isLandscape ? 210 : 297;
  const marginMm = 6;
  const usableW = pageW - marginMm * 2;
  const usableH = pageH - marginMm * 2;

  captures.forEach((cap, idx) => {
    if (idx > 0) {
      pdf.addPage('a4', isLandscape ? 'landscape' : 'portrait');
    }
    const aspect = cap.width / Math.max(1, cap.height);
    let drawW = usableW;
    let drawH = drawW / aspect;
    if (drawH > usableH) {
      drawH = usableH;
      drawW = drawH * aspect;
    }
    const drawX = marginMm + (usableW - drawW) / 2;
    const drawY = marginMm + (usableH - drawH) / 2;
    pdf.addImage(cap.dataUrl, 'JPEG', drawX, drawY, drawW, drawH, undefined, 'FAST');
  });

  const fileName = `${sanitizeFileName(fileBaseName)}.pdf`;
  const blob = pdf.output('blob');
  const file = new File([blob], fileName, { type: 'application/pdf' });
  return { file, blob, fileName };
}

/**
 * Exports a single document DOM node into a crisp 1-page A4 PDF File & Blob ready to download or share.
 */
export async function exportNodeToPdfFile(
  node: HTMLElement,
  fileBaseName: string,
  orientation: PrintOrientation = 'PORTRAIT',
  targetCanvasWidthPx: number = 880
): Promise<{ file: File; blob: Blob; fileName: string }> {
  const capture = await captureNodeToJpeg(node, targetCanvasWidthPx, 'NORMAL');
  return createCombinedPdfFromJpegs([capture], fileBaseName, orientation);
}

