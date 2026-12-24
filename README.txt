RSP KABADDI BROADCAST SCREEN UPDATE

This is a drop-in patch for the existing Pritesh2809/live-score-board project.

INSTALL
1. Download/extract your repository from GitHub, or use your existing local project folder.
2. Copy this update folder's contents into the project root (keep the css/ and js/ folders).
3. Open a terminal in the project root.
4. Run: python apply-update.py
5. Commit the changed files and deploy as usual.

The script updates:
- index.html: adds a Broadcast tab, intro fields and screen-mode buttons.
- overlay.html: adds the intro graphic markup and CSS reference.
- js/control.js: saves displayMode and intro settings inside control/activeMatch.broadcast.
- js/overlay.js: switches the existing OBS browser source between intro, scoreboard and hidden.
- css/intro.css: new responsive teal/gold match-introduction design.

FIRESTORE
Uses the existing control/activeMatch document. New field:
broadcast: {
  displayMode: "intro" | "scoreboard" | "hidden",
  tournamentTitle: "...",
  category: "...",
  venue: "..."
}

Teams remain in teams/{teamId}; no new collections are required.
The default display mode is scoreboard, so existing OBS behaviour is retained until an operator selects another mode.

OBS
Keep the existing Browser Source URL pointing to overlay.html at 1920x1080. The same source now changes in real time.

NOTE
The GitHub integration allowed repository reads but rejected branch/file writes in this session. Therefore this ZIP contains the installer patch; it has not been pushed to GitHub automatically.
