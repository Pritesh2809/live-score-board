from pathlib import Path

ROOT = Path.cwd()

def read(path):
    p = ROOT / path
    if not p.exists():
        raise SystemExit(f"Missing expected file: {path}. Run this script from the project root.")
    return p.read_text(encoding="utf-8")

def replace_once(text, old, new, path):
    count = text.count(old)
    if count != 1:
        raise SystemExit(f"Expected exactly one anchor in {path}, found {count}. No further edits were applied to that file.")
    return text.replace(old, new, 1)

# index.html: add Broadcast tab and its settings panel.
p = ROOT / "index.html"
s = read("index.html")
s = replace_once(s,
    '<button class="tab" data-tab="fixtures">Fixtures</button>',
    '<button class="tab" data-tab="fixtures">Fixtures</button>\n      <button class="tab" data-tab="broadcast">Broadcast</button>', "index.html")
panel = '''
    <section id="tab-broadcast" class="panel hidden">
      <div class="section-head"><div><p class="eyebrow">ON-AIR GRAPHICS</p><h1>Broadcast screens</h1></div><span id="broadcast-mode-status" class="pill">Scoreboard</span></div>
      <div class="card">
        <div class="card-title"><h2>Match introduction details</h2><span class="muted">Shown on the OBS introduction screen</span></div>
        <div class="field-grid">
          <label>Tournament title<input id="broadcast-title" maxlength="70" placeholder="KPR QUEENS OF KABADDI"></label>
          <label>Match category<input id="broadcast-category" maxlength="50" placeholder="WOMEN'S KABADDI"></label>
          <label>Venue<input id="broadcast-venue" maxlength="90" placeholder="INDOOR STADIUM, COIMBATORE"></label>
          <label>Match label (from active match)<input id="broadcast-match-label" disabled placeholder="Load a match in Live Control"></label>
        </div>
        <div class="actions"><button id="save-broadcast-settings" class="btn primary">Save introduction details</button></div>
      </div>
      <div class="card">
        <div class="card-title"><h2>Choose what OBS displays</h2><span class="muted">Changes appear in real time</span></div>
        <div class="broadcast-choice-grid">
          <button class="broadcast-choice" data-display-mode="intro"><span class="broadcast-choice-icon">✦</span><strong>Match Introduction</strong><small>Full-screen team-versus graphic</small></button>
          <button class="broadcast-choice" data-display-mode="scoreboard"><span class="broadcast-choice-icon">▰</span><strong>Live Scoreboard</strong><small>Team names, logos and scores</small></button>
          <button class="broadcast-choice" data-display-mode="hidden"><span class="broadcast-choice-icon">◌</span><strong>Hide Graphics</strong><small>Transparent camera feed</small></button>
        </div>
        <p class="hint">The introduction automatically uses the two teams selected in the active match. Add logos in the Teams tab for the full graphic.</p>
      </div>
      <div class="card">
        <h2>OBS browser source</h2>
        <p class="muted">Keep the same browser source. It now switches between the introduction, scoreboard and transparent output.</p>
        <code id="broadcast-overlay-url" class="url-box">overlay.html</code>
        <button id="copy-broadcast-overlay" class="btn">Copy OBS URL</button>
      </div>
    </section>
'''
s = replace_once(s, '    <section id="tab-setup" class="panel hidden">', panel + '\n    <section id="tab-setup" class="panel hidden">', "index.html")
p.write_text(s, encoding="utf-8")

# overlay.html: attach the introduction stylesheet and semantic graphic structure.
p = ROOT / "overlay.html"
s = read("overlay.html")
s = replace_once(s, '<title>RSP Kabaddi Broadcast Overlay</title>', '<title>RSP Kabaddi Broadcast Overlay</title>\n<link rel="stylesheet" href="css/intro.css">', "overlay.html")
intro = '''
<section id="intro-screen" class="intro-screen" aria-label="Kabaddi match introduction">
  <div class="intro-frame">
    <header class="intro-top"><div id="intro-tournament" class="intro-tournament">RSP KABADDI</div><div id="intro-category" class="intro-category">KABADDI</div></header>
    <main class="intro-matchup">
      <section class="intro-team intro-team-a"><div id="intro-team-a" class="intro-team-name">TEAM A</div><div id="intro-wrap-a" class="intro-logo-wrap no-logo"><img id="intro-logo-a" class="intro-team-logo" alt="Team A logo"><span id="intro-fallback-a" class="intro-logo-fallback">A</span></div><div id="intro-short-a" class="intro-team-short">A</div></section>
      <section class="intro-team intro-team-b"><div id="intro-team-b" class="intro-team-name">TEAM B</div><div id="intro-wrap-b" class="intro-logo-wrap no-logo"><img id="intro-logo-b" class="intro-team-logo" alt="Team B logo"><span id="intro-fallback-b" class="intro-logo-fallback">B</span></div><div id="intro-short-b" class="intro-team-short">B</div></section>
      <div class="intro-vs" aria-hidden="true"><span>VS</span></div>
    </main>
    <footer id="intro-venue" class="intro-bottom">VENUE</footer>
  </div>
</section>

'''
s = replace_once(s, '<main id="scoreboard" class="scoreboard">', intro + '<main id="scoreboard" class="scoreboard">', "overlay.html")
p.write_text(s, encoding="utf-8")

