/**
 * WhatsApp messaging utilities for Madani Memorial Public School ERP.
 * Always produces clean Indian E.164 numbers (91XXXXXXXXXX) and wa.me links.
 */

export function normalizeIndianPhone(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length >= 12 && digits.startsWith('91')) return digits;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = normalizeIndianPhone(phone);
  const encoded = encodeURIComponent(message);
  if (!cleanPhone) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${cleanPhone}?text=${encoded}`;
}

export interface WhatsAppTemplate {
  id: string;
  labelEn: string;
  labelHi: string;
  body: string;
}

export const WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  {
    id: 'fee_demand_notice',
    labelEn: 'Fee Demand Notice & Pending Dues Bill',
    labelHi: '1. फीस बकाया मांग-पत्र (Fee Demand Receipt / Notice)',
    body:
      '📌 *फीस बकाया मांग-पत्र (FEE DEMAND NOTICE)*\n' +
      '🏫 *Madani Memorial Public School, Nagora (Badnawar, Dhar)*\n\n' +
      'प्रिय अभिभावक *{father_name}* जी,\n' +
      'आपके पाल्य *{student_name}* (कक्षा: *{class}*, प्रवेश क्र.: *{admission_no}*, ग्राम: *{village}*) का सत्र *{session}* का शुल्क विवरण निम्नानुसार है:\n\n' +
      '• निर्धारित कक्षा शुल्क: *₹{annual_fee}*\n' +
      '• पिछला बकाया (Last Dues): *₹{last_dues}*\n' +
      '• कुल छूट (Discount): *-₹{discount}*\n' +
      '• कुल देय राशि (Net Payable): *₹{net_payable}*\n' +
      '• अब तक जमा शुल्क (Total Paid): *₹{paid_fee}*\n' +
      '• ⚠️ *शेष बकाया राशि (Pending Balance): ₹{pending_fee}*\n\n' +
      'कृपया विद्यालय कार्यालय में शीघ्र बकाया शुल्क जमा कर रसीद प्राप्त करें। धन्यवाद! 🙏',
  },
  {
    id: 'fee_paid_receipt',
    labelEn: 'Paid Fee Receipt Confirmation',
    labelHi: '2. जमा फीस रसीद (Paid Fee Receipt Details)',
    body:
      '✅ *फीस जमा रसीद (OFFICIAL FEE RECEIPT)*\n' +
      '🏫 *Madani Memorial Public School, Nagora*\n\n' +
      'प्रिय अभिभावक *{father_name}* जी,\n' +
      'आपके पाल्य *{student_name}* (कक्षा: *{class}*, Adm No: *{admission_no}*) की फीस रसीद का विवरण:\n\n' +
      '• रसीद क्रमांक (Receipt No): *{latest_receipt_no}*\n' +
      '• दिनांक (Date): *{latest_receipt_date}*\n' +
      '• इस रसीद में जमा राशि: *₹{latest_receipt_amount}*\n' +
      '• सत्र में कुल जमा राशि: *₹{paid_fee}*\n' +
      '• शेष बकाया (Balance Due): *₹{pending_fee}*\n\n' +
      'समय पर शुल्क जमा करने के लिए हार्दिक धन्यवाद! 🙏',
  },
  {
    id: 'exam_result_report_card',
    labelEn: 'Exam Result & Report Card (Pragati Patra)',
    labelHi: '3. परीक्षा रिजल्ट एवं रिपोर्ट कार्ड (Result & Report Card)',
    body:
      '🏆 *परीक्षा परिणाम एवं प्रगति पत्रक (EXAM RESULT / REPORT CARD)*\n' +
      '🏫 *Madani Memorial Public School, Nagora*\n\n' +
      'प्रिय अभिभावक *{father_name}* जी,\n' +
      'विद्यार्थी *{student_name}* (कक्षा: *{class}*, रोल नं.: *{roll_no}*) का *{exam_name}* परिणाम जारी हो गया है:\n\n' +
      '{result_summary}\n\n' +
      '• कुल प्राप्तांक (Total Marks): *{total_marks}*\n' +
      '• प्रतिशत (Percentage): *{percentage}*\n' +
      '• ग्रेड / श्रेणी (Grade): *{grade}*\n' +
      '• परिणाम (Result Status): *{result_status}*\n\n' +
      'विद्यार्थी के उज्ज्वल भविष्य की हार्दिक शुभकामनाएँ! 🌟',
  },
  {
    id: 'admit_card_schedule',
    labelEn: 'Exam Admit Card & Date Sheet',
    labelHi: '4. परीक्षा प्रवेश पत्र व टाइम-टेबल (Admit Card & Schedule)',
    body:
      '🎫 *परीक्षा प्रवेश-पत्र एवं समय-सारणी (EXAM ADMIT CARD)*\n' +
      '🏫 *Madani Memorial Public School, Nagora*\n\n' +
      'प्रिय अभिभावक *{father_name}* जी,\n' +
      'विद्यार्थी *{student_name}* (कक्षा: *{class}*, अनुक्रमांक / Roll No: *{roll_no}*, Adm No: *{admission_no}*) का *{exam_name}* प्रवेश-पत्र एवं परीक्षा समय-सारणी:\n\n' +
      '{exam_schedule}\n\n' +
      'कृपया विद्यार्थी को परीक्षा समय से 15 मिनट पूर्व विद्यालय भेजें। शुभकामनाएँ! 🌟',
  },
  {
    id: 'school_notice_broadcast',
    labelEn: 'Official School Notice / Circular',
    labelHi: '5. विद्यालय सूचना / नोटिस (Official School Notice)',
    body:
      '📢 *विद्यालय आवश्यक सूचना (OFFICIAL SCHOOL NOTICE)*\n' +
      '🏫 *Madani Memorial Public School, Nagora (Badnawar, Dhar)*\n\n' +
      'प्रिय अभिभावक *{father_name}* जी (पाल्य: *{student_name}*, कक्षा: *{class}*),\n\n' +
      '{latest_notice}\n\n' +
      'आज्ञा से,\nप्राचार्य — मदनी मेमोरियल पब्लिक स्कूल, नागोरा 🙏',
  },
  {
    id: 'attendance_alert',
    labelEn: 'Daily Attendance / Absence Alert',
    labelHi: '6. आज की उपस्थिति / अनुपस्थिति सूचना (Attendance Alert)',
    body:
      '🔔 *उपस्थिति सूचना (ATTENDANCE ALERT) — MMPS Nagora*\n\n' +
      'प्रिय अभिभावक *{father_name}* जी,\n' +
      'आपका बच्चा *{student_name}* (कक्षा: *{class}*, रोल नं.: *{roll_no}*) की आज की उपस्थिति स्थिति: *{today_attendance}* है।\n' +
      'कृपया विद्यार्थी को प्रतिदिन नियमित रूप से विद्यालय भेजें। धन्यवाद! 🙏',
  },
  {
    id: 'admission_welcome',
    labelEn: 'Admission Confirmation & Welcome',
    labelHi: '7. प्रवेश बधाई एवं स्वागत संदेश',
    body:
      '🎓 *Madani Memorial Public School, Nagora (Badnawar, Dhar - MP)*\n\n' +
      'प्रिय अभिभावक *{father_name}* जी,\n' +
      'आपके बच्चे *{student_name}* का प्रवेश *{class}* में सफलतापूर्वक कन्फर्म हो गया है।\n' +
      '• Admission No: *{admission_no}*\n' +
      '• Village/Route Category: *{village}*\n' +
      '• Annual Category Fee: *₹{annual_fee}*\n' +
      '• Session: *{session}*\n\n' +
      'मदनी मेमोरियल पब्लिक स्कूल परिवार में आपका हार्दिक स्वागत है! 🙏',
  },
  {
    id: 'missing_docs',
    labelEn: 'Pending Documents Reminder',
    labelHi: '8. बकाया दस्तावेज़ (Documents) रिमाइंडर',
    body:
      '📂 *Document Submission Reminder — MMPS Nagora*\n\n' +
      'प्रिय अभिभावक *{father_name}* जी,\n' +
      'छात्र *{student_name}* ({class}, Adm No: {admission_no}) के निम्नांकित आवश्यक दस्तावेज़ स्कूल कार्यालय में जमा होना शेष हैं:\n' +
      '{missing_docs}\n\n' +
      'कृपया शीघ्र कार्यालय में जमा कराएं ताकि समग्र पोर्टल / छात्रवृत्ति प्रक्रिया समय पर पूरी हो सके। धन्यवाद! 🙏',
  },
  {
    id: 'online_admission_invite',
    labelEn: 'Share Online Admission Portal Link',
    labelHi: '9. ऑनलाइन एडमिशन लिंक शेयर करें',
    body:
      '✨ *ADMISSIONS OPEN ({session}) — Madani Memorial Public School, Nagora (Badnawar, Dhar - MP)* ✨\n\n' +
      'नर्सरी से कक्षा 10वीं तक नए प्रवेश प्रारंभ! 🎒\n' +
      '✅ अनुभवी शिक्षक एवं स्मार्ट शिक्षा\n' +
      '✅ नगोरा, पलवाड़ा, बड़ागरा, नोगावा, बबरदा बस सुविधा\n\n' +
      'घर बैठे ऑनलाइन एडमिशन फॉर्म भरें:\n{portal_link}\n\n' +
      'अधिक जानकारी के लिए संपर्क करें: {school_phone}',
  },
  {
    id: 'custom',
    labelEn: 'Custom Message (Write Your Own)',
    labelHi: '10. कस्टम मैसेज (अपना संदेश लिखें)',
    body:
      'प्रिय अभिभावक *{father_name}* जी,\n\n' +
      'Madani Memorial Public School, Nagora से संदेश ({student_name}, {class}):\n',
  },
];

export function fillWhatsAppTemplate(
  template: string,
  vars: Record<string, string | number | undefined>
): string {
  return template.replace(/\{([a-z0-9_]+)\}/gi, (_, key: string) => {
    const val = vars[key];
    return val !== undefined && val !== null ? String(val) : '';
  });
}

