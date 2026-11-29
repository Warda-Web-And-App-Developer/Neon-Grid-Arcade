// Shared Firebase setup + helpers for login.html, index.html and dashboard.html
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, runTransaction, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig, ADMIN_EMAILS } from "./firebase-config.js";

export const configMissing = !firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith("PASTE");
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

/* Every playable game. The ids must match firestore.rules. */
export const GAME_LIST = [
  { id: "runner",  name: "Grid Runner",    unit: "points" },
  { id: "stack",   name: "Stack Protocol", unit: "layers" },
  { id: "breaker", name: "Pulse Breaker",  unit: "points" },
  { id: "meteor",  name: "Meteor Defense", unit: "points" },
  { id: "hop",     name: "Hover Hop",      unit: "gates" },
  { id: "snake",   name: "Data Snake",     unit: "points" },
  { id: "racer",   name: "Neon Drift",     unit: "points" },
  { id: "catcher", name: "Orb Catcher",    unit: "points" }
];
export const GAME_NAME = Object.fromEntries(GAME_LIST.map((g) => [g.id, g.name]));

export const isAdmin = (user) =>
  !!user && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes((user.email || "").toLowerCase());

/* ---------- avatars (drawn as SVG, no image files) ---------- */
export const AVATARS = [
  { id: "a1", name: "Prism",  color: "#22e6ff", shape: '<polygon points="20,7 33,20 20,33 7,20"/>' },
  { id: "a2", name: "Volt",   color: "#ffc23d", shape: '<polygon points="22,6 10,22 19,22 17,34 30,17 21,17"/>' },
  { id: "a3", name: "Hex",    color: "#ff2bd6", shape: '<polygon points="20,6 32,13 32,27 20,34 8,27 8,13"/>' },
  { id: "a4", name: "Core",   color: "#3dff9a", shape: '<circle cx="20" cy="20" r="11"/><circle cx="20" cy="20" r="4" class="f"/>' },
  { id: "a5", name: "Visor",  color: "#8a6bff", shape: '<rect x="8" y="14" width="24" height="12" rx="2"/><path d="M12 20h16"/>' },
  { id: "a6", name: "Spike",  color: "#ff4d6d", shape: '<polygon points="20,7 33,31 7,31"/>' },
  { id: "a7", name: "Nova",   color: "#ff8a3d", shape: '<polygon points="20,6 23.5,16 34,16 25.5,22 28.5,33 20,26.5 11.5,33 14.5,22 6,16 16.5,16"/>' },
  { id: "a8", name: "Cross",  color: "#e9e6ff", shape: '<path d="M20 7v26M7 20h26"/><circle cx="20" cy="20" r="6"/>' }
];
export function avatarSVG(id, size = 40) {
  const a = AVATARS.find((x) => x.id === id) || AVATARS[0];
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><rect x="1" y="1" width="38" height="38" fill="#100e1c" stroke="${a.color}" stroke-width="1.5"/><g fill="none" stroke="${a.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 3px ${a.color})">${a.shape.replace('class="f"', `fill="${a.color}"`)}</g></svg>`;
}

/* ---------- small helpers ---------- */
export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function fmtDate(ts, withTime = false) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const opts = { day: "numeric", month: "short", year: "numeric" };
  if (withTime) Object.assign(opts, { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleString("en-GB", opts);
}

export function toast(msg, isError = false) {
  let t = document.getElementById("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); }
  t.textContent = msg;
  t.style.borderColor = isError ? "var(--danger)" : "";
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), 3000);
}

export const CALLSIGN_RE = /^[A-Za-z0-9_.-]{3,14}$/;

export async function callsignFree(callsign, uid) {
  const snap = await getDoc(doc(db, "callsigns", callsign.toLowerCase()));
  return !snap.exists() || snap.data().uid === uid;
}

/* Create the player's profile and reserve the callsign in one step */
export async function createProfile(user, data) {
  const lc = data.callsign.toLowerCase();
  await runTransaction(db, async (tx) => {
    const cRef = doc(db, "callsigns", lc);
    const c = await tx.get(cRef);
    if (c.exists() && c.data().uid !== user.uid) throw Object.assign(new Error("That callsign is taken."), { code: "callsign-taken" });
    tx.set(cRef, { uid: user.uid, callsign: data.callsign });
    tx.set(doc(db, "users", user.uid), {
      uid: user.uid,
      email: user.email,
      name: data.name,
      callsign: data.callsign,
      country: data.country,
      city: data.city,
      avatar: data.avatar,
      provider: user.providerData[0]?.providerId || "password",
      gamesPlayed: 0, wins: 0, best: {},
      createdAt: serverTimestamp(),
      lastLogin: serverTimestamp()
    });
  });
}

/* Friendly wording for Firebase Auth errors */
export function authMessage(err) {
  const map = {
    "auth/invalid-email": "That email address doesn't look right.",
    "auth/missing-password": "Enter your password.",
    "auth/invalid-credential": "Email or password is wrong. If you signed up with Google, tap Continue with Google instead.",
    "permission-denied": "The database blocked this. Publish firestore.rules in Firebase → Firestore Database → Rules, then try again.",
    "unavailable": "Can't reach the database. Make sure you created a Firestore Database in Firebase and that you're online.",
    "failed-precondition": "The Firestore Database isn't ready. Create it in Firebase → Firestore Database, then try again.",
    "not-found": "The Firestore Database doesn't exist yet. Create it in Firebase → Firestore Database, then try again.",
    "auth/operation-not-allowed": "This sign-in method is switched off. Turn on Email/Password and Google in Firebase → Authentication → Sign-in method.",
    "auth/wrong-password": "Email or password is wrong.",
    "auth/user-not-found": "No account uses that email in this Firebase project. If you signed up with Google, tap Continue with Google instead. Otherwise create the account again.",
    "auth/email-already-in-use": "An account already uses that email. Log in instead.",
    "auth/weak-password": "Use at least 6 characters for your password.",
    "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
    "auth/popup-closed-by-user": "Google sign-in was closed before it finished.",
    "auth/network-request-failed": "No connection. Check your internet and try again.",
    "auth/unauthorized-domain": "This domain isn't allowed yet. Add it in Firebase → Authentication → Settings → Authorized domains."
  };
  return map[err?.code] || err?.message || "Something went wrong. Try again.";
}

export const COUNTRIES = ["Pakistan","India","Bangladesh","United Arab Emirates","Saudi Arabia","Qatar","Oman","Kuwait","Bahrain","Turkey","Egypt","Iran","Afghanistan","Sri Lanka","Nepal","Malaysia","Indonesia","Philippines","Singapore","China","Japan","South Korea","Australia","New Zealand","United Kingdom","Ireland","Germany","France","Netherlands","Spain","Italy","Sweden","Norway","Poland","Russia","Canada","United States","Mexico","Brazil","Argentina","Nigeria","Kenya","South Africa","Morocco"];
