
import { db } from "./firebase.js";

import {
    doc,
    getDoc,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = id => document.getElementById(id);

const ui = {
    scoreboard: $("scoreboard"),
    team1Name: $("team1Name"),
    team2Name: $("team2Name"),
    team1Score: $("team1Score"),
    team2Score: $("team2Score"),
    team1Logo: $("team1Logo"),
    team2Logo: $("team2Logo")
};

let previousScores = { A: null, B: null };
let teamCache = new Map();
let currentTeams = "";
let renderVersion = 0;

function animateScore(element, previous, next) {
    element.classList.remove("score-up", "score-down");

    if (previous === null || previous === next) return;

    void element.offsetWidth;

    element.classList.add(
        next > previous ? "score-up" : "score-down"
    );

    setTimeout(() => {
        element.classList.remove("score-up", "score-down");
    }, 700);
}

function updateLogo(element, logo) {
    if (!logo) {
        element.removeAttribute("src");
        return;
    }

    if (element.getAttribute("src") === logo) return;

    element.classList.remove("logo-change");

    element.onload = () => {
        element.classList.remove("logo-change");
        void element.offsetWidth;
        element.classList.add("logo-change");
    };

    element.onerror = () => {
        console.error("Logo loading failed:", logo);
        element.removeAttribute("src");
    };

    element.src = logo;
}

async function getTeam(id) {
    if (!id) return null;

    if (teamCache.has(id)) {
        return teamCache.get(id);
    }

    const snapshot = await getDoc(doc(db, "teams", id));

    if (!snapshot.exists()) return null;

    const team = snapshot.data();
    teamCache.set(id, team);

    return team;
}

async function renderMatch(match) {
    const version = ++renderVersion;

    if (!match?.teamA || !match?.teamB) {
        showEmptyState();
        return;
    }

    try {
        const teamKey = `${match.teamA}|${match.teamB}`;

        let teamA, teamB;

        if (teamKey === currentTeams) {
            teamA = teamCache.get(match.teamA);
            teamB = teamCache.get(match.teamB);
        } else {
            [teamA, teamB] = await Promise.all([
                getTeam(match.teamA),
                getTeam(match.teamB)
            ]);
        }

        if (version !== renderVersion) return;

        ui.team1Name.textContent = teamA?.name || "TEAM A";
        ui.team2Name.textContent = teamB?.name || "TEAM B";

        updateLogo(ui.team1Logo, teamA?.logo);
        updateLogo(ui.team2Logo, teamB?.logo);

        currentTeams = teamKey;

        const scoreA = Number(match.scoreA) || 0;
        const scoreB = Number(match.scoreB) || 0;

        animateScore(
            ui.team1Score,
            previousScores.A,
            scoreA
        );

        animateScore(
            ui.team2Score,
            previousScores.B,
            scoreB
        );

        ui.team1Score.textContent =
            String(scoreA).padStart(2, "0");

        ui.team2Score.textContent =
            String(scoreB).padStart(2, "0");

        previousScores = {
            A: scoreA,
            B: scoreB
        };

        // Follow the controller's graphics visibility setting.
        const mode = match.broadcast?.displayMode || "scoreboard";

        ui.scoreboard.style.display =
            mode === "hidden" ? "none" : "flex";

    } catch (error) {
        console.error("Overlay rendering error:", error);
    }
}

function showEmptyState() {
    renderVersion++;

    ui.team1Name.textContent = "TEAM ONE";
    ui.team2Name.textContent = "TEAM TWO";

    ui.team1Score.textContent = "00";
    ui.team2Score.textContent = "00";

    ui.team1Logo.removeAttribute("src");
    ui.team2Logo.removeAttribute("src");

    ui.scoreboard.style.display = "flex";

    previousScores = { A: null, B: null };
    currentTeams = "";
}

function startOverlay() {
    // Exact same Firestore document used by control.js
    const activeRef = doc(db, "control", "activeMatch");

    onSnapshot(
        activeRef,

        snapshot => {
            if (!snapshot.exists()) {
                showEmptyState();
                return;
            }

            const match = snapshot.data();

            if (!match.teamA || !match.teamB) {
                showEmptyState();
                return;
            }

            renderMatch(match);
        },

        error => {
            console.error("Firestore connection error:", error);

            ui.team1Name.textContent = "CONNECTION ERROR";
            ui.team2Name.textContent = "CHECK FIRESTORE";
        }
    );
}

startOverlay();
