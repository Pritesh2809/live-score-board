import { db } from "./firebase.js";
import { doc, getDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = id => document.getElementById(id);
const ui = {
  stage: $("broadcastStage"), scoreboard: $("scoreboard"), intro: $("intro"), miniIntro: $("miniIntro"),
  team1Name: $("team1Name"), team2Name: $("team2Name"), team1Score: $("team1Score"), team2Score: $("team2Score"),
  team1Logo: $("team1Logo"), team2Logo: $("team2Logo"), team1Fallback: $("team1Fallback"), team2Fallback: $("team2Fallback"),
  introTeam1Name: $("introTeam1Name"), introTeam2Name: $("introTeam2Name"), introTeam1Logo: $("introTeam1Logo"), introTeam2Logo: $("introTeam2Logo"),
  introTeam1Fallback: $("introTeam1Fallback"), introTeam2Fallback: $("introTeam2Fallback"), miniTeam1Name: $("miniTeam1Name"), miniTeam2Name: $("miniTeam2Name"), miniTeam1Logo: $("miniTeam1Logo"), miniTeam2Logo: $("miniTeam2Logo"), miniTeam1Fallback: $("miniTeam1Fallback"), miniTeam2Fallback: $("miniTeam2Fallback"), tournamentTitle: $("tournamentTitle"), broadcastEyebrow: $("broadcastEyebrow"), matchCategory: $("matchCategory"), venuePrefix: $("venuePrefix"), venueName: $("venueName"), halfIndicator: $("halfIndicator"), scoreboardHalf: $("scoreboardHalf")
};
let previousScores = { A: null, B: null };
const teamCache = new Map();
let currentTeams = "", renderVersion = 0;

function initials(name, fallback) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words.slice(0, 2).map(x => x[0]).join("") : (words[0] || fallback).slice(0, 2)).toUpperCase();
}
function shortName(team) {
  const explicit = team?.shortName || team?.short_name || team?.abbreviation;
  if (explicit) return String(explicit).trim();
  const name = String(team?.name || "TEAM").trim();
  const words = name.split(/\s+/).filter(Boolean);
  return words.length > 2 ? words.slice(-2).join(" ") : name;
}
function setLogo(image, fallback, url, name, defaultInitial) {
  fallback.textContent = initials(name, defaultInitial);
  image.onerror = () => { image.removeAttribute("src"); };
  if (!url) { image.removeAttribute("src"); return; }
  if (image.getAttribute("src") !== url) image.src = url;
}
function animateScore(element, previous, next) {
  element.classList.remove("score-up", "score-down");
  if (previous === null || previous === next) return;
  void element.offsetWidth;
  element.classList.add(next > previous ? "score-up" : "score-down");
  setTimeout(() => element.classList.remove("score-up", "score-down"), 520);
}
async function getTeam(id) {
  if (!id) return null;
  if (teamCache.has(id)) return teamCache.get(id);
  const snapshot = await getDoc(doc(db, "teams", id));
  const team = snapshot.exists() ? snapshot.data() : null;
  if (team) teamCache.set(id, team);
  return team;
}
function setMode(mode) {
  const valid = ["intro", "miniIntro", "scoreboard", "hidden"].includes(mode) ? mode : "scoreboard";
  ui.stage.dataset.mode = valid;
  ui.scoreboard.style.display = valid === "scoreboard" ? "flex" : "none";
  ui.intro.style.display = valid === "intro" ? "block" : "none";
  ui.miniIntro.style.display = valid === "miniIntro" ? "flex" : "none";
}
async function renderMatch(match) {
  const version = ++renderVersion;
  if (!match?.teamA || !match?.teamB) { setMode("hidden"); return; }
  try {
    const key = `${match.teamA}|${match.teamB}`;
    const [teamA, teamB] = await Promise.all([getTeam(match.teamA), getTeam(match.teamB)]);
    if (version !== renderVersion) return;
    const nameA = teamA?.name || "TEAM A", nameB = teamB?.name || "TEAM B";
    ui.team1Name.textContent = ui.introTeam1Name.textContent = nameA;
    ui.team2Name.textContent = ui.introTeam2Name.textContent = nameB;
    ui.team1ShortName.textContent = teamA?.shortName || teamA?.short_name || teamA?.abbreviation || initials(nameA, "A");
    ui.team2ShortName.textContent = teamB?.shortName || teamB?.short_name || teamB?.abbreviation || initials(nameB, "B");
    setLogo(ui.team1Logo, ui.team1Fallback, teamA?.logo, nameA, "A");
    setLogo(ui.team2Logo, ui.team2Fallback, teamB?.logo, nameB, "B");
    setLogo(ui.introTeam1Logo, ui.introTeam1Fallback, teamA?.logo, nameA, "A");
    setLogo(ui.introTeam2Logo, ui.introTeam2Fallback, teamB?.logo, nameB, "B");
    ui.miniTeam1Name.textContent = ui.introTeam1Name.textContent;
    ui.miniTeam2Name.textContent = ui.introTeam2Name.textContent;
    setLogo(ui.miniTeam1Logo, ui.miniTeam1Fallback, teamA?.logo, nameA, "A");
    setLogo(ui.miniTeam2Logo, ui.miniTeam2Fallback, teamB?.logo, nameB, "B");
    currentTeams = key;
    const scoreA = Number(match.scoreA) || 0, scoreB = Number(match.scoreB) || 0;
    animateScore(ui.team1Score, previousScores.A, scoreA); animateScore(ui.team2Score, previousScores.B, scoreB);
    ui.team1Score.textContent = String(scoreA).padStart(2, "0"); ui.team2Score.textContent = String(scoreB).padStart(2, "0");
    previousScores = { A: scoreA, B: scoreB };
    const broadcast = match.broadcast || {};
    ui.broadcastEyebrow.textContent = broadcast.eyebrow || "KPR MILL LIMITED";
    ui.tournamentTitle.textContent = broadcast.tournamentTitle || match.tournamentTitle || "RSP KABADDI";
    ui.matchCategory.textContent = broadcast.category || match.matchCategory || match.category || "MATCH DAY";
    ui.venuePrefix.textContent = broadcast.venuePrefix || "LIVE FROM";
    ui.venueName.textContent = broadcast.venue || match.venue || "ARASUR";
    const half = broadcast.half || match.half || match.currentHalf || "1st half";
    ui.halfIndicator.textContent = String(half).toLowerCase().includes("2") ? "2ND HALF" : "1ST HALF";
    ui.scoreboardHalf.textContent = ui.halfIndicator.textContent;
    setMode(broadcast.displayMode || "scoreboard");
  } catch (error) { console.error("Overlay rendering error:", error); }
}
function startOverlay() {
  const activeRef = doc(db, "control", "activeMatch");
  onSnapshot(activeRef, snapshot => {
    if (!snapshot.exists()) { setMode("hidden"); previousScores = { A: null, B: null }; currentTeams = ""; return; }
    renderMatch(snapshot.data());
  }, error => console.error("Firestore connection error:", error));
}
startOverlay();
