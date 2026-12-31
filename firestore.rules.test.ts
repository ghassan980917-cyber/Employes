/**
 * Security Rules Specification Verification Tests (Dirty Dozen)
 * Verifies the invariants documented in /security_spec.md against /firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on /employees',
    collection: '/employees/emp_1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'isVerified() rejects null request.auth.',
  },
  {
    id: 2,
    name: 'Unverified email spoof as admin',
    collection: '/employees/emp_other',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'isAdmin() requires request.auth.token.email_verified == true.',
  },
  {
    id: 3,
    name: 'Cross-user PII read',
    collection: '/employees/emp_userA',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'isOwner(existing().ownerId) || isAdmin() denies unrelated users.',
  },
  {
    id: 4,
    name: 'Blanket list query without ownerId filter',
    collection: '/employees',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow list explicitly evaluates resource.data.ownerId == request.auth.uid || isAdmin().',
  },
  {
    id: 5,
    name: 'Identity spoofing on create',
    collection: '/employees/emp_spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow create requires incoming().ownerId == request.auth.uid.',
  },
  {
    id: 6,
    name: 'Shadow field injection on employee write',
    collection: '/employees/emp_shadow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidEmployee() enforces strict data.keys().hasOnly([...]).',
  },
  {
    id: 7,
    name: 'ID poisoning (>128 chars or illegal chars)',
    collection: '/employees/bad id!@#',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId(employeeId) restricts to ^[a-zA-Z0-9_\\-]+$ and <= 128 chars.',
  },
  {
    id: 8,
    name: 'Invalid civilId format (non-numeric)',
    collection: '/employees/emp_bad_cid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidEmployee() validates civilId matches ^[0-9]+$ and length 8..20.',
  },
  {
    id: 9,
    name: 'Orphaned leave record referencing missing employee',
    collection: '/leaves/lv_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow create enforces exists(/databases/$(database)/documents/employees/$(incoming().employeeId)).',
  },
  {
    id: 10,
    name: 'Client-forged timestamp',
    collection: '/employees/emp_time',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow create requires createdAt == request.time && updatedAt == request.time.',
  },
  {
    id: 11,
    name: 'Value poisoning on update (wrong type for shiftAllowance)',
    collection: '/employees/emp_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidEmployee(incoming()) wraps allow update and enforces shiftAllowance is bool.',
  },
  {
    id: 12,
    name: 'Self-assigned admin escalation',
    collection: '/admins/attacker_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: '/admins/{adminId} forbids all client writes (allow create, update, delete: if false).',
  },
];
