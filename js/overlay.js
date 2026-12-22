
import { db } from "./firebase.js";

import {
    doc,
    onSnapshot,
    getDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/*
    RSP KABADDI BROADCAST OVERLAY
    Real-time Firestore listener
*/

const elements = {
    team1Name: document.getElementById("team1Name"),
    team2Name: document.getElementById("team2Name"),

    team1Score: document.getElementById("team1Score"),
    team2Score: document.getElementById("team2Score"),

    team1Logo: document.getElementById("team1Logo"),
    team2Logo: document.getElementById("team2Logo")
};

let previousScores = {
    team1: null,
    team2: null
};

let activeListener = null;
let currentMatchId = null;
let matchVersion = 0;

function animateScore(element, direction) {
    element.classList.remove("score-up", "score-down");

    // Restart CSS animation
    void element.offsetWidth;

    element.classList.add(
        direction === "up" ? "score-up" : "score-down"
    );

    setTimeout(() => {
        element.classList.remove("score-up", "score-down");
    }, 700);
}

function updateScore(element, newScore, previousScore, side) {
    element.textContent = String(newScore).padStart(2, "0");

    if (previousScore === null || newScore === previousScore) {
        return;
    }

    animateScore(
        element,
        newScore > previousScore ? "up" : "down"
    );
}

function updateLogo(element, logo) {
    if (!logo) {
        element.removeAttribute("src");
        return;
    }

    if (element.src === logo) return;

    element.classList.remove("logo-change");

    element.onload = () => {
        element.classList.remove("logo-change");
        void element.offsetWidth;
        element.classList.add("logo-change");
    };

    element.onerror = () => {
        element.removeAttribute("src");
    };

    element.src = logo;
}

async function getTeam(teamId) {
    if (!teamId) return null;

    try {
        const teamRef = doc(db, "teams", teamId);
        const teamSnap = await getDoc(teamRef);

        if (!teamSnap.exists()) return null;

        return teamSnap.data();
    } catch (error) {
        console.error("Team fetch error:", error);
        return null;
    }
}

async function updateBroadcast(matchData, version) {
    const team1 = await getTeam(matchData.team1Id);
    const team2 = await getTeam(matchData.team2Id);

    // Ignore outdated asynchronous team fetches
    if (version !== matchVersion) return;

    if (!team1 || !team2) {
        console.warn("Team information unavailable.");
        return;
    }

    elements.team1Name.textContent =
        team1.name || "TEAM ONE";

    elements.team2Name.textContent =
        team2.name || "TEAM TWO";

    updateLogo(
        elements.team1Logo,
        team1.logo || ""
    );

    updateLogo(
        elements.team2Logo,
        team2.logo || ""
    );

    const score1 = Number(matchData.team1Score ?? 0);
    const score2 = Number(matchData.team2Score ?? 0);

    updateScore(
        elements.team1Score,
        score1,
        previousScores.team1,
        "team1"
    );

    updateScore(
        elements.team2Score,
        score2,
        previousScores.team2,
        "team2"
    );

    previousScores.team1 = score1;
    previousScores.team2 = score2;
}

function showEmptyState() {
    elements.team1Name.textContent = "TEAM ONE";
    elements.team2Name.textContent = "TEAM TWO";

    elements.team1Score.textContent = "00";
    elements.team2Score.textContent = "00";

    elements.team1Logo.removeAttribute("src");
    elements.team2Logo.removeAttribute("src");

    previousScores.team1 = null;
    previousScores.team2 = null;
}

function listenToActiveMatch() {
    const activeMatchRef = doc(db, "matches", "active");

    onSnapshot(activeMatchRef, (snapshot) => {
        if (!snapshot.exists()) {
            if (activeListener) {
                activeListener();
                activeListener = null;
            }

            currentMatchId = null;
            matchVersion++;
            showEmptyState();
            return;
        }

        const activeData = snapshot.data();

        if (!activeData.matchId) {
            currentMatchId = null;
            matchVersion++;
            showEmptyState();
            return;
        }

        if (activeData.matchId !== currentMatchId) {
            if (activeListener) {
                activeListener();
                activeListener = null;
            }

            currentMatchId = activeData.matchId;
            previousScores = {
                team1: null,
                team2: null
            };

            showEmptyState();

            const version = ++matchVersion;

            const matchRef = doc(
                db,
                "matches",
                currentMatchId
            );

            activeListener = onSnapshot(
                matchRef,
                async (matchSnapshot) => {
                    if (!matchSnapshot.exists()) {
                        showEmptyState();
                        return;
                    }

                    const matchData = matchSnapshot.data();

                    await updateBroadcast(
                        matchData,
                        version
                    );
                },
                (error) => {
                    console.error("Match listener error:", error);
                }
            );
        }
    }, (error) => {
        console.error("Active match listener error:", error);
    });
}

listenToActiveMatch();
