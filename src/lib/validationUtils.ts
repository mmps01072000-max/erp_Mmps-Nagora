/**
 * Strict Accuracy & Security Input Sanitizers and Validators
 * Enforces exact digit counts across the School ERP & Public Portal:
 * - Mobile / WhatsApp Number: Exact 10 digits (starts with 6-9)
 * - Aadhaar Number: Exact 12 digits
 * - Samagra Student ID (SSSM ID): Exact 9 digits
 * - Samagra Family ID: Exact 8 digits
 * - PIN Code: Exact 6 digits
 * - IFSC Code: Exact 11 alphanumeric characters
 * - Bank Account No: 9 to 18 digits
 */

export function sanitizeDigitsOnly(raw: string, maxLen: number): string {
  return (raw || '').replace(/\D/g, '').slice(0, maxLen);
}

export function sanitizeMobile10(raw: string): string {
  // Strip +91 or leading 0 if user pastes a 12/11 digit number, then cap at 10 digits
  let digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

export function sanitizeAadhaar12(raw: string): string {
  return (raw || '').replace(/\D/g, '').slice(0, 12);
}

export function sanitizeSssm9(raw: string): string {
  return (raw || '').replace(/\D/g, '').slice(0, 9);
}

export function sanitizeFamilyId8(raw: string): string {
  return (raw || '').replace(/\D/g, '').slice(0, 8);
}

export function sanitizePinCode6(raw: string): string {
  return (raw || '').replace(/\D/g, '').slice(0, 6);
}

export function sanitizeBankAccount(raw: string): string {
  return (raw || '').replace(/\D/g, '').slice(0, 18);
}

export function sanitizeIfsc11(raw: string): string {
  return (raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 11);
}

export function isValidMobile10(phone?: string): boolean {
  if (!phone) return false;
  const clean = phone.trim();
  return /^[6-9]\d{9}$/.test(clean);
}

export function isValidAadhaar12(aadhaar?: string): boolean {
  if (!aadhaar) return false;
  const clean = aadhaar.replace(/\s+/g, '').trim();
  return /^\d{12}$/.test(clean);
}

export function isValidSssm9(sssm?: string): boolean {
  if (!sssm) return false;
  return /^\d{9}$/.test(sssm.trim());
}

export function isValidFamilyId8(fid?: string): boolean {
  if (!fid) return false;
  return /^\d{8}$/.test(fid.trim());
}

export function isValidPinCode6(pin?: string): boolean {
  if (!pin) return false;
  return /^\d{6}$/.test(pin.trim());
}

export interface StudentValidationInput {
  guardianPhone?: string;
  aadharNo?: string;
  sssmId?: string;
  familyId?: string;
  bankAccountNo?: string;
  ifscCode?: string;
  requireMobile?: boolean;
}

export function validateStudentAccuracyFields(
  input: StudentValidationInput,
  lang: 'en' | 'hi' = 'hi'
): string | null {
  const phone = (input.guardianPhone || '').trim();
  if (input.requireMobile && !phone) {
    return lang === 'hi'
      ? 'त्रुटि: मोबाइल नंबर अनिवार्य है। कृपया पूरे 10 अंकों का मोबाइल नंबर दर्ज करें।'
      : 'Error: Mobile number is required. Please enter an exact 10-digit mobile number.';
  }
  if (phone && !/^\d{10}$/.test(phone)) {
    return lang === 'hi'
      ? `त्रुटि: मोबाइल नंबर ठीक 10 अंकों का होना चाहिए (अभी ${phone.length} अंक हैं — न 9 अंक मान्य हैं और न 11 अंक)।`
      : `Error: Mobile number must be exactly 10 digits (currently ${phone.length} digits).`;
  }
  if (phone && !/^[6-9]\d{9}$/.test(phone)) {
    return lang === 'hi'
      ? 'त्रुटि: वैध 10-अंकीय भारतीय मोबाइल नंबर (6, 7, 8 या 9 से शुरू होने वाला) दर्ज करें।'
      : 'Error: Please enter a valid 10-digit mobile number starting with 6, 7, 8, or 9.';
  }

  const aadhar = (input.aadharNo || '').replace(/\s+/g, '').trim();
  if (aadhar && !/^\d{12}$/.test(aadhar)) {
    return lang === 'hi'
      ? `त्रुटि: आधार नंबर ठीक 12 अंकों का होना चाहिए (अभी ${aadhar.length} अंक हैं — 11 या 13 अंक मान्य नहीं हैं)।`
      : `Error: Aadhaar number must be exactly 12 digits (currently ${aadhar.length} digits).`;
  }

  const sssm = (input.sssmId || '').trim();
  if (sssm && !/^\d{9}$/.test(sssm)) {
    return lang === 'hi'
      ? `त्रुटि: समग्र सदस्य आईडी (SSSM ID) ठीक 9 अंकों की होनी चाहिए (अभी ${sssm.length} अंक हैं)।`
      : `Error: Samagra Member ID (SSSM ID) must be exactly 9 digits (currently ${sssm.length} digits).`;
  }

  const familyId = (input.familyId || '').trim();
  if (familyId && !/^\d{8}$/.test(familyId)) {
    return lang === 'hi'
      ? `त्रुटि: समग्र परिवार आईडी (Family ID) ठीक 8 अंकों की होनी चाहिए (अभी ${familyId.length} अंक हैं)।`
      : `Error: Samagra Family ID must be exactly 8 digits (currently ${familyId.length} digits).`;
  }

  const bankAcc = (input.bankAccountNo || '').trim();
  if (bankAcc && (bankAcc.length < 9 || bankAcc.length > 18 || !/^\d+$/.test(bankAcc))) {
    return lang === 'hi'
      ? `त्रुटि: बैंक खाता संख्या 9 से 18 अंकों के बीच होनी चाहिए (अभी ${bankAcc.length} अंक हैं)।`
      : `Error: Bank Account Number must be between 9 and 18 digits (currently ${bankAcc.length} digits).`;
  }

  const ifsc = (input.ifscCode || '').trim();
  if (ifsc && ifsc.length !== 11) {
    return lang === 'hi'
      ? `त्रुटि: बैंक IFSC कोड ठीक 11 अक्षरों/अंकों का होना चाहिए (अभी ${ifsc.length} अक्षर हैं)।`
      : `Error: Bank IFSC Code must be exactly 11 characters (currently ${ifsc.length} characters).`;
  }

  return null;
}
