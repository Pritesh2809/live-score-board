import { db } from "./firebase.js";
import {
  collection, doc, getDocs, getDoc, setDoc, addDoc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, limit, serverTimestamp, runTransaction
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
const teamsRef = collection(db, "teams");
const fixturesRef = collection(db, "fixtures");
const activeRef = doc(db, "control", "activeMatch");
let teams = [];
let fixtures = [];
let active = null;
const DEFAULT_BROADCAST = { displayMode: "scoreboard", tournamentTitle: "RSP KABADDI", category: "KABADDI", venue: "" };
let selectedLogoData = "";
let unsubscribeActive = null;
let toastTimer;

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2600);
}
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function teamById(id) { return teams.find(t => t.id === id); }
function teamLogo(team) { return team?.logo || ""; }
function setImg(el, src) {
  if (src) { el.src = src; el.style.visibility = "visible"; }
  else { el.removeAttribute("src"); el.style.visibility = "hidden"; }
}
function renderTeamOptions() {
  const options = teams.map(t => `<option value="${escapeHTML(t.id)}">${escapeHTML(t.name)}</option>`).join("");
  ["team-a","team-b","fixture-a","fixture-b"].forEach(id => {
    const el = $(id), previous = el.value;
    el.innerHTML = `<option value="">Select team</option>${options}`;
    if ([...el.options].some(o => o.value === previous)) el.value = previous;
  });
}
function renderTeams() {
  $("team-list").innerHTML = teams.length ? teams.map(t => `
    <article class="team-row">
      <img class="team-logo" src="${escapeHTML(t.logo || "")}" onerror="this.style.visibility='hidden'" alt="">
      <div class="team-info"><strong>${escapeHTML(t.name)}</strong><small>${escapeHTML(t.short || "")}</small></div>
      <button class="btn small" data-edit-team="${escapeHTML(t.id)}">Edit</button>
      <button class="btn small danger ghost" data-delete-team="${escapeHTML(t.id)}">Delete</button>
    </article>`).join("") : `<div class="empty">No teams added yet. Add your tournament teams here.</div>`;
  renderTeamOptions();
}
function renderFixtures() {
  $("fixture-list").innerHTML = fixtures.length ? fixtures.map(f => {
    const a = teamById(f.teamA), b = teamById(f.teamB);
    return `<article class="fixture-row">
      <div><small>${escapeHTML(f.number || "Fixture")} · ${escapeHTML(f.round || "Tournament")}</small>
      <strong>${escapeHTML(a?.name || "Deleted team")} <span>vs</span> ${escapeHTML(b?.name || "Deleted team")}</strong>
      <small>${f.status === "completed" ? `Final: ${Number(f.scoreA)||0} - ${Number(f.scoreB)||0}` : "Scheduled"}</small></div>
      <div class="fixture-actions">
        <button class="btn small primary" data-load-fixture="${escapeHTML(f.id)}">Load</button>
        <button class="btn small danger ghost" data-delete-fixture="${escapeHTML(f.id)}">Delete</button>
      </div></article>`;
  }).join("") : `<div class="empty">No fixtures created yet.</div>`;
}
function renderLive() {
  if (!active || !active.teamA || !active.teamB) {
    $("live-state").textContent = "No active match";
    $("live-name-a").textContent = "Select a team";
    $("live-name-b").textContent = "Select a team";
    $("score-a").textContent = "0"; $("score-b").textContent = "0";
    setImg($("live-logo-a"), ""); setImg($("live-logo-b"), "");
    $("score-log").innerHTML = `<li class="muted">No active match.</li>`;
    return;
  }
  const a = teamById(active.teamA), b = teamById(active.teamB);
  $("live-state").textContent = active.status === "completed" ? "Match finished" : "Live match";
  $("live-name-a").textContent = a?.name || "Team A";
  $("live-name-b").textContent = b?.name || "Team B";
  $("score-a").textContent = Number(active.scoreA) || 0;
  $("score-b").textContent = Number(active.scoreB) || 0;
  setImg($("live-logo-a"), teamLogo(a)); setImg($("live-logo-b"), teamLogo(b));
  $("score-log").innerHTML = (active.log || []).slice().reverse().slice(0, 12).map(item =>
    `<li><span>${escapeHTML(item.label || "Score update")}</span><strong>${escapeHTML(item.team || "")} ${item.points > 0 ? "+" : ""}${Number(item.points)||0}</strong></li>`
  ).join("") || `<li class="muted">No scoring activity yet.</li>`;
  if ($("team-a").value !== active.teamA) $("team-a").value = active.teamA;
  if ($("team-b").value !== active.teamB) $("team-b").value = active.teamB;
  $("match-label").value = active.label || "";
  $("match-type").value = active.type || "League";
}
async function loadInitial() {
  const [teamSnap, fixtureSnap] = await Promise.all([getDocs(teamsRef), getDocs(query(fixturesRef, orderBy("createdAt","desc")))]);
  teams = teamSnap.docs.map(d => ({id:d.id,...d.data()}));
  fixtures = fixtureSnap.docs.map(d => ({id:d.id,...d.data()}));
  renderTeams(); renderFixtures();
  unsubscribeActive = onSnapshot(activeRef, snap => {
    active = snap.exists() ? snap.data() : null;
    renderLive();
    renderBroadcastPanel();
    $("connection").textContent = "Firestore connected";
    $("connection").classList.add("online");
  }, err => {
    $("connection").textContent = "Connection error";
    toast(err.message);
  });
  onSnapshot(query(teamsRef), snap => { teams = snap.docs.map(d=>({id:d.id,...d.data()})); renderTeams(); renderLive(); });
  onSnapshot(query(fixturesRef, orderBy("createdAt","desc")), snap => { fixtures = snap.docs.map(d=>({id:d.id,...d.data()})); renderFixtures(); });
}
async function startMatch(teamA, teamB, label, type, fixtureId = null) {
  if (!teamA || !teamB || teamA === teamB) return toast("Choose two different teams.");
  const existing = await getDoc(activeRef);
  const old = existing.exists() ? existing.data() : {};
  const same = old.teamA === teamA && old.teamB === teamB && old.status !== "completed";
  const payload = same ? old : {
    teamA, teamB, label: label || "Live Match", type: type || "League",
    scoreA: 0, scoreB: 0, status: "live", log: [], fixtureId,
    broadcast: old.broadcast || { ...DEFAULT_BROADCAST },
    updatedAt: serverTimestamp()
  };
  payload.label = label || payload.label || "Live Match";
  payload.type = type || payload.type || "League";
  payload.status = "live";
  payload.fixtureId = fixtureId || payload.fixtureId || null;
  payload.updatedAt = serverTimestamp();
  await setDoc(activeRef, payload);
  toast(same ? "Active match loaded." : "New match started.");
}
async function score(team, points) {
  if (!active?.teamA || !active?.teamB) return toast("Start or load a match first.");
  if (active.status === "completed") return toast("This match is finished. Load or start another.");
  const n = Number(points);
  await runTransaction(db, async tx => {
    const snap = await tx.get(activeRef);
    if (!snap.exists()) throw new Error("No active match.");
    const data = snap.data();
    const key = team === "A" ? "scoreA" : "scoreB";
    const next = Math.max(0, (Number(data[key]) || 0) + n);
    const log = Array.isArray(data.log) ? [...data.log] : [];
    log.push({team, points: next - (Number(data[key]) || 0), label: n < 0 ? "Score correction" : "Points added", at: Date.now()});
    tx.update(activeRef, {[key]:next, log:log.slice(-60), updatedAt:serverTimestamp()});
  });
}
async function manualSet(team) {
  if (!active) return toast("Start a match first.");
  const value = Number($("manual-score").value);
  if (!Number.isInteger(value) || value < 0) return toast("Enter a valid score.");
  const key = team === "A" ? "scoreA" : "scoreB";
  await runTransaction(db, async tx => {
    const snap = await tx.get(activeRef);
    if (!snap.exists()) throw new Error("No active match.");
    const d = snap.data(), old = Number(d[key]) || 0;
    const log = [...(d.log || []), {team, points:value-old, label:"Manual correction", at:Date.now()}];
    tx.update(activeRef, {[key]:value, log:log.slice(-60), updatedAt:serverTimestamp()});
  });
  $("manual-score").value = "";
}
async function undo() {
  if (!active?.log?.length) return toast("Nothing to undo.");
  await runTransaction(db, async tx => {
    const snap = await tx.get(activeRef);
    const d = snap.data(), log = [...(d.log || [])];
    const last = log.pop();
    const key = last.team === "A" ? "scoreA" : "scoreB";
    tx.update(activeRef, {[key]:Math.max(0,(Number(d[key])||0)-(Number(last.points)||0)), log, updatedAt:serverTimestamp()});
  });
  toast("Last score update undone.");
}
async function resetScores() {
  if (!active) return toast("No active match.");
  if (!confirm("Reset both team scores to zero?")) return;
  await updateDoc(activeRef, {scoreA:0,scoreB:0,log:[],updatedAt:serverTimestamp()});
}
async function finishMatch() {
  if (!active) return toast("No active match.");
  if (!confirm("Finish this match and save the result?")) return;
  await updateDoc(activeRef, {status:"completed",updatedAt:serverTimestamp()});
  if (active.fixtureId) await updateDoc(doc(db,"fixtures",active.fixtureId), {
    status:"completed", scoreA:Number(active.scoreA)||0, scoreB:Number(active.scoreB)||0, completedAt:serverTimestamp()
  });
  toast("Match marked as finished.");
}
async function swapTeams() {
  if (!active) return;
  await updateDoc(activeRef, {
    teamA:active.teamB, teamB:active.teamA,
    scoreA:Number(active.scoreB)||0, scoreB:Number(active.scoreA)||0,
    log:(active.log||[]).map(x=>({...x,team:x.team==="A"?"B":"A"})),
    updatedAt:serverTimestamp()
  });
}
function resetTeamForm() {
  $("team-id").value=""; $("team-name").value=""; $("team-short").value="";
  $("team-logo").value=""; $("team-file").value=""; selectedLogoData="";
  $("team-form-title").textContent="Add a team";
}
async function saveTeam() {
  const name=$("team-name").value.trim(), short=$("team-short").value.trim().toUpperCase();
  const logo=selectedLogoData || $("team-logo").value.trim();
  if (!name) return toast("Enter a team name.");
  const id=$("team-id").value || crypto.randomUUID();
  await setDoc(doc(db,"teams",id), {name,short:short||name.slice(0,5).toUpperCase(),logo,updatedAt:serverTimestamp()},{merge:true});
  resetTeamForm(); toast("Team saved.");
}
async function createFixture() {
  const teamA=$("fixture-a").value, teamB=$("fixture-b").value;
  if (!teamA || !teamB || teamA===teamB) return toast("Choose two different teams.");
  await addDoc(fixturesRef,{teamA,teamB,round:$("fixture-round").value.trim(),number:$("fixture-number").value.trim(),status:"scheduled",createdAt:serverTimestamp()});
  $("fixture-round").value=""; $("fixture-number").value=""; toast("Fixture added.");
}

