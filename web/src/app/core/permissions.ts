import { Permission, RoleId, Section, StaffUser, Student } from './models';

/**
 * Role table. This mirrors server/internal/authz/roles.go.
 * In the real system these checks run on the server and again in PostgreSQL Row-Level Security;
 * the browser only uses them to decide what to show.
 */
export interface RoleDef {
  label: string;
  scope: 'all' | 'class' | 'house' | 'none';
  sections: Section[];
  permissions: Permission[];
}

const ALL: Section[] = [
  'bio', 'guardians', 'history', 'results', 'exams', 'discipline', 'medical', 'documents', 'discussion',
];

export const ROLES: Record<RoleId, RoleDef> = {
  principal: {
    label: 'Principal',
    scope: 'all',
    sections: ALL,
    permissions: ['discipline.log', 'discipline.review', 'discipline.approve_major', 'results.approve', 'audit.view', 'staff.view'],
  },
  vp_academics: {
    label: 'VP Academics',
    scope: 'all',
    sections: ['bio', 'guardians', 'history', 'results', 'exams', 'documents', 'discussion'],
    permissions: ['results.approve', 'staff.view'],
  },
  vp_admin: {
    label: 'VP Administration',
    scope: 'all',
    sections: ['bio', 'guardians', 'history', 'documents', 'discussion'],
    permissions: ['documents.upload', 'staff.view', 'staff.manage'],
  },
  vp_special: {
    label: 'VP Special Duties',
    scope: 'all',
    sections: ['bio', 'guardians', 'history', 'discipline', 'medical', 'documents', 'discussion'],
    permissions: ['discipline.log', 'discipline.review', 'staff.view'],
  },
  exams_officer: {
    label: 'Examinations Officer',
    scope: 'all',
    sections: ['bio', 'history', 'results', 'exams', 'documents'],
    permissions: ['staff.view'],
  },
  hod: {
    label: 'Head of Department',
    scope: 'all',
    sections: ['bio', 'history', 'results', 'exams'],
    permissions: ['results.approve', 'staff.view'],
  },
  counsellor: {
    label: 'Guidance Counsellor',
    scope: 'all',
    sections: ['bio', 'guardians', 'history', 'results', 'discipline', 'counselling', 'discussion'],
    permissions: ['counselling.write', 'staff.view'],
  },
  form_teacher: {
    label: 'Form Teacher',
    scope: 'class',
    sections: ALL,
    permissions: ['discipline.log', 'results.enter', 'staff.view'],
  },
  housemaster: {
    label: 'Housemaster',
    scope: 'house',
    sections: ['bio', 'guardians', 'history', 'discipline', 'medical', 'discussion'],
    permissions: ['discipline.log', 'staff.view'],
  },
  subject_teacher: {
    label: 'Subject Teacher',
    scope: 'class',
    sections: ['bio', 'history', 'results', 'discussion'],
    permissions: ['discipline.log', 'results.enter', 'staff.view'],
  },
  nurse: {
    label: 'College Nurse',
    scope: 'all',
    sections: ['bio', 'guardians', 'medical'],
    permissions: ['medical.write', 'staff.view'],
  },
  records_clerk: {
    label: 'Records Clerk',
    scope: 'all',
    sections: ['bio', 'history', 'documents'],
    permissions: ['documents.upload'],
  },
  ict_admin: {
    label: 'ICT Administrator',
    scope: 'none',
    sections: [],
    permissions: ['staff.view', 'staff.manage'],
  },
};

export const SENSITIVE: Section[] = ['discipline', 'medical', 'counselling'];

export function can(user: StaffUser | null, p: Permission): boolean {
  return !!user && ROLES[user.roleId].permissions.includes(p);
}

export function canSeeStudent(user: StaffUser, s: Student): boolean {
  const role = ROLES[user.roleId];
  switch (role.scope) {
    case 'all':
      return true;
    case 'class':
      return !!s.classId && (user.classIds ?? []).includes(s.classId);
    case 'house':
      return s.house === user.house && s.status === 'active';
    default:
      return false;
  }
}

export function sectionsFor(user: StaffUser): Section[] {
  return ROLES[user.roleId].sections;
}
