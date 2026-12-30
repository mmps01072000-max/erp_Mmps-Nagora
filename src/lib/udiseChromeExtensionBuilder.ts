import {
  ExamMark,
  SchoolSettings,
  Student,
  StudentAttendanceRecord,
  Teacher,
} from '../types/erp';
import {
  computeStudentAttendanceDays,
  computeStudentExamPercent,
  formatDobForUdise,
  inferMinorityGroup,
  isFemaleGender,
  normalizeUdiseSocialCategory,
} from './udiseExportUtils';

export const UDISE_EXTENSION_VERSION = '1.3.0';
export const UDISE_PORTAL_URL = 'https://sdms.udiseplus.gov.in/';

export interface UdiseExtStudentPayload {
  id: string;
  name: string;
  className: string;
  section: string;
  admissionNo: string;
  penNumber: string;
  apaarId: string;
  gender: string;
  dob: string;
  motherName: string;
  fatherName: string;
  aadharNo: string;
  socialCategory: string;
  religion: string;
  minorityGroup: string;
  motherTongue: string;
  mediumOfInstruction: string;
  mobile: string;
  address: string;
  admissionDate: string;
  rollNo: string;
  isBpl: string;
  isCwsn: string;
  cwsnType: string;
  isRte: string;
  previousYearStatus: string;
  attendanceDays: number;
  previousYearPercent: string;
  bankAccountNo: string;
  ifscCode: string;
  udiseVerified: boolean;
}

export interface UdiseExtTeacherPayload {
  id: string;
  name: string;
  udiseTeacherCode: string;
  gender: string;
  socialCategory: string;
  qualification: string;
  professionalQualification: string;
  natureOfAppointment: string;
  subject: string;
  phone: string;
  email: string;
  joiningDate: string;
  aadharNo: string;
}

export interface UdiseExtensionSyncPayload {
  version: string;
  syncedAt: string;
  schoolName: string;
  udiseCode: string;
  session: string;
  students: UdiseExtStudentPayload[];
  staff: UdiseExtTeacherPayload[];
}

