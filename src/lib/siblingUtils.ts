import { Student } from '../types/erp';

const INVALID_FAMILY_IDS = new Set([
  '0',
  '-1',
  '-',
  'na',
  'n/a',
  'none',
  'null',
  'undefined',
  'no',
]);

/**
 * Extracts a strict valid 10-digit Indian mobile number (6-9 start, not all identical digits).
 * Returns '' if invalid so unrelated students with blank/dummy numbers are never linked.
 */
export function extractValid10DigitMobile(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '').slice(-10);
  if (digits.length !== 10) return '';
  if (!/^[6-9]\d{9}$/.test(digits)) return '';
  if (/^(\d)\1{9}$/.test(digits)) return '';
  return digits;
}

/**
 * Normalizes a manual Sibling Family Group ID (case-insensitive uppercase).
 * Returns '' if empty or placeholder.
 */
export function normalizeValidFamilyId(raw?: string): string {
  const val = (raw || '').trim();
  if (val.length < 2) return '';
  if (INVALID_FAMILY_IDS.has(val.toLowerCase())) return '';
  return val.toUpperCase();
}

/**
 * Returns ALL siblings transitively linked to `baseStudent` via:
 *  1) Exact Manual Sibling Family Group ID (`familyId`), OR
 *  2) Exact valid 10-digit Registered Guardian Mobile Number (`guardianPhone`).
 * NEVER links by Father/Mother name or Village so unrelated families stay strictly isolated.
 * Always returns a deterministic, stable sort order so switching between siblings never reorders buttons.
 */
export function getLinkedSiblingsForStudent(
  baseStudent: Student | null | undefined,
  allStudents: Student[]
): Student[] {
  if (!baseStudent) return [];

  const activePool = allStudents.filter(
    (s) => s.id === baseStudent.id || (s.status !== 'TC_ISSUED' && s.status !== 'INACTIVE')
  );

  const visitedIds = new Set<string>([baseStudent.id]);
  const visitedPhones = new Set<string>();
  const visitedFamilyIds = new Set<string>();

  const queue: Student[] = [baseStudent];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curPhone = extractValid10DigitMobile(cur.guardianPhone);
    const curFam = normalizeValidFamilyId(cur.familyId);

    const newPhone = curPhone && !visitedPhones.has(curPhone) ? curPhone : '';
    const newFam = curFam && !visitedFamilyIds.has(curFam) ? curFam : '';

    if (newPhone) visitedPhones.add(newPhone);
    if (newFam) visitedFamilyIds.add(newFam);

    if (!newPhone && !newFam) continue;

    for (const candidate of activePool) {
      if (visitedIds.has(candidate.id)) continue;
      const candPhone = extractValid10DigitMobile(candidate.guardianPhone);
      const candFam = normalizeValidFamilyId(candidate.familyId);

      const matchesPhone = Boolean(newPhone && candPhone && candPhone === newPhone);
      const matchesFam = Boolean(newFam && candFam && candFam === newFam);

      if (matchesPhone || matchesFam) {
        visitedIds.add(candidate.id);
        queue.push(candidate);
      }
    }
  }

  const result = activePool.filter((s) => visitedIds.has(s.id));
  if (result.length === 0) return [baseStudent];

  // Deterministic order: admissionNo ascending, then full name, then id
  return result.sort((a, b) => {
    const admCmp = (a.admissionNo || '').localeCompare(b.admissionNo || '', undefined, {
      numeric: true,
    });
    if (admCmp !== 0) return admCmp;
    const nameCmp = `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
    if (nameCmp !== 0) return nameCmp;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Returns the primary registered 10-digit mobile number for a sibling group
 * (preferring the base student's mobile if valid, else first sibling's valid mobile).
 */
export function getPrimarySiblingMobile(
  baseStudent: Student | null | undefined,
  siblings: Student[]
): string {
  const baseMob = extractValid10DigitMobile(baseStudent?.guardianPhone);
  if (baseMob) return baseMob;
  for (const s of siblings) {
    const mob = extractValid10DigitMobile(s.guardianPhone);
    if (mob) return mob;
  }
  return '';
}
