import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

if (!firebaseConfig.apiKey || firebaseConfig.apiKey === "PASTE_API_KEY" ||
    !firebaseConfig.projectId || firebaseConfig.projectId === "YOUR_PROJECT_ID") {
  console.warn("Firebase config is not filled in. Edit js/firebase-config.js.");
}
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
