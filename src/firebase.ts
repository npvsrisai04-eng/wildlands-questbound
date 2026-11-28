import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { PersistedPlayerState, SavedRealmEntry } from './types/voxel';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_DOMAIN = firebaseConfig.authDomain;
export const FIREBASE_DB_ID = firebaseConfig.firestoreDatabaseId;

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate connection to Firestore on startup
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function mapAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing login.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in request was cancelled.';
    case 'auth/popup-blocked':
      return 'Browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Google sign-in. Check your connection and retry.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication settings.';
    default:
      return error instanceof Error
        ? error.message
        : 'Unable to sign in with Google right now. Please try again.';
  }
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutExplorer(): Promise<void> {
  await signOut(auth);
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

function clampDeltasMap(deltas: Record<string, number>, maxEntries = 480): Record<string, number> {
  const entries = Object.entries(deltas);
  if (entries.length <= maxEntries) return { ...deltas };
  // Keep the most recent maxEntries modifications
  const sliced = entries.slice(entries.length - maxEntries);
  const clamped: Record<string, number> = {};
  for (const [k, v] of sliced) {
    clamped[k] = v;
  }
  return clamped;
}

function sanitizeDisplayName(name: string | null | undefined): string {
  const clean = (name || 'Realm Explorer').trim().slice(0, 80);
  return clean.length > 0 ? clean : 'Realm Explorer';
}

function sanitizePhotoURL(url: string | null | undefined): string {
  return (url || '').trim().slice(0, 500);
}

export async function loadCloudUserProfile(uid: string): Promise<PersistedPlayerState | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      level: typeof data.level === 'number' ? data.level : 1,
      xp: typeof data.xp === 'number' ? data.xp : 0,
      coins: typeof data.coins === 'number' ? data.coins : 75,
      skillPoints: typeof data.skillPoints === 'number' ? data.skillPoints : 1,
      activeCharacterId: data.activeCharacterId || 'aiden',
      unlockedCharacters: Array.isArray(data.unlockedCharacters)
        ? data.unlockedCharacters
        : ['aiden'],
      unlockedSkills: Array.isArray(data.unlockedSkills) ? data.unlockedSkills : [],
      discoveredLocations: Array.isArray(data.discoveredLocations)
        ? data.discoveredLocations
        : ['village'],
      ownedGear: Array.isArray(data.ownedGear) ? data.ownedGear : ['oak-staff'],
      equippedGearId: typeof data.equippedGearId === 'string' ? data.equippedGearId : 'oak-staff',
      inventory: data.inventory || {},
      missionStates: data.missionStates || {},
      stats: data.stats || {
        blocksMined: 0,
        blocksPlaced: 0,
        craftedCount: 0,
        schematicsDeployed: 0,
        tradesCompleted: 0,
        npcsTalked: 0,
      },
      activeSeed: typeof data.activeSeed === 'number' ? data.activeSeed : 84920481,
      worldDeltas: data.worldDeltas && typeof data.worldDeltas === 'object' ? data.worldDeltas : {},
    } as PersistedPlayerState;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudUserProfile(
  user: User,
  state: PersistedPlayerState,
  existsAlready: boolean
): Promise<void> {
  const path = `users/${user.uid}`;
  const boundedDeltas = clampDeltasMap(state.worldDeltas, 480);

  const mutableFields = {
    displayName: sanitizeDisplayName(user.displayName),
    photoURL: sanitizePhotoURL(user.photoURL),
    level: Math.max(1, Math.min(100, Math.round(state.level))),
    xp: Math.max(0, Math.min(10000000, Math.round(state.xp))),
    coins: Math.max(0, Math.min(10000000, Math.round(state.coins))),
    skillPoints: Math.max(0, Math.min(100, Math.round(state.skillPoints))),
    activeCharacterId: String(state.activeCharacterId).slice(0, 40),
    unlockedCharacters: state.unlockedCharacters.slice(0, 10),
    unlockedSkills: state.unlockedSkills.slice(0, 20),
    discoveredLocations: state.discoveredLocations.slice(0, 20),
    ownedGear: state.ownedGear.slice(0, 20),
    equippedGearId: String(state.equippedGearId || '').slice(0, 40),
    inventory: state.inventory,
    missionStates: state.missionStates,
    stats: state.stats,
    activeSeed: Math.max(0, Math.min(999999999, Math.round(state.activeSeed))),
    worldDeltas: boundedDeltas,
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'users', user.uid);
    if (existsAlready) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        uid: user.uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsAlready ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function listCloudWorldSaves(uid: string): Promise<SavedRealmEntry[]> {
  const path = `users/${uid}/worldSaves`;
  try {
    const q = query(collection(db, 'users', uid, 'worldSaves'), where('ownerId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || 'Saved Realm'),
        seed: Number(data.seed || 84920481),
        savedAt:
          data.updatedAt && typeof data.updatedAt.toDate === 'function'
            ? data.updatedAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : 'Cloud',
        blockCount: Number(data.blockCount || 0),
        biome: String(data.biome || 'Meadowbrook Village'),
        deltas: data.deltas || {},
        source: 'cloud',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudWorldSave(
  uid: string,
  saveId: string,
  payload: {
    name: string;
    seed: number;
    biome: string;
    blockCount: number;
    deltas: Record<string, number>;
  }
): Promise<void> {
  const cleanId = saveId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `save_${Date.now()}`;
  const path = `users/${uid}/worldSaves/${cleanId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'worldSaves', cleanId), {
      ownerId: uid,
      name: payload.name.trim().slice(0, 60) || 'Saved Realm',
      seed: Math.max(0, Math.min(999999999, Math.round(payload.seed))),
      biome: payload.biome.trim().slice(0, 60) || 'Meadowbrook Village',
      blockCount: Math.max(0, Math.min(500000, Math.round(payload.blockCount))),
      deltas: clampDeltasMap(payload.deltas, 480),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudWorldSave(uid: string, saveId: string): Promise<void> {
  const path = `users/${uid}/worldSaves/${saveId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'worldSaves', saveId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
