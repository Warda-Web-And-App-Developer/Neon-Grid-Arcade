// ─────────────────────────────────────────────────────────────
// Neon Grid Arcade · Firebase settings
// 1. Firebase console → Project settings → General → Your apps → Web app (</>)
//    Copy the firebaseConfig object it shows and paste the values below.
// 2. Put your own email in ADMIN_EMAILS. The same email must be in firestore.rules.
// ─────────────────────────────────────────────────────────────

export const firebaseConfig = {
    apiKey: "AIzaSyANFHU-rNQR5mX-cxcq3hbL6yf85xHd-lk",
    authDomain: "game-3158f.firebaseapp.com",
    projectId: "game-3158f",
    storageBucket: "game-3158f.firebasestorage.app",
    messagingSenderId: "863500713507",
    appId: "1:863500713507:web:00520f87539c1499e3bb96",
    measurementId: "G-E8QJ112RBB"
  };

// Accounts with these emails see every player in dashboard.html
export const ADMIN_EMAILS = ["webandappdeveloperwarda17.com"];
