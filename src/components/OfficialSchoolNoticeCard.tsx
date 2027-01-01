import React from 'react';
import {
  Download,
  ExternalLink,
  FileCheck2,
  Printer,
  Stamp,
  Video,
} from 'lucide-react';
import { MediaDoc, Notice, SchoolSettings } from '../types/erp';
import {
  DEFAULT_SCHOOL_CREST,
  resolveDocumentLogo,
  resolveMediaUri,
} from '../lib/mediaUtils';
import { getEmbedVideoUrl } from '../lib/routeUtils';
import { printHtmlDocument } from '../lib/printUtils';

interface OfficialSchoolNoticeCardProps {
  notice: Notice;
  settings: SchoolSettings;
  mediaCache: Record<string, MediaDoc>;
  lang?: 'en' | 'hi';
  showPrintButton?: boolean;
  actionsSlot?: React.ReactNode;
}

export const OfficialSchoolNoticeCard: React.FC<OfficialSchoolNoticeCardProps> = ({
  notice,
  settings,
  mediaCache,
  lang = 'hi',
  showPrintButton = true,
  actionsSlot,
}) => {
  const docLogo = resolveDocumentLogo(settings, mediaCache);
  const resolvedAttachment = resolveMediaUri(notice.attachmentUrl, mediaCache);
  const embedVideo = getEmbedVideoUrl(notice.videoUrl);

  const refNumber =
    notice.refNo ||
    `MMPS/${notice.category || 'NTC'}/${(notice.date || '2026').slice(0, 4)}/${notice.id
      .slice(-3)
      .toUpperCase()}`;

  const categoryMeta =
    notice.category === 'ORDER'
      ? {
          badgeHi: 'कार्यालय आदेश / OFFICE ORDER',
          ribbonBg: 'bg-purple-900 text-white border-purple-700',
          borderCls: 'border-purple-300',
        }
      : notice.category === 'CIRCULAR'
      ? {
          badgeHi: 'विद्यालय परिपत्र / OFFICIAL CIRCULAR',
          ribbonBg: 'bg-amber-600 text-white border-amber-500',
          borderCls: 'border-amber-300',
        }
      : notice.category === 'EVENT'
      ? {
          badgeHi: 'विद्यालय कार्यक्रम सूचना / EVENT NOTICE',
          ribbonBg: 'bg-emerald-800 text-white border-emerald-600',
          borderCls: 'border-emerald-300',
        }
      : notice.isImportant
      ? {
          badgeHi: 'अति आवश्यक विद्यालय सूचना / URGENT SCHOOL NOTICE',
          ribbonBg: 'bg-[#D90429] text-white border-red-700',
          borderCls: 'border-rose-300',
        }
      : {
          badgeHi: 'आधिकारिक विद्यालय सूचना-पत्र / OFFICIAL SCHOOL NOTICE',
          ribbonBg: 'bg-[#0B1D51] text-amber-300 border-[#0018A8]',
          borderCls: 'border-blue-300',
        };

  const titleHi = (notice.titleHi || notice.titleEn || '').trim();
  const titleEn = (notice.titleEn || '').trim();
  const contentHi = (notice.contentHi || notice.contentEn || '').trim();
  const contentEn = (notice.contentEn || '').trim();
  const hasDistinctEnglish =
    Boolean(titleEn || contentEn) &&
    (titleEn.toLowerCase() !== titleHi.toLowerCase() ||
      contentEn.toLowerCase() !== contentHi.toLowerCase());

  const handlePrintOfficialNotice = () => {
    const html = `
      <div style="position:relative; overflow:hidden; font-family:'Plus Jakarta Sans','Noto Sans Devanagari',sans-serif; border:3px double #0B1D51; border-radius:14px; padding:26px 28px; background:#FFFDF9; color:#0f172a;">
        <div style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; pointer-events:none; z-index:0;">
          <img src="${docLogo}" alt="" style="width:260px; height:260px; object-fit:contain; border-radius:50%; opacity:0.07;" />
        </div>
        <div style="position:relative; z-index:1;">
          <div style="display:flex; align-items:center; gap:14px; border-bottom:2.5px solid #0B1D51; padding-bottom:12px; margin-bottom:12px;">
            <img src="${docLogo}" alt="School Logo" style="width:74px; height:74px; object-fit:contain; border-radius:50%; border:2.5px solid #F59E0B; background:#fff; padding:2px; flex-shrink:0;" />
            <div style="flex:1;">
              <img src="${DEFAULT_SCHOOL_CREST}" alt="Madani Memorial Public School" style="height:78px; width:100%; max-width:500px; object-fit:contain; object-position:left center; display:block;" />
              <p style="margin:3px 0 0; font-size:13px; font-weight:800; color:#0B1D51;">
                मदनी मेमोरियल पब्लिक स्कूल, नगोरा · ${settings.address || 'Nagora, Tehsil Badnawar'}, ${settings.district || 'Dhar'} (${settings.state || 'M.P.'}) - ${settings.pinCode || '454001'}
              </p>
              <p style="margin:2px 0 0; font-size:11px; color:#475569;">
                Recognized by MPBSE · UDISE: ${settings.uDiseCode || '23240108404'} · Reg No: ${settings.affiliationNo || '7554'}
              </p>
            </div>
          </div>

          <div style="text-align:center; margin:12px 0;">
            <span style="display:inline-block; background:#0B1D51; color:#FCD34D; font-weight:900; font-size:13px; padding:5px 18px; border-radius:6px; letter-spacing:0.06em;">
              ${categoryMeta.badgeHi}
            </span>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; font-size:13px; font-weight:700; color:#334155; border-bottom:1px dashed #cbd5e1; padding-bottom:8px; margin-bottom:14px;">
            <span>पत्रांक / Ref No.: <strong style="font-family:monospace; color:#0B1D51;">${refNumber}</strong></span>
            <span>दिनांक / Date: <strong style="font-family:monospace; color:#D90429;">${notice.date}</strong></span>
          </div>

          <div style="background:#FEF3C7; border-left:5px solid #D90429; padding:10px 14px; border-radius:8px; margin-bottom:14px;">
            <div style="font-size:16px; font-weight:900; color:#0B1D51; line-height:1.4;">
              विषय (Subject): ${titleHi}
            </div>
            ${
              hasDistinctEnglish && titleEn
                ? `<div style="font-size:14px; font-weight:800; color:#0018A8; margin-top:3px;">Subject: ${titleEn}</div>`
                : ''
            }
          </div>

          <p style="font-size:14px; font-weight:700; color:#1e293b; margin:0 0 8px;">
            समस्त विद्यार्थी, अभिभावक एवं शिक्षकगण,
          </p>

          <div style="font-size:15px; line-height:1.75; color:#0f172a; font-weight:600; white-space:pre-line; margin-bottom:14px;">
            ${contentHi}
          </div>

          ${
            hasDistinctEnglish && contentEn
              ? `<div style="border-top:1px dashed #cbd5e1; padding-top:12px; margin-top:12px; font-size:14px; line-height:1.7; color:#334155; white-space:pre-line;">
                  <strong style="color:#0018A8; display:block; margin-bottom:4px;">English Notice:</strong>
                  ${contentEn}
                </div>`
              : ''
          }

          <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:32px; padding-top:14px; border-top:1.5px solid #cbd5e1;">
            <div style="font-size:12px; color:#475569;">
              <p style="margin:0; font-weight:800; color:#0B1D51;">सूचनार्थ एवं आवश्यक कार्यवाही हेतु:</p>
              <p style="margin:2px 0 0;">1. विद्यालय सूचना पटल एवं ऑनलाइन पोर्टल (${notice.targetRole || 'ALL'})</p>
              <p style="margin:2px 0 0;">2. समस्त कक्षाध्यापक एवं अभिभावक समूह</p>
            </div>
            <div style="text-align:center; min-width:190px;">
              <div style="font-size:12px; font-weight:800; color:#0018A8; margin-bottom:2px;">आज्ञा से (By Order)</div>
              <div style="border-top:1.5px solid #0B1D51; padding-top:4px; font-size:13px; font-weight:900; color:#0B1D51;">
                प्राचार्य / Principal
              </div>
              <div style="font-size:11px; font-weight:700; color:#475569;">
                ${settings.schoolName || 'Madani Memorial Public School, Nagora'}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    printHtmlDocument(`School_Notice_${notice.date}`, html, {
      orientation: 'PORTRAIT',
      perPage: 1,
    });
  };

  return (
    <article
      className={`relative overflow-hidden rounded-2xl bg-[#FFFDF8] border-2 ${categoryMeta.borderCls} shadow-md transition-all`}
    >
      {/* Subtle Center School Crest Watermark */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center z-0"
        aria-hidden="true"
      >
        <img
          src={docLogo}
          alt=""
          className="w-44 h-44 sm:w-52 sm:h-52 object-contain rounded-full opacity-[0.055]"
          referrerPolicy="no-referrer"
        />
      </div>

      {/* Top Official School Notice Letterhead Bar */}
      <div className="relative z-10 bg-gradient-to-r from-[#081742] via-[#0B1D51] to-[#132C78] text-white px-4 py-3 border-b-2 border-amber-400">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <img
              src={docLogo}
              alt="School Crest"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-contain bg-white p-0.5 border-2 border-amber-400 shrink-0 shadow-xs"
              referrerPolicy="no-referrer"
            />
            <div className="flex-1 min-w-0 max-w-xl">
              <div className="bg-white rounded-xl px-2.5 py-1 border border-amber-300 shadow-xs w-full">
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt={settings.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL, NAGORA'}
                  className="w-full h-11 sm:h-14 object-fill block"
                  referrerPolicy="no-referrer"
                />
              </div>
              <p className="text-[11px] sm:text-xs text-blue-100 font-semibold truncate mt-0.5">
                मदनी मेमोरियल पब्लिक स्कूल, नगोरा · तहसील बदनावर, जिला धार (म.प्र.)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {showPrintButton && (
              <button
                type="button"
                onClick={handlePrintOfficialNotice}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-amber-400 hover:text-slate-950 text-white border border-white/25 text-xs font-extrabold cursor-pointer transition-colors"
                title="आधिकारिक सूचना-पत्र प्रिंट करें (Print Official Notice)"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'प्रिंट नोटिस' : 'Print'}</span>
              </button>
            )}
            {actionsSlot}
          </div>
        </div>
      </div>

      {/* Notice Paper Content Area */}
      <div className="relative z-10 p-4 sm:p-5 space-y-3.5">
        {/* Official Notice Ribbon + Ref No + Date */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-dashed border-amber-300">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`px-3 py-1 rounded-md text-xs font-black tracking-wide border shadow-2xs ${categoryMeta.ribbonBg}`}
            >
              {categoryMeta.badgeHi}
            </span>
            <span className="text-xs font-mono font-bold text-slate-600">
              पत्रांक / Ref: <strong className="text-[#0B1D51]">{refNumber}</strong>
            </span>
          </div>

          <div className="text-xs sm:text-sm font-mono font-extrabold text-[#D90429] bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-md">
            दिनांक / Date: {notice.date}
          </div>
        </div>

        {/* Subject Box (विषय / Subject) — Large & Clear School Notice Heading */}
        <div className="rounded-xl bg-amber-50/90 border-l-4 border-[#D90429] px-3.5 py-2.5 space-y-1">
          <h3 className="text-base sm:text-lg font-black text-[#0B1D51] leading-snug">
            <span className="text-[#D90429]">विषय: </span>
            {titleHi}
          </h3>
          {hasDistinctEnglish && titleEn && (
            <h4 className="text-sm sm:text-base font-extrabold text-[#0018A8] leading-snug">
              <span className="text-slate-600">Subject: </span>
              {titleEn}
            </h4>
          )}
        </div>

        {/* Formal Salutation + Main Notice Body in Larger Font */}
        <div className="space-y-2.5 px-1">
          <p className="text-xs sm:text-sm font-extrabold text-slate-700">
            समस्त विद्यार्थी, अभिभावक एवं शिक्षकगण,
          </p>

          <div className="text-sm sm:text-base text-slate-900 font-semibold leading-relaxed whitespace-pre-line">
            {contentHi}
          </div>

          {hasDistinctEnglish && contentEn && (
            <div className="pt-2.5 mt-2.5 border-t border-dashed border-amber-300/90 space-y-1">
              <div className="text-xs sm:text-sm font-extrabold text-[#0018A8]">
                Official Notice (English):
              </div>
              <div className="text-sm sm:text-[15px] text-slate-700 font-medium leading-relaxed whitespace-pre-line">
                {contentEn}
              </div>
            </div>
          )}
        </div>

        {/* Attached Circular Image / PDF Order / Video */}
        {(resolvedAttachment || notice.videoUrl) && (
          <div className="pt-3 border-t border-amber-200 space-y-2.5">
            {resolvedAttachment &&
              (notice.attachmentType === 'PDF_ORDER' ||
              resolvedAttachment.startsWith('data:application/pdf') ? (
                <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-purple-50 border border-purple-200">
                  <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold text-purple-950 truncate">
                    <FileCheck2 className="w-4 h-4 text-purple-700 shrink-0" />
                    {notice.attachmentName || 'Official_School_Order.pdf'}
                  </span>
                  <a
                    href={resolvedAttachment}
                    download={notice.attachmentName || 'Official_School_Order.pdf'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-xs font-extrabold shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PDF डाउनलोड</span>
                  </a>
                </div>
              ) : (
                <div className="space-y-2">
                  <img
                    src={resolvedAttachment}
                    alt={titleHi}
                    className="max-h-64 w-auto rounded-xl border-2 border-slate-300 object-contain bg-white p-1 shadow-xs"
                  />
                  <a
                    href={resolvedAttachment}
                    download={notice.attachmentName || `School_Notice_${notice.date}.jpg`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1D51] hover:bg-[#0018A8] text-white text-xs font-extrabold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>आदेश / परिपत्र फोटो डाउनलोड करें</span>
                  </a>
                </div>
              ))}

            {notice.videoUrl && (
              <div className="space-y-2">
                {embedVideo?.type === 'YOUTUBE' && (
                  <div className="aspect-video w-full max-w-lg rounded-xl overflow-hidden border border-slate-300 bg-black">
                    <iframe
                      src={embedVideo.src}
                      title={titleHi || 'School Video'}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}
                <a
                  href={notice.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>वीडियो खोलें (Watch Video)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>
        )}

        {/* Official Principal Signatory & Stamp Footer */}
        <div className="pt-3 mt-2 border-t-2 border-double border-amber-300/90 flex flex-wrap items-end justify-between gap-3 text-xs">
          <div className="text-slate-600 space-y-0.5">
            <span className="font-extrabold text-[#0B1D51] block">
              प्रतिलिपि / सूचनार्थ (Circulation):
            </span>
            <span className="text-[11px] sm:text-xs font-semibold">
              {notice.targetRole === 'STUDENT'
                ? 'समस्त छात्र एवं अभिभावक (All Students & Parents)'
                : notice.targetRole === 'TEACHER'
                ? 'समस्त शिक्षक एवं स्टाफ (All Faculty & Staff)'
                : 'समस्त छात्र, अभिभावक एवं शिक्षक स्टाफ (All Students, Parents & Faculty)'}
            </span>
          </div>

          <div className="text-right flex flex-col items-end">
            {(settings.principalSealPath || settings.principalSignaturePath) && (
              <div className="inline-flex items-center justify-end gap-2.5 mb-1">
                {settings.principalSealPath && (
                  <img
                    src={settings.principalSealPath}
                    alt="Official Seal"
                    referrerPolicy="no-referrer"
                    className="h-12 w-auto max-w-[110px] object-contain"
                  />
                )}
                {settings.principalSignaturePath && (
                  <img
                    src={settings.principalSignaturePath}
                    alt="Principal Signature"
                    referrerPolicy="no-referrer"
                    className="h-10 w-auto max-w-[120px] object-contain"
                  />
                )}
              </div>
            )}
            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0018A8]">
              <Stamp className="w-3.5 h-3.5 text-[#D90429]" />
              <span>आज्ञा से (By Order of Principal)</span>
            </div>
            <div className="font-black text-xs sm:text-sm text-[#0B1D51] border-t border-slate-400 pt-0.5 mt-0.5">
              प्राचार्य / Principal — {settings.principalName || 'MMPS Nagora'}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};
