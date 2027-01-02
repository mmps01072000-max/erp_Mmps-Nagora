import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CornerOrnament } from './DocumentPaperCanvas';
import { DEFAULT_SCHOOL_CREST, formatDateDMY } from '../lib/mediaUtils';
import { getOfficialOnlineResultUrl } from '../lib/onlineResultUtils';
import {
  detectRskClassTier,
  RSK_MP_CO_SCHOLASTIC_AREAS,
} from '../lib/rskMpBlueprintEngine';

export type MarksheetDesignId =
  | 'MP_RSKMP_OFFICIAL'
  | 'ROYAL_PRESTIGE'
  | 'HERITAGE_CRIMSON'
  | 'MODERN_EXECUTIVE'
  | 'CLASSIC_BOARD';

export const MARKSHEET_DESIGN_OPTIONS: Array<{
  id: MarksheetDesignId;
  labelHi: string;
  labelEn: string;
  accentHex: string;
}> = [
  {
    id: 'MP_RSKMP_OFFICIAL',
    labelHi: 'म.प्र. राज्य शिक्षा केंद्र (RSKMP)',
    labelEn: 'MP RSK Official',
    accentHex: '#0F2744',
  },
  {
    id: 'ROYAL_PRESTIGE',
    labelHi: 'रॉयल बोर्ड',
    labelEn: 'Royal Prestige',
    accentHex: '#0B1D51',
  },
  {
    id: 'HERITAGE_CRIMSON',
    labelHi: 'क्रिमसन हेरिटेज',
    labelEn: 'Heritage Scholar',
    accentHex: '#8E0B24',
  },
  {
    id: 'MODERN_EXECUTIVE',
    labelHi: 'मॉडर्न एमेराल्ड',
    labelEn: 'Executive Dossier',
    accentHex: '#064E3B',
  },
  {
    id: 'CLASSIC_BOARD',
    labelHi: 'क्लासिक बोर्ड लेजर',
    labelEn: 'Classic Ledger',
    accentHex: '#0018A8',
  },
];

export interface MarksheetRenderRow {
  subject: string;
  maxTotal: number;
  passThreshold: number;
  maxTheory?: number;
  maxPractical?: number;
  theory?: number;
  practical?: number;
  obtained: number;
  isAbsent: boolean;
  grade: string;
  passed: boolean;
  percent: number;
}

export interface MarksheetTemplateData {
  schoolName: string;
  schoolNameHi?: string;
  schoolAddress: string;
  udiseCode?: string;
  affiliation?: string;
  schoolPhone?: string;
  docLogo: string;
  examName: string;
  examType?: string;
  session: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  className: string;
  section?: string;
  rollNo: string;
  admissionNo: string;
  dob?: string;
  sssmId?: string;
  studentPhoto?: string;
  attendanceLabel?: string;
  rows: MarksheetRenderRow[];
  totalMax: number;
  totalObtained: number;
  percentage: number;
  overallGrade: string;
  divisionHi: string;
  divisionEn: string;
  overallStatus: 'PASS' | 'SUPPLEMENTARY' | 'FAIL' | 'AWAITING_MARKS';
  classRankLabel?: string;
  verificationCode?: string;
}

export function getDynamicReportHeading(examName: string, examType?: string): {
  hi: string;
  en: string;
} {
  const nameLower = `${examName || ''} ${examType || ''}`.toLowerCase();
  if (nameLower.includes('half') || nameLower.includes('अर्धवार्षिक')) {
    return { hi: 'अर्धवार्षिक प्रगति पत्रक', en: 'HALF YEARLY PROGRESS REPORT' };
  }
  if (nameLower.includes('quarter') || nameLower.includes('त्रैमासिक')) {
    return { hi: 'त्रैमासिक प्रगति पत्रक', en: 'QUARTERLY PROGRESS REPORT' };
  }
  if (nameLower.includes('unit') || nameLower.includes('इकाई')) {
    return { hi: 'इकाई परीक्षा प्रगति पत्रक', en: 'UNIT TEST PROGRESS REPORT' };
  }
  if (nameLower.includes('pre') || nameLower.includes('प्री-बोर्ड')) {
    return { hi: 'प्री-बोर्ड प्रगति पत्रक', en: 'PRE-BOARD PROGRESS REPORT' };
  }
  return { hi: 'वार्षिक प्रगति पत्रक', en: 'ANNUAL PROGRESS REPORT' };
}

function numberToWords(num: number): string {
  const n = Math.round(Math.max(0, num));
  if (n === 0) return 'Zero';
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const convert = (val: number): string => {
    if (val < 20) return ones[val];
    if (val < 100) return `${tens[Math.floor(val / 10)]}${val % 10 ? ` ${ones[val % 10]}` : ''}`;
    if (val < 1000) {
      return `${ones[Math.floor(val / 100)]} Hundred${val % 100 ? ` ${convert(val % 100)}` : ''}`;
    }
    return `${convert(Math.floor(val / 1000))} Thousand${val % 1000 ? ` ${convert(val % 1000)}` : ''}`;
  };
  return convert(n).trim();
}

interface MarksheetTemplateRendererProps {
  design: MarksheetDesignId;
  data: MarksheetTemplateData;
  lang?: 'hi' | 'en';
}

