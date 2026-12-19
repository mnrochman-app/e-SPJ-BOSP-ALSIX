/**
 * Payload-First Security TDD specification for e-SPJ BOSP ALSIX firestore.rules.
 * Documents the 12 adversarial payloads verified against DRAFT_firestore.rules.
 */
export const DIRTY_DOZEN_PAYLOADS = [
  { id: 1, name: 'unauthenticated-read', path: 'schools/smpia6-bekasi/transactions/tx-1', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'unverified-admin-email-spoof', auth: { email: 'mnrochman@gmail.com', email_verified: false }, path: 'schools/smpia6-bekasi', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'self-assigned-admin-role', path: 'members/u2', op: 'create', payload: { uid: 'u2', email: 'x@gmail.com', displayName: 'X', role: 'admin' }, expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'role-escalation-update', path: 'members/u2', op: 'update', payload: { role: 'admin' }, expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'pii-cross-user-read', path: 'members/u1', op: 'get', asUid: 'u2', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'pending-user-workspace-read', asRole: 'pending', path: 'schools/smpia6-bekasi', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'shadow-field-injection', path: 'schools/smpia6-bekasi/transactions/tx-2', op: 'create', payload: { isAdminVerified: true }, expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'id-poisoning', path: `schools/smpia6-bekasi/transactions/${'a'.repeat(160)}`, op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'spoofed-createdAt-timestamp', path: 'schools/smpia6-bekasi/transactions/tx-3', op: 'create', payload: { createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'immutable-createdBy-tamper', path: 'schools/smpia6-bekasi/transactions/tx-1', op: 'update', payload: { createdBy: 'attacker' }, expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'bendahara-alter-approved-locked-spj', asRole: 'bendahara', path: 'schools/smpia6-bekasi/transactions/tx-locked', op: 'update', payload: { status: 'draft' }, expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'unscoped-list-transactions', asRole: 'pending', path: 'schools/smpia6-bekasi/transactions', op: 'list', expected: 'PERMISSION_DENIED' },
] as const;