function getBroadcastSettings() {
  return { ...DEFAULT_BROADCAST, ...(active?.broadcast || {}) };
}
function renderBroadcastPanel() {
  const settings = getBroadcastSettings();
  const fields = {
    "broadcast-eyebrow": settings.eyebrow,
    "broadcast-title": settings.tournamentTitle,
    "broadcast-category": settings.category,
    "broadcast-venue": settings.venue,
    "broadcast-venue-prefix": settings.venuePrefix,
    "broadcast-match-label": active?.label || ""
  };
  Object.entries(fields).forEach(([id, value]) => {
    const field = $(id);
    if (field && document.activeElement !== field) field.value = value || "";
  });
  const labels = { intro: "Match introduction", miniIntro: "Mini introduction", scoreboard: "Live scoreboard", hidden: "Graphics hidden" };
  const halfField = $("live-half"); if (halfField && document.activeElement !== halfField) halfField.value = settings.half || "1st half";
  if ($("broadcast-mode-status")) $("broadcast-mode-status").textContent = labels[settings.displayMode] || labels.scoreboard;
  document.querySelectorAll("[data-display-mode]").forEach(button => {
    button.classList.toggle("selected", button.dataset.displayMode === settings.displayMode);
  });
}
async function saveBroadcastSettings() {
  const current = getBroadcastSettings();
  const broadcast = {
    ...current,
    eyebrow: $("broadcast-eyebrow").value.trim() || "KPR MILL LIMITED",
    tournamentTitle: $("broadcast-title").value.trim() || "RSP KABADDI",
    category: $("broadcast-category").value.trim() || "KABADDI",
    venue: $("broadcast-venue").value.trim(),
    venuePrefix: $("broadcast-venue-prefix").value.trim() || "LIVE FROM",
    half: $("live-half").value
  };
  await setDoc(activeRef, { broadcast, updatedAt: serverTimestamp() }, { merge: true });
  toast("Introduction details saved.");
}
async function setBroadcastMode(mode) {
  if (!["intro", "miniIntro", "scoreboard", "hidden"].includes(mode)) return;
  if ((mode === "intro" || mode === "miniIntro") && (!active?.teamA || !active?.teamB)) return toast("Load a match before showing the introduction.");
  const broadcast = { ...getBroadcastSettings(), displayMode: mode };
  await setDoc(activeRef, { broadcast, updatedAt: serverTimestamp() }, { merge: true });
  toast(mode === "intro" ? "Match introduction is now on OBS." : mode === "miniIntro" ? "Mini introduction is now on OBS." : mode === "scoreboard" ? "Live scoreboard is now on OBS." : "OBS graphics hidden.");
}