export const MarksheetTemplateRenderer: React.FC<MarksheetTemplateRendererProps> = ({
  design,
  data,
  lang = 'hi',
}) => {
  const heading = getDynamicReportHeading(data.examName, data.examType);
  const schoolNameEn = (data.schoolName || 'MADANI MEMORIAL PUBLIC SCHOOL').toUpperCase();
  const schoolNameHi = data.schoolNameHi || 'मदनी मेमोरियल पब्लिक स्कूल, नगोरा';
  const hasAnyPractical = data.rows.some((r) => (r.maxPractical || 0) > 0);
  const isPass = data.overallStatus === 'PASS';
  const statusLabel =
    data.overallStatus === 'PASS'
      ? 'PASS (उत्तीर्ण)'
      : data.overallStatus === 'SUPPLEMENTARY'
      ? 'SUPPLEMENTARY (पूरक)'
      : data.overallStatus === 'AWAITING_MARKS'
      ? 'AWAITING MARKS'
      : 'NEEDS IMPROVEMENT';

  const qrPayload = data.verificationCode
    ? `${getOfficialOnlineResultUrl()} | ID:${data.verificationCode} | Roll:${data.rollNo} | ${data.percentage.toFixed(1)}% | ${data.overallStatus}`
    : `${getOfficialOnlineResultUrl()} | Adm:${data.admissionNo} | Roll:${data.rollNo} | ${data.examName} | ${data.percentage.toFixed(1)}%`;

  // =========================================================================
  // DESIGN 0: OFFICIAL MP RAJYA SHIKSHA KENDRA (RSKMP, BHOPAL) PRAGATI PATRAK
  // =========================================================================
  if (design === 'MP_RSKMP_OFFICIAL') {
    const rskRule = detectRskClassTier(data.className);
    const coScholasticGrade =
      data.percentage >= 81 ? 'A+' : data.percentage >= 61 ? 'A' : data.percentage >= 41 ? 'B+' : 'B';
    const promotionLabelHi =
      rskRule.tierId === 'PRE_PRIMARY'
        ? 'अगली कक्षा में समग्र प्रोन्नत (बालवाटिका FLN)'
        : isPass
        ? 'उत्तीर्ण एवं अगली कक्षा में प्रोन्नत (Promoted)'
        : data.overallStatus === 'AWAITING_MARKS'
        ? 'मूल्यांकन प्रक्रियाधीन'
        : 'पुनः परीक्षा हेतु पात्र (RSK Re-Exam)';

    return (
      <div className="relative overflow-hidden bg-[#FFFEF9] border-[4px] border-[#0F2744] outline-2 outline-offset-[-8px] outline-[#B45309] rounded-lg max-w-4xl mx-auto shadow-lg text-slate-900 min-w-[660px]">
        <CornerOrnament color="#0F2744" accentColor="#B45309" position="tl" />
        <CornerOrnament color="#0F2744" accentColor="#B45309" position="tr" />
        <CornerOrnament color="#0F2744" accentColor="#B45309" position="bl" />
        <CornerOrnament color="#0F2744" accentColor="#B45309" position="br" />

        {/* Watermark */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.06]">
          <img
            src={data.docLogo}
            alt=""
            className="w-72 h-72 object-contain rounded-full"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* Official MP RSK Top Affiliation Strip */}
        <div className="relative z-10 bg-[#0F2744] text-amber-200 px-5 py-1.5 text-center border-b-2 border-[#B45309]">
          <p className="text-[10.5px] sm:text-[11px] font-extrabold tracking-wide">
            मध्य प्रदेश शासन — स्कूल शिक्षा विभाग · राज्य शिक्षा केंद्र (RSKMP, भोपाल) मूल्यांकन पद्धति अनुसार
          </p>
        </div>

        {/* School Masthead */}
        <div className="relative z-10 px-6 pt-3.5 pb-3 border-b-2 border-[#0F2744] bg-gradient-to-r from-amber-50/70 via-white to-blue-50/60">
          <div className="flex items-center justify-between gap-3">
            <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-white p-1 border-2 border-[#0F2744] shadow-xs shrink-0 flex items-center justify-center">
              <img
                src={data.docLogo}
                alt={schoolNameEn}
                className="w-full h-full rounded-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="flex-1 text-center min-w-0 space-y-1">
              <div className="w-full bg-white/95 rounded-lg px-2 py-1 border border-amber-300">
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt={schoolNameEn}
                  className="w-full h-16 sm:h-18 object-fill block"
                  referrerPolicy="no-referrer"
                />
              </div>
              <p className="text-xs font-extrabold text-[#0F2744]">{schoolNameHi}</p>
              <p className="text-[10px] font-semibold text-slate-700">
                {data.schoolAddress}
                {data.udiseCode ? ` · U-DISE: ${data.udiseCode}` : ''}
                {data.affiliation ? ` · मान्यता: ${data.affiliation}` : ''}
                {data.schoolPhone ? ` · संपर्क: ${data.schoolPhone}` : ''}
              </p>
            </div>

            {data.studentPhoto ? (
              <img
                src={data.studentPhoto}
                alt={data.studentName}
                className="w-18 h-22 sm:w-20 sm:h-24 rounded-md object-cover border-2 border-[#0F2744] bg-white shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-18 h-22 sm:w-20 sm:h-24 rounded-md border-2 border-dashed border-slate-400 bg-slate-50 flex items-center justify-center text-[9.5px] font-bold text-slate-500 text-center px-1 shrink-0">
                विद्यार्थी फोटो
              </div>
            )}
          </div>

          {/* Official Pragati Patrak Title Banner */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#0F2744] via-[#1B3A63] to-[#0F2744] text-white border border-amber-400">
            <span className="text-[10.5px] font-bold text-amber-200">
              शैक्षणिक सत्र: {data.session}
            </span>
            <div className="text-center">
              <h2 className="text-xs sm:text-sm font-black tracking-wide">
                {heading.hi} · {heading.en} (RSKMP)
              </h2>
              <p className="text-[9.5px] font-semibold text-blue-100">
                {data.examName} · {rskRule.tierNameHi}
              </p>
            </div>
            <span className="text-[10px] font-bold text-amber-200">
              कक्षा: {data.className}{data.section ? ` (${data.section})` : ''}
            </span>
          </div>
        </div>

        <div className="relative z-10 px-6 py-3.5 space-y-3">
          {/* Student Details Box */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-[11px] bg-white/90 border border-slate-400 rounded-md p-2.5">
            <div>
              <span className="text-slate-600 font-semibold">विद्यार्थी का नाम: </span>
              <strong className="text-[#0F2744] font-black">{data.studentName}</strong>
            </div>
            <div>
              <span className="text-slate-600 font-semibold">रोल नंबर (Roll No.): </span>
              <strong className="font-mono text-[#B91C1C] font-black">{data.rollNo || '—'}</strong>
            </div>
            <div>
              <span className="text-slate-600 font-semibold">दाखिल-खारिज क्र.: </span>
              <strong className="font-mono text-slate-900">{data.admissionNo || '—'}</strong>
            </div>
            <div>
              <span className="text-slate-600 font-semibold">पिता का नाम: </span>
              <strong className="text-slate-900">{data.fatherName || '—'}</strong>
            </div>
            <div>
              <span className="text-slate-600 font-semibold">माता का नाम: </span>
              <strong className="text-slate-900">{data.motherName || '—'}</strong>
            </div>
            <div>
              <span className="text-slate-600 font-semibold">जन्म तिथि (DOB): </span>
              <strong className="font-mono text-slate-900">{data.dob ? formatDateDMY(data.dob) : '—'}</strong>
            </div>
            <div>
              <span className="text-slate-600 font-semibold">समग्र आईडी (SSSM ID): </span>
              <strong className="font-mono text-[#0F2744]">{data.sssmId || '—'}</strong>
            </div>
            <div>
              <span className="text-slate-600 font-semibold">कक्षा / वर्ग: </span>
              <strong className="text-[#0F2744]">{data.className}{data.section ? ` - ${data.section}` : ''}</strong>
            </div>
            <div>
              <span className="text-slate-600 font-semibold">उपस्थिति (Attendance): </span>
              <strong className="text-slate-900">{data.attendanceLabel || 'नियमित (Regular)'}</strong>
            </div>
          </div>

          {/* PART 1: SCHOLASTIC EVALUATION */}
          <div>
            <div className="bg-[#0F2744] text-amber-200 px-3 py-1 text-[11px] font-extrabold rounded-t-md flex items-center justify-between">
              <span>भाग-1: शैक्षिक क्षेत्रों का मूल्यांकन (Part-I: Scholastic Evaluation — RSKMP)</span>
              <span className="text-[9.5px] font-semibold text-blue-100">{rskRule.promotionPolicyHi}</span>
            </div>
            <table className="w-full border-collapse border border-slate-500 text-[11px] bg-white">
              <thead>
                <tr className="bg-slate-100 text-[#0F2744]">
                  <th className="border border-slate-400 px-2 py-1.5 text-center w-9">क्र.</th>
                  <th className="border border-slate-400 px-2.5 py-1.5 text-left">विषय (Subject)</th>
                  <th className="border border-slate-400 px-2 py-1.5 text-center">पूर्णांक (Max)</th>
                  <th className="border border-slate-400 px-2 py-1.5 text-center">लिखित (Written)</th>
                  <th className="border border-slate-400 px-2 py-1.5 text-center">प्रोजेक्ट / आंतरिक (Project)</th>
                  <th className="border border-slate-400 px-2 py-1.5 text-center">कुल प्राप्तांक (Total)</th>
                  <th className="border border-slate-400 px-2 py-1.5 text-center">ग्रेड (Grade)</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r, idx) => (
                  <tr key={`${r.subject}-${idx}`} className={idx % 2 === 1 ? 'bg-slate-50/70' : ''}>
                    <td className="border border-slate-400 px-2 py-1.5 text-center font-mono font-bold">{idx + 1}</td>
                    <td className="border border-slate-400 px-2.5 py-1.5 font-extrabold text-[#0F2744]">{r.subject}</td>
                    <td className="border border-slate-400 px-2 py-1.5 text-center font-mono">{r.maxTotal}</td>
                    <td className="border border-slate-400 px-2 py-1.5 text-center font-mono">
                      {r.isAbsent ? 'AB' : r.theory !== undefined ? r.theory : r.obtained}
                    </td>
                    <td className="border border-slate-400 px-2 py-1.5 text-center font-mono">
                      {r.isAbsent ? '—' : r.practical !== undefined ? r.practical : 0}
                    </td>
                    <td className="border border-slate-400 px-2 py-1.5 text-center font-mono font-extrabold text-slate-900">
                      {r.isAbsent ? 'AB' : r.obtained}
                    </td>
                    <td className={`border border-slate-400 px-2 py-1.5 text-center font-mono font-black ${!r.passed && !r.isAbsent ? 'text-rose-700' : 'text-[#0F2744]'}`}>
                      {r.isAbsent ? 'AB' : r.grade}
                    </td>
                  </tr>
                ))}
                <tr className="bg-amber-50/90 font-black text-xs">
                  <td colSpan={2} className="border border-slate-500 px-2.5 py-1.5 text-[#0F2744]">
                    महायोग (GRAND TOTAL) · शब्दों में: {numberToWords(data.totalObtained)}
                  </td>
                  <td className="border border-slate-500 px-2 py-1.5 text-center font-mono">{data.totalMax}</td>
                  <td colSpan={2} className="border border-slate-500 px-2 py-1.5 text-center text-[#0F2744]">
                    प्रतिशत (Percentage): <span className="font-mono text-[#B91C1C]">{data.percentage.toFixed(1)}%</span>
                  </td>
                  <td className="border border-slate-500 px-2 py-1.5 text-center font-mono text-[#B91C1C] text-sm">
                    {data.totalObtained}
                  </td>
                  <td className="border border-slate-500 px-2 py-1.5 text-center font-mono text-[#0F2744] text-sm">
                    {data.overallGrade}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* PART 2 & PART 3: OFFICIAL RSKMP CO-SCHOLASTIC + PERSONAL-SOCIAL QUALITIES */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="border border-slate-400 rounded-md overflow-hidden bg-white">
              <div className="bg-[#1E3A5F] text-white px-2.5 py-1 text-[10.5px] font-extrabold">
                भाग-2: सह-शैक्षिक क्षेत्रों का मूल्यांकन (Co-Scholastic Areas)
              </div>
              <table className="w-full border-collapse text-[10.5px]">
                <tbody>
                  {RSK_MP_CO_SCHOLASTIC_AREAS.coScholastic.map((area, idx) => (
                    <tr key={area.key} className={idx % 2 === 1 ? 'bg-slate-50' : ''}>
                      <td className="border-t border-slate-300 px-2.5 py-1 font-semibold text-slate-800">
                        {idx + 1}. {area.hi}
                      </td>
                      <td className="border-t border-l border-slate-300 px-2.5 py-1 text-center font-mono font-extrabold text-[#0F2744] w-14">
                        {coScholasticGrade}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border border-slate-400 rounded-md overflow-hidden bg-white">
              <div className="bg-[#1E3A5F] text-white px-2.5 py-1 text-[10.5px] font-extrabold">
                भाग-3: व्यक्तिगत एवं सामाजिक गुण (Personal &amp; Social Qualities)
              </div>
              <table className="w-full border-collapse text-[10.5px]">
                <tbody>
                  {RSK_MP_CO_SCHOLASTIC_AREAS.personalSocial.map((area, idx) => (
                    <tr key={area.key} className={idx % 2 === 1 ? 'bg-slate-50' : ''}>
                      <td className="border-t border-slate-300 px-2.5 py-1 font-semibold text-slate-800">
                        {idx + 1}. {area.hi}
                      </td>
                      <td className="border-t border-l border-slate-300 px-2.5 py-1 text-center font-mono font-extrabold text-[#0F2744] w-14">
                        {coScholasticGrade}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Result Summary + RSK Promotion Status + QR */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-amber-50/80 via-white to-emerald-50/60 border border-slate-400 rounded-md px-3 py-2 text-[11px]">
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="px-2.5 py-1.5 rounded bg-white border border-slate-300 text-center">
                <span className="text-[9.5px] font-bold text-slate-500 block">वार्षिक परीक्षाफल (Result)</span>
                <strong className={`text-xs font-black ${isPass ? 'text-emerald-800' : 'text-rose-700'}`}>
                  {statusLabel} ({data.overallGrade})
                </strong>
              </div>
              <div className="px-2.5 py-1.5 rounded bg-white border border-slate-300 text-center">
                <span className="text-[9.5px] font-bold text-slate-500 block">श्रेणी (Division)</span>
                <strong className="text-xs font-black text-[#0F2744]">
                  {data.divisionHi} / {data.divisionEn}
                </strong>
              </div>
              <div className="px-2.5 py-1.5 rounded bg-white border border-amber-300 text-center">
                <span className="text-[9.5px] font-bold text-amber-800 block">कक्षोन्नति / RSK स्थिति</span>
                <strong className={`text-[11px] font-black ${isPass || rskRule.tierId === 'PRE_PRIMARY' ? 'text-emerald-800' : 'text-rose-700'}`}>
                  {promotionLabelHi}
                </strong>
              </div>
            </div>
            <div className="flex flex-col items-center p-1 bg-white border border-slate-300 rounded shrink-0">
              <QRCodeSVG value={qrPayload} size={46} />
              <span className="text-[7.5px] font-mono font-bold text-[#0F2744] mt-0.5">VERIFY RSK</span>
            </div>
          </div>

          {/* Official 8-Point RSKMP Grading Scale Legend */}
          <div className="text-[9.5px] text-slate-700 bg-slate-50 border border-slate-300 rounded px-2.5 py-1 text-center font-semibold">
            <strong>म.प्र. राज्य शिक्षा केंद्र (RSKMP) ग्रेडिंग पैमाना:</strong>{' '}
            A+ (91–100% उत्कृष्ट) · A (81–90% अति उत्तम) · B+ (71–80% उत्तम) · B (61–70% अच्छा) · C+ (51–60% संतोषजनक) · C (41–50% औसत) · D (33–40% उत्तीर्ण) · E (&lt;33% पुनः परीक्षा)
          </div>

          {/* Clean Blank Signature Spaces (Physical Seal & Sign Only) */}
          <div className="pt-8 flex items-end justify-between gap-4 text-[11px] font-bold text-[#0F2744]">
            <div className="border-t-2 border-[#0F2744] w-40 pt-1 text-center">
              कक्षा अध्यापक हस्ताक्षर<br />
              <span className="text-[9.5px] font-semibold text-slate-600">(Class Teacher Sign)</span>
            </div>
            <div className="border-t-2 border-slate-600 w-40 pt-1 text-center text-slate-700">
              अभिभावक हस्ताक्षर<br />
              <span className="text-[9.5px] font-semibold text-slate-500">(Parent / Guardian Sign)</span>
            </div>
            <div className="border-t-2 border-[#B91C1C] w-44 pt-1 text-center text-[#B91C1C]">
              प्राचार्य हस्ताक्षर एवं पदमुद्रा<br />
              <span className="text-[9.5px] font-semibold text-slate-600">(Principal Seal &amp; Sign)</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // DESIGN 1: ROYAL BOARD PRESTIGE (Deep Navy + Antique Gold Archival Frame)
  // =========================================================================
  if (design === 'ROYAL_PRESTIGE') {
    return (
      <div className="relative overflow-hidden bg-[#FFFDF7] border-[5px] border-[#0B1D51] outline-2 outline-offset-[-10px] outline-[#C48F1E] rounded-xl max-w-4xl mx-auto shadow-lg text-slate-900 min-w-[660px]">
        <CornerOrnament color="#0B1D51" accentColor="#C48F1E" position="tl" />
        <CornerOrnament color="#0B1D51" accentColor="#C48F1E" position="tr" />
        <CornerOrnament color="#0B1D51" accentColor="#C48F1E" position="bl" />
        <CornerOrnament color="#0B1D51" accentColor="#C48F1E" position="br" />

        {/* High-Impact Royal School Masthead */}
        <div className="bg-gradient-to-r from-[#08153B] via-[#0B1D51] to-[#132C73] text-white px-7 pt-6 pb-5 border-b-4 border-[#C48F1E]">
          <div className="flex items-center justify-between gap-4">
            <div className="w-22 h-22 rounded-full bg-white p-1 border-[3px] border-[#EAB308] shadow-md shrink-0 flex items-center justify-center">
              <img
                src={data.docLogo}
                alt={schoolNameEn}
                className="w-full h-full rounded-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="flex-1 text-center space-y-1.5 min-w-0">
              <p className="text-[10.5px] font-bold tracking-[0.2em] text-amber-300 uppercase">
                Recognised by Madhya Pradesh Board of Secondary Education
              </p>
              <div className="w-full bg-white rounded-xl px-3 py-1.5 border-2 border-[#EAB308] shadow-sm">
                <img
                  src={DEFAULT_SCHOOL_CREST}
                  alt={schoolNameEn}
                  className="w-full h-18 sm:h-20 object-fill block"
                  referrerPolicy="no-referrer"
                />
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-amber-200 tracking-wide">
                {schoolNameHi}
              </p>
              <p className="text-[11px] text-blue-100 font-semibold">
                {data.schoolAddress}
                {data.udiseCode ? ` · U-DISE: ${data.udiseCode}` : ''}
                {data.affiliation ? ` · Affiliation: ${data.affiliation}` : ''}
                {data.schoolPhone ? ` · Ph: ${data.schoolPhone}` : ''}
              </p>
            </div>

            {data.studentPhoto ? (
              <img
                src={data.studentPhoto}
                alt={data.studentName}
                className="w-20 h-24 rounded-lg object-cover border-[2.5px] border-[#EAB308] bg-white shadow-md shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-20 h-24 rounded-lg border-2 border-amber-300/60 bg-white/10 flex items-center justify-center text-[10px] font-bold text-amber-200 shrink-0">
                STUDENT PHOTO
              </div>
            )}
          </div>

          <div className="mt-4 pt-2.5 border-t border-amber-300/35 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-black text-amber-300 tracking-wider uppercase">
              {heading.hi} / {heading.en}
            </span>
            <span className="font-bold text-white/95">
              {data.examName} · Session {data.session}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-7 space-y-5 relative">
          {/* Student Dossier */}
          <div className="grid grid-cols-3 gap-x-5 gap-y-2.5 text-xs bg-white border border-amber-300/70 rounded-lg p-4">
            <div>
              <span className="text-[10px] font-bold text-slate-500 block uppercase">छात्र का नाम / Student Name</span>
              <strong className="text-sm font-black text-[#0B1D51]">{data.studentName}</strong>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 block uppercase">कक्षा एवं वर्ग / Class</span>
              <strong className="text-sm font-black text-[#0018A8]">
                {data.className}
                {data.section ? ` (${data.section})` : ''}
              </strong>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 block uppercase">रोल नं. / प्रवेश क्र.</span>
              <strong className="text-sm font-mono font-black text-[#8E0B24] tabular-nums">
                {data.rollNo || '—'} · {data.admissionNo}
              </strong>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 block">पिता का नाम / Father&apos;s Name</span>
              <strong className="font-bold text-slate-900">{data.fatherName || '—'}</strong>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 block">माता का नाम / Mother&apos;s Name</span>
              <strong className="font-bold text-slate-900">{data.motherName || '—'}</strong>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 block">जन्म तिथि / Date of Birth</span>
              <strong className="font-mono font-bold text-slate-900 tabular-nums">
                {data.dob ? formatDateDMY(data.dob) : '—'}
              </strong>
            </div>
            {data.sssmId && (
              <div>
                <span className="text-[10px] font-bold text-slate-500 block">समग्र आईडी / SSSM ID</span>
                <strong className="font-mono font-bold text-slate-900 tabular-nums">{data.sssmId}</strong>
              </div>
            )}
            {data.attendanceLabel && (
              <div>
                <span className="text-[10px] font-bold text-slate-500 block">उपस्थिति / Attendance</span>
                <strong className="font-mono font-extrabold text-emerald-800 tabular-nums">
                  {data.attendanceLabel}
                </strong>
              </div>
            )}
            {data.verificationCode && (
              <div>
                <span className="text-[10px] font-bold text-slate-500 block">Verification ID</span>
                <strong className="font-mono font-extrabold text-emerald-800 tabular-nums">
                  {data.verificationCode}
                </strong>
              </div>
            )}
          </div>

          {/* Marks Table */}
          <div className="overflow-hidden rounded-lg border-2 border-[#0B1D51] bg-white">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#0B1D51] text-amber-200 text-[11px]">
                  <th className="py-2.5 px-2.5 text-center border-r border-blue-900 w-10">क्र.</th>
                  <th className="py-2.5 px-3 text-left border-r border-blue-900">विषय (Subject)</th>
                  <th className="py-2.5 px-2.5 text-center border-r border-blue-900">पूर्णांक (Max)</th>
                  <th className="py-2.5 px-2.5 text-center border-r border-blue-900">उत्तीर्णांक (Min)</th>
                  {hasAnyPractical && (
                    <>
                      <th className="py-2.5 px-2 text-center border-r border-blue-900">Theory</th>
                      <th className="py-2.5 px-2 text-center border-r border-blue-900">Prac.</th>
                    </>
                  )}
                  <th className="py-2.5 px-3 text-center border-r border-blue-900">प्राप्तांक (Obtained)</th>
                  <th className="py-2.5 px-2.5 text-center border-r border-blue-900">ग्रेड (Grade)</th>
                  <th className="py-2.5 px-2.5 text-center">स्थिति</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={hasAnyPractical ? 9 : 7}
                      className="py-6 text-center text-slate-500 font-semibold"
                    >
                      {lang === 'hi'
                        ? 'इस परीक्षा के विषयवार अंक अभी अपलोड नहीं किए गए हैं।'
                        : 'Subject-wise marks have not been uploaded for this exam yet.'}
                    </td>
                  </tr>
                ) : (
                  data.rows.map((row, idx) => (
                    <tr key={`${row.subject}_${idx}`} className={idx % 2 === 1 ? 'bg-amber-50/35' : 'bg-white'}>
                      <td className="py-2.5 px-2.5 text-center font-mono text-slate-500 tabular-nums border-r border-slate-200">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-extrabold text-slate-900 border-r border-slate-200">
                        {row.subject}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono tabular-nums border-r border-slate-200">
                        {row.maxTotal}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono text-slate-600 tabular-nums border-r border-slate-200">
                        {row.passThreshold}
                      </td>
                      {hasAnyPractical && (
                        <>
                          <td className="py-2.5 px-2 text-center font-mono tabular-nums border-r border-slate-200">
                            {row.isAbsent ? 'AB' : row.theory ?? row.obtained}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono tabular-nums border-r border-slate-200">
                            {(row.maxPractical || 0) > 0 ? (row.isAbsent ? 'AB' : row.practical ?? 0) : '—'}
                          </td>
                        </>
                      )}
                      <td
                        className={`py-2.5 px-3 text-center font-mono font-black text-sm tabular-nums border-r border-slate-200 ${
                          row.isAbsent ? 'text-rose-700' : row.passed ? 'text-[#0B1D51]' : 'text-rose-700'
                        }`}
                      >
                        {row.isAbsent ? 'AB' : row.obtained}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-black text-[#8E0B24] border-r border-slate-200">
                        {row.grade}
                      </td>
                      <td
                        className={`py-2.5 px-2.5 text-center font-extrabold text-[11px] ${
                          row.passed ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {row.isAbsent ? 'ABSENT' : row.passed ? 'PASS' : 'SUPP'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {data.rows.length > 0 && (
                <tfoot>
                  <tr className="bg-amber-100/80 border-t-2 border-[#0B1D51] font-black text-slate-900">
                    <td colSpan={2} className="py-3 px-3 text-xs sm:text-sm text-[#0B1D51] border-r border-amber-300">
                      महायोग / GRAND TOTAL
                    </td>
                    <td className="py-3 px-2.5 text-center font-mono text-sm tabular-nums border-r border-amber-300">
                      {data.totalMax}
                    </td>
                    <td className="py-3 px-2.5 text-center text-slate-500 border-r border-amber-300">—</td>
                    {hasAnyPractical && (
                      <td colSpan={2} className="py-3 px-2 text-center font-mono text-[#0B1D51] border-r border-amber-300">
                        {data.percentage.toFixed(1)}%
                      </td>
                    )}
                    <td className="py-3 px-3 text-center font-mono text-base text-[#0018A8] tabular-nums border-r border-amber-300">
                      {data.totalObtained}
                    </td>
                    <td className="py-3 px-2.5 text-center text-sm text-[#8E0B24] border-r border-amber-300">
                      {data.overallGrade}
                    </td>
                    <td className={`py-3 px-2.5 text-center text-xs ${isPass ? 'text-emerald-800' : 'text-rose-700'}`}>
                      {data.overallStatus}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Summary Bar */}
          <div className="grid grid-cols-4 gap-3 bg-[#0B1D51]/5 border border-[#0B1D51]/20 rounded-lg p-3.5 text-xs">
            <div>
              <span className="text-[10px] font-bold text-slate-500 block">प्रतिशत / Percentage</span>
              <strong className="text-lg font-black font-mono text-[#0B1D51] tabular-nums">
                {data.percentage.toFixed(1)}%
              </strong>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 block">श्रेणी / Division</span>
              <strong className="text-xs font-black text-slate-900 block mt-0.5">
                {lang === 'hi' ? data.divisionHi : data.divisionEn}
              </strong>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 block">
                {data.classRankLabel ? 'कक्षा स्थान / Rank' : 'विषय संख्या / Subjects'}
              </span>
              <strong className="text-base font-black font-mono text-[#0018A8] tabular-nums">
                {data.classRankLabel || data.rows.length}
              </strong>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-bold text-slate-500 block">अंतिम परिणाम / Result</span>
              <strong className={`text-sm font-black ${isPass ? 'text-emerald-800' : 'text-rose-700'}`}>
                {statusLabel}
              </strong>
            </div>
          </div>

          {/* Official Footer: QR + Stamp + Signatures */}
          <div className="pt-5 flex items-end justify-between gap-4 border-t border-amber-300/70">
            <div className="flex items-center gap-3">
              <div className="p-1 bg-white border border-slate-300 rounded">
                <QRCodeSVG value={qrPayload} size={56} level="M" />
              </div>
              <div className="text-[10px] text-slate-600 leading-snug max-w-[190px]">
                <p className="font-extrabold text-[#0B1D51]">Official Digital Record</p>
                <p>Total in words: {numberToWords(data.totalObtained)} only</p>
              </div>
            </div>

            <div className="text-center text-xs font-bold text-slate-700 border-t border-slate-400 pt-1.5 px-4">
              कक्षा अध्यापक (Class Teacher)
            </div>
            <div className="text-center text-xs font-bold text-slate-700 border-t border-slate-400 pt-1.5 px-4">
              अभिभावक हस्ताक्षर (Parent)
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="h-12" />
              <div className="text-center text-xs font-black text-[#0B1D51] border-t-2 border-[#0B1D51] pt-1 px-4">
                प्राचार्य हस्ताक्षर व सील (Principal)
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // DESIGN 2: HERITAGE CRIMSON SCHOLAR (Regal Crimson + Ivory Parchment + Bars)
  // =========================================================================
  if (design === 'HERITAGE_CRIMSON') {
    return (
      <div className="relative overflow-hidden bg-[#FBF9F5] border-[4px] border-[#8E0B24] rounded-xl max-w-4xl mx-auto shadow-lg text-stone-900 min-w-[660px]">
        <div className="h-2 bg-gradient-to-r from-[#8E0B24] via-[#D97706] to-[#8E0B24]" />
        <CornerOrnament color="#8E0B24" accentColor="#B47B15" position="tl" />
        <CornerOrnament color="#8E0B24" accentColor="#B47B15" position="tr" />
        <CornerOrnament color="#8E0B24" accentColor="#B47B15" position="bl" />
        <CornerOrnament color="#8E0B24" accentColor="#B47B15" position="br" />

        {/* Centered Heritage Ceremonial Masthead */}
        <div className="px-7 pt-6 pb-4 border-b-2 border-[#8E0B24]/30 text-center space-y-2 bg-white/80">
          <div className="flex items-center justify-center gap-5">
            <img
              src={data.docLogo}
              alt={schoolNameEn}
              className="w-20 h-20 rounded-full object-contain border-2 border-[#8E0B24] bg-white p-1 shadow-xs shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="text-center flex-1 min-w-0">
              <img
                src={DEFAULT_SCHOOL_CREST}
                alt={schoolNameEn}
                className="w-full h-18 sm:h-22 object-fill block mx-auto"
                referrerPolicy="no-referrer"
              />
              <p className="text-sm font-extrabold text-[#0B1D51] mt-0.5">{schoolNameHi}</p>
              <p className="text-[11px] font-semibold text-stone-600 mt-0.5">
                {data.schoolAddress}
                {data.udiseCode ? ` · U-DISE: ${data.udiseCode}` : ''}
                {data.affiliation ? ` · ${data.affiliation}` : ''}
              </p>
            </div>
            {data.studentPhoto ? (
              <img
                src={data.studentPhoto}
                alt={data.studentName}
                className="w-20 h-24 rounded-lg object-cover border-2 border-[#8E0B24] shrink-0 shadow-xs"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-20 h-24 rounded-lg border-2 border-[#8E0B24]/40 bg-stone-100 flex items-center justify-center text-[10px] font-bold text-stone-400 shrink-0">
                PHOTO
              </div>
            )}
          </div>

          <div className="pt-2">
            <div className="inline-block px-6 py-1.5 bg-[#8E0B24] text-amber-100 text-xs font-black tracking-[0.14em] uppercase">
              {heading.hi} · {heading.en} · {data.examName} ({data.session})
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          {/* Structured 2-Column Heritage Bio Table */}
          <table className="w-full text-xs border-collapse border border-stone-300 bg-white">
            <tbody>
              <tr>
                <td className="py-2 px-3 bg-stone-100/80 font-bold text-stone-600 border border-stone-300 w-[20%]">
                  छात्र का नाम / Name
                </td>
                <td className="py-2 px-3 font-black text-[#8E0B24] border border-stone-300 w-[30%] text-sm">
                  {data.studentName}
                </td>
                <td className="py-2 px-3 bg-stone-100/80 font-bold text-stone-600 border border-stone-300 w-[20%]">
                  रोल नं. / Roll No.
                </td>
                <td className="py-2 px-3 font-mono font-black text-[#0B1D51] border border-stone-300 w-[30%] tabular-nums">
                  {data.rollNo || '—'} · Adm: {data.admissionNo}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 bg-stone-100/80 font-bold text-stone-600 border border-stone-300">
                  पिता का नाम / Father
                </td>
                <td className="py-2 px-3 font-bold text-stone-900 border border-stone-300">
                  {data.fatherName || '—'}
                </td>
                <td className="py-2 px-3 bg-stone-100/80 font-bold text-stone-600 border border-stone-300">
                  कक्षा / Class &amp; Sec
                </td>
                <td className="py-2 px-3 font-extrabold text-[#0B1D51] border border-stone-300">
                  {data.className}
                  {data.section ? ` (${data.section})` : ''}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 bg-stone-100/80 font-bold text-stone-600 border border-stone-300">
                  माता का नाम / Mother
                </td>
                <td className="py-2 px-3 font-bold text-stone-900 border border-stone-300">
                  {data.motherName || '—'}
                </td>
                <td className="py-2 px-3 bg-stone-100/80 font-bold text-stone-600 border border-stone-300">
                  जन्म तिथि / DOB
                </td>
                <td className="py-2 px-3 font-mono font-bold text-stone-900 border border-stone-300 tabular-nums">
                  {data.dob ? formatDateDMY(data.dob) : '—'}
                  {data.attendanceLabel ? ` · Att: ${data.attendanceLabel}` : ''}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Subject Performance Table with Visual Mastery Bar */}
          <table className="w-full text-xs border-collapse border border-[#8E0B24]/40 bg-white">
            <thead>
              <tr className="bg-[#8E0B24] text-white text-[11px]">
                <th className="py-2.5 px-3 text-left border border-[#8E0B24]">विषय (Subject)</th>
                <th className="py-2.5 px-2 text-center border border-[#8E0B24]">पूर्णांक (Max)</th>
                <th className="py-2.5 px-2 text-center border border-[#8E0B24]">उत्तीर्णांक (Min)</th>
                <th className="py-2.5 px-2.5 text-center border border-[#8E0B24]">प्राप्तांक (Marks)</th>
                <th className="py-2.5 px-3 text-left border border-[#8E0B24] w-36">प्रदर्शन (Performance)</th>
                <th className="py-2.5 px-2 text-center border border-[#8E0B24]">ग्रेड</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row, idx) => (
                <tr key={`${row.subject}_${idx}`} className={idx % 2 === 1 ? 'bg-rose-50/35' : 'bg-white'}>
                  <td className="py-2.5 px-3 font-extrabold text-stone-900 border border-stone-300">
                    {row.subject}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono tabular-nums border border-stone-300">
                    {row.maxTotal}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-stone-600 tabular-nums border border-stone-300">
                    {row.passThreshold}
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-center font-mono font-black text-sm tabular-nums border border-stone-300 ${
                      row.isAbsent ? 'text-rose-700' : row.passed ? 'text-[#8E0B24]' : 'text-rose-700'
                    }`}
                  >
                    {row.isAbsent ? 'AB' : row.obtained}
                  </td>
                  <td className="py-2.5 px-3 border border-stone-300">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-stone-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            row.passed ? 'bg-[#8E0B24]' : 'bg-amber-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, row.percent))}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] font-bold text-stone-600 tabular-nums w-8 text-right">
                        {row.isAbsent ? 'AB' : `${Math.round(row.percent)}%`}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center font-black text-[#0B1D51] border border-stone-300">
                    {row.grade}
                  </td>
                </tr>
              ))}
            </tbody>
            {data.rows.length > 0 && (
              <tfoot>
                <tr className="bg-amber-50 font-black text-stone-900 border-t-2 border-[#8E0B24]">
                  <td className="py-3 px-3 text-sm text-[#8E0B24] border border-stone-300">
                    महायोग / GRAND TOTAL
                  </td>
                  <td className="py-3 px-2 text-center font-mono text-sm tabular-nums border border-stone-300">
                    {data.totalMax}
                  </td>
                  <td className="py-3 px-2 text-center text-stone-500 border border-stone-300">—</td>
                  <td className="py-3 px-2.5 text-center font-mono text-base text-[#8E0B24] tabular-nums border border-stone-300">
                    {data.totalObtained}
                  </td>
                  <td className="py-3 px-3 font-mono font-black text-[#0B1D51] tabular-nums border border-stone-300">
                    {data.percentage.toFixed(1)}% ({lang === 'hi' ? data.divisionHi : data.divisionEn})
                  </td>
                  <td className="py-3 px-2 text-center text-sm text-[#8E0B24] border border-stone-300">
                    {data.overallGrade}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>

          {/* Remarks & Grading Key */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-stone-300 px-4 py-3 text-xs">
            <div>
              <span className="font-bold text-stone-500">अंतिम परिणाम (Final Result): </span>
              <strong className={`text-sm font-black ${isPass ? 'text-emerald-800' : 'text-rose-700'}`}>
                {statusLabel}
              </strong>
              {data.classRankLabel && (
                <span className="ml-3 font-bold text-[#0B1D51]">· Class Rank: {data.classRankLabel}</span>
              )}
            </div>
            <div className="text-[10px] font-semibold text-stone-600">
              MP RSK Grade Key: A+ (91–100) · A (81–90) · B+ (71–80) · B (61–70) · C+ (51–60) · C (41–50) · D (33–40) · E (&lt;33)
            </div>
          </div>

          {/* Signatures */}
          <div className="pt-5 flex items-end justify-between gap-4">
            <div className="text-center text-xs font-bold text-stone-700 border-t border-stone-400 pt-1.5 px-5">
              कक्षा अध्यापक (Class Teacher)
            </div>
            <div className="text-center text-xs font-bold text-stone-700 border-t border-stone-400 pt-1.5 px-5">
              अभिभावक हस्ताक्षर (Parent Sign)
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="h-12" />
              <div className="text-center text-xs font-black text-[#8E0B24] border-t-2 border-[#8E0B24] pt-1 px-5">
                प्राचार्य हस्ताक्षर एवं सील (Principal)
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // DESIGN 3: MODERN EXECUTIVE DOSSIER (Deep Emerald + Crisp Gallery White)
  // =========================================================================
  if (design === 'MODERN_EXECUTIVE') {
    return (
      <div className="relative overflow-hidden bg-white border-2 border-[#064E3B] rounded-2xl max-w-4xl mx-auto shadow-lg text-slate-900 min-w-[660px]">
        {/* Architectural Emerald Header */}
        <div className="bg-[#064E3B] text-white px-7 py-6">
          <div className="flex items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <img
                src={data.docLogo}
                alt={schoolNameEn}
                className="w-18 h-18 rounded-full bg-white p-1 border-2 border-emerald-300 object-contain shrink-0"
                referrerPolicy="no-referrer"
              />
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-200">
                  Official Academic Transcript · {data.session}
                </p>
                <div className="w-full bg-white rounded-xl px-2.5 py-1 border border-emerald-300 shadow-xs mt-1">
                  <img
                    src={DEFAULT_SCHOOL_CREST}
                    alt={schoolNameEn}
                    className="w-full h-14 sm:h-16 object-fill block"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <p className="text-xs font-bold text-emerald-100 mt-1">{schoolNameHi}</p>
                <p className="text-[11px] text-emerald-200/90 mt-0.5">
                  {data.schoolAddress}
                  {data.udiseCode ? ` · U-DISE ${data.udiseCode}` : ''}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <p className="text-xs font-black uppercase tracking-wider text-amber-300">
                {heading.hi}
              </p>
              <p className="text-sm font-extrabold text-white mt-0.5">{data.examName}</p>
              <p className="text-[11px] font-mono text-emerald-200 mt-1 tabular-nums">
                Roll: {data.rollNo || '—'} · {data.admissionNo}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-6">
          {/* Student Profile + KPI Strip */}
          <div className="flex items-center justify-between gap-5 pb-5 border-b border-slate-200">
            <div className="flex items-center gap-4">
              {data.studentPhoto ? (
                <img
                  src={data.studentPhoto}
                  alt={data.studentName}
                  className="w-18 h-22 rounded-xl object-cover border-2 border-[#064E3B] shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-18 h-22 rounded-xl border border-slate-300 bg-slate-50 flex items-center justify-center text-[10px] font-bold text-slate-400 shrink-0">
                  PHOTO
                </div>
              )}
              <div className="space-y-1 text-xs">
                <h2 className="text-xl font-black text-[#0B1D51] leading-tight">{data.studentName}</h2>
                <p className="text-slate-600 font-semibold">
                  Class <strong className="text-slate-900">{data.className}{data.section ? ` (${data.section})` : ''}</strong>
                  {' · '}Father: <strong className="text-slate-900">{data.fatherName || '—'}</strong>
                  {' · '}Mother: <strong className="text-slate-900">{data.motherName || '—'}</strong>
                </p>
                <p className="text-slate-500 font-mono text-[11px] tabular-nums">
                  DOB: {data.dob ? formatDateDMY(data.dob) : '—'}
                  {data.sssmId ? ` · SSSM: ${data.sssmId}` : ''}
                  {data.attendanceLabel ? ` · Attendance: ${data.attendanceLabel}` : ''}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-3xl font-black font-mono text-[#064E3B] tabular-nums leading-none">
                {data.percentage.toFixed(1)}%
              </div>
              <div className="text-xs font-extrabold text-slate-700 mt-1">
                {data.totalObtained} / {data.totalMax} Marks · Grade {data.overallGrade}
              </div>
              <div className={`text-xs font-black mt-0.5 ${isPass ? 'text-emerald-700' : 'text-rose-700'}`}>
                {statusLabel}
              </div>
            </div>
          </div>

          {/* Clean Hairline Subject Table */}
          <div>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b-2 border-[#064E3B] text-[#064E3B] text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 px-2 text-left">विषय / Subject</th>
                  <th className="py-2.5 px-2 text-right">Max</th>
                  <th className="py-2.5 px-2 text-right">Min</th>
                  <th className="py-2.5 px-2 text-right">Obtained</th>
                  <th className="py-2.5 px-4 text-left w-44">Mastery</th>
                  <th className="py-2.5 px-2 text-center">Grade</th>
                  <th className="py-2.5 px-2 text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.rows.map((row, idx) => (
                  <tr key={`${row.subject}_${idx}`}>
                    <td className="py-3 px-2 font-extrabold text-slate-900">{row.subject}</td>
                    <td className="py-3 px-2 text-right font-mono text-slate-600 tabular-nums">
                      {row.maxTotal}
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-slate-500 tabular-nums">
                      {row.passThreshold}
                    </td>
                    <td className="py-3 px-2 text-right font-mono font-black text-sm text-[#064E3B] tabular-nums">
                      {row.isAbsent ? 'AB' : row.obtained}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.passed ? 'bg-[#064E3B]' : 'bg-rose-600'}`}
                            style={{ width: `${Math.min(100, Math.max(0, row.percent))}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] font-bold text-slate-500 tabular-nums w-8 text-right">
                          {row.isAbsent ? 'AB' : `${Math.round(row.percent)}%`}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-center font-black text-[#0B1D51]">{row.grade}</td>
                    <td
                      className={`py-3 px-2 text-right font-black text-[11px] ${
                        row.passed ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {row.isAbsent ? 'ABSENT' : row.passed ? 'PASS' : 'SUPP'}
                    </td>
                  </tr>
                ))}
              </tbody>
              {data.rows.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-[#064E3B] bg-emerald-50/70 font-black">
                    <td className="py-3 px-2 text-sm text-[#064E3B]">GRAND TOTAL / महायोग</td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">{data.totalMax}</td>
                    <td className="py-3 px-2 text-right text-slate-400">—</td>
                    <td className="py-3 px-2 text-right font-mono text-base text-[#064E3B] tabular-nums">
                      {data.totalObtained}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-800">
                      {lang === 'hi' ? data.divisionHi : data.divisionEn}
                      {data.classRankLabel ? ` · Rank ${data.classRankLabel}` : ''}
                    </td>
                    <td className="py-3 px-2 text-center text-sm text-[#064E3B]">{data.overallGrade}</td>
                    <td className={`py-3 px-2 text-right text-xs ${isPass ? 'text-emerald-800' : 'text-rose-700'}`}>
                      {data.overallStatus}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-end justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-1 border border-slate-200 rounded bg-white">
                <QRCodeSVG value={qrPayload} size={52} level="M" />
              </div>
              <div className="text-[10px] text-slate-500 leading-relaxed">
                <p className="font-bold text-slate-800">{schoolNameEn}</p>
                <p>Marks in Words: {numberToWords(data.totalObtained)} Only</p>
              </div>
            </div>
            <div className="text-center text-xs font-bold text-slate-600 border-t border-slate-300 pt-1.5 px-4">
              Class Teacher
            </div>
            <div className="text-center text-xs font-bold text-slate-600 border-t border-slate-300 pt-1.5 px-4">
              Parent Signature
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="h-12" />
              <div className="text-center text-xs font-black text-[#064E3B] border-t-2 border-[#064E3B] pt-1 px-4">
                Principal Seal &amp; Sign
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // DESIGN 4: CLASSIC BOARD LEDGER (Pure White Ink-Friendly Official Statement)
  // =========================================================================
  return (
    <div className="relative overflow-hidden bg-white border-[4px] border-double border-[#0018A8] rounded-xl p-6 max-w-4xl mx-auto shadow-md space-y-4 text-slate-900 min-w-[660px]">
      {/* Classic Branded Header with School Crest Banner */}
      <div className="flex items-center justify-between gap-4 border-b-2 border-[#0018A8] pb-3">
        <img
          src={data.docLogo}
          alt={schoolNameEn}
          className="h-20 w-20 rounded-full object-contain border-2 border-[#0018A8] bg-white p-0.5 shrink-0"
          referrerPolicy="no-referrer"
        />
        <div className="text-center flex-1 px-2 flex flex-col items-center">
          <img
            src={DEFAULT_SCHOOL_CREST}
            alt={schoolNameEn}
            className="h-22 w-full object-fill block"
            referrerPolicy="no-referrer"
          />
          <p className="text-xs font-extrabold text-[#0B1D51]">{schoolNameHi}</p>
          <p className="text-[11px] text-slate-600 font-semibold">
            {data.schoolAddress}
            {data.udiseCode ? ` · U-DISE: ${data.udiseCode}` : ''}
            {data.affiliation ? ` · Affiliation: ${data.affiliation}` : ''}
          </p>
          <div className="mt-1.5 px-5 py-1 bg-[#0018A8] text-white text-xs font-black tracking-wider uppercase">
            {heading.hi} / {heading.en} · {data.examName} ({data.session})
          </div>
        </div>
        {data.studentPhoto ? (
          <img
            src={data.studentPhoto}
            alt={data.studentName}
            className="w-20 h-24 rounded-lg object-cover border-2 border-[#0018A8] shrink-0"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-20 h-24 rounded-lg border-2 border-[#0018A8] bg-slate-50 flex items-center justify-center text-[10px] font-bold text-slate-400 shrink-0">
            PHOTO
          </div>
        )}
      </div>

      {/* Student Details Grid */}
      <div className="grid grid-cols-3 gap-2.5 border border-slate-400 rounded-lg p-3.5 text-xs">
        <div>
          <span className="text-slate-500">छात्र का नाम:</span>{' '}
          <strong className="text-[#0B1D51] font-black">{data.studentName}</strong>
        </div>
        <div>
          <span className="text-slate-500">कक्षा एवं वर्ग:</span>{' '}
          <strong className="font-extrabold">
            {data.className}
            {data.section ? ` (${data.section})` : ''}
          </strong>
        </div>
        <div>
          <span className="text-slate-500">रोल नं. / प्रवेश क्र.:</span>{' '}
          <strong className="font-mono font-black tabular-nums">
            {data.rollNo || '—'} / {data.admissionNo}
          </strong>
        </div>
        <div>
          <span className="text-slate-500">पिता का नाम:</span>{' '}
          <strong>{data.fatherName || '—'}</strong>
        </div>
        <div>
          <span className="text-slate-500">माता का नाम:</span>{' '}
          <strong>{data.motherName || '—'}</strong>
        </div>
        <div>
          <span className="text-slate-500">जन्म तिथि:</span>{' '}
          <strong className="font-mono tabular-nums">{data.dob ? formatDateDMY(data.dob) : '—'}</strong>
        </div>
        {data.sssmId && (
          <div>
            <span className="text-slate-500">समग्र आईडी:</span>{' '}
            <strong className="font-mono tabular-nums">{data.sssmId}</strong>
          </div>
        )}
        {data.attendanceLabel && (
          <div>
            <span className="text-slate-500">उपस्थिति %:</span>{' '}
            <strong className="font-mono text-emerald-700 tabular-nums">{data.attendanceLabel}</strong>
          </div>
        )}
        <div>
          <span className="text-slate-500">शैक्षणिक सत्र:</span>{' '}
          <strong className="font-mono tabular-nums">{data.session}</strong>
        </div>
      </div>

      {/* Ledger Marks Table */}
      <table className="w-full text-left text-xs border-collapse border border-slate-400">
        <thead>
          <tr className="bg-[#0018A8] text-white">
            <th className="py-2 px-2.5 border border-slate-400 text-center w-10">क्र.</th>
            <th className="py-2 px-3 border border-slate-400">विषय (Subject)</th>
            <th className="py-2 px-2.5 border border-slate-400 text-center">पूर्णांक (Max)</th>
            <th className="py-2 px-2.5 border border-slate-400 text-center">उत्तीर्णांक (Min)</th>
            {hasAnyPractical && (
              <>
                <th className="py-2 px-2 border border-slate-400 text-center">Theory</th>
                <th className="py-2 px-2 border border-slate-400 text-center">Prac.</th>
              </>
            )}
            <th className="py-2 px-3 border border-slate-400 text-center">प्राप्तांक (Obtained)</th>
            <th className="py-2 px-2.5 border border-slate-400 text-center">ग्रेड (Grade)</th>
            <th className="py-2 px-2.5 border border-slate-400 text-center">स्थिति</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, idx) => (
            <tr key={`${row.subject}_${idx}`}>
              <td className="py-2 px-2.5 border border-slate-300 text-center font-mono tabular-nums text-slate-600">
                {idx + 1}
              </td>
              <td className="py-2 px-3 border border-slate-300 font-bold text-slate-900">
                {row.subject}
              </td>
              <td className="py-2 px-2.5 border border-slate-300 text-center font-mono tabular-nums">
                {row.maxTotal}
              </td>
              <td className="py-2 px-2.5 border border-slate-300 text-center font-mono text-slate-600 tabular-nums">
                {row.passThreshold}
              </td>
              {hasAnyPractical && (
                <>
                  <td className="py-2 px-2 border border-slate-300 text-center font-mono tabular-nums">
                    {row.isAbsent ? 'AB' : row.theory ?? row.obtained}
                  </td>
                  <td className="py-2 px-2 border border-slate-300 text-center font-mono tabular-nums">
                    {(row.maxPractical || 0) > 0 ? (row.isAbsent ? 'AB' : row.practical ?? 0) : '—'}
                  </td>
                </>
              )}
              <td className="py-2 px-3 border border-slate-300 text-center font-mono font-black text-[#0018A8] tabular-nums">
                {row.isAbsent ? <span className="text-rose-600">ABSENT</span> : row.obtained}
              </td>
              <td className="py-2 px-2.5 border border-slate-300 text-center font-black">
                {row.grade}
              </td>
              <td
                className={`py-2 px-2.5 border border-slate-300 text-center font-extrabold ${
                  row.passed ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {row.isAbsent ? 'AB' : row.passed ? 'PASS' : 'SUPP'}
              </td>
            </tr>
          ))}
        </tbody>
        {data.rows.length > 0 && (
          <tfoot>
            <tr className="bg-blue-50 font-black text-slate-900">
              <td colSpan={2} className="py-2.5 px-3 border border-slate-400">
                महायोग (Grand Total) — {numberToWords(data.totalObtained)} Only
              </td>
              <td className="py-2.5 px-2.5 border border-slate-400 text-center font-mono tabular-nums">
                {data.totalMax}
              </td>
              <td className="py-2.5 px-2.5 border border-slate-400 text-center">—</td>
              {hasAnyPractical && (
                <td colSpan={2} className="py-2.5 px-2 border border-slate-400 text-center font-mono">
                  {data.percentage.toFixed(1)}%
                </td>
              )}
              <td className="py-2.5 px-3 border border-slate-400 text-center font-mono text-base text-[#0018A8] tabular-nums">
                {data.totalObtained}
              </td>
              <td className="py-2.5 px-2.5 border border-slate-400 text-center text-[#D90429]">
                {data.overallGrade}
              </td>
              <td className={`py-2.5 px-2.5 border border-slate-400 text-center ${isPass ? 'text-emerald-700' : 'text-rose-700'}`}>
                {data.overallStatus}
              </td>
            </tr>
          </tfoot>
        )}
      </table>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-3 border border-slate-400 rounded-lg p-3 text-xs font-bold bg-slate-50">
        <div>
          प्रतिशत (Percentage):{' '}
          <span className="text-base font-black font-mono text-[#0018A8] tabular-nums">
            {data.percentage.toFixed(1)}%
          </span>
        </div>
        <div>
          श्रेणी (Division):{' '}
          <span className="text-[#0B1D51]">{lang === 'hi' ? data.divisionHi : data.divisionEn}</span>
        </div>
        <div className="text-right">
          परिणाम (Result):{' '}
          <strong className={isPass ? 'text-emerald-700' : 'text-rose-700'}>{statusLabel}</strong>
        </div>
      </div>

      {/* Signatures */}
      <div className="pt-6 flex items-end justify-between text-xs font-bold text-[#0B1D51]">
        <div className="text-center border-t border-slate-400 pt-1 px-4">
          कक्षा अध्यापक (Class Teacher)
        </div>
        <div className="text-center border-t border-slate-400 pt-1 px-4">
          अभिभावक हस्ताक्षर (Parent Sign)
        </div>
        <div className="text-center border-t-2 border-[#0018A8] pt-1 px-5 text-[#0018A8]">
          प्राचार्य हस्ताक्षर एवं सील (Principal)
        </div>
      </div>
    </div>
  );
};
