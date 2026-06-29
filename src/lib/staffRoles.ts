/** Mirrors Atlas-API staff role constants for client-side display. */
export function resolveStaffDisplayRole(staffRole: string): string {
  const normalized = staffRole.trim().toLowerCase();
  if (normalized === 'studies' || normalized === 'dos') return 'DOS';
  if (normalized === 'discipline' || normalized === 'dm') return 'DM';
  if (normalized === 'finance' || normalized === 'bursar') return 'BURSAR';
  return staffRole.toUpperCase();
}

export function getContactGroupKey(contact: {
  role?: string;
  displayRole?: string;
  staff?: { staffRole?: string } | null;
}): string {
  if (contact.displayRole) return contact.displayRole;
  if (contact.role === 'STAFF' && contact.staff?.staffRole) {
    return resolveStaffDisplayRole(contact.staff.staffRole);
  }
  return contact.role || 'OTHER';
}
