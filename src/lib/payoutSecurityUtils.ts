import {
  DEFAULT_PORTAL_PASSWORD,
  PayoutAuditEntry,
  PayoutVerificationStatus,
  TeacherPayoutDetails,
} from '../types/erp';

/**
 * Returns true if the teacher account is still using a blank or default portal password.
 */
export function isUsingDefaultPassword(loginPassword?: string | null): boolean {
  const pwd = String(loginPassword ?? '').trim();
  if (!pwd) return true;
  return pwd === DEFAULT_PORTAL_PASSWORD;
}

/**
 * Strip non-digits and limit account number length to 18 digits.
 */
export function sanitizeAccountNumber(raw: string): string {
  return String(raw || '').replace(/\D+/g, '').slice(0, 18);
}

/**
 * Standard Indian bank account number validation (9 to 18 digits).
 */
export function isValidAccountNumber(acc: string): boolean {
  const cleaned = sanitizeAccountNumber(acc);
  return /^\d{9,18}$/.test(cleaned);
}

/**
 * Uppercase alphanumeric IFSC sanitizer (max 11 chars).
 */
export function sanitizeIfsc(raw: string): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 11);
}

/**
 * Standard RBI IFSC format: 4 letters + '0' + 6 alphanumeric characters.
 */
export function isValidIfsc(ifsc: string): boolean {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(sanitizeIfsc(ifsc));
}

/**
 * Trim whitespace and strip unsafe characters from a UPI ID.
 */
export function sanitizeUpiId(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._@-]/g, '')
    .slice(0, 120);
}

/**
 * Strict UPI VPA format check: handle@psp.
 */
export function isValidUpiId(upi: string): boolean {
  const cleaned = String(upi || '').trim().toLowerCase();
  return /^[a-z0-9._-]{2,256}@[a-z]{2,64}$/.test(cleaned);
}

/**
 * Mask bank account number by revealing only last 4 digits.
 */
export function maskAccountNumber(acc?: string): string {
  const cleaned = sanitizeAccountNumber(acc || '');
  if (!cleaned) return '—';
  if (cleaned.length <= 4) return cleaned;
  return `${'•'.repeat(Math.max(4, cleaned.length - 4))}${cleaned.slice(-4)}`;
}

/**
 * Mask UPI ID while keeping provider domain recognizable.
 */
export function maskUpiId(upi?: string): string {
  const cleaned = sanitizeUpiId(upi || '');
  if (!cleaned || !cleaned.includes('@')) return '—';
  const [user, psp] = cleaned.split('@');
  if (user.length <= 2) return `**@${psp}`;
  return `${user.slice(0, 2)}${'*'.repeat(Math.min(5, user.length - 2))}@${psp}`;
}

/**
 * Check whether payout details were edited inside the anti-fraud cooling-off window (default 24 hours).
 */
export function isWithinCoolingOffWindow(
  lastChangedAtIso?: string,
  hours = 24
): boolean {
  if (!lastChangedAtIso) return false;
  const parsed = Date.parse(lastChangedAtIso);
  if (!Number.isFinite(parsed)) return false;
  const diffMs = Date.now() - parsed;
  return diffMs >= 0 && diffMs < hours * 60 * 60 * 1000;
}

/**
 * Human-readable remaining hours for cooling-off hold.
 */
export function getCoolingOffHoursRemaining(
  lastChangedAtIso?: string,
  hours = 24
): number {
  if (!lastChangedAtIso) return 0;
  const parsed = Date.parse(lastChangedAtIso);
  if (!Number.isFinite(parsed)) return 0;
  const remainingMs = hours * 60 * 60 * 1000 - (Date.now() - parsed);
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / (60 * 60 * 1000));
}

/**
 * Allow only safe image URIs (data:image/*, cloud_media:*, https://*, or relative /assets/*).
 * Blocks javascript:, vbscript:, non-image data: URIs, and arbitrary schemes.
 */
export function isSafeQrImageUri(uri?: string): boolean {
  if (!uri || typeof uri !== 'string') return false;
  const trimmed = uri.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('data:image/png;base64,')) return true;
  if (lower.startsWith('data:image/jpeg;base64,')) return true;
  if (lower.startsWith('data:image/jpg;base64,')) return true;
  if (lower.startsWith('data:image/webp;base64,')) return true;
  if (lower.startsWith('cloud_media:')) return true;
  if (lower.startsWith('https://')) return true;
  if (lower.startsWith('/assets/')) return true;
  return false;
}

