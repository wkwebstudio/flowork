// Wspólny moduł Firebase dla stron Flowork (logowanie, rejestracja, konto).
// Dane w firebaseConfig są publiczne – bezpieczeństwo zapewniają reguły Firestore (firestore.rules).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification,
  sendPasswordResetEmail, updateProfile, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp, collection, getDocs, onSnapshot, deleteDoc, query, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDXgyG6rMx8JfbUYSug0IV7ZBG12sSlyUE",
  authDomain: "flowork-29fcc.firebaseapp.com",
  projectId: "flowork-29fcc",
  storageBucket: "flowork-29fcc.firebasestorage.app",
  messagingSenderId: "153850625261",
  appId: "1:153850625261:web:9d1beaa0d69a0ce34660e4"
};

export const TRIAL_MS = 24 * 60 * 60 * 1000; // 24 godziny
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
auth.languageCode = "pl";
const fns = getFunctions(app, "europe-west1");
export const callFn = async (name, data) => (await httpsCallable(fns, name)(data || {})).data;

export const sendVerif = () => callFn("sendVerification");
export const sendReset = email => callFn("sendReset", { email });

export {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification,
  sendPasswordResetEmail, updateProfile, onAuthStateChanged, signOut, doc, getDoc, setDoc, serverTimestamp, collection, getDocs, onSnapshot, deleteDoc, query, where
};

const MSG = {
  "auth/email-already-in-use": "Konto z tym adresem e-mail już istnieje. Zaloguj się.",
  "auth/invalid-email": "Nieprawidłowy adres e-mail.",
  "auth/weak-password": "Hasło jest za słabe. Użyj co najmniej 8 znaków.",
  "auth/user-not-found": "Nieprawidłowy e-mail lub hasło.",
  "auth/wrong-password": "Nieprawidłowy e-mail lub hasło.",
  "auth/invalid-credential": "Nieprawidłowy e-mail lub hasło.",
  "auth/user-disabled": "To konto zostało zablokowane. Napisz do nas, jeśli to pomyłka.",
  "auth/too-many-requests": "Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.",
  "auth/network-request-failed": "Brak połączenia z internetem.",
  "auth/operation-not-allowed": "Logowanie e-mailem nie jest włączone w projekcie Firebase.",
  "auth/unauthorized-domain": "Ta domena nie jest dodana w Firebase (Authentication → Settings → Authorized domains).",
  "functions/resource-exhausted": "Poczekaj minutę przed kolejną wiadomością.",
  "permission-denied": "Brak uprawnień. Potwierdź adres e-mail i spróbuj ponownie."
};
export const errMsg = e => MSG[e && e.code] || (e && /^functions\//.test(e.code || "") && e.message && e.message !== "internal" ? e.message : "") || ("Coś poszło nie tak" + (e && e.code ? " (" + e.code + ")" : "") + ". Spróbuj ponownie.");

// Zakłada profil (i tym samym startuje okres próbny) dopiero po potwierdzeniu e-maila.
export async function ensureProfile(user) {
  const ref = doc(db, "users", user.uid);
  let snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, { name: user.displayName || "", email: user.email, createdAt: serverTimestamp() });
    snap = await getDoc(ref);
  }
  await claimPendingRef();
  return snap.data();
}

// Kod polecający zapamiętany przy rejestracji (rejestracja.html?ref=KOD) – realizujemy go po pierwszym logowaniu.
export const REF_KEY = "fw_ref";
export async function claimPendingRef() {
  let code = null;
  try { code = localStorage.getItem(REF_KEY); } catch (e) {}
  if (!code) return null;
  try {
    const r = await callFn("claimRef", { code });
    try { localStorage.removeItem(REF_KEY); sessionStorage.setItem("fw_ref_ok", String((r && r.days) || 7)); } catch (e) {}
    return r;
  } catch (e) {
    // Błąd sieci → spróbujemy przy następnym logowaniu; zły / zużyty kod → zapominamy go.
    if (!/unavailable|internal|deadline|network/i.test((e && e.code) || "")) { try { localStorage.removeItem(REF_KEY); sessionStorage.setItem("fw_ref_err", (e && e.message) || ""); } catch (x) {} }
    return null;
  }
}

// Zwraca stan dostępu: trial / paid / expired
export function accessState(profile, sub) {
  const now = Date.now();
  const created = profile && profile.createdAt && profile.createdAt.toMillis ? profile.createdAt.toMillis() : now;
  const trialEnd = created + TRIAL_MS;
  const paidUntil = sub && sub.accessUntil && sub.accessUntil.toMillis ? sub.accessUntil.toMillis() : 0;
  if (paidUntil > now) return { state: "paid", until: paidUntil, gift: !!(sub && !sub.subscriptionId) };
  if (trialEnd > now) return { state: "trial", until: trialEnd };
  return { state: "expired", until: Math.max(trialEnd, paidUntil) };
}
