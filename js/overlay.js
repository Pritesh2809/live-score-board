import { db } from "./firebase.js";
import { doc, onSnapshot, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const activeRef = doc(db, "control", "activeMatch");
const $ = id => document.getElementById(id);
let snapshotVersion = 0;

function setLogo(el, src) {
  if (!el) return;
  if (src) { el.src = src; el.style.visibility = "visible"; }
  else { el.removeAttribute("src"); el.style.visibility = "hidden"; }
}

function setIntroLogo(image, wrap, fallback, src, label) {
  if (!image || !wrap) return;
  if (fallback) fallback.textContent = label || "RSP";
  if (src) {
    image.src = src;
    image.style.display = "block";
    wrap.classList.remove("no-logo");
  } else {
    image.removeAttribute("src");
    image.style.display = "none";
    wrap.classList.add("no-logo");
  }
}

function animateScore(el, value) {
  if (!el) return;
  const next = String(Number(value) || 0);
  if (el.textContent !== next) {
    el.classList.remove("pop");
    void el.offsetWidth;
    el.textContent = next;
    el.classList.add("pop");
  }
}

function setMode(data) {
  const mode = data?.broadcast?.displayMode || "scoreboard";
  const scoreboard = $("scoreboard");
  const intro = $("intro-screen");
  if (scoreboard) scoreboard.style.display = mode === "scoreboard" ? "grid" : "none";
  if (intro) intro.classList.toggle("is-visible", mode === "intro");
  document.body.dataset.broadcastMode = mode;
}

function show(data, teamA = {}, teamB = {}) {
  if (!data) {
    if ($("name-a")) $("name-a").textContent = "TEAM A";
    if ($("name-b")) $("name-b").textContent = "TEAM B";
    animateScore($("points-a"), 0);
    animateScore($("points-b"), 0);
    setLogo($("logo-a"), "");
    setLogo($("logo-b"), "");
    setMode(null);
    return;
  }

  const aName = teamA.name || data.teamAName || data.teamAShort || "TEAM A";
  const bName = teamB.name || data.teamBName || data.teamBShort || "TEAM B";
  const aShort = teamA.short || data.teamAShort || aName.slice(0, 3).toUpperCase();
  const bShort = teamB.short || data.teamBShort || bName.slice(0, 3).toUpperCase();
  const aLogo = teamA.logo || data.teamALogo || "";
  const bLogo = teamB.logo || data.teamBLogo || "";
  const broadcast = data.broadcast || {};

  if ($("name-a")) $("name-a").textContent = aName;
  if ($("name-b")) $("name-b").textContent = bName;
  animateScore($("points-a"), data.scoreA);
  animateScore($("points-b"), data.scoreB);
  setLogo($("logo-a"), aLogo);
  setLogo($("logo-b"), bLogo);

  if ($("intro-tournament")) $("intro-tournament").textContent = broadcast.tournamentTitle || "RSP KABADDI";
  if ($("intro-category")) $("intro-category").textContent = broadcast.category || data.type || "KABADDI";
  if ($("intro-venue")) $("intro-venue").textContent = broadcast.venue || "VENUE";
  if ($("intro-team-a")) $("intro-team-a").textContent = aName;
  if ($("intro-team-b")) $("intro-team-b").textContent = bName;
  if ($("intro-short-a")) $("intro-short-a").textContent = aShort;
  if ($("intro-short-b")) $("intro-short-b").textContent = bShort;

  setIntroLogo($("intro-logo-a"), $("intro-wrap-a"), $("intro-fallback-a"), aLogo, aShort);
  setIntroLogo($("intro-logo-b"), $("intro-wrap-b"), $("intro-fallback-b"), bLogo, bShort);
  setMode(data);
}

onSnapshot(activeRef, async snap => {
  const version = ++snapshotVersion;
  if (!snap.exists()) {
    show(null);
    return;
  }

  const match = snap.data();
  if (!match.teamA || !match.teamB) {
    show(match);
    return;
  }

  try {
    const [a, b] = await Promise.all([
      getDoc(doc(db, "teams", match.teamA)),
      getDoc(doc(db, "teams", match.teamB))
    ]);
    if (version !== snapshotVersion) return;
    show(match, a.exists() ? a.data() : {}, b.exists() ? b.data() : {});
  } catch (error) {
    console.error("Unable to load team details for OBS:", error);
    if (version === snapshotVersion) show(match);
  }
}, error => console.error("OBS overlay Firestore error:", error));
