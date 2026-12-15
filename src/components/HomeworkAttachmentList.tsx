import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileImage,
  FileText,
  Loader2,
  Share2,
  X,
} from 'lucide-react';
import { HomeworkAttachment, Language } from '../types/erp';
import { useErp } from '../context/ErpContext';
import { dataUriToFile, formatFileSize } from '../lib/mediaUtils';

interface HomeworkAttachmentListProps {
  attachments?: HomeworkAttachment[];
  lang: Language;
  homeworkTitle?: string;
  compact?: boolean;
}

interface PreviewState {
  attachment: HomeworkAttachment;
  resolvedUrl: string;
  blobUrl?: string;
}

export async function copyTextSafe(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for iframe / older mobile WebViews
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

interface HomeworkTextDisplayProps {
  textHi?: string;
  textEn?: string;
  description?: string;
  lang: Language;
  compact?: boolean;
}

export const HomeworkTextDisplay: React.FC<HomeworkTextDisplayProps> = ({
  textHi,
  textEn,
  description,
  lang,
  compact = false,
}) => {
  const [copiedKey, setCopiedKey] = useState<'hi' | 'en' | 'all' | null>(null);

  const cleanHi = (textHi || '').trim();
  const cleanEn = (textEn || '').trim();
  const cleanDesc = (description || '').trim();

  const triggerCopy = async (key: 'hi' | 'en' | 'all', content: string) => {
    const ok = await copyTextSafe(content);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    }
  };

  if (!cleanHi && !cleanEn) {
    if (!cleanDesc) return null;
    return (
      <div className="flex items-start justify-between gap-2 bg-white/80 border border-slate-200 rounded-xl px-3 py-2">
        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line flex-1 select-text">
          {cleanDesc}
        </p>
        <button
          type="button"
          onClick={() => void triggerCopy('all', cleanDesc)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold shrink-0 cursor-pointer"
          title={lang === 'hi' ? 'टेक्स्ट कॉपी करें' : 'Copy text'}
        >
          {copiedKey === 'all' ? (
            <>
              <Check className="w-3 h-3 text-emerald-600" />
              <span className="text-emerald-700">{lang === 'hi' ? 'कॉपी हुआ' : 'Copied'}</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>{lang === 'hi' ? 'कॉपी' : 'Copy'}</span>
            </>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      {cleanHi && (
        <div className="rounded-xl bg-amber-50/70 border border-amber-200 px-3 py-2 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black text-amber-900 uppercase tracking-wide">
              🇮🇳 हिन्दी गृहकार्य (Hindi Text)
            </span>
            <button
              type="button"
              onClick={() => void triggerCopy('hi', cleanHi)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 text-[10px] font-extrabold cursor-pointer"
            >
              {copiedKey === 'hi' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span className="text-emerald-700">कॉपी हुआ</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>कॉपी करें</span>
                </>
              )}
            </button>
          </div>
          <p className="text-xs sm:text-[13px] text-slate-900 leading-relaxed whitespace-pre-line select-text">
            {cleanHi}
          </p>
        </div>
      )}

      {cleanEn && (
        <div className="rounded-xl bg-blue-50/60 border border-blue-200 px-3 py-2 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black text-blue-900 uppercase tracking-wide">
              🇬🇧 English Homework Text
            </span>
            <button
              type="button"
              onClick={() => void triggerCopy('en', cleanEn)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-blue-300 hover:bg-blue-100 text-blue-900 text-[10px] font-extrabold cursor-pointer"
            >
              {copiedKey === 'en' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <p className="text-xs sm:text-[13px] text-slate-900 leading-relaxed whitespace-pre-line select-text">
            {cleanEn}
          </p>
        </div>
      )}

      {cleanHi && cleanEn && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void triggerCopy('all', `${cleanHi}\n\n${cleanEn}`)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-bold cursor-pointer"
          >
            {copiedKey === 'all' ? (
              <>
                <Check className="w-3 h-3 text-emerald-300" />
                <span>{lang === 'hi' ? 'दोनों कॉपी हुए' : 'Both Copied'}</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>
                  {lang === 'hi'
                    ? 'हिन्दी + English दोनों कॉपी करें'
                    : 'Copy Both (Hindi + English)'}
                </span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};

export const HomeworkAttachmentList: React.FC<HomeworkAttachmentListProps> = ({
  attachments,
  lang,
  homeworkTitle,
  compact = false,
}) => {
  const { mediaCache, resolveCloudAttachmentUri } = useErp();
  const [resolvedMap, setResolvedMap] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);

  const list = attachments || [];

  // Lazy-load image thumbnails automatically so JPG/PNG homework photos render inline
  useEffect(() => {
    let active = true;
    const imageAtts = list.filter((a) => a.fileType === 'IMAGE');
    if (imageAtts.length === 0) return;

    imageAtts.forEach((att) => {
      if (resolvedMap[att.id]) return;
      if (att.url.startsWith('data:image/') || att.url.startsWith('http')) {
        setResolvedMap((prev) => ({ ...prev, [att.id]: att.url }));
        return;
      }
      if (att.url.startsWith('cloud_media:')) {
        const mediaId = att.url.slice('cloud_media:'.length).trim();
        if (mediaCache[mediaId]?.dataUri) {
          setResolvedMap((prev) => ({ ...prev, [att.id]: mediaCache[mediaId].dataUri }));
          return;
        }
        void resolveCloudAttachmentUri(att.url).then((uri) => {
          if (active && uri) {
            setResolvedMap((prev) => ({ ...prev, [att.id]: uri }));
          }
        });
      }
    });

    return () => {
      active = false;
    };
  }, [list, mediaCache, resolveCloudAttachmentUri, resolvedMap]);

  // Clean up object URLs when closing PDF modal
  useEffect(() => {
    return () => {
      if (preview?.blobUrl) {
        URL.revokeObjectURL(preview.blobUrl);
      }
    };
  }, [preview]);

  if (list.length === 0) return null;

  const ensureResolved = async (att: HomeworkAttachment): Promise<string | null> => {
    if (resolvedMap[att.id]) return resolvedMap[att.id];
    setLoadingId(att.id);
    setErrorMsg(null);
    try {
      const uri = await resolveCloudAttachmentUri(att.url);
      if (uri) {
        setResolvedMap((prev) => ({ ...prev, [att.id]: uri }));
        return uri;
      }
      setErrorMsg(
        lang === 'hi'
          ? 'फाइल लोड नहीं हो सकी। कृपया इंटरनेट जांचकर पुनः प्रयास करें।'
          : 'Could not load attachment. Please check internet connection and retry.'
      );
      return null;
    } finally {
      setLoadingId(null);
    }
  };

  const handleDownload = async (att: HomeworkAttachment) => {
    const uri = await ensureResolved(att);
    if (!uri) return;
    try {
      const a = document.createElement('a');
      a.href = uri;
      a.download = att.name || `Homework_${att.fileType.toLowerCase()}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      setErrorMsg(
        lang === 'hi' ? 'डाउनलोड शुरू नहीं हो सका।' : 'Could not start file download.'
      );
    }
  };

  const handlePreview = async (att: HomeworkAttachment) => {
    const uri = await ensureResolved(att);
    if (!uri) return;

    if (att.fileType === 'PDF' && uri.startsWith('data:')) {
      try {
        const file = dataUriToFile(uri, att.name || 'homework.pdf', 'application/pdf');
        const blobUrl = URL.createObjectURL(file);
        setPreview({ attachment: att, resolvedUrl: uri, blobUrl });
        return;
      } catch {
        // Fallback to direct URI
      }
    }
    setPreview({ attachment: att, resolvedUrl: uri });
  };

  const handleShare = async (att: HomeworkAttachment) => {
    const uri = await ensureResolved(att);
    if (!uri) return;

    try {
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        uri.startsWith('data:')
      ) {
        const file = dataUriToFile(uri, att.name, att.mimeType);
        const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean };
        if (!nav.canShare || nav.canShare({ files: [file] })) {
          await navigator.share({
            title: homeworkTitle || att.name,
            text: homeworkTitle ? `📚 Homework: ${homeworkTitle}` : `📚 ${att.name}`,
            files: [file],
          });
          return;
        }
      }
    } catch (err) {
      // If user dismissed share sheet, do nothing
      if (err instanceof Error && err.name === 'AbortError') return;
    }

    // Fallback on desktop browsers without native file share: download file directly
    await handleDownload(att);
  };

  const imageList = list.filter((a) => a.fileType === 'IMAGE');
  const docList = list.filter((a) => a.fileType !== 'IMAGE');

  return (
    <div className={compact ? 'mt-2 space-y-2' : 'mt-2.5 space-y-2.5'}>
      {errorMsg && (
        <div className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Image Attachments Grid (JPG / PNG) */}
      {imageList.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {imageList.map((att) => {
            const thumb = resolvedMap[att.id];
            const isLoading = loadingId === att.id;
            return (
              <div
                key={att.id}
                className="group relative rounded-xl border border-emerald-200 bg-emerald-50/40 p-1.5 w-36 sm:w-40 flex flex-col gap-1.5"
              >
                <button
                  type="button"
                  onClick={() => void handlePreview(att)}
                  className="relative w-full h-24 rounded-lg overflow-hidden bg-white border border-slate-200 flex items-center justify-center cursor-pointer"
                  title={lang === 'hi' ? 'बड़ा करके देखें' : 'Click to enlarge'}
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={att.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-emerald-700">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-[10px] font-semibold">JPG</span>
                    </div>
                  )}
                  <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-emerald-700/90 text-white text-[9px] font-extrabold uppercase">
                    JPG
                  </span>
                </button>
                <div className="flex items-center justify-between gap-1 px-0.5">
                  <span className="text-[10px] font-bold text-slate-700 truncate" title={att.name}>
                    {att.name}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handlePreview(att)}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1 px-1.5 rounded-md bg-white border border-slate-200 hover:bg-emerald-50 text-slate-800 text-[10px] font-bold cursor-pointer"
                  >
                    <Eye className="w-3 h-3 text-emerald-700" />
                    <span>{lang === 'hi' ? 'देखें' : 'View'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleDownload(att)}
                    className="inline-flex items-center justify-center p-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                    title={lang === 'hi' ? 'डाउनलोड करें' : 'Download'}
                  >
                    {isLoading ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Download className="w-3 h-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleShare(att)}
                    className="inline-flex items-center justify-center p-1 rounded-md bg-[#0B1D51] hover:bg-[#0018A8] text-white cursor-pointer"
                    title={lang === 'hi' ? 'शेयर करें' : 'Share'}
                  >
                    <Share2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* PDF & Word Document Attachments */}
      {docList.length > 0 && (
        <div className="space-y-1.5">
          {docList.map((att) => {
            const isPdf = att.fileType === 'PDF';
            const isLoading = loadingId === att.id;
            return (
              <div
                key={att.id}
                className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
                  isPdf
                    ? 'bg-rose-50/70 border-rose-200'
                    : 'bg-blue-50/70 border-blue-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0 ${
                      isPdf ? 'bg-rose-600' : 'bg-blue-700'
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 truncate" title={att.name}>
                      {att.name}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500">
                      {isPdf
                        ? 'PDF Document'
                        : 'Word Document (.doc / .docx)'}
                      {att.sizeBytes ? ` · ${formatFileSize(att.sizeBytes)}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isPdf && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => void handlePreview(att)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-rose-200 hover:bg-rose-100 text-rose-800 text-[11px] font-extrabold cursor-pointer"
                    >
                      {isLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      <span>{lang === 'hi' ? 'देखें' : 'View'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleDownload(att)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-white text-[11px] font-extrabold cursor-pointer ${
                      isPdf
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-blue-700 hover:bg-blue-800'
                    }`}
                  >
                    {isLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isPdf
                        ? lang === 'hi'
                          ? 'PDF डाउनलोड'
                          : 'Download PDF'
                        : lang === 'hi'
                        ? 'Word डाउनलोड'
                        : 'Download Word'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleShare(att)}
                    className="inline-flex items-center justify-center p-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white cursor-pointer"
                    title={lang === 'hi' ? 'शेयर करें' : 'Share'}
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full-Screen Preview Modal (Image Lightbox / PDF Viewer) */}
      {preview && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setPreview(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#0B1D51] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                {preview.attachment.fileType === 'IMAGE' ? (
                  <FileImage className="w-4 h-4 text-emerald-300 shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-rose-300 shrink-0" />
                )}
                <span className="text-xs sm:text-sm font-extrabold truncate">
                  {preview.attachment.name}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDownload(preview.attachment)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'डाउनलोड' : 'Download'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-100 p-3 flex items-center justify-center">
              {preview.attachment.fileType === 'IMAGE' ? (
                <img
                  src={preview.resolvedUrl}
                  alt={preview.attachment.name}
                  className="max-w-full max-h-[75vh] object-contain rounded-lg shadow-sm bg-white"
                />
              ) : (
                <iframe
                  src={preview.blobUrl || preview.resolvedUrl}
                  title={preview.attachment.name}
                  className="w-full h-[74vh] rounded-lg border border-slate-300 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
