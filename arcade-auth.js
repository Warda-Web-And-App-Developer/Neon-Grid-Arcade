// Locks index.html behind login, shows the player chip, saves runs and streams the leaderboards.
import { auth, db, configMissing, avatarSVG, toast, GAME_LIST } from "./common.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  doc, getDoc, setDoc, updateDoc, addDoc, collection, query, orderBy, limit,
  onSnapshot, serverTimestamp, increment
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const gate = document.getElementById("gate");
const lbEntries = (game) => collection(db, "leaderboards", game, "entries");

if (configMissing) {
  gate.innerHTML = `<div style="max-width:440px;line-height:1.7">Firebase isn't connected yet.<br><span style="text-transform:none;letter-spacing:0">Paste your project settings into <b>firebase-config.js</b>, then reload.</span></div>`;
} else {
  onAuthStateChanged(auth, async (user) => {
    if (!user) { location.replace("login.html"); return; }
    try {
      const ref = doc(db, "users", user.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) { location.replace("login.html"); return; }
      const profile = snap.data();
      profile.best = profile.best || {};
      updateDoc(ref, { lastLogin: serverTimestamp() }).catch(() => {});

      window.NG = { user, profile, submitRun: (g, s, w) => submitRun(user, ref, g, s, w) };

      document.getElementById("uAvatar").innerHTML = avatarSVG(profile.avatar, 30);
      document.getElementById("uName").textContent = profile.callsign;
      window.NG_setBest?.(profile.best);

      GAME_LIST.forEach(({ id }) => {
        const q = query(lbEntries(id), orderBy("rankKey", "desc"), limit(10));
        onSnapshot(q, (s) => {
          window.LB[id] = s.docs.map((d) => d.data());
          window.NG_renderLB?.();
        }, (err) => console.error("Leaderboard " + id + ":", err));
      });

      gate.hidden = true;
    } catch (err) {
      console.error(err);
      gate.innerHTML = `<div style="max-width:440px;line-height:1.7">Couldn't reach the grid.<br><span style="text-transform:none;letter-spacing:0">Check your connection and that firestore.rules are published, then reload.</span></div>`;
    }
  });
}

async function submitRun(user, ref, game, score, win) {
  const p = window.NG.profile;

  // 1. full history for the dashboard
  await addDoc(collection(db, "users", user.uid, "runs"), { game, score, win, at: serverTimestamp() });

  // 2. player totals + personal best for this game
  const upd = { gamesPlayed: increment(1), lastPlayed: serverTimestamp() };
  if (win) upd.wins = increment(1);
  if (score > (p.best[game] || 0)) { upd["best." + game] = score; p.best[game] = score; }
  await updateDoc(ref, upd);
  p.gamesPlayed = (p.gamesPlayed || 0) + 1;
  if (win) p.wins = (p.wins || 0) + 1;

  // 3. leaderboard keeps each player's best run per game (wins rank above losses)
  const rankKey = (win ? 1e9 : 0) + score;
  const lbRef = doc(db, "leaderboards", game, "entries", user.uid);
  const cur = await getDoc(lbRef);
  if (!cur.exists() || (cur.data().rankKey || 0) < rankKey) {
    await setDoc(lbRef, { uid: user.uid, callsign: p.callsign, avatar: p.avatar, score, win, rankKey, at: serverTimestamp() });
  }
}

document.getElementById("logoutBtn").addEventListener("click", async () => {
  try { await signOut(auth); location.replace("login.html"); }
  catch (e) { toast("Couldn't log out. Try again.", true); }
});
