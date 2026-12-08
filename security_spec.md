# Security Specification — My Finance Manager

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every financial record lives under `/users/{userId}/{collection}/{docId}` where `{userId}` MUST strictly match `request.auth.uid` and `data.userId == request.auth.uid`. No user may read, list, create, update, or delete another user's records.
2. **Verified Identity**: All reads and writes require an authenticated Firebase user with `request.auth.token.email_verified == true`.
3. **Immutable Ownership & Creation Time**: `id`, `userId`, and `createdAt` are immutable after document creation. `createdAt` on create and `updatedAt` on create/update MUST equal `request.time`.
4. **No Shadow Fields**: Every collection strictly enforces `hasAll(required)` and `hasOnly(allowed)` on create, and `affectedKeys().hasOnly(mutableFields)` on update, wrapped by `isValid[Entity](incoming())`.
5. **Path & Payload Hardening**: All single-document path IDs are validated with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), all strings enforce explicit `.size()` ceilings matching `firebase-blueprint.json`, and arrays (`prepayments`, `reconciliations`) are bounded (`<= 100` entries).
6. **PII Isolation**: User profile documents containing email/phone live under `/users/{userId}/profiles/{profileId}` and are strictly owner-only (`isVerifiedOwner(userId)`).

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Read**: `GET /users/alice/transactions/tx_1` with `auth == null`.
2. **Cross-User Read (PII Leak)**: `GET /users/alice/profiles/profile_alice` signed in as `bob` (`email_verified: true`).
3. **Unverified Email Write**: `CREATE /users/alice/accounts/acc_1` with `auth.uid == 'alice'`, `email_verified: false`.
4. **Identity Spoofing on Create**: `CREATE /users/alice/transactions/tx_1` with `data.userId: 'bob'`.
5. **Shadow / Ghost Field Injection**: `CREATE /users/alice/budgets/bgt_1` including extra field `isAdmin: true`.
6. **ID Poisoning**: `CREATE /users/alice/accounts/bad..id$$$` with invalid characters or `> 128` chars.
7. **Timestamp Forgery on Create**: `CREATE /users/alice/goals/goal_1` with client-forged `createdAt != request.time`.
8. **Immutable Field Mutation**: `UPDATE /users/alice/transactions/tx_1` attempting to alter `userId` or `createdAt`.
9. **Value Poisoning (Type/Size Overflow)**: `UPDATE /users/alice/transactions/tx_1` setting `title` to a 5,000-char string or `amount` to `"hacked"`.
10. **Invalid Enum Injection**: `CREATE /users/alice/transactions/tx_2` with `type: 'cryptomining'`.
11. **Unbounded Array Exhaustion**: `CREATE /users/alice/loans/loan_1` with `prepayments` list exceeding 100 elements.
12. **Blanket List Query Scraping**: `LIST /users/alice/transactions` signed in as `bob`.
