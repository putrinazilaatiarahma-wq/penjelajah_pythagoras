import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserSessionPersistence,
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  signInAnonymously,
  setPersistence,
  updateProfile,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getDatabase,
  ref,
  get,
  set,
  update,
  onValue,
  off,
  onDisconnect,
  serverTimestamp,
  type DataSnapshot,
} from 'firebase/database';

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyCK8N0gKbghqU27gZyZyfpXTPXO5Jol-iE',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    'dunia-phytagoras.firebaseapp.com',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    'https://dunia-phytagoras-default-rtdb.firebaseio.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'dunia-phytagoras',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'dunia-phytagoras.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '27148248692',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:27148248692:web:a12c6d4a1b27030c86d321',
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-8J12YD38NR',
};

function getOrInitApp(name?: string): FirebaseApp {
  const existing = getApps();
  if (!name) {
    return existing.find((a) => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);
  }
  return existing.find((a) => a.name === name) || initializeApp(firebaseConfig, name);
}

// Separate Firebase app instances prevent teacher and student sessions in different
// tabs of the same browser from overwriting each other's auth state.
const teacherApp = getOrInitApp();
const studentApp = getOrInitApp('student-session-app');

export const auth = getAuth(teacherApp);
export const db = getDatabase(teacherApp);

export const studentAuth = getAuth(studentApp);
export const studentDb = getDatabase(studentApp);

let studentPersistenceReady: Promise<void> | null = null;
function ensureStudentSessionPersistence(): Promise<void> {
  if (!studentPersistenceReady) {
    studentPersistenceReady = setPersistence(
      studentAuth,
      browserSessionPersistence
    ).catch(() => {});
  }
  return studentPersistenceReady;
}

export function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const map: Record<string, string> = {
    'auth/email-already-in-use': 'Email ini sudah terdaftar. Silakan masuk.',
    'auth/invalid-email': 'Format email belum benar.',
    'auth/weak-password': 'Password minimal 6 karakter.',
    'auth/user-not-found': 'Akun guru tidak ditemukan. Silakan daftar dahulu.',
    'auth/wrong-password': 'Password tidak sesuai.',
    'auth/invalid-credential': 'Email atau password tidak sesuai.',
    'auth/too-many-requests': 'Terlalu banyak percobaan. Coba lagi sebentar.',
    'auth/network-request-failed': 'Koneksi internet terganggu. Periksa jaringan Anda.',
    'auth/admin-restricted-operation':
      'Autentikasi Anonim (Anonymous) belum diaktifkan di Firebase Console. Aktifkan di Authentication > Sign-in method.',
    'auth/operation-not-allowed':
      'Metode login ini belum diaktifkan di Firebase Console > Authentication > Sign-in method.',
  };
  return (
    map[code] ||
    (err as { message?: string })?.message ||
    'Terjadi kesalahan autentikasi.'
  );
}

export async function registerTeacherAccount(
  name: string,
  email: string,
  password: string
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: name });
  try {
    await set(ref(db, `teachers/${cred.user.uid}/profile`), {
      name,
      email,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Abaikan jika rules teachers/ belum dipublikasikan di Firebase Console
  }
  return cred.user;
}

export async function loginTeacherAccount(
  email: string,
  password: string
): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function logoutAccount(): Promise<void> {
  await signOut(auth);
}

export async function ensureAnonymousStudent(): Promise<User> {
  await ensureStudentSessionPersistence();
  if (!studentAuth.currentUser) {
    const cred = await signInAnonymously(studentAuth);
    return cred.user;
  }
  return studentAuth.currentUser;
}

export async function getFreshIdToken(): Promise<string> {
  if (!auth.currentUser) {
    throw new Error('Sesi autentikasi guru belum aktif.');
  }
  return auth.currentUser.getIdToken();
}

export async function getStudentFreshIdToken(): Promise<string> {
  await ensureStudentSessionPersistence();
  if (!studentAuth.currentUser) {
    const cred = await signInAnonymously(studentAuth);
    return cred.user.getIdToken();
  }
  return studentAuth.currentUser.getIdToken();
}

export function subscribeAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

export {
  ref,
  get,
  set,
  update,
  onValue,
  off,
  onDisconnect,
  serverTimestamp,
  type DataSnapshot,
};
