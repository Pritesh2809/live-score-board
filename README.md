# RSP Kabaddi Control

A mobile-first kabaddi score controller with a live OBS Browser Source overlay.
Built with HTML, CSS, vanilla JavaScript modules, and Firebase Firestore.

## Features
- Mobile-friendly live score control
- Team directory with logos
- Quick/manual match setup
- Tournament fixture creation and loading
- +1 / +2 / +3 / +4 scoring, -1 correction, undo, manual score setting
- Swap sides, reset scores, finish match
- Realtime OBS overlay
- Transparent OBS background

## 1. Create Firebase project
1. Open https://console.firebase.google.com/
2. Create a project.
3. Add a Web App.
4. Copy the Firebase web configuration.
5. Create a Cloud Firestore database (production or test mode; rules are provided below).

## 2. Configure the app
Edit `js/firebase-config.js` and replace every placeholder with the Web App configuration from Firebase Console.

## 3. Firestore rules
For a quick private test, the supplied `firestore.rules` allows public read and write. This is NOT safe for a real public event. Anyone who can access the app can modify scores and fixtures.

Before broadcasting publicly, use Firebase Authentication and restrict writes to operator accounts. Keep public read access for the OBS overlay. Do not treat a hidden URL as security.

## 4. Run locally
Because this uses JavaScript modules, serve the folder over HTTP rather than opening `index.html` directly.
For example, with Node installed:
```bash
npx serve .
```
Then open the local URL on your computer or phone (both devices should be able to reach the host), or deploy the folder.

## 5. Deploy
You can deploy the static folder to Firebase Hosting, Vercel, Netlify, or another static host. For Firebase Hosting:
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
# Set public directory to this folder (or copy its contents into public)
# Configure as a single-page app: No
firebase deploy
```
If you deploy to a subfolder, ensure `css/` and `js/` paths remain relative to the HTML files.

## 6. OBS setup
1. In OBS, add a Browser Source.
2. URL: `https://YOUR-HOST/overlay.html`
3. Width: `1920`, Height: `1080`.
4. Enable "Shutdown source when not visible" only if you want the overlay to reconnect when shown. Usually leave it disabled for uninterrupted updates.
5. Keep the source background transparent. Position/scale the scoreboard in OBS.

## 7. Suggested broadcast workflow
1. Add tournament teams in the Teams tab.
2. Add fixtures in Fixtures, or choose teams manually in Live Control.
3. Load/start a match.
4. Add points from the phone.
5. The OBS overlay updates from Firestore automatically.
6. Finish the match to save the fixture result.

## Firestore data layout
- `teams/{teamId}`: name, short, logo, updatedAt
- `fixtures/{fixtureId}`: teamA, teamB, round, number, status, scores, timestamps
- `control/activeMatch`: active teams, scores, status, scoring log, fixtureId

## Notes / limitations
- This starter uses a public Firestore database with no login, matching a simple operator workflow. Anyone with write access can change scores. Add authentication and restrictive rules before a live public event.
- Team logo upload stores a data URL directly in Firestore to avoid adding Firebase Storage. Keep files small.
- The overlay fetches team names/logos from Firestore and displays only team names, logos, and scores plus a small match-status label. Remove the status label in `css/overlay.css` if you want an even cleaner scoreboard.
- Score actions use Firestore transactions to reduce conflicting updates if two operators tap at once. Prefer one designated operator per match.
