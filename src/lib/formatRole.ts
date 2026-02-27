export function getDisplayRole(participant: any) {
  if (!participant) return '';
  const { role, parent } = participant;

  if (role === 'PARENT' && parent) {
    const relationship = parent.relationship?.toUpperCase();
    const studentNames = parent.children
      ? parent.children
          .map((c: any) => [c.student?.firstName, c.student?.lastName].filter(Boolean).join(' '))
          .filter(Boolean)
      : [];
    const mainStudent = studentNames[0] || participant.name || 'Student';

    if (relationship === 'FATHER') {
      return `${mainStudent}'s Father`;
    } else if (relationship === 'MOTHER') {
      return `${mainStudent}'s Mother`;
    }
    return `${mainStudent}'s Parent`;
  }

  const roleMap: Record<string, string> = {
    DM: 'Discipline Master',
    DOS: 'Director of Studies',
    TEACHER: 'Teacher',
    ADMIN: 'Administrator',
    SUPER_ADMIN: 'Super Admin',
  };

  return roleMap[role] || role.toLowerCase().replace('_', ' ');
}
