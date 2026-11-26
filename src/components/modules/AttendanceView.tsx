import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QrCode, CheckCircle2, Printer, Users, Camera, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { AttendanceStatus } from '../../types/erp';
import { generateId, todayIso } from '../../lib/mediaUtils';
import { t } from '../../lib/i18n';
import { PrintModal } from '../PrintModal';

export const AttendanceView: React.FC = () => {
  const { lang, coreDirectory, studentsData, academicOps, updateAcademicOps, user } = useErp();

  const [subTab, setSubTab] = useState<'register' | 'qr' | 'teachers' | 'monthly'>('register');

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string; subTab: string }>;
      if (custom.detail?.tab === 'attendance' && custom.detail?.subTab) {
        setSubTab(custom.detail.subTab as 'register' | 'qr' | 'teachers' | 'monthly');
      }
    };
    window.addEventListener('erp:select-subtab', handler);
    return () => window.removeEventListener('erp:select-subtab', handler);
  }, []);

  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [selectedClass, setSelectedClass] = useState(coreDirectory.classes[0]?.name || 'Class 1');
  const [selectedSection, setSelectedSection] = useState('A');

  const [qrInput, setQrInput] = useState('');
  const [qrMessage, setQrMessage] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [selectedMonth, setSelectedMonth] = useState(todayIso().slice(0, 7));
  const [showMonthlyPrint, setShowMonthlyPrint] = useState(false);

  const classStudents = useMemo(() => {
    return studentsData.students.filter(
      (s) => s.status !== 'TC_ISSUED' && s.className === selectedClass && s.section === selectedSection
    );
  }, [studentsData.students, selectedClass, selectedSection]);

  const studentStatusMap = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    academicOps.studentAttendance
      .filter((a) => a.date === selectedDate)
      .forEach((a) => map.set(a.studentId, a.status));
    return map;
  }, [academicOps.studentAttendance, selectedDate]);

  const teacherStatusMap = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    academicOps.teacherAttendance
      .filter((a) => a.date === selectedDate)
      .forEach((a) => map.set(a.teacherId, a.status));
    return map;
  }, [academicOps.teacherAttendance, selectedDate]);

  const markStudentAttendance = (
    studentId: string,
    className: string,
    section: string,
    status: AttendanceStatus,
    method: 'REGISTER' | 'QR' = 'REGISTER'
  ) => {
    updateAcademicOps((prev) => {
      const idx = prev.studentAttendance.findIndex(
        (a) => a.studentId === studentId && a.date === selectedDate
      );
      const record = {
        id: idx >= 0 ? prev.studentAttendance[idx].id : generateId('att'),
        studentId,
        className,
        section,
        date: selectedDate,
        status,
        markedAt: new Date().toLocaleTimeString(),
        markedBy: user?.email || 'Desktop ERP',
        method,
      };
      const next = [...prev.studentAttendance];
      if (idx >= 0) next[idx] = record;
      else next.unshift(record);
      return { ...prev, studentAttendance: next };
    });
  };

  const markAllPresent = () => {
    if (classStudents.length === 0) return;
    updateAcademicOps((prev) => {
      const existingMap = new Map(
        prev.studentAttendance.map((a) => [`${a.studentId}_${a.date}`, a])
      );
      classStudents.forEach((s) => {
        const key = `${s.id}_${selectedDate}`;
        existingMap.set(key, {
          id: existingMap.get(key)?.id || generateId('att'),
          studentId: s.id,
          className: s.className,
          section: s.section,
          date: selectedDate,
          status: 'PRESENT',
          markedAt: new Date().toLocaleTimeString(),
          markedBy: user?.email || 'Desktop ERP',
          method: 'REGISTER',
        });
      });
      return { ...prev, studentAttendance: Array.from(existingMap.values()) };
    });
  };

  const markTeacherAttendance = (teacherId: string, teacherName: string, status: AttendanceStatus) => {
    updateAcademicOps((prev) => {
      const idx = prev.teacherAttendance.findIndex(
        (a) => a.teacherId === teacherId && a.date === selectedDate
      );
      const rec = {
        id: idx >= 0 ? prev.teacherAttendance[idx].id : generateId('tatt'),
        teacherId,
        teacherName,
        date: selectedDate,
        status,
        checkInTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      const next = [...prev.teacherAttendance];
      if (idx >= 0) next[idx] = rec;
      else next.unshift(rec);
      return { ...prev, teacherAttendance: next };
    });
  };

  const handleQrTokenSubmit = (tokenOrQuery: string) => {
    const q = tokenOrQuery.trim().toLowerCase();
    if (!q) return;
    const found = studentsData.students.find(
      (s) =>
        (s.qrCodeToken || '').toLowerCase() === q ||
        (s.admissionNo || '').toLowerCase() === q ||
        `${s.firstName} ${s.lastName}`.toLowerCase() === q
    );
    if (!found) {
      setQrMessage(`No student matched "${tokenOrQuery}".`);
      return;
    }
    markStudentAttendance(found.id, found.className, found.section, 'PRESENT', 'QR');
    setQrMessage(`Marked PRESENT: ${found.firstName} ${found.lastName} (${found.className}-${found.section})`);
    setQrInput('');
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCameraScanner = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setQrMessage('Camera permission unavailable. Use USB QR scanner or type Admission No. below.');
    }
  };

  useEffect(() => {
    if (!cameraActive) return;
    let cancelled = false;
    const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
    if (!BarcodeDetectorCtor) return;
    const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });

    const timer = setInterval(async () => {
      if (cancelled || !videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const codes = await detector.detect(videoRef.current);
        if (codes.length > 0 && codes[0].rawValue) {
          handleQrTokenSubmit(codes[0].rawValue);
        }
      } catch {
        // ignore frame error
      }
    }, 900);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [cameraActive]);

  useEffect(() => () => stopCamera(), []);

  const monthlySummary = useMemo(() => {
    return classStudents.map((s) => {
      const recs = academicOps.studentAttendance.filter(
        (a) => a.studentId === s.id && a.date.startsWith(selectedMonth)
      );
      const present = recs.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
      const absent = recs.filter((r) => r.status === 'ABSENT').length;
      const leave = recs.filter((r) => r.status === 'LEAVE').length;
      const total = recs.length;
      return {
        student: s,
        present,
        absent,
        leave,
        total,
        pct: total > 0 ? Math.round((present / total) * 100) : 0,
      };
    });
  }, [classStudents, academicOps.studentAttendance, selectedMonth]);

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#0D9488] text-white rounded-2xl p-5 shadow-md border border-emerald-900/20 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/25 text-emerald-100 text-[10px] font-black uppercase tracking-wider mb-1">
            Smart Daily Register · QR Check-In · Monthly Matrix
          </span>
          <h1 className="text-xl font-extrabold text-white">{t(lang, 'navAttendance')}</h1>
          <p className="text-xs text-emerald-100 mt-0.5">
            Daily register, QR code check-in, staff log &amp; monthly reports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white/95 border border-emerald-200 rounded-xl shadow-xs">
          {(
            [
              ['register', '1. Class Register', 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'],
              ['qr', '2. QR / Search Check-in', 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'],
              ['teachers', '3. Teacher Attendance', 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'],
              ['monthly', '4. Monthly Report', 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100'],
            ] as const
          ).map(([id, label, tone]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-2 text-xs font-extrabold rounded-lg transition-all cursor-pointer whitespace-nowrap border ${
                subTab === id
                  ? 'bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#0018A8] text-white border-transparent shadow-sm'
                  : tone
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white/95 border-2 border-emerald-200/80 rounded-xl p-4 flex flex-wrap items-center gap-3 shadow-xs">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Date</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="h-9 px-3 text-xs font-mono border border-slate-200 rounded-lg"
          />
        </div>
        {(subTab === 'register' || subTab === 'monthly') && (
          <>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Class</label>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="h-9 px-3 text-xs font-medium border border-slate-200 rounded-lg bg-white"
              >
                {coreDirectory.classes.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Section</label>
              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="h-9 px-3 text-xs font-medium border border-slate-200 rounded-lg bg-white"
              >
                {coreDirectory.sections.map((sec) => (
                  <option key={sec.id} value={sec.name}>Section {sec.name}</option>
                ))}
              </select>
            </div>
          </>
        )}
        {subTab === 'register' && (
          <div className="ml-auto flex items-end gap-2">
            <button
              type="button"
              onClick={markAllPresent}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark All Present</span>
            </button>
          </div>
        )}
      </div>

      {/* SubTab 1: Daily Register */}
      {subTab === 'register' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {classStudents.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No students enrolled in {selectedClass} - Section {selectedSection}.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                  <th className="py-3 px-4">Roll No</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Admission No</th>
                  <th className="py-3 px-4 text-right">Attendance Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {classStudents.map((s) => {
                  const status = studentStatusMap.get(s.id);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs font-semibold">
                        {s.rollNo || '—'}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {s.firstName} {s.lastName}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500">{s.admissionNo}</td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {(
                            [
                              ['PRESENT', t(lang, 'present'), 'bg-emerald-700 text-white border-emerald-700'],
                              ['ABSENT', t(lang, 'absent'), 'bg-red-600 text-white border-red-600'],
                              ['LATE', t(lang, 'late'), 'bg-amber-600 text-white border-amber-600'],
                              ['LEAVE', t(lang, 'leave'), 'bg-sky-700 text-white border-sky-700'],
                            ] as const
                          ).map(([st, lbl, activeCls]) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => markStudentAttendance(s.id, s.className, s.section, st)}
                              className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                                status === st
                                  ? activeCls
                                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* SubTab 2: QR Scanner & Search Check-in */}
      {subTab === 'qr' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#0F2744]" />
                <span>QR Token / USB Scanner Check-in</span>
              </h2>
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCameraScanner}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Open Camera</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-medium text-red-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Stop Camera</span>
                </button>
              )}
            </div>

            {cameraActive && (
              <div className="rounded-lg overflow-hidden border border-slate-200 bg-black aspect-video">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleQrTokenSubmit(qrInput);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Scan QR token or enter Admission No..."
                className="flex-1 h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F2744]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Check In
              </button>
            </form>

            {qrMessage && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800">
                {qrMessage}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-sm font-bold text-slate-900 mb-3">
              Recent QR / Daily Check-ins ({selectedDate})
            </h2>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {academicOps.studentAttendance
                .filter((a) => a.date === selectedDate)
                .slice(0, 20)
                .map((a) => {
                  const st = studentsData.students.find((s) => s.id === a.studentId);
                  return (
                    <div key={a.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {st ? `${st.firstName} ${st.lastName}` : a.studentId}
                        </p>
                        <p className="text-slate-500">
                          {a.className}-{a.section} · {a.method || 'REGISTER'}
                        </p>
                      </div>
                      <div className="text-right font-mono">
                        <span className="font-semibold text-emerald-700">{a.status}</span>
                        <div className="text-slate-400">{a.markedAt}</div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* SubTab 3: Teacher Attendance */}
      {subTab === 'teachers' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {coreDirectory.teachers.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <Users className="w-6 h-6 text-slate-400" />
              <span>No faculty added yet. Add teachers in Faculty &amp; Staff module.</span>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                  <th className="py-3 px-4">Faculty Name</th>
                  <th className="py-3 px-4">Designation</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4 text-right">Status ({selectedDate})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {coreDirectory.teachers.map((tch) => {
                  const st = teacherStatusMap.get(tch.id);
                  return (
                    <tr key={tch.id}>
                      <td className="py-2.5 px-4 font-semibold text-slate-900">{tch.name}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{tch.designation || 'Teacher'}</td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{tch.phone}</td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {(['PRESENT', 'ABSENT', 'LATE', 'LEAVE'] as const).map((status) => (
                            <button
                              key={status}
                              type="button"
                              onClick={() => markTeacherAttendance(tch.id, tch.name, status)}
                              className={`px-2.5 py-1 rounded-md border text-xs font-medium cursor-pointer ${
                                st === status
                                  ? 'bg-[#0F2744] text-white border-[#0F2744]'
                                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* SubTab 4: Monthly Report */}
      {subTab === 'monthly' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="text-xs font-medium text-slate-600">Select Month:</label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="h-8 px-2.5 text-xs font-mono border border-slate-200 rounded-md"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowMonthlyPrint(true)}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#0F2744] text-white text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Monthly Report</span>
            </button>
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                <th className="py-3 px-4">Roll</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4 text-right">Present</th>
                <th className="py-3 px-4 text-right">Absent</th>
                <th className="py-3 px-4 text-right">Leave</th>
                <th className="py-3 px-4 text-right">Attendance %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {monthlySummary.map((row) => (
                <tr key={row.student.id}>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs">{row.student.rollNo}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">
                    {row.student.firstName} {row.student.lastName}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                    {row.present}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-red-600">{row.absent}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">{row.leave}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold">{row.pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showMonthlyPrint && (
        <PrintModal title="Monthly Attendance Register" onClose={() => setShowMonthlyPrint(false)}>
          <div className="bg-white p-6 border border-slate-300">
            <h2 className="text-lg font-bold text-center">{coreDirectory.settings.schoolName}</h2>
            <p className="text-xs text-center text-slate-600 mb-4">
              Monthly Attendance Summary · {selectedClass} - {selectedSection} · {selectedMonth}
            </p>
            <table className="w-full border-collapse border border-slate-400 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 p-2 text-left">Roll No</th>
                  <th className="border border-slate-400 p-2 text-left">Student Name</th>
                  <th className="border border-slate-400 p-2 text-right">Present</th>
                  <th className="border border-slate-400 p-2 text-right">Absent</th>
                  <th className="border border-slate-400 p-2 text-right">Leave</th>
                  <th className="border border-slate-400 p-2 text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {monthlySummary.map((r) => (
                  <tr key={r.student.id}>
                    <td className="border border-slate-400 p-2 font-mono">{r.student.rollNo}</td>
                    <td className="border border-slate-400 p-2">{r.student.firstName} {r.student.lastName}</td>
                    <td className="border border-slate-400 p-2 text-right font-mono">{r.present}</td>
                    <td className="border border-slate-400 p-2 text-right font-mono">{r.absent}</td>
                    <td className="border border-slate-400 p-2 text-right font-mono">{r.leave}</td>
                    <td className="border border-slate-400 p-2 text-right font-mono font-bold">{r.pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PrintModal>
      )}
    </div>
  );
};
