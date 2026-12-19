import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AppDatabase, AppSettings, GtkMember, Transaction, Vendor } from '../types/spj';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const SCHOOL_ID = 'smpia6-bekasi';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'mnrochman@gmail.com';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

export type CloudRole = 'admin' | 'bendahara' | 'kepsek' | 'pending';

export interface CloudMemberProfile {
  uid: string;
  email: string;
  displayName: string;
  role: CloudRole;
}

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

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied means server responded cleanly and rules are active.
    return true;
  }
}

export function sanitizeDocId(rawId: string, fallbackPrefix = 'item'): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeTransactionPayload(tx: Transaction): Transaction {
  const clean = stripUndefined(tx);
  // Batasi jumlah foto & jaga ukuran dokumen tetap di bawah batas 1 MiB Firestore
  const photos = Array.isArray(clean.photos) ? clean.photos.slice(0, 6) : [];
  const compactTx: Transaction = {
    ...clean,
    photos: photos.filter((p) => (p?.dataUrl?.length || 0) <= 180_000),
    archive: {
      ...clean.archive,
      extraScans: Array.isArray(clean.archive?.extraScans)
        ? clean.archive.extraScans
            .slice(0, 4)
            .filter((s) => (s?.dataUrl?.length || 0) <= 120_000)
        : [],
    },
  };
  return compactTx;
}

function sanitizeSettingsPayload(settings: AppSettings): AppSettings {
  const clean = stripUndefined(settings);
  // Jangan kirim password lokal plaintext ke dokumen cloud bersama
  return {
    ...clean,
    accounts: clean.accounts.map((acc) => ({
      ...acc,
      password: '',
    })),
  };
}

