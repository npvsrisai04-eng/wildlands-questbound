# VoxelCraft Firestore Security Specification

## 1. Data Invariants
1. **Strict Account Ownership**: `/users/{userId}` may only be read, created, updated, or deleted by the authenticated user whose `request.auth.uid == userId`. No user may read or list another user's profile or world saves.
2. **Verified Email Requirement**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Identity & Creation Time**: `uid` (on `UserProfile`), `ownerId` (on `WorldSave`), and `createdAt` can never change after creation.
4. **Master Gate on Subcollections**: `/users/{userId}/worldSaves/{saveId}` writes require the parent `/users/{userId}` document to exist and `ownerId == userId == request.auth.uid`.
5. **Bounded Payload & Anti-Poisoning**: Every string, array, map, and document ID is strictly bounded in size and validated by `isValidUserProfile` / `isValidWorldSave`.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on creation; `updatedAt` must equal `request.time` on creation and update.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Profile Read**: Reading `/users/alice` with `auth == null` -> `PERMISSION_DENIED`.
2. **Cross-User Profile Read (PII/Progress Theft)**: User `bob` reading `/users/alice` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: User `bob` creating `/users/bob` with `uid: "alice"` -> `PERMISSION_DENIED`.
4. **Unverified Email Write**: User with `email_verified: false` attempting to create `/users/unverified` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Creating or updating `/users/alice` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Immutable Field Tampering**: Updating `/users/alice` to alter `createdAt` or `uid` -> `PERMISSION_DENIED`.
7. **Forged Client Timestamp**: Creating `/users/alice` with `updatedAt` set to a client-chosen past date instead of `request.time` -> `PERMISSION_DENIED`.
8. **Path ID Poisoning**: Creating `/users/alice/worldSaves/../../bad$id` with invalid characters or length > 128 -> `PERMISSION_DENIED`.
9. **Resource Exhaustion (Oversized String / Map)**: Updating `displayName` with 500 characters or `worldDeltas` with > 500 keys -> `PERMISSION_DENIED`.
10. **Orphaned Subcollection Write**: Creating `/users/alice/worldSaves/slot1` before `/users/alice` exists -> `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: Updating `level` to `"999"` (string) or `-5` (negative) -> `PERMISSION_DENIED`.
12. **Blanket Collection Listing**: Executing a list query on `/users` or `/users/alice/worldSaves` as `bob` -> `PERMISSION_DENIED`.