export function buildUdiseExtensionSyncPayload(params: {
  students: Student[];
  teachers: Teacher[];
  settings: SchoolSettings;
  session: string;
  attendance: StudentAttendanceRecord[];
  examMarks: ExamMark[];
}): UdiseExtensionSyncPayload {
  const { students, teachers, settings, session, attendance, examMarks } = params;
  const activeStudents = students.filter((s) => s.status !== 'TC_ISSUED' && s.status !== 'INACTIVE');

  const extStudents: UdiseExtStudentPayload[] = activeStudents.map((s) => {
    const days =
      typeof s.previousYearAttendanceDays === 'number'
        ? s.previousYearAttendanceDays
        : computeStudentAttendanceDays(s.id, attendance);
    const pct =
      typeof s.previousYearPercent === 'number'
        ? s.previousYearPercent
        : computeStudentExamPercent(s.id, examMarks);
    const isRte = Boolean(
      s.isRteStudent || s.concessionPercent === 100
    );

    return {
      id: s.id,
      name: `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Student',
      className: s.className || '',
      section: s.section || 'A',
      admissionNo: s.admissionNo || '',
      penNumber: s.penNumber || '',
      apaarId: s.apaarId || '',
      gender: isFemaleGender(s.gender) ? 'Female' : 'Male',
      dob: formatDobForUdise(s.dob),
      motherName: s.motherName || '',
      fatherName: s.fatherName || '',
      aadharNo: s.aadharNo || '',
      socialCategory: normalizeUdiseSocialCategory(s.caste),
      religion: s.religion || 'Hindu',
      minorityGroup: inferMinorityGroup(s),
      motherTongue: s.motherTongue || 'Hindi',
      mediumOfInstruction: s.mediumOfInstruction || 'Hindi',
      mobile: s.guardianPhone || '',
      address: s.address || s.villageCategory || '',
      admissionDate: formatDobForUdise(s.admissionDate),
      rollNo: s.rollNo || '',
      isBpl: s.isBpl ? 'Yes' : 'No',
      isCwsn: s.isCwsn ? 'Yes' : 'No',
      cwsnType: s.cwsnType || 'Not Applicable',
      isRte: isRte ? 'Yes' : 'No',
      previousYearStatus: s.previousYearStatus || 'Promoted',
      attendanceDays: days,
      previousYearPercent: pct !== null ? `${pct}` : '',
      bankAccountNo: s.bankAccountNo || '',
      ifscCode: s.ifscCode || '',
      udiseVerified: Boolean(s.udiseVerified),
    };
  });

  const extStaff: UdiseExtTeacherPayload[] = teachers.map((t) => ({
    id: t.id,
    name: t.name || '',
    udiseTeacherCode: t.udiseTeacherCode || t.employeeId || '',
    gender: t.gender || '',
    socialCategory: t.socialCategory || 'OBC',
    qualification: t.qualification || '',
    professionalQualification: t.professionalQualification || 'B.Ed',
    natureOfAppointment: t.natureOfAppointment || 'Regular',
    subject: Array.isArray(t.subjects) ? t.subjects.join(', ') : '',
    phone: t.phone || '',
    email: t.email || '',
    joiningDate: formatDobForUdise(t.joiningDate),
    aadharNo: t.aadharNo || '',
  }));

  return {
    version: UDISE_EXTENSION_VERSION,
    syncedAt: new Date().toISOString(),
    schoolName: settings.schoolName || 'Madani Memorial Public School',
    udiseCode: settings.uDiseCode || '',
    session,
    students: extStudents,
    staff: extStaff,
  };
}

/**
 * Ping the browser for an installed MMPS UDISE+ Auto-Fill Extension.
 */
export function pingUdiseExtension(): void {
  try {
    window.postMessage({ type: 'MMPS_UDISE_PING' }, window.location.origin);
  } catch {
    // ignore
  }
}

/**
 * Send live ERP student + staff payload directly into Chrome extension storage via erp-bridge.js
 */
export function pushSyncDataToUdiseExtension(payload: UdiseExtensionSyncPayload): void {
  try {
    window.postMessage(
      {
        type: 'MMPS_UDISE_SYNC_DATA',
        payload,
      },
      window.location.origin
    );
  } catch {
    // ignore
  }
}

/**
 * Request any student records captured from sdms.udiseplus.gov.in by the Chrome Extension (2-Way Sync).
 */
export function requestPulledDataFromUdiseExtension(): void {
  try {
    window.postMessage({ type: 'MMPS_UDISE_GET_PULLED' }, window.location.origin);
  } catch {
    // ignore
  }
}

export function clearPulledDataInUdiseExtension(): void {
  try {
    window.postMessage({ type: 'MMPS_UDISE_CLEAR_PULLED' }, window.location.origin);
  } catch {
    // ignore
  }
}

export function downloadUdiseSyncJson(payload: UdiseExtensionSyncPayload): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `MMPS_UDISE_AutoFill_Data_${payload.session.replace(/[^a-zA-Z0-9-]/g, '_')}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Minimal Standards-Compliant ZIP File Builder (Store mode + exact CRC32)
// ---------------------------------------------------------------------------
const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBlob(files: Array<{ name: string; content: string }>): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const checksum = crc32(dataBytes);

    // Local File Header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // compression: store
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central Directory Header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [
    ...localParts.map((u) => u.buffer as ArrayBuffer),
    ...centralParts.map((u) => u.buffer as ArrayBuffer),
    eocd.buffer as ArrayBuffer,
  ];
  return new Blob(blobParts, { type: 'application/zip' });
}

// ---------------------------------------------------------------------------
// Extension Source Files (Manifest V3)
// ---------------------------------------------------------------------------
function getManifestJson(): string {
  return JSON.stringify(
    {
      manifest_version: 3,
      name: 'MMPS UDISE+ Auto-Fill Assistant',
      version: UDISE_EXTENSION_VERSION,
      description:
        'Auto-fills UDISE+ SDMS Student (GP/EP/FP) & Staff forms directly from Madani Memorial Public School ERP.',
      permissions: ['storage', 'activeTab', 'scripting'],
      host_permissions: [
        'https://*.udiseplus.gov.in/*',
        'https://mmpsnagora.in/*',
        'https://www.mmpsnagora.in/*',
        'http://localhost/*',
        'https://*.run.app/*',
      ],
      action: {
        default_title: 'MMPS UDISE+ Auto-Fill',
        default_popup: 'popup.html',
      },
      content_scripts: [
        {
          matches: ['https://*.udiseplus.gov.in/*'],
          js: ['content.js'],
          run_at: 'document_idle',
        },
        {
          matches: [
            'https://mmpsnagora.in/*',
            'https://www.mmpsnagora.in/*',
            'http://localhost/*',
            'https://*.run.app/*',
          ],
          js: ['erp-bridge.js'],
          run_at: 'document_idle',
        },
      ],
    },
    null,
    2
  );
}

function getErpBridgeJs(): string {
  return `// MMPS ERP <-> Chrome Extension Bridge (v${UDISE_EXTENSION_VERSION})
(function () {
  function announceReady() {
    window.postMessage(
      { type: 'MMPS_UDISE_EXT_READY', version: '${UDISE_EXTENSION_VERSION}' },
      window.location.origin
    );
  }

  announceReady();
  setTimeout(announceReady, 800);

  window.addEventListener('message', function (event) {
    if (event.source !== window || !event.data) return;
    if (event.data.type === 'MMPS_UDISE_PING') {
      announceReady();
      return;
    }
    if (event.data.type === 'MMPS_UDISE_GET_PULLED') {
      try {
        chrome.storage.local.get(['mmps_udise_pulled_records'], function (res) {
          var recs = (res && Array.isArray(res.mmps_udise_pulled_records)) ? res.mmps_udise_pulled_records : [];
          window.postMessage(
            {
              type: 'MMPS_UDISE_PULLED_DATA',
              records: recs,
              version: '${UDISE_EXTENSION_VERSION}',
            },
            window.location.origin
          );
        });
      } catch (err) {
        console.error('[MMPS UDISE+ Bridge] Pull read error:', err);
      }
      return;
    }
    if (event.data.type === 'MMPS_UDISE_CLEAR_PULLED') {
      try {
        chrome.storage.local.remove(['mmps_udise_pulled_records']);
      } catch (_err) {}
      return;
    }
    if (event.data.type === 'MMPS_UDISE_SYNC_DATA' && event.data.payload) {
      try {
        chrome.storage.local.set({ mmps_udise_payload: event.data.payload }, function () {
          window.postMessage(
            {
              type: 'MMPS_UDISE_SYNC_ACK',
              count: (event.data.payload.students || []).length,
              staffCount: (event.data.payload.staff || []).length,
              version: '${UDISE_EXTENSION_VERSION}',
            },
            window.location.origin
          );
        });
      } catch (err) {
        console.error('[MMPS UDISE+ Bridge] Sync error:', err);
      }
    }
  });
})();
`;
}

function getContentJs(): string {
  return `// MMPS UDISE+ SDMS Intelligent Form Auto-Filler (v${UDISE_EXTENSION_VERSION})
(function () {
  function showToast(msg, isError) {
    var existing = document.getElementById('mmps-udise-toast');
    if (existing) existing.remove();
    var div = document.createElement('div');
    div.id = 'mmps-udise-toast';
    div.textContent = msg;
    div.style.cssText =
      'position:fixed;bottom:20px;right:20px;z-index:2147483647;padding:12px 16px;' +
      'border-radius:10px;font-family:system-ui,-apple-system,sans-serif;font-size:13px;' +
      'font-weight:700;color:#fff;box-shadow:0 10px 25px rgba(0,0,0,0.28);' +
      'background:' + (isError ? '#dc2626' : '#0f172a') + ';border:2px solid ' +
      (isError ? '#fca5a5' : '#38bdf8') + ';max-width:360px;line-height:1.4;';
    document.body.appendChild(div);
    setTimeout(function () {
      if (div && div.parentNode) div.parentNode.removeChild(div);
    }, 5500);
  }

  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function getFieldLabelText(el) {
    var chunks = [];
    if (el.id) {
      var lbl = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
      if (lbl) chunks.push(lbl.textContent || '');
    }
    if (el.getAttribute('aria-label')) chunks.push(el.getAttribute('aria-label'));
    if (el.getAttribute('placeholder')) chunks.push(el.getAttribute('placeholder'));
    if (el.getAttribute('formcontrolname')) chunks.push(el.getAttribute('formcontrolname'));
    if (el.getAttribute('name')) chunks.push(el.getAttribute('name'));
    var container =
      el.closest('.form-group, .mat-form-field, .field-wrapper, td, .col, [class*="col-"]') ||
      el.parentElement;
    if (container) {
      var l = container.querySelector('label, .control-label, mat-label, .mat-form-field-label');
      if (l) chunks.push(l.textContent || '');
    }
    return norm(chunks.join(' '));
  }

  function setNativeValue(el, value) {
    if (value === undefined || value === null || String(value).trim() === '') return false;
    var val = String(value).trim();
    if (el.tagName === 'SELECT') {
      var target = norm(val);
      var opts = Array.from(el.options || []);
      var match =
        opts.find(function (o) { return norm(o.text) === target || norm(o.value) === target; }) ||
        opts.find(function (o) { return norm(o.text).indexOf(target) !== -1 || target.indexOf(norm(o.text)) !== -1 && norm(o.text).length > 1; });
      if (match) {
        el.value = match.value;
        el.dispatchEvent(new Event('change', { bubbles: true }));
        el.dispatchEvent(new Event('blur', { bubbles: true }));
        return true;
      }
      return false;
    }

    if (el.type === 'radio') {
      var lblText = getFieldLabelText(el);
      if (lblText.indexOf(norm(val)) !== -1 || norm(el.value) === norm(val)) {
        el.click();
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      }
      return false;
    }

    if (el.type === 'date' && /^\\d{2}\\/\\d{2}\\/\\d{4}$/.test(val)) {
      var parts = val.split('/');
      val = parts[2] + '-' + parts[1] + '-' + parts[0];
    }

    var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    var setter = Object.getOwnPropertyDescriptor(proto, 'value');
    if (setter && setter.set) {
      setter.set.call(el, val);
    } else {
      el.value = val;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
    el.style.outline = '2px solid #22c55e';
    return true;
  }

  function fillRecord(mode, profile, rec) {
    var rules = [];
    if (mode === 'student') {
      if (profile === 'ALL' || profile === 'GP') {
        rules.push(
          { keys: ['student name', 'name of student', 'name as per aadhaar', 'studentname'], val: rec.name },
          { keys: ['gender', 'sex'], val: rec.gender },
          { keys: ['date of birth', 'dob', 'birth date'], val: rec.dob },
          { keys: ['mother name', 'mother s name', 'mothername'], val: rec.motherName },
          { keys: ['father name', 'father s name', 'fathername'], val: rec.fatherName },
          { keys: ['aadhaar', 'aadhar', 'uid'], val: rec.aadharNo },
          { keys: ['pen', 'permanent education'], val: rec.penNumber },
          { keys: ['apaar', 'abc id'], val: rec.apaarId },
          { keys: ['social category', 'category', 'caste'], val: rec.socialCategory },
          { keys: ['religion'], val: rec.religion },
          { keys: ['minority'], val: rec.minorityGroup },
          { keys: ['mother tongue', 'mothertongue'], val: rec.motherTongue },
          { keys: ['mobile', 'phone', 'contact'], val: rec.mobile },
          { keys: ['address', 'habitation', 'village'], val: rec.address },
          { keys: ['bpl'], val: rec.isBpl },
          { keys: ['cwsn', 'special need'], val: rec.isCwsn }
        );
      }
      if (profile === 'ALL' || profile === 'EP') {
        rules.push(
          { keys: ['admission number', 'admission no', 'scholar no', 'admissionno'], val: rec.admissionNo },
          { keys: ['admission date', 'date of admission', 'admissiondate'], val: rec.admissionDate },
          { keys: ['roll no', 'roll number', 'rollno'], val: rec.rollNo },
          { keys: ['medium', 'instruction'], val: rec.mediumOfInstruction },
          { keys: ['section'], val: rec.section },
          { keys: ['attendance', 'days attended'], val: rec.attendanceDays },
          { keys: ['percentage', 'marks obtained', 'percent'], val: rec.previousYearPercent },
          { keys: ['previous year', 'promotion status'], val: rec.previousYearStatus }
        );
      }
      if (profile === 'ALL' || profile === 'FP') {
        rules.push(
          { keys: ['rte', 'right to education'], val: rec.isRte },
          { keys: ['bank account', 'account no'], val: rec.bankAccountNo },
          { keys: ['ifsc'], val: rec.ifscCode }
        );
      }
    } else {
      rules.push(
        { keys: ['teacher name', 'name of teacher', 'staff name', 'name'], val: rec.name },
        { keys: ['teacher code', 'national code', 'employee'], val: rec.udiseTeacherCode },
        { keys: ['gender', 'sex'], val: rec.gender },
        { keys: ['social category', 'category'], val: rec.socialCategory },
        { keys: ['professional qualification', 'b ed', 'd el ed'], val: rec.professionalQualification },
        { keys: ['academic qualification', 'qualification'], val: rec.qualification },
        { keys: ['nature of appointment', 'appointment'], val: rec.natureOfAppointment },
        { keys: ['mobile', 'phone'], val: rec.phone },
        { keys: ['email'], val: rec.email },
        { keys: ['joining', 'date of joining'], val: rec.joiningDate },
        { keys: ['aadhaar', 'aadhar'], val: rec.aadharNo }
      );
    }

    var inputs = Array.from(
      document.querySelectorAll('input:not([type="hidden"]):not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled])')
    );
    var filledCount = 0;

    inputs.forEach(function (el) {
      var label = getFieldLabelText(el);
      if (!label) return;
      for (var i = 0; i < rules.length; i += 1) {
        var r = rules[i];
        if (!r.val) continue;
        var matched = r.keys.some(function (k) {
          return label.indexOf(k) !== -1;
        });
        if (matched) {
          if (setNativeValue(el, r.val)) {
            filledCount += 1;
          }
          break;
        }
      }
    });

    if (filledCount > 0) {
      showToast(
        'MMPS ERP: ' + filledCount + ' fields filled for ' + (rec.name || 'Record') + '. Please verify & click Save/Submit.',
        false
      );
    } else {
      showToast(
        'No matching open UDISE+ form fields found on this screen. Open a Student/Teacher profile form first, then click Fill.',
        true
      );
    }
    return filledCount;
  }

  function extractDigits(str) {
    return String(str || '').replace(/\\D/g, '');
  }

  function pullRecordsFromPortal() {
    var records = [];
    var seen = {};

    // 1. Scan HTML tables (e.g. UDISE+ SDMS Student List with PEN, Name, DOB, Father/Mother, APAAR)
    var tables = Array.from(document.querySelectorAll('table'));
    tables.forEach(function (tbl) {
      var headers = Array.from(tbl.querySelectorAll('thead th, tr:first-child th')).map(function (th) {
        return norm(th.textContent || '');
      });
      if (headers.length < 2) return;

      var idxName = headers.findIndex(function (h) { return h.indexOf('student name') !== -1 || h === 'name' || h.indexOf('name') !== -1; });
      var idxPen = headers.findIndex(function (h) { return h.indexOf('pen') !== -1 || h.indexOf('national code') !== -1; });
      var idxApaar = headers.findIndex(function (h) { return h.indexOf('apaar') !== -1; });
      var idxAdm = headers.findIndex(function (h) { return h.indexOf('admission') !== -1 || h.indexOf('adm no') !== -1; });
      var idxFather = headers.findIndex(function (h) { return h.indexOf('father') !== -1; });
      var idxMother = headers.findIndex(function (h) { return h.indexOf('mother') !== -1; });
      var idxDob = headers.findIndex(function (h) { return h.indexOf('dob') !== -1 || h.indexOf('birth') !== -1; });
      var idxGender = headers.findIndex(function (h) { return h.indexOf('gender') !== -1 || h.indexOf('sex') !== -1; });
      var idxAadhar = headers.findIndex(function (h) { return h.indexOf('aadhaar') !== -1 || h.indexOf('aadhar') !== -1; });
      var idxCat = headers.findIndex(function (h) { return h.indexOf('category') !== -1 || h.indexOf('caste') !== -1; });
      var idxClass = headers.findIndex(function (h) { return h.indexOf('class') !== -1 || h.indexOf('grade') !== -1; });

      var bodyRows = Array.from(tbl.querySelectorAll('tbody tr'));
      bodyRows.forEach(function (tr) {
        var cells = Array.from(tr.querySelectorAll('td')).map(function (td) {
          return (td.textContent || '').replace(/\\s+/g, ' ').trim();
        });
        if (cells.length < 2) return;

        var rowText = cells.join(' ');
        var name = idxName >= 0 ? (cells[idxName] || '') : '';
        var pen = idxPen >= 0 ? extractDigits(cells[idxPen]) : '';
        if (pen.length !== 11) {
          var penMatch = rowText.match(/\\b(\\d{11})\\b/);
          if (penMatch) pen = penMatch[1];
        }
        var apaar = idxApaar >= 0 ? extractDigits(cells[idxApaar]) : '';
        var aadhar = idxAadhar >= 0 ? extractDigits(cells[idxAadhar]) : '';
        var adm = idxAdm >= 0 ? (cells[idxAdm] || '') : '';

        if (!name && pen.length !== 11) return;
        var key = (pen || '') + '|' + (adm || '') + '|' + norm(name);
        if (seen[key]) return;
        seen[key] = true;

        records.push({
          name: name,
          penNumber: pen.length === 11 ? pen : undefined,
          apaarId: apaar.length === 12 ? apaar : undefined,
          aadharNo: aadhar.length === 12 ? aadhar : undefined,
          admissionNo: adm || undefined,
          fatherName: idxFather >= 0 ? (cells[idxFather] || undefined) : undefined,
          motherName: idxMother >= 0 ? (cells[idxMother] || undefined) : undefined,
          dob: idxDob >= 0 ? (cells[idxDob] || undefined) : undefined,
          gender: idxGender >= 0 ? (cells[idxGender] || undefined) : undefined,
          caste: idxCat >= 0 ? (cells[idxCat] || undefined) : undefined,
          className: idxClass >= 0 ? (cells[idxClass] || undefined) : undefined,
          udiseVerified: pen.length === 11,
          source: 'CHROME_EXTENSION',
        });
      });
    });

    // 2. Also scan open single-student profile form fields if no table rows were found
    if (records.length === 0) {
      var single = { name: '', source: 'CHROME_EXTENSION' };
      var fields = Array.from(document.querySelectorAll('input, select, textarea'));
      fields.forEach(function (el) {
        var val = (el.tagName === 'SELECT' && el.selectedIndex >= 0)
          ? (el.options[el.selectedIndex].text || el.value || '').trim()
          : String(el.value || '').trim();
        if (!val) return;
        var lbl = getFieldLabelText(el);
        if (lbl.indexOf('student name') !== -1 && !single.name) single.name = val;
        else if (lbl.indexOf('pen') !== -1 && extractDigits(val).length === 11) single.penNumber = extractDigits(val);
        else if (lbl.indexOf('apaar') !== -1 && extractDigits(val).length === 12) single.apaarId = extractDigits(val);
        else if ((lbl.indexOf('aadhaar') !== -1 || lbl.indexOf('aadhar') !== -1) && extractDigits(val).length === 12) single.aadharNo = extractDigits(val);
        else if (lbl.indexOf('admission') !== -1 && lbl.indexOf('date') === -1 && !single.admissionNo) single.admissionNo = val;
        else if (lbl.indexOf('father') !== -1 && !single.fatherName) single.fatherName = val;
        else if (lbl.indexOf('mother') !== -1 && !single.motherName) single.motherName = val;
        else if ((lbl.indexOf('date of birth') !== -1 || lbl.indexOf('dob') !== -1) && !single.dob) single.dob = val;
        else if (lbl.indexOf('gender') !== -1 && !single.gender) single.gender = val;
        else if (lbl.indexOf('category') !== -1 && !single.caste) single.caste = val;
        else if (lbl.indexOf('mobile') !== -1 && extractDigits(val).length === 10) single.guardianPhone = extractDigits(val);
      });
      if (single.name || single.penNumber) {
        single.udiseVerified = true;
        records.push(single);
      }
    }

    if (records.length > 0) {
      showToast(
        'MMPS ERP: Captured ' + records.length + ' student record(s) with PEN/Profile from UDISE+! Switch to MMPS ERP -> UDISE+ -> "UDISE+ -> ERP Pull" to save.',
        false
      );
    } else {
      showToast(
        'No student table or open profile found on this UDISE+ screen. Open Class Student List or a Student Profile first.',
        true
      );
    }
    return records;
  }

  chrome.runtime.onMessage.addListener(function (msg, _sender, sendResponse) {
    if (msg && msg.type === 'MMPS_FILL_FORM') {
      var count = fillRecord(msg.mode || 'student', msg.profile || 'ALL', msg.record || {});
      sendResponse({ ok: true, filledCount: count });
    } else if (msg && msg.type === 'MMPS_PULL_FROM_PORTAL') {
      var pulled = pullRecordsFromPortal();
      sendResponse({ ok: true, records: pulled });
    }
    return true;
  });
})();
`;
}

function getPopupHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>MMPS UDISE+ Auto-Fill</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      width: 370px;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: #f8fafc;
      color: #0f172a;
    }
    .hdr {
      background: linear-gradient(135deg, #0f172a, #1e3a8a);
      color: #fff;
      padding: 12px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .hdr h1 { margin: 0; font-size: 14px; font-weight: 800; }
    .hdr small { display: block; font-size: 10px; color: #cbd5e1; margin-top: 2px; }
    .badge {
      font-size: 10px; font-weight: 800; padding: 3px 7px;
      border-radius: 6px; background: #10b981; color: #fff;
    }
    .tabs { display: flex; background: #fff; border-bottom: 1px solid #e2e8f0; }
    .tab {
      flex: 1; padding: 9px; font-size: 12px; font-weight: 700;
      border: none; background: transparent; cursor: pointer; color: #64748b;
      border-bottom: 2px solid transparent;
    }
    .tab.active { color: #1d4ed8; border-bottom-color: #1d4ed8; background: #eff6ff; }
    .body { padding: 10px 12px; }
    .row { display: flex; gap: 6px; margin-bottom: 8px; }
    select, input[type="text"] {
      width: 100%; padding: 7px 8px; border: 1px solid #cbd5e1;
      border-radius: 7px; font-size: 12px; background: #fff;
    }
    .list {
      max-height: 225px; overflow-y: auto; border: 1px solid #e2e8f0;
      border-radius: 8px; background: #fff; margin-bottom: 10px;
    }
    .item {
      padding: 8px 10px; border-bottom: 1px solid #f1f5f9;
      display: flex; align-items: center; gap: 8px; cursor: pointer;
    }
    .item:last-child { border-bottom: none; }
    .item:hover { background: #f8fafc; }
    .item.selected { background: #eff6ff; }
    .name { font-size: 12px; font-weight: 700; color: #0f172a; }
    .meta { font-size: 10.5px; color: #64748b; margin-top: 1px; }
    .btn-primary {
      width: 100%; padding: 10px; border: none; border-radius: 8px;
      background: #ea580c; color: #fff; font-size: 12.5px; font-weight: 800;
      cursor: pointer;
    }
    .btn-primary:hover { background: #c2410c; }
    .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
    .footer {
      display: flex; align-items: center; justify-content: space-between;
      margin-top: 8px; font-size: 11px; color: #475569;
    }
    .link-btn {
      background: #fff; border: 1px solid #cbd5e1; border-radius: 6px;
      padding: 4px 8px; font-size: 10.5px; font-weight: 700; cursor: pointer; color: #1e293b;
    }
    .status {
      margin-top: 8px; padding: 7px 9px; border-radius: 7px;
      font-size: 11px; font-weight: 600; display: none;
    }
    .status.ok { display: block; background: #dcfce7; color: #166534; }
    .status.err { display: block; background: #fee2e2; color: #991b1b; }
    .empty { padding: 24px 12px; text-align: center; font-size: 12px; color: #64748b; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <h1>UDISE+ Auto-Fill</h1>
      <small id="schoolMeta">MMPS School ERP v${UDISE_EXTENSION_VERSION}</small>
    </div>
    <span class="badge" id="countBadge">0 synced</span>
  </div>

  <div class="tabs">
    <button class="tab active" id="tabStudents">Students</button>
    <button class="tab" id="tabStaff">Staff</button>
  </div>

  <div class="body">
    <div class="row" id="studentControls">
      <select id="profileSelect">
        <option value="ALL">All profiles (GP + EP + FP)</option>
        <option value="GP">General Profile (GP)</option>
        <option value="EP">Enrolment Profile (EP)</option>
        <option value="FP">Facility Profile (FP)</option>
      </select>
      <select id="classSelect">
        <option value="ALL">All classes</option>
      </select>
    </div>

    <div class="row">
      <input type="text" id="searchInput" placeholder="Search Name, Adm No, or PEN..." />
    </div>

    <div class="list" id="recordList">
      <div class="empty">Open MMPS ERP -> UDISE+ -> Click "Sync to Extension" OR import JSON below.</div>
    </div>

    <button class="btn-primary" id="fillBtn" disabled>▶ Fill Selected on UDISE+</button>
    <button
      id="pullBtn"
      style="width:100%;margin-top:6px;padding:9px;border:none;border-radius:8px;background:#0f766e;color:#fff;font-size:12px;font-weight:800;cursor:pointer;"
    >
      ⬇ Pull PEN &amp; Data from UDISE+ Page (to ERP)
    </button>
    <div class="status" id="statusBox"></div>

    <div class="footer">
      <span id="syncInfo">Waiting for ERP data...</span>
      <label class="link-btn">
        Load JSON
        <input type="file" id="jsonFile" accept=".json" style="display:none" />
      </label>
    </div>
  </div>
  <script src="popup.js"></script>
</body>
</html>
`;
}

function getPopupJs(): string {
  return `// MMPS UDISE+ Popup Controller (v${UDISE_EXTENSION_VERSION})
(function () {
  var payload = null;
  var mode = 'student';
  var selectedId = null;

  var schoolMeta = document.getElementById('schoolMeta');
  var countBadge = document.getElementById('countBadge');
  var tabStudents = document.getElementById('tabStudents');
  var tabStaff = document.getElementById('tabStaff');
  var studentControls = document.getElementById('studentControls');
  var profileSelect = document.getElementById('profileSelect');
  var classSelect = document.getElementById('classSelect');
  var searchInput = document.getElementById('searchInput');
  var recordList = document.getElementById('recordList');
  var fillBtn = document.getElementById('fillBtn');
  var pullBtn = document.getElementById('pullBtn');
  var statusBox = document.getElementById('statusBox');
  var syncInfo = document.getElementById('syncInfo');
  var jsonFile = document.getElementById('jsonFile');

  function setStatus(text, isErr) {
    statusBox.textContent = text;
    statusBox.className = 'status ' + (isErr ? 'err' : 'ok');
  }

  function populateClasses() {
    while (classSelect.options.length > 1) classSelect.remove(1);
    if (!payload || !payload.students) return;
    var classes = [];
    payload.students.forEach(function (s) {
      if (s.className && classes.indexOf(s.className) === -1) classes.push(s.className);
    });
    classes.sort().forEach(function (cls) {
      var opt = document.createElement('option');
      opt.value = cls;
      opt.textContent = cls;
      classSelect.appendChild(opt);
    });
  }

  function renderList() {
    recordList.textContent = '';
    if (!payload) {
      var empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Open MMPS ERP -> UDISE+ -> Click "Sync to Extension" OR click Load JSON below.';
      recordList.appendChild(empty);
      fillBtn.disabled = true;
      return;
    }

    var q = (searchInput.value || '').trim().toLowerCase();
    var cls = classSelect.value;
    var items = mode === 'student' ? payload.students || [] : payload.staff || [];

    var filtered = items.filter(function (item) {
      if (mode === 'student' && cls !== 'ALL' && item.className !== cls) return false;
      if (!q) return true;
      var hay = (
        (item.name || '') + ' ' +
        (item.admissionNo || '') + ' ' +
        (item.penNumber || '') + ' ' +
        (item.udiseTeacherCode || '')
      ).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (filtered.length === 0) {
      var none = document.createElement('div');
      none.className = 'empty';
      none.textContent = 'No matching records found.';
      recordList.appendChild(none);
      fillBtn.disabled = true;
      return;
    }

    if (!filtered.some(function (i) { return i.id === selectedId; })) {
      selectedId = filtered[0].id;
    }

    filtered.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'item' + (item.id === selectedId ? ' selected' : '');
      var radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'selectedRec';
      radio.checked = item.id === selectedId;

      var info = document.createElement('div');
      var nameEl = document.createElement('div');
      nameEl.className = 'name';
      nameEl.textContent = item.name || 'Unnamed';

      var metaEl = document.createElement('div');
      metaEl.className = 'meta';
      metaEl.textContent =
        mode === 'student'
          ? (item.className || '-') + ' | Adm: ' + (item.admissionNo || '-') + (item.penNumber ? ' | PEN: ' + item.penNumber : '')
          : (item.subject || 'Staff') + ' | Code: ' + (item.udiseTeacherCode || '-');

      info.appendChild(nameEl);
      info.appendChild(metaEl);
      row.appendChild(radio);
      row.appendChild(info);

      row.addEventListener('click', function () {
        selectedId = item.id;
        renderList();
      });

      recordList.appendChild(row);
    });

    fillBtn.disabled = !selectedId;
  }

  function applyPayload(data) {
    payload = data;
    schoolMeta.textContent = (data.schoolName || 'MMPS ERP') + (data.udiseCode ? ' (' + data.udiseCode + ')' : '');
    countBadge.textContent = (data.students ? data.students.length : 0) + ' students';
    syncInfo.textContent = 'Synced: ' + (data.session || 'Active');
    populateClasses();
    renderList();
  }

  chrome.storage.local.get(['mmps_udise_payload'], function (res) {
    if (res && res.mmps_udise_payload) {
      applyPayload(res.mmps_udise_payload);
    } else {
      renderList();
    }
  });

  tabStudents.addEventListener('click', function () {
    mode = 'student';
    selectedId = null;
    tabStudents.classList.add('active');
    tabStaff.classList.remove('active');
    studentControls.style.display = 'flex';
    renderList();
  });

  tabStaff.addEventListener('click', function () {
    mode = 'staff';
    selectedId = null;
    tabStaff.classList.add('active');
    tabStudents.classList.remove('active');
    studentControls.style.display = 'none';
    renderList();
  });

  classSelect.addEventListener('change', renderList);
  searchInput.addEventListener('input', renderList);

  jsonFile.addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || '{}'));
        chrome.storage.local.set({ mmps_udise_payload: parsed });
        applyPayload(parsed);
        setStatus('Loaded ' + (parsed.students || []).length + ' students from JSON!', false);
      } catch (_err) {
        setStatus('Invalid JSON file.', true);
      }
    };
    reader.readAsText(file);
  });

  fillBtn.addEventListener('click', function () {
    if (!payload || !selectedId) return;
    var list = mode === 'student' ? payload.students || [] : payload.staff || [];
    var rec = list.find(function (i) { return i.id === selectedId; });
    if (!rec) return;

    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var tab = tabs && tabs[0];
      if (!tab || !tab.id) {
        setStatus('No active browser tab found.', true);
        return;
      }
      if (!tab.url || tab.url.indexOf('udiseplus.gov.in') === -1) {
        setStatus('Please open sdms.udiseplus.gov.in tab first!', true);
        return;
      }
      chrome.tabs.sendMessage(
        tab.id,
        {
          type: 'MMPS_FILL_FORM',
          mode: mode,
          profile: profileSelect.value,
          record: rec,
        },
        function (resp) {
          if (chrome.runtime.lastError) {
            setStatus('Refresh the UDISE+ page once after installing extension, then retry.', true);
            return;
          }
          if (resp && resp.filledCount > 0) {
            setStatus('Filled ' + resp.filledCount + ' fields for ' + rec.name + '! Review & click Save.', false);
          } else {
            setStatus('Open a Student/Teacher form on UDISE+ first, then click Fill.', true);
          }
        }
      );
    });
  });

  if (pullBtn) {
    pullBtn.addEventListener('click', function () {
      chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        var tab = tabs && tabs[0];
        if (!tab || !tab.id || !tab.url || tab.url.indexOf('udiseplus.gov.in') === -1) {
          setStatus('Open sdms.udiseplus.gov.in Student List or Profile tab first!', true);
          return;
        }
        chrome.tabs.sendMessage(tab.id, { type: 'MMPS_PULL_FROM_PORTAL' }, function (resp) {
          if (chrome.runtime.lastError) {
            setStatus('Refresh the UDISE+ page once after updating extension, then retry.', true);
            return;
          }
          var incoming = (resp && Array.isArray(resp.records)) ? resp.records : [];
          if (incoming.length === 0) {
            setStatus('No student list/profile detected on this page. Open a class student list first.', true);
            return;
          }
          chrome.storage.local.get(['mmps_udise_pulled_records'], function (existingRes) {
            var prev = (existingRes && Array.isArray(existingRes.mmps_udise_pulled_records))
              ? existingRes.mmps_udise_pulled_records
              : [];
            var map = {};
            prev.concat(incoming).forEach(function (r) {
              var k = (r.penNumber || '') + '|' + (r.admissionNo || '') + '|' + (r.name || '').toLowerCase();
              map[k] = r;
            });
            var merged = Object.keys(map).map(function (k) { return map[k]; });
            chrome.storage.local.set({ mmps_udise_pulled_records: merged }, function () {
              setStatus(
                'Captured ' + incoming.length + ' student(s) (Total queued: ' + merged.length + '). Now open MMPS ERP -> UDISE+ -> "UDISE+ -> ERP Pull" and click Pull from Extension!',
                false
              );
            });
          });
        });
      });
    });
  }
})();
`;
}

function getReadmeHindiTxt(): string {
  return `====================================================================
MMPS UDISE+ AUTO-FILL CHROME EXTENSION (v${UDISE_EXTENSION_VERSION})
Madani Memorial Public School, Nagora (mmpsnagora.in)
====================================================================

CHROME में 30 सेकंड में इंस्टॉल करने का तरीका (4 आसान स्टेप्स):

1. इस ZIP फ़ाइल को Right-Click करके "Extract All" (अनज़िप) करें।
2. Google Chrome में नया टैब खोलें और एड्रेस बार में लिखें:
   chrome://extensions
3. ऊपर दाईं तरफ़ "Developer mode" (डेवलपर मोड) को ON करें।
4. ऊपर बाईं तरफ़ "Load unpacked" बटन दबाएँ और अनज़िप किया हुआ
   फ़ोल्डर चुन लें।

इस्तेमाल कैसे करें (Auto-Fill):
1. MMPS ERP में UDISE+ टैब खोलें -> "Sync to Extension" या "Start filling" दबाएँ।
2. UDISE+ पोर्टल (https://sdms.udiseplus.gov.in) पर अपने ID, Password व Captcha से लॉगिन करें।
3. किसी भी छात्र या शिक्षक का GP / EP / FP फॉर्म खोलें।
4. ऊपर Chrome के एक्सटेंशन आइकन (🧩) से "MMPS UDISE+ Auto-Fill" खोलें,
   छात्र चुनें और "Start with Selected" दबा दें — सभी फ़ील्ड ऑटोमेटिक भर जाएँगे!
5. डेटा जाँचें और खुद Save / Submit दबाएँ। (आपका पासवर्ड 100% सुरक्षित रहता है।)
`;
}

export function downloadUdiseChromeExtensionZip(): void {
  const zipBlob = buildZipBlob([
    { name: 'mmps-udise-autofill/manifest.json', content: getManifestJson() },
    { name: 'mmps-udise-autofill/erp-bridge.js', content: getErpBridgeJs() },
    { name: 'mmps-udise-autofill/content.js', content: getContentJs() },
    { name: 'mmps-udise-autofill/popup.html', content: getPopupHtml() },
    { name: 'mmps-udise-autofill/popup.js', content: getPopupJs() },
    { name: 'mmps-udise-autofill/README_HINDI.txt', content: getReadmeHindiTxt() },
  ]);

  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `MMPS_UDISE_Plus_AutoFill_Extension_v${UDISE_EXTENSION_VERSION}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
