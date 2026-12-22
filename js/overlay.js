import { db } from "./firebase.js";
import { doc, onSnapshot, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const activeRef = doc(db,"control","activeMatch");
const $ = id => document.getElementById(id);
function setLogo(el,src){if(src){el.src=src;el.style.visibility="visible";}else{el.removeAttribute("src");el.style.visibility="hidden";}}
function animateScore(el,value){
  const next=String(Number(value)||0);
  if(el.textContent!==next){el.classList.remove("pop");void el.offsetWidth;el.textContent=next;el.classList.add("pop");}
}
function show(data){
  if(!data || !data.teamA || !data.teamB){
    $("name-a").textContent="TEAM A";$("name-b").textContent="TEAM B";
    animateScore($("points-a"),0);animateScore($("points-b"),0);
    setLogo($("logo-a"),"");setLogo($("logo-b"),"");return;
  }
  $("name-a").textContent=data.teamAName || data.teamAShort || "TEAM A";
  $("name-b").textContent=data.teamBName || data.teamBShort || "TEAM B";
  animateScore($("points-a"),data.scoreA);animateScore($("points-b"),data.scoreB);
  setLogo($("logo-a"),data.teamALogo||"");setLogo($("logo-b"),data.teamBLogo||"");
}
onSnapshot(activeRef, async snap=>{
  if(!snap.exists()){show(null);return;}
  const match=snap.data();
  const [a,b]=await Promise.all([getDoc(doc(db,"teams",match.teamA)),getDoc(doc(db,"teams",match.teamB))]);
  const ta=a.exists()?a.data():{}, tb=b.exists()?b.data():{};
  show({...match,teamAName:ta.name,teamBName:tb.name,teamALogo:ta.logo,teamBLogo:tb.logo});
},err=>console.error("OBS overlay Firestore error:",err));