# control.js: persist broadcast settings in control/activeMatch.broadcast.
p = ROOT / "js/control.js"
s = read("js/control.js")
s = replace_once(s, 'let active = null;', 'let active = null;\nconst DEFAULT_BROADCAST = { displayMode: "scoreboard", tournamentTitle: "RSP KABADDI", category: "KABADDI", venue: "" };', "js/control.js")
s = replace_once(s,
    'teamA, teamB, label: label || "Live Match", type: type || "League",\n    scoreA: 0, scoreB: 0, status: "live", log: [], fixtureId,',
    'teamA, teamB, label: label || "Live Match", type: type || "League",\n    scoreA: 0, scoreB: 0, status: "live", log: [], fixtureId,\n    broadcast: old.broadcast || { ...DEFAULT_BROADCAST },', "js/control.js")
s = replace_once(s,
    '    renderLive();\n    $("connection").textContent = "Firestore connected";',
    '    renderLive();\n    renderBroadcastPanel();\n    $("connection").textContent = "Firestore connected";', "js/control.js")
helpers = '''
function getBroadcastSettings() {
  return { ...DEFAULT_BROADCAST, ...(active?.broadcast || {}) };
}
function renderBroadcastPanel() {
  const settings = getBroadcastSettings();
  const fields = {
    "broadcast-title": settings.tournamentTitle,
    "broadcast-category": settings.category,
    "broadcast-venue": settings.venue,
    "broadcast-match-label": active?.label || ""
  };
  Object.entries(fields).forEach(([id, value]) => {
    const field = $(id);
    if (field && document.activeElement !== field) field.value = value || "";
  });
  const labels = { intro: "Match introduction", scoreboard: "Live scoreboard", hidden: "Graphics hidden" };
  if ($("broadcast-mode-status")) $("broadcast-mode-status").textContent = labels[settings.displayMode] || labels.scoreboard;
  document.querySelectorAll("[data-display-mode]").forEach(button => {
    button.classList.toggle("selected", button.dataset.displayMode === settings.displayMode);
  });
}
async function saveBroadcastSettings() {
  const current = getBroadcastSettings();
  const broadcast = {
    ...current,
    tournamentTitle: $("broadcast-title").value.trim() || "RSP KABADDI",
    category: $("broadcast-category").value.trim() || "KABADDI",
    venue: $("broadcast-venue").value.trim()
  };
  await setDoc(activeRef, { broadcast, updatedAt: serverTimestamp() }, { merge: true });
  toast("Introduction details saved.");
}
async function setBroadcastMode(mode) {
  if (!["intro", "scoreboard", "hidden"].includes(mode)) return;
  if (mode === "intro" && (!active?.teamA || !active?.teamB)) return toast("Load a match before showing the introduction.");
  const broadcast = { ...getBroadcastSettings(), displayMode: mode };
  await setDoc(activeRef, { broadcast, updatedAt: serverTimestamp() }, { merge: true });
  toast(mode === "intro" ? "Match introduction is now on OBS." : mode === "scoreboard" ? "Live scoreboard is now on OBS." : "OBS graphics hidden.");
}
'''
s = replace_once(s, 'function switchTab(name) {', helpers + '\nfunction switchTab(name) {', "js/control.js")
listeners = '''
$("save-broadcast-settings").addEventListener("click", () => saveBroadcastSettings().catch(e => toast(e.message)));
document.querySelectorAll("[data-display-mode]").forEach(button => button.addEventListener("click", () => setBroadcastMode(button.dataset.displayMode).catch(e => toast(e.message))));
$("copy-broadcast-overlay").addEventListener("click", async () => {
  const url = new URL("overlay.html", location.href).href;
  try { await navigator.clipboard.writeText(url); toast("OBS URL copied."); }
  catch { toast(url); }
});
$("broadcast-overlay-url").textContent = new URL("overlay.html", location.href).href;
'''
s = replace_once(s, 'loadInitial().catch(e=>{ $("connection").textContent="Setup required";', listeners + '\nloadInitial().catch(e=>{ $("connection").textContent="Setup required";', "js/control.js")
p.write_text(s, encoding="utf-8")

# control.css: style the broadcast-mode selector cards.
p = ROOT / "css/control.css"
s = read("css/control.css")
css_addition = "\n/* Broadcast screen controls */\n.broadcast-choice-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.broadcast-choice{min-height:128px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:8px;padding:16px;text-align:left;border:1px solid var(--line);border-radius:14px;background:#0c1523;color:var(--text);cursor:pointer;transition:border-color .18s,background .18s,transform .18s}.broadcast-choice:hover{border-color:var(--gold);transform:translateY(-2px)}.broadcast-choice.selected{border-color:var(--gold);background:linear-gradient(145deg,#42351c,#172235);box-shadow:inset 0 0 0 1px #f6b83f55}.broadcast-choice strong{font-size:14px}.broadcast-choice small{color:var(--muted);font-size:11px;line-height:1.45}.broadcast-choice-icon{font-size:24px;color:var(--gold)}@media(max-width:650px){.broadcast-choice-grid{grid-template-columns:1fr}.broadcast-choice{min-height:90px}}\n"
s = s.rstrip() + css_addition
p.write_text(s, encoding="utf-8")

# Replace the OBS module with a version that understands the broadcast display mode.
source_overlay = Path(__file__).parent / "js" / "overlay.js"
(ROOT / "js/overlay.js").write_text(source_overlay.read_text(encoding="utf-8"), encoding="utf-8")

print("RSP Kabaddi broadcast update installed.")
print("New controller tab: Broadcast")
print("OBS modes: intro / scoreboard / hidden")
print("Existing scoring and team/fixture collections were preserved.")
