import { toJpeg } from 'html-to-image';
import { jsPDF } from 'jspdf';

export type PrintOrientation = 'PORTRAIT' | 'LANDSCAPE';
export type PrintPerPage = 1 | 2 | 3 | 4;

export interface PrintLayoutOptions {
  orientation?: PrintOrientation;
  perPage?: PrintPerPage;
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
}

export interface MultiUpGridMeta {
  columns: number;
  rows: number;
  zoom: number;
  gapPx: number;
  pageSizeCss: string;
  /**
   * Optimal virtual capture width (in px) for each card so that its rendered
   * aspect ratio matches the target A4 slot in Portrait or Landscape.
   */
  cardCanvasWidthPx: number;
}

/**
 * Computes the exact grid columns, rows, virtual card width, and CSS zoom factor
 * so that 1, 2, 3, or 4 full-featured school documents (Admit Cards, Report Cards,
 * ID Cards, Fee Receipts, Certificates) fit cleanly on 1 single A4 page in Portrait or Landscape
 * without ever squishing into thin strips or leaving half the page empty.
 */
export function getMultiUpGridMeta(
  orientation: PrintOrientation = 'PORTRAIT',
  perPage: PrintPerPage = 1
): MultiUpGridMeta {
  const isLandscape = orientation === 'LANDSCAPE';
  const pageSizeCss = isLandscape ? 'A4 landscape' : 'A4 portrait';

  if (perPage === 1) {
    return {
      columns: 1,
      rows: 1,
      zoom: 1,
      gapPx: 0,
      pageSizeCss,
      cardCanvasWidthPx: isLandscape ? 1060 : 820,
    };
  }

  if (perPage === 2) {
    return isLandscape
      ? {
          // 2 side-by-side on A4 Landscape (Left & Right halves)
          columns: 2,
          rows: 1,
          zoom: 0.72,
          gapPx: 12,
          pageSizeCss,
          cardCanvasWidthPx: 740,
        }
      : {
          // 2 stacked top & bottom on A4 Portrait (Top & Bottom halves)
          columns: 1,
          rows: 2,
          zoom: 0.76,
          gapPx: 10,
          pageSizeCss,
          cardCanvasWidthPx: 980,
        };
  }

  if (perPage === 3) {
    return isLandscape
      ? {
          // 3 on A4 Landscape: 2-column grid (2 on top row + 1 centered/wide on bottom row, or 3 wide slots)
          // Using 2 columns × 2 rows for 3 cards on Landscape avoids super-thin 1/3 vertical strips!
          columns: 2,
          rows: 2,
          zoom: 0.62,
          gapPx: 10,
          pageSizeCss,
          cardCanvasWidthPx: 860,
        }
      : {
          // 3 stacked horizontal rows (Top, Middle, Bottom) across full width of A4 Portrait
          columns: 1,
          rows: 3,
          zoom: 0.64,
          gapPx: 8,
          pageSizeCss,
          cardCanvasWidthPx: 1120,
        };
  }

  // perPage === 4 -> 2×2 Quad Grid on 1 A4 Sheet (4 equal quarters of A4)
  return {
    columns: 2,
    rows: 2,
    zoom: isLandscape ? 0.62 : 0.56,
    gapPx: 10,
    pageSizeCss,
    cardCanvasWidthPx: isLandscape ? 880 : 760,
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
        .map((itemHtml, cellIdx) => {
          // When perPage === 3 in Landscape (2x2 grid), let the 3rd card span or center cleanly
          const spanStyle =
            perPage === 3 && orientation === 'LANDSCAPE' && cellIdx === 2 && pageItems.length === 3
              ? 'grid-column: span 2; max-width: 68%; margin: 0 auto;'
              : '';
          return `
          <div class="mmps-multi-up-cell" style="zoom: ${meta.zoom}; width: 100%; ${spanStyle} box-sizing: border-box; break-inside: avoid; page-break-inside: avoid; overflow: hidden;">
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
  perPage: PrintPerPage
): { pageW: number; pageH: number; slots: PdfSlotRect[] } {
  const isLandscape = orientation === 'LANDSCAPE';
  const pageW = isLandscape ? 297 : 210;
  const pageH = isLandscape ? 210 : 297;
  const margin = 5;
  const gap = 4;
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
      // 2 side-by-side halves on A4 Landscape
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
      // 2 top & bottom halves on A4 Portrait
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
      // 3 on A4 Landscape: 2 slots on top row, 1 centered wide slot on bottom row!
      // Each slot gets generous horizontal width (~141mm x 98mm) instead of thin 93mm strips!
      const slotW = (usableW - gap) / 2;
      const slotH = (usableH - gap) / 2;
      return {
        pageW,
        pageH,
        slots: [
          { x: margin, y: margin, w: slotW, h: slotH },
          { x: margin + slotW + gap, y: margin, w: slotW, h: slotH },
          { x: margin + (usableW - slotW) / 2, y: margin + slotH + gap, w: slotW, h: slotH },
        ],
      };
    } else {
      // 3 stacked horizontal slots (Top, Middle, Bottom) on A4 Portrait (~200mm x 93mm each)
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

  // perPage === 4 -> 2×2 Quad Grid on 1 A4 page (Portrait or Landscape)
  const slotW = (usableW - gap) / 2;
  const slotH = (usableH - gap) / 2;
  return {
    pageW,
    pageH,
    slots: [
      { x: margin, y: margin, w: slotW, h: slotH },
      { x: margin + slotW + gap, y: margin, w: slotW, h: slotH },
      { x: margin, y: margin + slotH + gap, w: slotW, h: slotH },
      { x: margin + slotW + gap, y: margin + slotH + gap, w: slotW, h: slotH },
    ],
  };
}

/**
 * Captures a DOM node into a high-resolution JPEG data URL with image dimension metadata.
 * Temporarily normalizes the element's width to `targetCanvasWidthPx` and resets any CSS zoom/min-height
 * so the captured card has the exact proportions needed to fill its A4 slot!
 */
async function captureNodeToJpeg(
  node: HTMLElement,
  targetCanvasWidthPx?: number
): Promise<{ dataUrl: string; width: number; height: number }> {
  const prevZoom = node.style.zoom;
  const prevWidth = node.style.width;
  const prevMaxWidth = node.style.maxWidth;
  const prevMinHeight = node.style.minHeight;

  node.style.zoom = '1';
  if (targetCanvasWidthPx && targetCanvasWidthPx > 0) {
    node.style.width = `${targetCanvasWidthPx}px`;
    node.style.maxWidth = `${targetCanvasWidthPx}px`;
    node.style.minHeight = '0px';
  }

  // Wait one frame for layout to settle
  await new Promise<void>((r) => requestAnimationFrame(() => r()));

  const rect = node.getBoundingClientRect();
  const width = Math.max(
    targetCanvasWidthPx || 0,
    node.scrollWidth,
    node.offsetWidth,
    Math.round(rect.width),
    320
  );
  const height = Math.max(node.scrollHeight, node.offsetHeight, Math.round(rect.height), 160);

  const filter = (el: HTMLElement) => {
    if (el.classList && el.classList.contains('no-print')) {
      return false;
    }
    return true;
  };

  const restoreStyles = () => {
    node.style.zoom = prevZoom;
    node.style.width = prevWidth;
    node.style.maxWidth = prevMaxWidth;
    node.style.minHeight = prevMinHeight;
  };

  try {
    const dataUrl = await toJpeg(node, {
      quality: 0.96,
      pixelRatio: 2,
      width,
      height,
      backgroundColor: '#ffffff',
      cacheBust: false,
      skipFonts: true,
      filter: filter as (node: Node) => boolean,
    });
    restoreStyles();
    return { dataUrl, width, height };
  } catch {
    const dataUrl = await toJpeg(node, {
      quality: 0.92,
      pixelRatio: 1.5,
      backgroundColor: '#ffffff',
      cacheBust: false,
      skipFonts: true,
      filter: filter as (node: Node) => boolean,
    });
    restoreStyles();
    return { dataUrl, width, height };
  }
}

/**
 * Draws a captured image inside a target A4 PDF slot.
 * Automatically fills the slot cleanly while keeping text and borders sharp.
 */
function drawImageInPdfSlot(
  pdf: jsPDF,
  capture: { dataUrl: string; width: number; height: number },
  slot: PdfSlotRect,
  perPage: PrintPerPage
): void {
  const imgW = Math.max(1, capture.width);
  const imgH = Math.max(1, capture.height);

  // Compute uniform scale
  const scaleX = slot.w / imgW;
  const scaleY = slot.h / imgH;
  const uniformScale = Math.min(scaleX, scaleY);

  let drawW = imgW * uniformScale;
  let drawH = imgH * uniformScale;

  // When multi-up (2, 3, or 4 per A4) or single page, if one dimension is slightly shy of filling the slot
  // (within 32% aspect ratio tolerance), expand gently toward the slot bounds so cards fill the A4 page
  // edge-to-edge without leaving half the sheet empty!
  if (perPage > 1) {
    const fillRatioW = drawW / slot.w;
    const fillRatioH = drawH / slot.h;
    if (fillRatioW < 0.96 && fillRatioW >= 0.65) {
      drawW = Math.min(slot.w, drawW * 1.18);
    }
    if (fillRatioH < 0.96 && fillRatioH >= 0.62) {
      drawH = Math.min(slot.h, drawH * 1.18);
    }
  } else {
    // For 1/A4 single document, ensure it uses at least 94% of the A4 width
    if (drawW < slot.w * 0.94 && drawH <= slot.h * 0.92) {
      const boost = Math.min(slot.w / drawW, (slot.h * 0.96) / drawH, 1.25);
      drawW *= boost;
      drawH *= boost;
    }
  }

  const drawX = slot.x + (slot.w - drawW) / 2;
  const drawY = perPage > 1 ? slot.y + (slot.h - drawH) / 2 : slot.y;

  pdf.addImage(capture.dataUrl, 'JPEG', drawX, drawY, drawW, drawH, undefined, 'FAST');
}

/**
 * Generates high-resolution A4 page images (one dataUrl per A4 sheet) AND a jsPDF instance
 * from a live DOM element, respecting Portrait / Landscape orientation and 1, 2, 3, or 4 documents per A4 page.
 */
async function buildA4PdfAndSheetImages(
  element: HTMLElement,
  orientation: PrintOrientation,
  perPage: PrintPerPage,
  duplicateSingle: boolean
): Promise<{ pdf: jsPDF; pagePreviewImages: string[]; pageW: number; pageH: number }> {
  const isLandscape = orientation === 'LANDSCAPE';
  const meta = getMultiUpGridMeta(orientation, perPage);
  const { pageW, pageH, slots } = getPdfPageSlots(orientation, perPage);

  const pdf = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  // Also render each A4 sheet onto an exact 300-DPI-equivalent HTML5 Canvas so Direct Print
  // can print locked, 100% distortion-free A4 sheets on ANY printer!
  const canvasScale = 4.2; // ~1123px x 794px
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
      const imgW = Math.max(1, capture.width);
      const imgH = Math.max(1, capture.height);
      const uniformScale = Math.min(slot.w / imgW, slot.h / imgH);
      let drawW = imgW * uniformScale;
      let drawH = imgH * uniformScale;

      if (perPage > 1) {
        const fillRatioW = drawW / slot.w;
        const fillRatioH = drawH / slot.h;
        if (fillRatioW < 0.96 && fillRatioW >= 0.65) {
          drawW = Math.min(slot.w, drawW * 1.18);
        }
        if (fillRatioH < 0.96 && fillRatioH >= 0.62) {
          drawH = Math.min(slot.h, drawH * 1.18);
        }
      } else {
        if (drawW < slot.w * 0.94 && drawH <= slot.h * 0.92) {
          const boost = Math.min(slot.w / drawW, (slot.h * 0.96) / drawH, 1.25);
          drawW *= boost;
          drawH *= boost;
        }
      }

      const drawX = (slot.x + (slot.w - drawW) / 2) * canvasScale;
      const drawY = (perPage > 1 ? slot.y + (slot.h - drawH) / 2 : slot.y) * canvasScale;
      ctx.drawImage(img, drawX, drawY, drawW * canvasScale, drawH * canvasScale);
    } catch {
      // Ignore canvas draw fallback error
    }
  };

  const drawCutLinesOnPdfAndCanvas = (ctx: CanvasRenderingContext2D | null) => {
    if (perPage <= 1) return;
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.25);

    if (ctx) {
      ctx.save();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 5]);
    }

    const drawLineBoth = (x1: number, y1: number, x2: number, y2: number) => {
      pdf.line(x1, y1, x2, y2);
      if (ctx) {
        ctx.beginPath();
        ctx.moveTo(x1 * canvasScale, y1 * canvasScale);
        ctx.lineTo(x2 * canvasScale, y2 * canvasScale);
        ctx.stroke();
      }
    };

    if (perPage === 2) {
      if (isLandscape) {
        drawLineBoth(pageW / 2, 5, pageW / 2, pageH - 5);
      } else {
        drawLineBoth(5, pageH / 2, pageW - 5, pageH / 2);
      }
    } else if (perPage === 3) {
      if (isLandscape) {
        drawLineBoth(pageW / 2, 5, pageW / 2, pageH / 2 - 1);
        drawLineBoth(5, pageH / 2, pageW - 5, pageH / 2);
      } else {
        drawLineBoth(5, pageH / 3, pageW - 5, pageH / 3);
        drawLineBoth(5, (pageH * 2) / 3, pageW - 5, (pageH * 2) / 3);
      }
    } else if (perPage === 4) {
      drawLineBoth(pageW / 2, 5, pageW / 2, pageH - 5);
      drawLineBoth(5, pageH / 2, pageW - 5, pageH / 2);
    }

    if (ctx) {
      ctx.restore();
    }
  };

  const captureCache = new Map<string, { dataUrl: string; width: number; height: number }>();

  const getCachedCapture = async (targetEl: HTMLElement, canvasW?: number) => {
    const signature = `${canvasW || 0}_${targetEl.innerHTML}`;
    const existing = captureCache.get(signature);
    if (existing) return existing;
    const captured = await captureNodeToJpeg(targetEl, canvasW);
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
      const multiCells = Array.from(
        sheetEl.querySelectorAll('.mmps-multi-up-cell')
      ) as HTMLElement[];

      if (multiCells.length > 0) {
        for (let cIdx = 0; cIdx < Math.min(multiCells.length, slots.length); cIdx++) {
          const cell = multiCells[cIdx];
          const prevCellZoom = cell.style.zoom;
          cell.style.zoom = '1';
          const cardTarget = (cell.firstElementChild as HTMLElement) || cell;
          const captured = await getCachedCapture(cardTarget, meta.cardCanvasWidthPx);
          cell.style.zoom = prevCellZoom;

          drawImageInPdfSlot(pdf, captured, slots[cIdx], perPage);
          await drawSlotOnCanvas(ctx, captured, slots[cIdx]);
        }
        drawCutLinesOnPdfAndCanvas(ctx);
      } else {
        const singleSlot = getPdfPageSlots(orientation, 1).slots[0];
        const captured = await getCachedCapture(sheetEl, isLandscape ? 1080 : 820);
        drawImageInPdfSlot(pdf, captured, singleSlot, 1);
        await drawSlotOnCanvas(ctx, captured, singleSlot);
      }

      pagePreviewImages.push(canvas.toDataURL('image/jpeg', 0.95));
    }
  } else {
    const { canvas, ctx } = createBlankPageCanvas();
    const captured = await getCachedCapture(element, meta.cardCanvasWidthPx);
    if (perPage > 1 && duplicateSingle) {
      for (let i = 0; i < slots.length; i++) {
        drawImageInPdfSlot(pdf, captured, slots[i], perPage);
        await drawSlotOnCanvas(ctx, captured, slots[i]);
      }
      drawCutLinesOnPdfAndCanvas(ctx);
    } else {
      const singleSlot = getPdfPageSlots(orientation, 1).slots[0];
      drawImageInPdfSlot(pdf, captured, singleSlot, 1);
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

  showPrintStatusBanner(
    `A4 PDF तैयार की जा रही है (${orientation === 'LANDSCAPE' ? 'Landscape' : 'Portrait'} · ${perPage}/A4)... कृपया 1 सेकंड प्रतीक्षा करें`,
    'loading',
    15000
  );

  try {
    const { pdf } = await buildA4PdfAndSheetImages(
      element,
      orientation,
      perPage,
      duplicateSingle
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
        ? `प्रिंट-रेडी A4 PDF ("${safeFileName}.pdf") डाउनलोड हो गई है! इसे खोलकर सीधा प्रिंट करें।`
        : `A4 PDF फ़ाइल ("${safeFileName}.pdf") सफलतापूर्वक सेव/डाउनलोड हो गई है!`,
      'success',
      6000
    );
    return true;
  } catch (err) {
    console.error('PDF generation failed:', err);
    showPrintStatusBanner(
      'PDF बनाते समय त्रुटि आई। कृपया पुनः प्रयास करें।',
      'info',
      4000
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

  if (perPage > 1 && duplicateSingle) {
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
 * Core reliable print runner:
 * First renders exact locked A4 sheets (so Portrait/Landscape & 1, 2, 3, 4 cards per A4 page
 * NEVER squish into thin columns or half-pages on any printer driver), then opens the native
 * Print Dialog immediately. If the environment is a sandboxed preview iframe that blocks `window.print()`,
 * automatically downloads the auto-print-enabled A4 PDF.
 */
function executeReliablePrint(
  title: string,
  stageHtml: string,
  pageSizeCss: string = 'A4 portrait',
  fallbackSourceEl?: HTMLElement | null,
  layoutOptions?: PrintLayoutOptions
): void {
  const isLandscape =
    layoutOptions?.orientation === 'LANDSCAPE' ||
    pageSizeCss.toLowerCase().includes('landscape');

  // 1. Inject dynamic @page rule for exact Portrait / Landscape A4 geometry
  let styleEl = document.getElementById('mmps-dynamic-page-style') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'mmps-dynamic-page-style';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `
    @page {
      size: ${isLandscape ? 'A4 landscape' : 'A4 portrait'};
      margin: 4mm;
    }
    @media print {
      body.mmps-printing-now > #mmps-global-print-stage {
        width: 100% !important;
        max-width: 100% !important;
      }
      .mmps-a4-page-sheet {
        width: 100% !important;
        max-width: 100% !important;
      }
      .mmps-multi-up-cell > * {
        width: 100% !important;
        max-width: 100% !important;
        margin-left: 0 !important;
        margin-right: 0 !important;
      }
    }
  `;

  // 2. Mount or update #mmps-global-print-stage directly under document.body
  let stageEl = document.getElementById('mmps-global-print-stage') as HTMLDivElement | null;
  if (!stageEl) {
    stageEl = document.createElement('div');
    stageEl.id = 'mmps-global-print-stage';
    document.body.appendChild(stageEl);
  }
  stageEl.innerHTML = stageHtml;

  // Normalize any Tailwind max-w-* or min-h-[1080px] inside multi-up cells in stageEl
  // so browser native print never squishes cards into thin strips!
  stageEl.querySelectorAll('.mmps-multi-up-cell > *').forEach((child) => {
    const el = child as HTMLElement;
    el.style.width = '100%';
    el.style.maxWidth = '100%';
    el.style.marginLeft = '0';
    el.style.marginRight = '0';
    if ((layoutOptions?.perPage || 1) > 1) {
      el.style.minHeight = '0';
    }
  });

  // 3. Activate print isolation class on body & set document title for PDF filename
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

  // 4. Call window.print() SYNCHRONOUSLY inside the user click gesture!
  const t0 = performance.now();
  try {
    window.focus();
    window.print();
  } catch (err) {
    console.warn('Direct window.print() error:', err);
  }
  const elapsed = performance.now() - t0;

  // 5. Check if the browser/iframe sandbox ignored window.print()
  if (!beforePrintFired && elapsed < 80) {
    cleanup();
    const targetForPdf = fallbackSourceEl || stageEl;
    void saveElementToPdf(targetForPdf, title, {
      ...layoutOptions,
      autoPrintPdf: true,
    });
  } else {
    setTimeout(cleanup, 1200);
  }
}

/**
 * Precision Fixed-A4 Printer Runner:
 * Renders the exact A4 page sheets (1, 2, 3, or 4 cards per A4 in Portrait or Landscape)
 * into locked A4 page images and prints them so that 100% of printers print the exact A4
 * alignment without any browser CSS grid/zoom quirks!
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
  const isLandscape = orientation === 'LANDSCAPE';

  showPrintStatusBanner(
    `A4 प्रिंट शीट तैयार हो रही है (${isLandscape ? 'Landscape' : 'Portrait'} · ${perPage}/A4)...`,
    'loading',
    8000
  );

  try {
    const { pdf, pagePreviewImages, pageW, pageH } = await buildA4PdfAndSheetImages(
      element,
      orientation,
      perPage,
      duplicateSingle
    );

    const lockedSheetsHtml = pagePreviewImages
      .map((imgUrl, idx) => {
        const isLast = idx === pagePreviewImages.length - 1;
        return `
          <div class="mmps-a4-page-sheet ${!isLast ? 'mmps-page-break' : ''}" style="width: 100%; margin: 0; padding: 0; text-align: center; page-break-inside: avoid; break-inside: avoid;">
            <img src="${imgUrl}" alt="A4 Sheet ${idx + 1}" style="width: 100%; max-height: ${pageH - 8}mm; max-width: ${pageW - 8}mm; height: auto; object-fit: contain; display: block; margin: 0 auto;" />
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
        margin: 3mm;
      }
    `;

    let stageEl = document.getElementById('mmps-global-print-stage') as HTMLDivElement | null;
    if (!stageEl) {
      stageEl = document.createElement('div');
      stageEl.id = 'mmps-global-print-stage';
      document.body.appendChild(stageEl);
    }
    stageEl.innerHTML = lockedSheetsHtml;

    // Wait for locked sheet images to decode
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
    // Fallback to standard print
    printElementWithStyles(element, title, options);
  }
}

/**
 * Interactive Global Print & Save-to-PDF Preview Modal for raw HTML documents
 * (Fee Receipts, Sibling Combined Receipts, Demand Notices, Salary Slips).
 * Opens immediately on screen so the user can choose Portrait/Landscape, 1/2/3/4 per A4,
 * Direct Print, or Save to PDF!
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
  const duplicateSingle = initialOptions?.duplicateSingle !== false;

  const renderModal = () => {
    if (!modalRoot) return;
    const meta = getMultiUpGridMeta(currentOrientation, currentPerPage);
    const copies =
      currentPerPage > 1 && duplicateSingle
        ? Array.from({ length: currentPerPage }, () => bodyHtml)
        : [bodyHtml];
    const sheetHtml = buildMultiUpPagesHtml(copies, currentOrientation, currentPerPage);

    modalRoot.innerHTML = `
      <div style="position: fixed; inset: 0; z-index: 9999; background: rgba(2, 6, 23, 0.78); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; padding: 12px; font-family: Inter, sans-serif;">
        <div style="background: #ffffff; border: 2px solid #93C5FD; border-radius: 18px; width: 100%; max-width: 1120px; max-height: 94vh; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.45);">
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

              <!-- Per Page Selector -->
              <div style="display: inline-flex; align-items: center; background: rgba(2,6,23,0.4); border: 1px solid rgba(255,255,255,0.25); border-radius: 10px; padding: 3px; gap: 4px;">
                <span style="font-size: 10px; font-weight: 800; color: #FDE68A; padding: 0 6px;">1 A4 पर प्रिंट:</span>
                ${([1, 2, 3, 4] as PrintPerPage[])
                  .map(
                    (num) => `
                  <button type="button" data-perpage="${num}" style="padding: 4px 9px; border-radius: 7px; border: none; font-size: 11px; font-weight: 900; cursor: pointer; background: ${
                      currentPerPage === num ? '#ffffff' : 'transparent'
                    }; color: ${currentPerPage === num ? '#0B1D51' : '#ffffff'};">
                    ${num} / A4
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

              <!-- Close -->
              <button type="button" id="mmps-modal-close-btn" style="padding: 6px 10px; border-radius: 10px; border: none; background: rgba(255,255,255,0.2); color: #ffffff; font-size: 13px; font-weight: 900; cursor: pointer;">
                ✕
              </button>
            </div>
          </div>

          <!-- Sub-banner -->
          <div style="padding: 7px 16px; background: #FFFBEB; border-bottom: 1px solid #FDE68A; font-size: 11px; font-weight: 700; color: #78350F; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px;">
            <span>📄 सक्रिय सेटिंग: <strong style="color:#0018A8;">A4 ${currentOrientation}</strong> · <strong style="color:#D90429;">1 A4 पेपर पर ${currentPerPage} कॉपी (${meta.columns}×${meta.rows} Fixed A4 Layout)</strong></span>
            <span>Tip: प्रिंट डायलॉग में Orientation को "${currentOrientation}" पर रखें ताकि पूरे A4 पेज पर एकदम फिक्स प्रिंट आए।</span>
          </div>

          <!-- Preview Stage -->
          <div style="padding: 20px; overflow-y: auto; background: linear-gradient(135deg, #DBEAFE 0%, #F1F5F9 50%, #FFE4E6 100%); flex: 1;">
            <div id="mmps-modal-stage-content" style="max-width: ${
              currentOrientation === 'LANDSCAPE' ? '1080px' : '820px'
            }; margin: 0 auto; background: #ffffff; padding: 16px; border-radius: 14px; border: 1px solid #CBD5E1; box-shadow: 0 10px 25px rgba(15, 23, 42, 0.1);">
              ${sheetHtml}
            </div>
          </div>
        </div>
      </div>
    `;

    // Wire orientation buttons
    modalRoot.querySelectorAll('[data-orient]').forEach((btn) => {
      (btn as HTMLButtonElement).onclick = () => {
        currentOrientation = (btn.getAttribute('data-orient') as PrintOrientation) || 'PORTRAIT';
        renderModal();
      };
    });

    // Wire per-page buttons
    modalRoot.querySelectorAll('[data-perpage]').forEach((btn) => {
      (btn as HTMLButtonElement).onclick = () => {
        currentPerPage = (Number(btn.getAttribute('data-perpage')) as PrintPerPage) || 1;
        renderModal();
      };
    });

    // Wire Direct Print button (Uses Exact Fixed-A4 Sheet Renderer)
    const directPrintBtn = document.getElementById('mmps-modal-direct-print-btn');
    const stageContent = document.getElementById('mmps-modal-stage-content');
    if (directPrintBtn && stageContent) {
      directPrintBtn.onclick = () => {
        void printExactA4Sheets(stageContent, title, {
          orientation: currentOrientation,
          perPage: currentPerPage,
          duplicateSingle: false,
        });
      };
    }

    // Wire Save to PDF button
    const savePdfBtn = document.getElementById('mmps-modal-save-pdf-btn');
    if (savePdfBtn && stageContent) {
      savePdfBtn.onclick = () => {
        void saveElementToPdf(stageContent, title, {
          orientation: currentOrientation,
          perPage: currentPerPage,
          duplicateSingle: false,
        });
      };
    }

    // Wire Close button
    const closeBtn = document.getElementById('mmps-modal-close-btn');
    if (closeBtn) {
      closeBtn.onclick = () => {
        if (modalRoot) modalRoot.innerHTML = '';
      };
    }
  };

  renderModal();
}

/**
 * Opens the interactive Print & Save-to-PDF Modal for raw HTML documents
 * (used by FinanceView receipts, sibling receipts, demand notices, salary slips)
 * so the user gets immediate visual preview + Direct Print + Save to PDF!
 */
export function printHtmlDocument(
  title: string,
  bodyHtml: string,
  options?: PrintLayoutOptions
): void {
  openHtmlPrintPreviewModal(title, bodyHtml, options);
}

/**
 * Prints an existing DOM node with locked A4 geometry (1, 2, 3, or 4 per A4 in Portrait or Landscape).
 * Uses `printExactA4Sheets` so cards never print thin/squished or half-page across different printers.
 */
export function printElementWithStyles(
  element: HTMLElement | null,
  title: string,
  pageSizeOrOptions: string | PrintLayoutOptions = 'A4 portrait'
): void {
  if (!element) return;

  let orientation: PrintOrientation = 'PORTRAIT';
  let perPage: PrintPerPage = 1;
  let duplicateSingle = false;
  let pageSizeCss = 'A4 portrait';

  if (typeof pageSizeOrOptions === 'string') {
    pageSizeCss = pageSizeOrOptions;
    orientation = pageSizeOrOptions.toLowerCase().includes('landscape')
      ? 'LANDSCAPE'
      : 'PORTRAIT';
  } else {
    orientation = pageSizeOrOptions.orientation || 'PORTRAIT';
    perPage = pageSizeOrOptions.perPage || 1;
    duplicateSingle = Boolean(pageSizeOrOptions.duplicateSingle);
    const meta = getMultiUpGridMeta(orientation, perPage);
    pageSizeCss = pageSizeOrOptions.pageSizeCss || meta.pageSizeCss;
  }

  void printExactA4Sheets(element, title, {
    orientation,
    perPage,
    duplicateSingle,
    pageSizeCss,
  });
}

/**
 * Legacy fast raw-DOM print fallback if needed
 */
export function printRawDomElement(
  element: HTMLElement | null,
  title: string,
  options?: PrintLayoutOptions
): void {
  if (!element) return;
  const orientation = options?.orientation || 'PORTRAIT';
  const perPage = options?.perPage || 1;
  const duplicateSingle = Boolean(options?.duplicateSingle);
  const meta = getMultiUpGridMeta(orientation, perPage);

  const clone = element.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.no-print').forEach((el) => el.remove());

  const alreadyHasPageSheets =
    clone.classList.contains('mmps-a4-page-sheet') ||
    clone.querySelector('.mmps-a4-page-sheet') !== null;

  let stageHtml = clone.outerHTML;
  if (!alreadyHasPageSheets && perPage > 1 && duplicateSingle) {
    const copies = Array.from({ length: perPage }, () => clone.outerHTML);
    stageHtml = buildMultiUpPagesHtml(copies, orientation, perPage);
  }

  executeReliablePrint(title, stageHtml, meta.pageSizeCss, element, {
    orientation,
    perPage,
    duplicateSingle,
    pageSizeCss: meta.pageSizeCss,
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