/**
 * Escape text safely before interpolating into printable HTML templates.
 */
export function escapeHtmlText(raw?: string | number | null): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Build a validated UPI deep-link strictly for verified payees and positive finite amounts.
 * Returns null if validation fails so callers never emit malformed or unsafe links.
 */
export function buildSafeUpiPayUrl(params: {
  upiId?: string;
  payeeName?: string;
  amount?: number;
  note?: string;
}): string | null {
  const upi = sanitizeUpiId(params.upiId || '');
  if (!isValidUpiId(upi)) return null;
  const name = String(params.payeeName || 'School Staff')
    .replace(/[^\p{L}\p{N}\s.()-]/gu, '')
    .trim()
    .slice(0, 60);
  const amountNum = Number(params.amount ?? 0);
  const note = String(params.note || 'MMPS Staff Salary')
    .replace(/[^\p{L}\p{N}\s.,-]/gu, '')
    .trim()
    .slice(0, 60);

  const query = new URLSearchParams();
  query.set('pa', upi);
  query.set('pn', name || 'School Staff');
  if (Number.isFinite(amountNum) && amountNum > 0) {
    query.set('am', amountNum.toFixed(2));
  }
  query.set('cu', 'INR');
  if (note) query.set('tn', note);
  return `upi://pay?${query.toString()}`;
}

/**
 * Normalize untrusted/persisted payoutDetails objects safely.
 */
export function normalizeTeacherPayoutDetails(
  raw: unknown
): TeacherPayoutDetails | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const accountNumber = sanitizeAccountNumber(String(obj.accountNumber ?? ''));
  const upiId = obj.upiId ? sanitizeUpiId(String(obj.upiId)) : undefined;
  const rawQr = typeof obj.upiQrUrl === 'string' ? obj.upiQrUrl.trim() : '';
  const upiQrUrl = rawQr && isSafeQrImageUri(rawQr) ? rawQr : undefined;
  const rawPassbook = typeof obj.passbookProofUrl === 'string' ? obj.passbookProofUrl.trim() : '';
  const passbookProofUrl = rawPassbook && isSafeQrImageUri(rawPassbook) ? rawPassbook : undefined;

  const accountType: 'SAVINGS' | 'CURRENT' =
    String(obj.accountType || '').toUpperCase() === 'CURRENT' ? 'CURRENT' : 'SAVINGS';

  const rawPref = String(obj.preferredMode || '').toUpperCase();
  const preferredMode: 'BANK_TRANSFER' | 'UPI' | 'BOTH' =
    rawPref === 'UPI' ? 'UPI' : rawPref === 'BOTH' ? 'BOTH' : 'BANK_TRANSFER';

  const rawStatus = String(obj.verificationStatus || '').toUpperCase();
  const verificationStatus: PayoutVerificationStatus =
    rawStatus === 'VERIFIED' ||
    rawStatus === 'PENDING_VERIFICATION' ||
    rawStatus === 'REJECTED' ||
    rawStatus === 'NOT_SUBMITTED'
      ? (rawStatus as PayoutVerificationStatus)
      : accountNumber || upiId || upiQrUrl
      ? 'PENDING_VERIFICATION'
      : 'NOT_SUBMITTED';

  const auditLog: PayoutAuditEntry[] = Array.isArray(obj.auditLog)
    ? obj.auditLog
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
        .slice(0, 30)
        .map((e, idx) => {
          const actRaw = String(e.action || 'UPDATED').toUpperCase();
          const action: PayoutAuditEntry['action'] =
            actRaw === 'SUBMITTED' ||
            actRaw === 'VERIFIED' ||
            actRaw === 'REJECTED' ||
            actRaw === 'UNLOCKED'
              ? (actRaw as PayoutAuditEntry['action'])
              : 'UPDATED';
          const roleRaw = String(e.actorRole || 'TEACHER').toUpperCase();
          const actorRole: PayoutAuditEntry['actorRole'] =
            roleRaw === 'SUPER_ADMIN' || roleRaw === 'ADMIN'
              ? (roleRaw as PayoutAuditEntry['actorRole'])
              : 'TEACHER';
          return {
            id: String(e.id ?? `aud_${idx}`),
            action,
            actorRole,
            actorName: String(e.actorName ?? 'User').slice(0, 80),
            timestamp: String(e.timestamp ?? new Date().toISOString()),
            summary: String(e.summary ?? '').slice(0, 220),
            maskedAccount: e.maskedAccount ? String(e.maskedAccount).slice(0, 24) : undefined,
            upiId: e.upiId ? String(e.upiId).slice(0, 120) : undefined,
          };
        })
    : [];

  return {
    accountHolderName: String(obj.accountHolderName ?? '').trim().slice(0, 100),
    bankName: String(obj.bankName ?? '').trim().slice(0, 100),
    branchName: obj.branchName ? String(obj.branchName).trim().slice(0, 100) : undefined,
    accountNumber,
    accountType,
    ifscCode: sanitizeIfsc(String(obj.ifscCode ?? '')),
    upiId: upiId || undefined,
    upiQrUrl,
    passbookProofUrl,
    preferredMode,
    verificationStatus,
    isLocked: Boolean(obj.isLocked),
    submittedAt: typeof obj.submittedAt === 'string' ? obj.submittedAt : undefined,
    verifiedAt: typeof obj.verifiedAt === 'string' ? obj.verifiedAt : undefined,
    verifiedBy: typeof obj.verifiedBy === 'string' ? obj.verifiedBy.slice(0, 80) : undefined,
    rejectionReason:
      typeof obj.rejectionReason === 'string' ? obj.rejectionReason.slice(0, 240) : undefined,
    lastChangedAt: typeof obj.lastChangedAt === 'string' ? obj.lastChangedAt : undefined,
    selfDeclared: Boolean(obj.selfDeclared),
    pennyDropConfirmed: Boolean(obj.pennyDropConfirmed),
    pennyDropUtr:
      typeof obj.pennyDropUtr === 'string' && obj.pennyDropUtr.trim()
        ? obj.pennyDropUtr.trim().slice(0, 64)
        : undefined,
    pennyDropConfirmedAt:
      typeof obj.pennyDropConfirmedAt === 'string' ? obj.pennyDropConfirmedAt : undefined,
    auditLog,
  };
}

