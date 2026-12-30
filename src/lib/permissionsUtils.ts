import { ActiveTab, UserRole } from '../types/erp';

export const ALL_ACTIVE_TABS: ActiveTab[] = [
  'dashboard',
  'smart_hub',
  'website',
  'promotion',
  'students',
  'attendance',
  'finance',
  'accounts',
  'exams',
  'faculty',
  'academics',
  'operations',
  'documents',
  'udise_plus',
  'mp_registers',
  'reports',
  'schools',
  'settings',
  'admin',
];

const VALID_TAB_SET = new Set<string>(ALL_ACTIVE_TABS);

const FALLBACK_ROLE_MODULES: Record<Exclude<UserRole, 'SUPER_ADMIN' | 'STUDENT'>, ActiveTab[]> = {
  ADMIN: [
    'dashboard',
    'students',
    'attendance',
    'finance',
    'accounts',
    'exams',
    'faculty',
    'academics',
    'operations',
    'documents',
    'udise_plus',
    'mp_registers',
    'reports',
    'website',
    'promotion',
    'smart_hub',
    'settings',
  ],
  TEACHER: ['dashboard', 'attendance', 'exams', 'academics', 'operations'],
  ACCOUNTANT: ['dashboard', 'finance', 'accounts', 'reports'],
  CLERK: ['dashboard', 'students', 'attendance', 'documents', 'udise_plus', 'mp_registers'],
};

/**
 * Single source of truth for which top-level ERP modules a user role can access.
 * - SUPER_ADMIN always receives full access to every module.
 * - All other roles (ADMIN, TEACHER, ACCOUNTANT, CLERK) strictly obey Admin Center's
 *   `accessControl.permissions[userRole]` matrix — NEVER silently adding website/smart_hub/promotion/admin.
 */
export function getAllowedTabsForRole(
  userRole: UserRole,
  permissions?: Record<string, string[]>
): ActiveTab[] {
  if (userRole === 'SUPER_ADMIN') {
    return [...ALL_ACTIVE_TABS];
  }
  if (userRole === 'STUDENT') {
    return ['dashboard'];
  }

  const configured = permissions?.[userRole];

  // If Admin Center has explicitly configured an array for this role, strictly obey it!
  if (Array.isArray(configured)) {
    const valid = configured.filter((item): item is ActiveTab => {
      if (!VALID_TAB_SET.has(item)) return false;
      // Multi-school SaaS registry is strictly Super Admin only
      if (item === 'schools') return false;
      // Admin Center is strictly Super Admin only unless explicitly granted to ADMIN role
      if (item === 'admin' && userRole !== 'ADMIN') return false;
      return true;
    });

    const unique = Array.from(new Set(valid));
    // Always keep 'dashboard' as safe landing home so non-admin users never hit a blank screen
    if (!unique.includes('dashboard')) {
      unique.unshift('dashboard');
    }
    return unique;
  }

  // Only used if permissions[userRole] was never configured yet
  return [...(FALLBACK_ROLE_MODULES[userRole] || ['dashboard'])];
}

/**
 * Single source of truth for sub-menu / inner sub-tab visibility.
 * Respects `!sub:<moduleId>:<subTabId>` exclusion tokens configured in Admin Center.
 */
export function isSubTabAllowedForRole(
  userRole: UserRole,
  permissions: Record<string, string[]> | undefined,
  moduleId: ActiveTab,
  subTabId: string
): boolean {
  if (userRole === 'SUPER_ADMIN') return true;
  const rolePerms = permissions?.[userRole];
  if (!Array.isArray(rolePerms)) return true;
  return !rolePerms.includes(`!sub:${moduleId}:${subTabId}`);
}
