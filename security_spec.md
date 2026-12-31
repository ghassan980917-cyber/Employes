# Security Specification — نظام شؤون الموظفين (وزارة الإعلام - إدارة الخدمات العامة)

## 1. Data Invariants
1. **Verified Ownership Isolation (PII Protection)**: Every `employee` and `leave` document carries PII (`civilId`, `phone`, `fullName`) and must belong to a verified Google-authenticated user (`ownerId == request.auth.uid`) or a verified admin (`email_verified == true` matching bootstrapped admin email or `/admins/{uid}`). No blanket reads or unauthenticated access are allowed.
2. **Referential Integrity**: A `leave` document cannot be created unless its `employeeId` points to an existing `/employees/{employeeId}` document owned by the same `ownerId` (or an admin).
3. **Immutable Identity & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. **Strict Field Allowlists & Bounds**: No shadow fields (`hasOnly`). Every string field has explicit `size()` limits and regex guards for IDs, dates, phone numbers, and civil IDs.
5. **Terminal State Locking**: Once a leave record reaches `status == 'cancelled'`, non-admin users cannot reactivate or modify it.
6. **Admin Collection Protection**: Clients cannot self-assign admin privileges by writing to `/admins/{adminId}`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read on `/employees`**: Must fail (`PERMISSION_DENIED`).
2. **Unverified email spoof as admin** (`email: 'ghassan980917@gmail.com'`, `email_verified: false`): Must fail (`PERMISSION_DENIED`).
3. **Cross-user PII read** (`ownerId: 'user_A'`, requester `'user_B'`): Must fail (`PERMISSION_DENIED`).
4. **Blanket list query without `ownerId` filter**: Must fail (`PERMISSION_DENIED`).
5. **Identity spoofing on create** (`ownerId: 'victim_uid'` instead of `request.auth.uid`): Must fail (`PERMISSION_DENIED`).
6. **Shadow field injection** (extra field `isApprovedByMinister: true` on employee create/update): Must fail (`PERMISSION_DENIED`).
7. **ID poisoning** (employee doc ID longer than 128 chars or containing spaces/slashes): Must fail (`PERMISSION_DENIED`).
8. **Invalid civilId format** (letters or >20 chars in `civilId`): Must fail (`PERMISSION_DENIED`).
9. **Orphaned leave record** (`leave.employeeId` pointing to non-existent employee ID): Must fail (`PERMISSION_DENIED`).
10. **Client-forged timestamp** (`createdAt` or `updatedAt` set to past/future client timestamp instead of `serverTimestamp()`): Must fail (`PERMISSION_DENIED`).
11. **Value poisoning on update** (setting `shiftAllowance: 'yes'` string instead of boolean, or `fullName` > 120 chars): Must fail (`PERMISSION_DENIED`).
12. **Self-assigned admin escalation** (authenticated user writing `/admins/{uid}`): Must fail (`PERMISSION_DENIED`).
