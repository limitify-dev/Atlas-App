import { ACADEMICS_STAFF_ROLES } from './staffRoles';

/**
 * The mobile app is intentionally scoped to a subset of Atlas's roles —
 * everyone else (teachers, other staff sub-roles like finance/library/IT,
 * super-admin/Studio) is expected to use the web portal instead, which has
 * a full role-appropriate experience already. Kept as one source of truth
 * so login and session-restore enforce exactly the same rule.
 */
export function isRoleAllowedInApp(role?: string | null, staffRole?: string | null): boolean {
  const normalizedRole = (role || '').toUpperCase();

  if (normalizedRole === 'PARENT' || normalizedRole === 'ADMIN') return true;

  if (normalizedRole === 'STAFF') {
    return ACADEMICS_STAFF_ROLES.includes((staffRole || '').toLowerCase());
  }

  return false;
}

export const APP_UNSUPPORTED_ROLE_MESSAGE =
  "This account type isn't supported on the Atlas mobile app yet. Please use the Atlas web portal instead.";
