import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  ActiveNav,
  AppDatabase,
  AppSettings,
  GtkMember,
  SimBospContextRef,
  Transaction,
  UserRole,
  Vendor,
} from '../types/spj';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { createSeedDatabase } from '../data/seedData';
import { loadDatabase, removeLogoBlackSquare, saveDatabase } from '../utils/storage';
import {
  auth,
  deleteGtkCloud,
  deleteTransactionCloud,
  deleteVendorCloud,
  ensureMemberProfile,
  listCloudMembers,
  pushFullDatabaseToCloud,
  sanitizeDocId,
  saveSchoolSettingsToCloud,
  signInWithGooglePopup,
  signOutGoogle,
  subscribeToSchoolWorkspace,
  testConnection,
  updateCloudMemberRole,
  upsertGtkCloud,
  upsertTransactionCloud,
  upsertTransactionsBulkCloud,
  upsertVendorCloud,
  type CloudMemberProfile,
  type CloudRole,
} from '../services/firebaseService';
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface AuthSession {
  role: UserRole;
  displayName: string;
  username: string;
}

interface AppContextValue {
  db: AppDatabase;
  ready: boolean;
  storageEngine: 'indexeddb' | 'localstorage';
  saveStatus: 'saved' | 'saving' | 'error';
  activeYear: number;
  setActiveYear: (year: number) => void;
  activeNav: ActiveNav;
  setActiveNav: (nav: ActiveNav) => void;
  session: AuthSession | null;
  login: (role: UserRole, password: string) => { ok: boolean; error?: string };
  quickLogin: (role: UserRole) => void;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  updateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  addTransaction: (tx: Transaction) => void;
  addTransactionsBulk: (txs: Transaction[]) => void;
  updateTransaction: (tx: Transaction) => void;
  deleteTransaction: (id: string) => void;
  upsertVendor: (vendor: Vendor) => void;
  deleteVendor: (id: string) => void;
  upsertGtk: (member: GtkMember) => void;
  deleteGtk: (id: string) => void;
  replaceDatabase: (nextDb: AppDatabase) => void;
  reloadSeedData: () => void;
  clearAllTransactions: () => void;
  saveSimBospContext: (ctx: SimBospContextRef) => void;
  cloudUser: User | null;
  cloudMember: CloudMemberProfile | null;
  cloudStatus: 'offline' | 'connecting' | 'synced' | 'syncing' | 'needs_upload' | 'pending_approval' | 'error';
  cloudError: string;
  signInCloud: () => Promise<void>;
  signOutCloud: () => Promise<void>;
  uploadLocalToCloud: () => Promise<void>;
  loadCloudMembers: () => Promise<CloudMemberProfile[]>;
  changeCloudMemberRole: (uid: string, role: CloudRole, displayName: string) => Promise<void>;
  notify: (message: string, type?: ToastItem['type']) => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

const SESSION_KEY = 'e_spj_bosp_alsix_session_v1';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<AppDatabase>(() => createSeedDatabase());
  const [ready, setReady] = useState(false);
  const [storageEngine, setStorageEngine] = useState<'indexeddb' | 'localstorage'>('indexeddb');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [activeYear, setActiveYear] = useState<number>(2027);
  const [activeNav, setActiveNav] = useState<ActiveNav>('dashboard');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    resolve: (ok: boolean) => void;
  } | null>(null);

  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudMember, setCloudMember] = useState<CloudMemberProfile | null>(null);
  const [cloudStatus, setCloudStatus] = useState<AppContextValue['cloudStatus']>('offline');
  const [cloudError, setCloudError] = useState('');

  const hydratedRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const cloudSettingsTimerRef = useRef<number | null>(null);
  const cloudTxIdsRef = useRef<Set<string>>(new Set());
  const cloudVendorIdsRef = useRef<Set<string>>(new Set());
  const cloudGtkIdsRef = useRef<Set<string>>(new Set());
  const cloudWorkspaceExistsRef = useRef(false);
  const dbRef = useRef<AppDatabase>(db);
  const cloudStatusRef = useRef<AppContextValue['cloudStatus']>(cloudStatus);
  const cloudUserRef = useRef<User | null>(cloudUser);

  useEffect(() => {
    dbRef.current = db;
  }, [db]);

  useEffect(() => {
    cloudStatusRef.current = cloudStatus;
  }, [cloudStatus]);

  useEffect(() => {
    cloudUserRef.current = cloudUser;
  }, [cloudUser]);

  const notify = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ options, resolve });
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    loadDatabase().then(({ data, engine }) => {
      if (!mounted) return;
      setStorageEngine(engine);
      const effectiveDb = data || createSeedDatabase();
      setDb(effectiveDb);
      setActiveYear(effectiveDb.settings.defaultFiscalYear || 2027);

      if (!data) {
        saveDatabase(effectiveDb).then((res) => {
          if (mounted) setStorageEngine(res.engine);
        });
      } else {
        const left = effectiveDb.settings.school.logoLeftDataUrl;
        const right = effectiveDb.settings.school.logoRightDataUrl;
        if (left?.startsWith('data:image/jpeg') || right?.startsWith('data:image/jpeg')) {
          Promise.all([
            removeLogoBlackSquare(left),
            removeLogoBlackSquare(right),
          ]).then(([cleanLeft, cleanRight]) => {
            if (!mounted) return;
            if (cleanLeft !== left || cleanRight !== right) {
              setDb((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  school: {
                    ...prev.settings.school,
                    logoLeftDataUrl: cleanLeft,
                    logoRightDataUrl: cleanRight,
                  },
                },
              }));
            }
          });
        }
      }

      try {
        const params = new URLSearchParams(window.location.search);
        const queryRole = params.get('role');
        const autostart = params.get('autostart') === '1';
        if (queryRole === 'kepsek' || queryRole === 'bendahara') {
          const acc = effectiveDb.settings.accounts.find((a) => a.role === queryRole);
          if (acc) {
            setSession({
              role: acc.role,
              displayName: acc.displayName,
              username: acc.username,
            });
          }
        } else if (autostart) {
          const acc = effectiveDb.settings.accounts.find((a) => a.role === 'bendahara');
          if (acc) {
            setSession({
              role: acc.role,
              displayName: acc.displayName,
              username: acc.username,
            });
          }
        } else {
          const savedSession = sessionStorage.getItem(SESSION_KEY);
          if (savedSession) {
            const parsed = JSON.parse(savedSession) as AuthSession;
            if (parsed?.role) setSession(parsed);
          }
        }
      } catch {
        // Ignore session parse errors
      }

      hydratedRef.current = true;
      setReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveDatabase(db).then((res) => {
        setStorageEngine(res.engine);
        setSaveStatus(res.ok ? 'saved' : 'error');
        if (!res.ok && res.error) notify(res.error, 'error');
      });
    }, 220);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [db, notify]);

  // Uji konektivitas Firestore sekali saat aplikasi dimulai
  useEffect(() => {
    void testConnection();
  }, []);

  // Pantau status autentikasi Google & sinkronisasi real-time ruang kerja sekolah
  useEffect(() => {
    let unsubWorkspace: (() => void) | null = null;
    let active = true;

    const cleanupWorkspace = () => {
      if (unsubWorkspace) {
        unsubWorkspace();
        unsubWorkspace = null;
      }
      cloudWorkspaceExistsRef.current = false;
      cloudTxIdsRef.current = new Set();
      cloudVendorIdsRef.current = new Set();
      cloudGtkIdsRef.current = new Set();
    };

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      cleanupWorkspace();
      if (!active) return;

      if (!user) {
        setCloudUser(null);
        setCloudMember(null);
        setCloudStatus('offline');
        setCloudError('');
        return;
      }

      setCloudUser(user);
      setCloudStatus('connecting');
      setCloudError('');

      try {
        const profile = await ensureMemberProfile(user);
        if (!active) return;
        setCloudMember(profile);

        if (profile.role === 'pending') {
          setCloudStatus('pending_approval');
          return;
        }

        // Set local UI session sesuai peran cloud jika belum login lokal
        const mappedRole: UserRole = profile.role === 'kepsek' ? 'kepsek' : 'bendahara';
        setSession((prev) => {
          if (prev) return prev;
          const next: AuthSession = {
            role: mappedRole,
            displayName: profile.displayName,
            username: profile.email,
          };
          try {
            sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });

        unsubWorkspace = subscribeToSchoolWorkspace({
          onWorkspaceMissing: () => {
            if (!active) return;
            cloudWorkspaceExistsRef.current = false;
            setCloudStatus('needs_upload');
          },
          onSettings: (cloudSettings) => {
            if (!active) return;
            cloudWorkspaceExistsRef.current = true;
            setCloudStatus('synced');
            setDb((prev) => ({
              ...prev,
              settings: {
                ...cloudSettings,
                // Pertahankan kata sandi lokal agar mode offline/PIN tetap berfungsi
                accounts: prev.settings.accounts.length > 0 ? prev.settings.accounts : cloudSettings.accounts,
              },
            }));
          },
          onTransactions: (items, ids) => {
            if (!active) return;
            cloudTxIdsRef.current = ids;
            setDb((prev) => ({ ...prev, transactions: items }));
          },
          onVendors: (items, ids) => {
            if (!active) return;
            cloudVendorIdsRef.current = ids;
            setDb((prev) => ({ ...prev, vendors: items }));
          },
          onGtkMembers: (items, ids) => {
            if (!active) return;
            cloudGtkIdsRef.current = ids;
            setDb((prev) => ({ ...prev, gtkMembers: items }));
          },
          onError: (err) => {
            if (!active) return;
            setCloudStatus('error');
            setCloudError(err instanceof Error ? err.message : 'Gagal terhubung ke Firestore.');
          },
        });
      } catch (err) {
        if (!active) return;
        setCloudStatus('error');
        setCloudError(err instanceof Error ? err.message : 'Gagal menyiapkan profil cloud.');
      }
    });

    return () => {
      active = false;
      cleanupWorkspace();
      unsubAuth();
      if (cloudSettingsTimerRef.current) window.clearTimeout(cloudSettingsTimerRef.current);
    };
  }, []);

  const persistSession = useCallback((next: AuthSession | null) => {
    setSession(next);
    try {
      if (next) sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
      else sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage error
    }
  }, []);

  const login = useCallback(
    (role: UserRole, password: string) => {
      const account = db.settings.accounts.find((a) => a.role === role);
      if (!account) return { ok: false, error: 'Akun tidak ditemukan.' };
      if (!password.trim()) {
        return { ok: false, error: 'Kata sandi atau PIN wajib diisi.' };
      }
      if (account.password !== password) {
        return { ok: false, error: 'Kata sandi atau PIN tidak sesuai.' };
      }
      persistSession({
        role: account.role,
        displayName: account.displayName,
        username: account.username,
      });
      notify(`Selamat datang, ${account.displayName}.`, 'success');
      return { ok: true };
    },
    [db.settings.accounts, persistSession, notify]
  );

  const quickLogin = useCallback(
    (role: UserRole) => {
      const account = db.settings.accounts.find((a) => a.role === role);
      if (!account) return;
      persistSession({
        role: account.role,
        displayName: account.displayName,
        username: account.username,
      });
      notify(
        `Masuk sebagai ${role === 'kepsek' ? 'Kepala Sekolah' : 'Bendahara BOSP'}.`,
        'success'
      );
    },
    [db.settings.accounts, persistSession, notify]
  );

  const logout = useCallback(() => {
    persistSession(null);
    setActiveNav('dashboard');
    notify('Anda telah keluar dari sesi lokal.', 'info');
  }, [persistSession, notify]);

  const switchRole = useCallback(
    (role: UserRole) => {
      const account = db.settings.accounts.find((a) => a.role === role);
      if (!account) return;
      persistSession({
        role: account.role,
        displayName: account.displayName,
        username: account.username,
      });
      notify(
        `Peran aktif beralih ke ${role === 'kepsek' ? 'Kepala Sekolah' : 'Bendahara BOSP'}.`,
        'info'
      );
    },
    [db.settings.accounts, persistSession, notify]
  );

  const syncSettingsDebounced = useCallback(
    (nextSettings: AppSettings) => {
      const uid = cloudUserRef.current?.uid;
      if (!uid || cloudStatusRef.current !== 'synced' || !cloudWorkspaceExistsRef.current) return;
      if (cloudSettingsTimerRef.current) window.clearTimeout(cloudSettingsTimerRef.current);
      cloudSettingsTimerRef.current = window.setTimeout(() => {
        setCloudStatus('syncing');
        saveSchoolSettingsToCloud(nextSettings, uid)
          .then(() => setCloudStatus('synced'))
          .catch((err) => {
            setCloudStatus('error');
            setCloudError(err instanceof Error ? err.message : 'Gagal menyinkronkan pengaturan.');
            notify('Gagal menyinkronkan pengaturan ke Cloud.', 'error');
          });
      }, 1200);
    },
    [notify]
  );

  const updateSettings = useCallback(
    (updater: (prev: AppSettings) => AppSettings) => {
      setDb((prev) => {
        const nextSettings = updater(prev.settings);
        syncSettingsDebounced(nextSettings);
        return { ...prev, settings: nextSettings };
      });
    },
    [syncSettingsDebounced]
  );

  const addTransaction = useCallback(
    (tx: Transaction) => {
      const uid = cloudUserRef.current?.uid;
      setDb((prev) => {
        const nextSettings = {
          ...prev.settings,
          nextSequence: Math.max(prev.settings.nextSequence + 1, prev.transactions.length + 2),
        };
        if (uid && cloudStatusRef.current === 'synced' && cloudWorkspaceExistsRef.current) {
          void upsertTransactionCloud(tx, uid, false)
            .then(() => saveSchoolSettingsToCloud(nextSettings, uid))
            .catch(() => notify('Transaksi disimpan lokal, gagal sinkron ke Cloud.', 'error'));
        }
        return {
          ...prev,
          settings: nextSettings,
          transactions: [tx, ...prev.transactions],
        };
      });
    },
    [notify]
  );

  const addTransactionsBulk = useCallback(
    (txs: Transaction[]) => {
      const uid = cloudUserRef.current?.uid;
      setDb((prev) => {
        const nextSettings = {
          ...prev.settings,
          nextSequence: prev.settings.nextSequence + txs.length,
        };
        if (uid && cloudStatusRef.current === 'synced' && cloudWorkspaceExistsRef.current) {
          void upsertTransactionsBulkCloud(txs, uid)
            .then(() => saveSchoolSettingsToCloud(nextSettings, uid))
            .catch(() => notify('Impor disimpan lokal, gagal sinkron sebagian ke Cloud.', 'error'));
        }
        return {
          ...prev,
          settings: nextSettings,
          transactions: [...txs, ...prev.transactions],
        };
      });
    },
    [notify]
  );

  const updateTransaction = useCallback(
    (tx: Transaction) => {
      const updatedTx = { ...tx, updatedAt: new Date().toISOString() };
      const uid = cloudUserRef.current?.uid;
      if (uid && cloudStatusRef.current === 'synced' && cloudWorkspaceExistsRef.current) {
        const exists = cloudTxIdsRef.current.has(sanitizeDocId(tx.id, 'tx'));
        void upsertTransactionCloud(updatedTx, uid, exists).catch(() =>
          notify('Perubahan disimpan lokal, gagal sinkron ke Cloud.', 'error')
        );
      }
      setDb((prev) => ({
        ...prev,
        transactions: prev.transactions.map((item) => (item.id === tx.id ? updatedTx : item)),
      }));
    },
    [notify]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      const uid = cloudUserRef.current?.uid;
      if (uid && cloudStatusRef.current === 'synced' && cloudWorkspaceExistsRef.current) {
        void deleteTransactionCloud(id).catch(() =>
          notify('Gagal menghapus transaksi di Cloud (periksa izin peran).', 'error')
        );
      }
      setDb((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((item) => item.id !== id),
      }));
    },
    [notify]
  );

  const upsertVendor = useCallback(
    (vendor: Vendor) => {
      const uid = cloudUserRef.current?.uid;
      if (uid && cloudStatusRef.current === 'synced' && cloudWorkspaceExistsRef.current) {
        const exists = cloudVendorIdsRef.current.has(sanitizeDocId(vendor.id, 'vnd'));
        void upsertVendorCloud(vendor, uid, exists).catch(() =>
          notify('Gagal menyinkronkan data rekanan ke Cloud.', 'error')
        );
      }
      setDb((prev) => {
        const exists = prev.vendors.some((v) => v.id === vendor.id);
        return {
          ...prev,
          vendors: exists
            ? prev.vendors.map((v) => (v.id === vendor.id ? vendor : v))
            : [vendor, ...prev.vendors],
        };
      });
    },
    [notify]
  );

  const deleteVendor = useCallback(
    (id: string) => {
      const uid = cloudUserRef.current?.uid;
      if (uid && cloudStatusRef.current === 'synced' && cloudWorkspaceExistsRef.current) {
        void deleteVendorCloud(id).catch(() =>
          notify('Gagal menghapus rekanan di Cloud.', 'error')
        );
      }
      setDb((prev) => ({
        ...prev,
        vendors: prev.vendors.filter((v) => v.id !== id),
      }));
    },
    [notify]
  );

  const upsertGtk = useCallback(
    (member: GtkMember) => {
      const uid = cloudUserRef.current?.uid;
      if (uid && cloudStatusRef.current === 'synced' && cloudWorkspaceExistsRef.current) {
        const exists = cloudGtkIdsRef.current.has(sanitizeDocId(member.id, 'gtk'));
        void upsertGtkCloud(member, uid, exists).catch(() =>
          notify('Gagal menyinkronkan data GTK ke Cloud.', 'error')
        );
      }
      setDb((prev) => {
        const exists = prev.gtkMembers.some((g) => g.id === member.id);
        return {
          ...prev,
          gtkMembers: exists
            ? prev.gtkMembers.map((g) => (g.id === member.id ? member : g))
            : [member, ...prev.gtkMembers],
        };
      });
    },
    [notify]
  );

  const deleteGtk = useCallback(
    (id: string) => {
      const uid = cloudUserRef.current?.uid;
      if (uid && cloudStatusRef.current === 'synced' && cloudWorkspaceExistsRef.current) {
        void deleteGtkCloud(id).catch(() =>
          notify('Gagal menghapus data GTK di Cloud.', 'error')
        );
      }
      setDb((prev) => ({
        ...prev,
        gtkMembers: prev.gtkMembers.filter((g) => g.id !== id),
      }));
    },
    [notify]
  );

  const replaceDatabase = useCallback((nextDb: AppDatabase) => {
    setDb(nextDb);
    setActiveYear(nextDb.settings.defaultFiscalYear || 2027);
  }, []);

  const reloadSeedData = useCallback(() => {
    const fresh = createSeedDatabase();
    setDb(fresh);
    setActiveYear(fresh.settings.defaultFiscalYear);
  }, []);

  const clearAllTransactions = useCallback(() => {
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, nextSequence: 1 },
      transactions: [],
    }));
  }, []);

  const saveSimBospContext = useCallback((ctx: SimBospContextRef) => {
    setDb((prev) => ({
      ...prev,
      simBospContext: ctx,
    }));
  }, []);

  const signInCloud = useCallback(async () => {
    try {
      await signInWithGooglePopup();
      notify('Berhasil masuk dengan akun Google.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login Google dibatalkan atau gagal.';
      if (!/popup-closed-by-user/i.test(msg)) {
        notify(`Gagal masuk dengan Google: ${msg}`, 'error');
      }
    }
  }, [notify]);

  const signOutCloud = useCallback(async () => {
    try {
      await signOutGoogle();
      notify('Berhasil keluar dari sinkronisasi Cloud. Data tetap tersimpan lokal.', 'info');
    } catch {
      notify('Gagal keluar dari akun Google.', 'error');
    }
  }, [notify]);

  const uploadLocalToCloud = useCallback(async () => {
    const uid = cloudUserRef.current?.uid;
    if (!uid) {
      notify('Silakan masuk dengan Google terlebih dahulu.', 'error');
      return;
    }
    setCloudStatus('syncing');
    setCloudError('');
    try {
      await pushFullDatabaseToCloud(dbRef.current, uid, cloudWorkspaceExistsRef.current);
      cloudWorkspaceExistsRef.current = true;
      setCloudStatus('synced');
      notify('Seluruh data lokal berhasil diunggah & tersinkron ke Cloud.', 'success');
    } catch (err) {
      setCloudStatus('error');
      setCloudError(err instanceof Error ? err.message : 'Gagal mengunggah data ke Cloud.');
      notify('Gagal mengunggah data lokal ke Cloud.', 'error');
    }
  }, [notify]);

  const loadCloudMembers = useCallback(async () => {
    return listCloudMembers();
  }, []);

  const changeCloudMemberRole = useCallback(
    async (uid: string, role: CloudRole, displayName: string) => {
      await updateCloudMemberRole(uid, role, displayName);
      notify(`Peran ${displayName} diperbarui menjadi ${role}.`, 'success');
    },
    [notify]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      db,
      ready,
      storageEngine,
      saveStatus,
      activeYear,
      setActiveYear,
      activeNav,
      setActiveNav,
      session,
      login,
      quickLogin,
      logout,
      switchRole,
      updateSettings,
      addTransaction,
      addTransactionsBulk,
      updateTransaction,
      deleteTransaction,
      upsertVendor,
      deleteVendor,
      upsertGtk,
      deleteGtk,
      replaceDatabase,
      reloadSeedData,
      clearAllTransactions,
      saveSimBospContext,
      cloudUser,
      cloudMember,
      cloudStatus,
      cloudError,
      signInCloud,
      signOutCloud,
      uploadLocalToCloud,
      loadCloudMembers,
      changeCloudMemberRole,
      notify,
      confirm,
    }),
    [
      db,
      ready,
      storageEngine,
      saveStatus,
      activeYear,
      activeNav,
      session,
      login,
      quickLogin,
      logout,
      switchRole,
      updateSettings,
      addTransaction,
      addTransactionsBulk,
      updateTransaction,
      deleteTransaction,
      upsertVendor,
      deleteVendor,
      upsertGtk,
      deleteGtk,
      replaceDatabase,
      reloadSeedData,
      clearAllTransactions,
      saveSimBospContext,
      cloudUser,
      cloudMember,
      cloudStatus,
      cloudError,
      signInCloud,
      signOutCloud,
      uploadLocalToCloud,
      loadCloudMembers,
      changeCloudMemberRole,
      notify,
      confirm,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}

      {/* Toast Container */}
      <div
        className="no-print fixed top-16 right-5 z-[120] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3 shadow-lg text-sm text-slate-800"
          >
            {toast.type === 'success' && (
              <CheckCircle2 className="w-4 h-4 text-[#065F46] shrink-0 mt-0.5" />
            )}
            {toast.type === 'error' && (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            {toast.type === 'info' && (
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="text-slate-400 hover:text-slate-700 p-0.5"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Custom Confirmation Modal */}
      {confirmState && (
        <div
          className="no-print fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-start gap-3 mb-3">
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  confirmState.options.danger
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-emerald-50 text-[#065F46]'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2
                  id="confirm-modal-title"
                  className="text-base font-semibold text-slate-900"
                >
                  {confirmState.options.title}
                </h2>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  {confirmState.options.message}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 mt-6">
              <button
                type="button"
                onClick={() => {
                  const res = confirmState.resolve;
                  setConfirmState(null);
                  res(false);
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                {confirmState.options.cancelLabel || 'Batal'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = confirmState.resolve;
                  setConfirmState(null);
                  res(true);
                }}
                className={`px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors ${
                  confirmState.options.danger
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-[#065F46] hover:bg-[#047857]'
                }`}
              >
                {confirmState.options.confirmLabel || 'Ya, Lanjutkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp harus digunakan di dalam AppProvider');
  return ctx;
}