export async function signInWithGooglePopup(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export async function ensureMemberProfile(user: User): Promise<CloudMemberProfile> {
  const path = `members/${user.uid}`;
  const ref = doc(db, 'members', user.uid);
  const email = (user.email || '').trim().toLowerCase();
  const displayName = (user.displayName || email.split('@')[0] || 'Pengguna').slice(0, 120);
  const isBootstrap = user.emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL;

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as {
        uid: string;
        email: string;
        displayName: string;
        role: CloudRole;
      };
      return {
        uid: data.uid,
        email: data.email,
        displayName: data.displayName || displayName,
        role: isBootstrap ? 'admin' : data.role,
      };
    }

    const role: CloudRole = isBootstrap ? 'admin' : 'pending';
    await setDoc(ref, {
      uid: user.uid,
      email,
      displayName,
      role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { uid: user.uid, email, displayName, role };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listCloudMembers(): Promise<CloudMemberProfile[]> {
  const path = 'members';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as CloudMemberProfile;
      return {
        uid: data.uid || d.id,
        email: data.email || '',
        displayName: data.displayName || data.email || d.id,
        role: data.role || 'pending',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateCloudMemberRole(
  targetUid: string,
  role: CloudRole,
  displayName: string
): Promise<void> {
  const safeUid = sanitizeDocId(targetUid, 'usr');
  const path = `members/${safeUid}`;
  try {
    await updateDoc(doc(db, 'members', safeUid), {
      role,
      displayName: displayName.slice(0, 120) || 'Pengguna',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pushFullDatabaseToCloud(
  localDb: AppDatabase,
  uid: string,
  workspaceExists: boolean
): Promise<void> {
  const schoolPath = `schools/${SCHOOL_ID}`;
  try {
    const schoolRef = doc(db, 'schools', SCHOOL_ID);
    const settingsPayload = sanitizeSettingsPayload(localDb.settings);

    if (workspaceExists) {
      await updateDoc(schoolRef, {
        settings: settingsPayload,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(schoolRef, {
        schoolCode: SCHOOL_ID,
        ownerId: uid,
        settings: settingsPayload,
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const operations: Array<{
      kind: 'tx' | 'vendor' | 'gtk';
      id: string;
      data: Record<string, unknown>;
    }> = [];

    for (const tx of localDb.transactions) {
      const id = sanitizeDocId(tx.id, 'tx');
      const payload = sanitizeTransactionPayload({ ...tx, id });
      operations.push({
        kind: 'tx',
        id,
        data: {
          schoolId: SCHOOL_ID,
          fiscalYear: tx.fiscalYear,
          status: tx.status,
          payload,
          createdBy: uid,
          updatedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const v of localDb.vendors) {
      const id = sanitizeDocId(v.id, 'vnd');
      operations.push({
        kind: 'vendor',
        id,
        data: {
          schoolId: SCHOOL_ID,
          payload: stripUndefined({ ...v, id }),
          createdBy: uid,
          updatedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const g of localDb.gtkMembers) {
      const id = sanitizeDocId(g.id, 'gtk');
      operations.push({
        kind: 'gtk',
        id,
        data: {
          schoolId: SCHOOL_ID,
          payload: stripUndefined({ ...g, id }),
          createdBy: uid,
          updatedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    const chunkSize = 100;
    for (let i = 0; i < operations.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = operations.slice(i, i + chunkSize);
      for (const op of chunk) {
        const sub =
          op.kind === 'tx' ? 'transactions' : op.kind === 'vendor' ? 'vendors' : 'gtkMembers';
        batch.set(doc(db, 'schools', SCHOOL_ID, sub, op.id), op.data, { merge: false });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, schoolPath);
  }
}

export async function saveSchoolSettingsToCloud(
  settings: AppSettings,
  uid: string
): Promise<void> {
  const path = `schools/${SCHOOL_ID}`;
  try {
    await updateDoc(doc(db, 'schools', SCHOOL_ID), {
      settings: sanitizeSettingsPayload(settings),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertTransactionCloud(
  tx: Transaction,
  uid: string,
  existsInCloud: boolean
): Promise<void> {
  const id = sanitizeDocId(tx.id, 'tx');
  const path = `schools/${SCHOOL_ID}/transactions/${id}`;
  const payload = sanitizeTransactionPayload({ ...tx, id });

  try {
    const ref = doc(db, 'schools', SCHOOL_ID, 'transactions', id);
    if (existsInCloud) {
      await updateDoc(ref, {
        fiscalYear: tx.fiscalYear,
        status: tx.status,
        payload,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        schoolId: SCHOOL_ID,
        fiscalYear: tx.fiscalYear,
        status: tx.status,
        payload,
        createdBy: uid,
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function upsertTransactionsBulkCloud(
  txs: Transaction[],
  uid: string
): Promise<void> {
  const path = `schools/${SCHOOL_ID}/transactions`;
  try {
    const chunkSize = 100;
    for (let i = 0; i < txs.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const tx of txs.slice(i, i + chunkSize)) {
        const id = sanitizeDocId(tx.id, 'tx');
        const payload = sanitizeTransactionPayload({ ...tx, id });
        batch.set(doc(db, 'schools', SCHOOL_ID, 'transactions', id), {
          schoolId: SCHOOL_ID,
          fiscalYear: tx.fiscalYear,
          status: tx.status,
          payload,
          createdBy: uid,
          updatedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTransactionCloud(txId: string): Promise<void> {
  const id = sanitizeDocId(txId, 'tx');
  const path = `schools/${SCHOOL_ID}/transactions/${id}`;
  try {
    await deleteDoc(doc(db, 'schools', SCHOOL_ID, 'transactions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertVendorCloud(
  vendor: Vendor,
  uid: string,
  existsInCloud: boolean
): Promise<void> {
  const id = sanitizeDocId(vendor.id, 'vnd');
  const path = `schools/${SCHOOL_ID}/vendors/${id}`;
  const payload = stripUndefined({ ...vendor, id });

  try {
    const ref = doc(db, 'schools', SCHOOL_ID, 'vendors', id);
    if (existsInCloud) {
      await updateDoc(ref, {
        payload,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        schoolId: SCHOOL_ID,
        payload,
        createdBy: uid,
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteVendorCloud(vendorId: string): Promise<void> {
  const id = sanitizeDocId(vendorId, 'vnd');
  const path = `schools/${SCHOOL_ID}/vendors/${id}`;
  try {
    await deleteDoc(doc(db, 'schools', SCHOOL_ID, 'vendors', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertGtkCloud(
  member: GtkMember,
  uid: string,
  existsInCloud: boolean
): Promise<void> {
  const id = sanitizeDocId(member.id, 'gtk');
  const path = `schools/${SCHOOL_ID}/gtkMembers/${id}`;
  const payload = stripUndefined({ ...member, id });

  try {
    const ref = doc(db, 'schools', SCHOOL_ID, 'gtkMembers', id);
    if (existsInCloud) {
      await updateDoc(ref, {
        payload,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        schoolId: SCHOOL_ID,
        payload,
        createdBy: uid,
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteGtkCloud(gtkId: string): Promise<void> {
  const id = sanitizeDocId(gtkId, 'gtk');
  const path = `schools/${SCHOOL_ID}/gtkMembers/${id}`;
  try {
    await deleteDoc(doc(db, 'schools', SCHOOL_ID, 'gtkMembers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface WorkspaceSubscriptionCallbacks {
  onWorkspaceMissing: () => void;
  onSettings: (settings: AppSettings) => void;
  onTransactions: (txs: Transaction[], cloudIds: Set<string>) => void;
  onVendors: (vendors: Vendor[], cloudIds: Set<string>) => void;
  onGtkMembers: (members: GtkMember[], cloudIds: Set<string>) => void;
  onError: (err: unknown) => void;
}

export function subscribeToSchoolWorkspace(
  cb: WorkspaceSubscriptionCallbacks
): () => void {
  const unsubs: Unsubscribe[] = [];
  let subStarted = false;

  const startSubcollections = () => {
    if (subStarted) return;
    subStarted = true;

    const txPath = `schools/${SCHOOL_ID}/transactions`;
    unsubs.push(
      onSnapshot(
        query(collection(db, txPath), where('schoolId', '==', SCHOOL_ID), limit(500)),
        (snap) => {
          const ids = new Set<string>();
          const items: Transaction[] = [];
          snap.docs.forEach((d) => {
            ids.add(d.id);
            const data = d.data() as { payload?: Transaction };
            if (data?.payload) items.push(data.payload);
          });
          items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          cb.onTransactions(items, ids);
        },
        (error) => {
          cb.onError(error);
          try {
            handleFirestoreError(error, OperationType.LIST, txPath);
          } catch {
            // Logged cleanly via handleFirestoreError
          }
        }
      )
    );

    const vendorPath = `schools/${SCHOOL_ID}/vendors`;
    unsubs.push(
      onSnapshot(
        query(collection(db, vendorPath), where('schoolId', '==', SCHOOL_ID), limit(200)),
        (snap) => {
          const ids = new Set<string>();
          const items: Vendor[] = [];
          snap.docs.forEach((d) => {
            ids.add(d.id);
            const data = d.data() as { payload?: Vendor };
            if (data?.payload) items.push(data.payload);
          });
          cb.onVendors(items, ids);
        },
        (error) => {
          cb.onError(error);
          try {
            handleFirestoreError(error, OperationType.LIST, vendorPath);
          } catch {
            // Logged cleanly
          }
        }
      )
    );

    const gtkPath = `schools/${SCHOOL_ID}/gtkMembers`;
    unsubs.push(
      onSnapshot(
        query(collection(db, gtkPath), where('schoolId', '==', SCHOOL_ID), limit(200)),
        (snap) => {
          const ids = new Set<string>();
          const items: GtkMember[] = [];
          snap.docs.forEach((d) => {
            ids.add(d.id);
            const data = d.data() as { payload?: GtkMember };
            if (data?.payload) items.push(data.payload);
          });
          cb.onGtkMembers(items, ids);
        },
        (error) => {
          cb.onError(error);
          try {
            handleFirestoreError(error, OperationType.LIST, gtkPath);
          } catch {
            // Logged cleanly
          }
        }
      )
    );
  };

  const schoolPath = `schools/${SCHOOL_ID}`;
  unsubs.push(
    onSnapshot(
      doc(db, 'schools', SCHOOL_ID),
      (snap) => {
        if (!snap.exists()) {
          cb.onWorkspaceMissing();
          return;
        }
        const data = snap.data() as { settings?: AppSettings };
        if (data?.settings) {
          cb.onSettings(data.settings);
        }
        startSubcollections();
      },
      (error) => {
        cb.onError(error);
        try {
          handleFirestoreError(error, OperationType.GET, schoolPath);
        } catch {
          // Logged cleanly
        }
      }
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}
