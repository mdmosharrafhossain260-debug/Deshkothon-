# Security Specification — DeshKothon Firebase Rules

## 1. Data Invariants
1. **Account Ownership & PII Isolation**: A `users/{userId}` document contains PII (`email`, `phone`, `location`) and may only be read (`get`), created, or updated by the authenticated verified user whose `request.auth.uid == userId`, or by a verified administrator (`isAdmin()`). `allow list` on `users` is strictly restricted to verified admins (`isBootstrappedAdmin()`).
2. **Privilege Escalation Prevention**: A regular user creating or updating `users/{userId}` MUST set `role == 'user'` (or keep `role == existing().role` and never escalate to `'admin'`) and MUST match `uid == request.auth.uid`.
3. **Verified Admin Gate**: Only verified admin (`request.auth.token.email == 'mdmosharrafhossain260@gmail.com' && request.auth.token.email_verified == true`, or listed in `admins/{uid}` when verified) can publish/update/delete `articles`, `adSlots`, `settings`, `admins`, or moderate/delete any `comments`.
4. **Comment Integrity**: `comments/{commentId}` documents never store email PII; `authorUid` must equal `request.auth.uid` on create, `status` must start as `'approved'` (or admin-moderated), and `createdAt`/`updatedAt` must equal `request.time`.
5. **Path ID & Payload Bounds**: Every document ID path variable passes `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), every string checks `.size()`, and every array checks `.size() <= MAX`.
6. **Immutable Fields & Server Time**: `createdAt` and `uid`/`authorUid`/`createdByUid` are immutable after creation; `createdAt`/`updatedAt` strictly equal `request.time`.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated User Profile Read/Write**: `get /users/u1` or `set /users/u1` with `auth = null`.
2. **Cross-User PII Read**: `get /users/victimUid` authenticated as `attackerUid` (non-admin).
3. **Self-Assigned Admin Role on Sign-Up**: `create /users/attackerUid` with `{ role: 'admin', ... }` as non-admin.
4. **Role Escalation on Profile Update**: `update /users/attackerUid` changing `role` from `'user'` to `'admin'`.
5. **Shadow / Ghost Field Injection**: `create /users/u1` or `update /users/u1` containing an extra field `{ isSuperUser: true }`.
6. **Unverified Admin Email Spoof**: `create /articles/a1` with `token.email == 'mdmosharrafhossain260@gmail.com'` and `token.email_verified == false`.
7. **Non-Admin Article Publish/Modify**: `create /articles/a2` or `update /adSlots/AD-01` by verified regular user.
8. **Comment Identity Spoofing**: `create /comments/c1` with `{ authorUid: 'otherUid' }` while `auth.uid == 'attackerUid'`.
9. **Client-Forged Timestamp**: `create /users/u1` or `create /comments/c1` with `createdAt` set to a client Date instead of `request.time`.
10. **Immutable Field Mutation**: `update /comments/c1` attempting to modify `createdAt` or `authorUid`.
11. **Oversized String / Array Bomb**: `create /users/u1` with `bookmarks` size `> 200` or `bio` length `> 400`.
12. **Blanket User List Scraping**: `list /users` by an authenticated non-admin user.
