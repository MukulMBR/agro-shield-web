import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  signOut,
  type Auth,
  type ConfirmationResult,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey:
    (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) ||
    'AIzaSyBUU6Dn57MDKywi09EHqz82pomJE3_i55U',
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) ||
    'agro-shield-web.firebaseapp.com',
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) ||
    'agro-shield-web',
  storageBucket:
    (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) ||
    'agro-shield-web.firebasestorage.app',
  messagingSenderId:
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) ||
    '398188356911',
  appId:
    (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) ||
    '1:398188356911:web:e521436d2805eff8ecedda',
};

const rawAdminEmails =
  (import.meta.env.VITE_ADMIN_EMAIL as string | undefined) ||
  'mukulmotakatla7@gmail.com,gadirajucharishma@gmail.com';
export const ADMIN_EMAILS = rawAdminEmails
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);
export const ADMIN_EMAIL = ADMIN_EMAILS[0] || '';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
}

export { auth, db, storage };

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  if (ADMIN_EMAILS.length === 0) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

export async function loginAdminWithGoogle() {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  if (!cred.user.emailVerified || !isAuthorizedAdminEmail(cred.user.email)) {
    await signOut(auth);
    throw new Error(`Access denied for ${cred.user.email || 'account'}. Only verified shop owner emails can edit.`);
  }
  return cred.user;
}

export async function loginAdminWithEmail(email: string, password: string) {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  if (!isAuthorizedAdminEmail(email)) {
    throw new Error('Access denied. Only the registered shop owner email is permitted.');
  }
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function logoutAdmin() {
  if (!auth) return;
  await signOut(auth);
}

/** Normalize an Indian mobile number input down to at most 10 national digits. */
export function normalizeIndianMobile10(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  if (digits.length > 10) return digits.slice(-10);
  return digits;
}

/** Validate that a phone string is a real 10-digit Indian mobile number starting with 6-9. */
export function isValidIndianMobile10(raw: string): boolean {
  return /^[6-9]\d{9}$/.test(normalizeIndianMobile10(raw));
}

export async function loginCustomerWithGoogle() {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function loginCustomerWithEmail(email: string, password: string) {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function signupCustomerWithEmail(email: string, password: string) {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export function createPhoneRecaptcha(containerId: string): RecaptchaVerifier {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  return new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
}

export async function sendCustomerPhoneOtp(
  phone10: string,
  verifier: RecaptchaVerifier
): Promise<ConfirmationResult> {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  const clean10 = normalizeIndianMobile10(phone10);
  if (!isValidIndianMobile10(clean10)) {
    throw new Error('Please enter a valid 10-digit Indian mobile number.');
  }
  return signInWithPhoneNumber(auth, `+91${clean10}`, verifier);
}

export async function confirmCustomerPhoneOtp(
  confirmation: ConfirmationResult,
  code: string
) {
  const cred = await confirmation.confirm(code.trim());
  return cred.user;
}

export async function logoutCustomer() {
  if (!auth) return;
  await signOut(auth);
}
