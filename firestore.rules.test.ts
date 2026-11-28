/**
 * Security Rules Verification Specification for VoxelCraft Firestore Rules.
 * Verifies all 12 adversarial payloads from security_spec.md return PERMISSION_DENIED
 * when executed against the Firebase Emulator Suite (`@firebase/rules-unit-testing`).
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actorUid: string | null;
  emailVerified: boolean;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Profile Read',
    actorUid: null,
    emailVerified: false,
    operation: 'get',
    path: 'users/alice',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-User Profile Read',
    actorUid: 'bob',
    emailVerified: true,
    operation: 'get',
    path: 'users/alice',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Identity Spoofing on Create',
    actorUid: 'bob',
    emailVerified: true,
    operation: 'create',
    path: 'users/bob',
    payload: { uid: 'alice', displayName: 'Spoofer', level: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified Email Write',
    actorUid: 'charlie',
    emailVerified: false,
    operation: 'create',
    path: 'users/charlie',
    payload: { uid: 'charlie', displayName: 'Charlie', level: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow / Ghost Field Injection',
    actorUid: 'alice',
    emailVerified: true,
    operation: 'update',
    path: 'users/alice',
    payload: { isAdmin: true, role: 'superadmin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Immutable Field Tampering',
    actorUid: 'alice',
    emailVerified: true,
    operation: 'update',
    path: 'users/alice',
    payload: { uid: 'bob' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Forged Client Timestamp',
    actorUid: 'alice',
    emailVerified: true,
    operation: 'create',
    path: 'users/alice',
    payload: { uid: 'alice', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Path ID Poisoning',
    actorUid: 'alice',
    emailVerified: true,
    operation: 'create',
    path: 'users/alice/worldSaves/bad$id..!',
    payload: { ownerId: 'alice', name: 'Poison' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized String Resource Exhaustion',
    actorUid: 'alice',
    emailVerified: true,
    operation: 'update',
    path: 'users/alice',
    payload: { displayName: 'A'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphaned Subcollection Write',
    actorUid: 'newuser',
    emailVerified: true,
    operation: 'create',
    path: 'users/newuser/worldSaves/slot_1',
    payload: { ownerId: 'newuser', name: 'Orphan', seed: 12345 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning on Update',
    actorUid: 'alice',
    emailVerified: true,
    operation: 'update',
    path: 'users/alice',
    payload: { level: -50 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket Collection Listing',
    actorUid: 'bob',
    emailVerified: true,
    operation: 'list',
    path: 'users/alice/worldSaves',
    expected: 'PERMISSION_DENIED',
  },
];
