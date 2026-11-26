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
    id: 'admission_welcome',
    labelEn: 'Admission Confirmation & Welcome',
    labelHi: 'प्रवेश बधाई एवं स्वागत संदेश',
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
    id: 'fee_reminder',
    labelEn: 'Fee Reminder & Dues Alert',
    labelHi: 'फीस रिमाइंडर सूचना',
    body:
      '📌 *Fee Reminder — Madani Memorial Public School, Nagora*\n\n' +
      'प्रिय अभिभावक *{father_name}* जी,\n' +
      'छात्र/छात्रा: *{student_name}* ({class}, Adm No: {admission_no})\n' +
      'गाँव कैटेगरी: *{village}* | वार्षिक शुल्क: *₹{annual_fee}*\n\n' +
      'कृपया विद्यालय कार्यालय में समय पर बकाया शुल्क जमा कर रसीद प्राप्त करें। यदि शुल्क जमा कर दिया है, तो कृपया इस संदेश को अनदेखा करें। धन्यवाद! 🙏',
  },
  {
    id: 'exam_alert',
    labelEn: 'Exam Date Sheet & Admit Card Alert',
    labelHi: 'परीक्षा समय-सारणी व प्रवेश पत्र सूचना',
    body:
      '📝 *Exam Notice — Madani Memorial Public School, Nagora*\n\n' +
      'प्रिय अभिभावक *{father_name}* जी,\n' +
      '*{student_name}* ({class}) की आगामी परीक्षा की समय-सारणी (Date Sheet) जारी कर दी गई है। कृपया विद्यार्थी को समय पर स्कूल भेजें और प्रवेश पत्र (Admit Card) कार्यालय से प्राप्त करें। शुभकामनाएँ! 🌟',
  },
  {
    id: 'attendance_alert',
    labelEn: 'Absence / Attendance Notice',
    labelHi: 'अनुपस्थिति (Attendance) सूचना',
    body:
      '🔔 *Attendance Alert — Madani Memorial Public School, Nagora*\n\n' +
      'प्रिय अभिभावक *{father_name}* जी,\n' +
      'आपका बच्चा *{student_name}* ({class}) आज विद्यालय में अनुपस्थित है। कृपया अनुपस्थिति का कारण स्कूल कार्यालय या कक्षा शिक्षक को सूचित करें। धन्यवाद।',
  },
  {
    id: 'ptm_holiday',
    labelEn: 'PTM / Holiday / Important Notice',
    labelHi: 'पीटीएम / अवकाश / आवश्यक सूचना',
    body:
      '📢 *Important Notice — Madani Memorial Public School, Nagora*\n\n' +
      'प्रिय अभिभावक *{father_name}* जी,\n' +
      'छात्र *{student_name}* ({class}) के संदर्भ में सूचित किया जाता है कि विद्यालय में आगामी अभिभावक-शिक्षक बैठक (PTM) आयोजित की जा रही है। कृपया समय पर पधारें। धन्यवाद! 🙏',
  },
  {
    id: 'missing_docs',
    labelEn: 'Pending Documents Reminder',
    labelHi: 'बकाया दस्तावेज़ (Documents) रिमाइंडर',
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
    labelHi: 'ऑनलाइन एडमिशन लिंक शेयर करें',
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
    labelHi: 'कस्टम मैसेज (अपना संदेश लिखें)',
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