function switchTab(name) {
  document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));
  document.querySelectorAll("main .panel").forEach(p=>p.classList.toggle("hidden",p.id!==`tab-${name}`));
}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));
document.querySelectorAll("[data-points]").forEach(b=>b.addEventListener("click",()=>score(b.dataset.team,b.dataset.points).catch(e=>toast(e.message))));
$("start-match").addEventListener("click",()=>startMatch($("team-a").value,$("team-b").value,$("match-label").value,$("match-type").value).then(()=>$("matchSelectionCard").classList.remove("picker-open")).catch(e=>toast(e.message)));
$("openMatchSelection").addEventListener("click",()=>$("matchSelectionCard").classList.toggle("picker-open"));
document.addEventListener("click",e=>{const card=$("matchSelectionCard");if(card?.classList.contains("picker-open")&&!card.contains(e.target))card.classList.remove("picker-open");});
$("clear-match").addEventListener("click",async()=>{if(confirm("Clear the active match from OBS?")){await deleteDoc(activeRef);toast("Active match cleared.");}});
$("undo-score").addEventListener("click",()=>undo().catch(e=>toast(e.message)));
$("reset-scores").addEventListener("click",()=>resetScores().catch(e=>toast(e.message)));
$("finish-match").addEventListener("click",()=>finishMatch().catch(e=>toast(e.message)));
$("swap-teams").addEventListener("click",()=>swapTeams().catch(e=>toast(e.message)));
$("set-a").addEventListener("click",()=>manualSet("A").catch(e=>toast(e.message)));
$("set-b").addEventListener("click",()=>manualSet("B").catch(e=>toast(e.message)));
$("save-team").addEventListener("click",()=>saveTeam().catch(e=>toast(e.message)));
$("cancel-team").addEventListener("click",resetTeamForm);
$("team-file").addEventListener("change",e=>{
  const file=e.target.files?.[0]; if(!file)return;
  if(file.size>500*1024){toast("Please choose a logo under 500 KB.");e.target.value="";return;}
  const reader=new FileReader(); reader.onload=()=>{selectedLogoData=reader.result;$("team-logo").value="Uploaded logo selected";}; reader.readAsDataURL(file);
});
$("team-list").addEventListener("click",async e=>{
  const edit=e.target.closest("[data-edit-team]")?.dataset.editTeam;
  const del=e.target.closest("[data-delete-team]")?.dataset.deleteTeam;
  if(edit){const t=teamById(edit);if(!t)return;$("team-id").value=t.id;$("team-name").value=t.name;$("team-short").value=t.short||"";$("team-logo").value=t.logo||"";selectedLogoData="";$("team-form-title").textContent="Edit team";switchTab("teams");window.scrollTo({top:0,behavior:"smooth"});}
  if(del && confirm("Delete this team? Existing match records will remain.")){await deleteDoc(doc(db,"teams",del));toast("Team deleted.");}
});
$("create-fixture").addEventListener("click",()=>createFixture().catch(e=>toast(e.message)));
$("fixture-list").addEventListener("click",async e=>{
  const load=e.target.closest("[data-load-fixture]")?.dataset.loadFixture;
  const del=e.target.closest("[data-delete-fixture]")?.dataset.deleteFixture;
  if(load){const f=fixtures.find(x=>x.id===load);if(f){await startMatch(f.teamA,f.teamB,`${f.number||"Fixture"} · ${f.round||"Tournament"}`,f.round||"League",f.id);switchTab("live");}}
  if(del && confirm("Delete this fixture?")){await deleteDoc(doc(db,"fixtures",del));toast("Fixture deleted.");}
});
$("clear-log").addEventListener("click",()=>{if(active)updateDoc(activeRef,{log:[]}).catch(e=>toast(e.message));});
$("copy-overlay").addEventListener("click",async()=>{
  const url=new URL("overlay.html",location.href).href;
  await navigator.clipboard.writeText(url);toast("Overlay URL copied.");
});
$("overlay-url").textContent = new URL("overlay.html",location.href).href;

$("save-broadcast-settings").addEventListener("click", () => saveBroadcastSettings().catch(e => toast(e.message)));
$("live-half").addEventListener("change", async event => {
  try {
    const broadcast = { ...getBroadcastSettings(), half: event.target.value };
    await setDoc(activeRef, { broadcast, updatedAt: serverTimestamp() }, { merge: true });
    toast(`${event.target.value === "2nd half" ? "Second" : "First"} half selected.`);
  } catch (error) { toast(error.message); }
});
document.querySelectorAll("[data-display-mode]").forEach(button => button.addEventListener("click", () => setBroadcastMode(button.dataset.displayMode).catch(e => toast(e.message))));
$("copy-broadcast-overlay").addEventListener("click", async () => {
  const url = new URL("overlay.html", location.href).href;
  try { await navigator.clipboard.writeText(url); toast("OBS URL copied."); }
  catch { toast(url); }
});
$("broadcast-overlay-url").textContent = new URL("overlay.html", location.href).href;

loadInitial().catch(e=>{ $("connection").textContent="Setup required"; toast(e.message); });
