import { Student } from '../types/erp';

type StudentIdentityFields = Pick<
  Student,
  | 'firstName'
  | 'lastName'
  | 'fatherName'
  | 'motherName'
  | 'address'
  | 'villageCategory'
  | 'className'
  | 'section'
  | 'rollNo'
  | 'admissionNo'
  | 'guardianPhone'
>;

export function getStudentFullName(
  s: Pick<Student, 'firstName' | 'lastName'>
): string {
  return `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Student';
}

/**
 * Returns a clean, non-duplicated Address / Village label for disambiguating same-name students.
 */
export function getStudentAddressLabel(
  s: Pick<Student, 'address' | 'villageCategory'>
): string {
  const addr = (s.address || '').trim();
  const village = (s.villageCategory || '').trim();
  if (addr && village) {
    if (addr.toLowerCase().includes(village.toLowerCase())) {
      return addr;
    }
    if (village.toLowerCase().includes(addr.toLowerCase())) {
      return village;
    }
    return `${village} — ${addr}`;
  }
  return addr || village || '';
}

/**
 * Compact sub-label string (Father's Name + Address/Village) for table cells and compact lists.
 */
export function getStudentFatherAddressText(
  s: Pick<Student, 'fatherName' | 'address' | 'villageCategory'>
): { fatherName: string; address: string } {
  return {
    fatherName: (s.fatherName || '').trim(),
    address: getStudentAddressLabel(s),
  };
}

/**
 * Formats a clear, unambiguous `<option>` label for student `<select>` dropdowns everywhere in the ERP.
 * Always shows: Full Name + Father's Name + Address/Village + Class/Section + Roll/Adm No.
 */
export function formatStudentOptionLabel(
  s: Partial<StudentIdentityFields>,
  options?: {
    includeClass?: boolean;
    includeRoll?: boolean;
    includeAdm?: boolean;
    includePhone?: boolean;
    extraSuffix?: string;
    villageFallback?: string;
  }
): string {
  const name = `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Student';
  const father = (s.fatherName || '').trim();
  const address =
    getStudentAddressLabel({
      address: s.address || '',
      villageCategory: s.villageCategory || options?.villageFallback || '',
    }) || '';

  const parts: string[] = [name];
  if (father) parts.push(`पिता: ${father}`);
  if (address) parts.push(`पता: ${address}`);

  const metaParts: string[] = [];
  if (options?.includeClass !== false && s.className) {
    metaParts.push(s.section ? `${s.className}-${s.section}` : s.className);
  }
  if (options?.includeRoll && s.rollNo) {
    metaParts.push(`Roll: ${s.rollNo}`);
  }
  if (options?.includeAdm !== false && s.admissionNo) {
    metaParts.push(`Adm: ${s.admissionNo}`);
  }
  if (options?.includePhone && s.guardianPhone) {
    metaParts.push(`📞 ${s.guardianPhone}`);
  }

  let label = parts.join(' | ');
  if (metaParts.length > 0) {
    label += ` (${metaParts.join(' · ')})`;
  }
  if (options?.extraSuffix) {
    label += ` ${options.extraSuffix}`;
  }
  return label;
}
