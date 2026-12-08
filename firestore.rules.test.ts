/**
 * Security Rules Verification Spec (Dirty Dozen Assertions)
 * Run with Firebase Rules Emulator (@firebase/rules-unit-testing) when testing locally against the emulator.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: { uid: string; email_verified: boolean } | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated transaction read',
    actor: null,
    operation: 'get',
    path: '/users/alice/transactions/tx_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-user PII profile read',
    actor: { uid: 'bob', email_verified: true },
    operation: 'get',
    path: '/users/alice/profiles/profile_alice',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified email account write',
    actor: { uid: 'alice', email_verified: false },
    operation: 'create',
    path: '/users/alice/accounts/acc_1',
    payload: { id: 'acc_1', userId: 'alice', name: 'Cash', accountType: 'Cash', openingBalance: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity spoofing via mismatched userId',
    actor: { uid: 'alice', email_verified: true },
    operation: 'create',
    path: '/users/alice/accounts/acc_2',
    payload: { id: 'acc_2', userId: 'bob', name: 'Cash', accountType: 'Cash', openingBalance: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field injection (isAdmin)',
    actor: { uid: 'alice', email_verified: true },
    operation: 'create',
    path: '/users/alice/budgets/bgt_1',
    payload: {
      id: 'bgt_1',
      userId: 'alice',
      categoryId: 'exp_1',
      categoryName: 'Groceries',
      monthlyLimit: 10000,
      alertThresholdPercent: 80,
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID poisoning with invalid characters',
    actor: { uid: 'alice', email_verified: true },
    operation: 'create',
    path: '/users/alice/accounts/bad..id$$$',
    payload: { id: 'bad..id$$$', userId: 'alice', name: 'Cash', accountType: 'Cash', openingBalance: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-forged createdAt timestamp',
    actor: { uid: 'alice', email_verified: true },
    operation: 'create',
    path: '/users/alice/financialGoals/goal_1',
    payload: {
      id: 'goal_1',
      userId: 'alice',
      name: 'Emergency',
      category: 'Emergency Fund',
      targetAmount: 100000,
      currentSavedAmount: 0,
      targetDate: '2027-01-01',
      monthlyContribution: 5000,
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable userId mutation on update',
    actor: { uid: 'alice', email_verified: true },
    operation: 'update',
    path: '/users/alice/transactions/tx_1',
    payload: { userId: 'bob' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Value poisoning with oversized title string',
    actor: { uid: 'alice', email_verified: true },
    operation: 'update',
    path: '/users/alice/transactions/tx_1',
    payload: { title: 'A'.repeat(2000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Invalid transaction type enum',
    actor: { uid: 'alice', email_verified: true },
    operation: 'create',
    path: '/users/alice/transactions/tx_bad',
    payload: { id: 'tx_bad', userId: 'alice', type: 'invalid_type', amount: 100 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unbounded prepayments array exhaustion',
    actor: { uid: 'alice', email_verified: true },
    operation: 'create',
    path: '/users/alice/loans/loan_1',
    payload: { id: 'loan_1', userId: 'alice', prepayments: new Array(150).fill({}) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-user collection list query',
    actor: { uid: 'bob', email_verified: true },
    operation: 'list',
    path: '/users/alice/transactions',
    expected: 'PERMISSION_DENIED',
  },
];