/**
 * Helper label metadata for payout verification status badges.
 */
export function getPayoutStatusMeta(status?: PayoutVerificationStatus): {
  labelHi: string;
  labelEn: string;
  badgeClass: string;
} {
  switch (status) {
    case 'VERIFIED':
      return {
        labelHi: 'सत्यापित एवं लॉक (Verified)',
        labelEn: 'Verified & Locked',
        badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      };
    case 'PENDING_VERIFICATION':
      return {
        labelHi: 'Admin सत्यापन लंबित (Pending)',
        labelEn: 'Pending Admin Verification',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      };
    case 'REJECTED':
      return {
        labelHi: 'अस्वीकृत — सुधार करें (Rejected)',
        labelEn: 'Rejected — Fix Details',
        badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
      };
    default:
      return {
        labelHi: 'अभी जोड़ा नहीं गया (Not Added)',
        labelEn: 'Not Submitted',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-300',
      };
  }
}

/**
 * Build a concise destination summary for storing on SalaryRecord.
 */
export function buildPayoutTargetSummary(
  payout: TeacherPayoutDetails | undefined,
  mode: string
): string {
  if (!payout) return '';
  if (mode === 'UPI' && payout.upiId) {
    return `UPI: ${maskUpiId(payout.upiId)}`;
  }
  if (mode === 'BANK_TRANSFER' && payout.accountNumber) {
    return `${payout.bankName ? `${payout.bankName} ` : ''}A/C ${maskAccountNumber(payout.accountNumber)} (${payout.ifscCode})`;
  }
  if (payout.accountNumber) {
    return `A/C ${maskAccountNumber(payout.accountNumber)}`;
  }
  if (payout.upiId) {
    return `UPI: ${maskUpiId(payout.upiId)}`;
  }
  return '';
}
