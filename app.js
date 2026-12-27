// ================= PAGE D'ACCUEIL =================
// À chaque mise à jour : change le numéro de version et décris les changements ci-dessous.
// Une ligne = un changement. Tu peux utiliser un peu de HTML (<b>gras</b>). Liste vide [] = pas de bloc "Nouveautés".
const APP_VERSION = "1.3.1";
const UPDATE_NOTES = ["<b>Economie</b> : le coût des améliorations change en fonction de la rareté de la carte<br><b>Timer pack</b> : les packs rares prennent désormais 10min à se recharger"];

(function initSplash(){
  const splash = document.getElementById("splash");
  document.getElementById("splashVersion").textContent = "Version " + APP_VERSION;
  const box = document.getElementById("splashNotes");
  if(UPDATE_NOTES.length){
    box.innerHTML = `<div class="splash-notes-title">Nouveautés de la version ${APP_VERSION}</div><ul>${UPDATE_NOTES.map(n=>`<li>${n}</li>`).join("")}</ul>`;
  }else{
    box.hidden = true;
  }
  function close(){
    splash.classList.add("hide");
    setTimeout(()=>splash.remove(), 600);
  }
  splash.addEventListener("click", close);
  splash.addEventListener("keydown", e=>{
    if(e.key === "Enter" || e.key === " "){ e.preventDefault(); close(); }
  });
  splash.focus();
})();

// ---- Pool de cartes ----
const points = {commune:1, rare:5, epique:20, legendaire:50};
// pièces gagnées par carte tirée (indépendant des points du classement)
const coinRewards = {commune:1, rare:5, epique:20, legendaire:50};
const DAILY_REWARD = 50;   // pièces offertes une fois par jour
const MAX_DUPLICATE_COINS = 10;   // pièces données quand on tire une carte déjà au niveau max
const labels = {commune:"Commune", rare:"Rare", epique:"Épique", legendaire:"Légendaire"};

const rawPool = {
  commune: ["Firmin","Rayane","Cône Nir","Rafael","Louis","Vic","Edouard","Théo","Simon","Jules","Jonas","Johanna","CSI","Semoule Infinie"],
  rare: ["Poulet agressif","La Qualitat","Mercato","Giclette","Palmier","Paillasson", "Chasseur de grenouilles", "2CV", "RunInLyon", "Marco Polo"],
  epique: ["234 Player", "1v1 Troupeau","Jesus", "Trio de choc","Pension","Minecraft","Euros en force"],
  legendaire: ["Mecs de st laurent","Gémal","Triple Identité"]
};
const IMAGES = {
  //--COMMUN--
  "Firmin": "./images/firmin.png",
  "Rayane": "./images/rayane.png",
  "Cône Nir": "./images/cone.png",
  "Rafael": "./images/rafael.png",
  "Louis": "./images/louis2.png",
  "Vic": "./images/vic.png",
  "Edouard": "./images/edouard.png",
  "Théo": "./images/theo.png",
  "Simon": "./images/simon.png",
  "Jules": "./images/jules.png",
  "Jonas": "./images/jonas.png",
  "Johanna": "./images/johanna.png",
  "CSI": "./images/csi.png",
  "Semoule Infinie": "./images/semoule.png",
  //--RARE--
  "Poulet agressif": "./images/poulet.png",
  "La Qualitat": "./images/qualitat.png",
  "Mercato": "./images/mercato.png",
  "Giclette": "./images/giclette.png",
  "Palmier": "./images/palmier.png",
  "Paillasson": "./images/paillasson.png",
  "Chasseur de grenouilles": "./images/chasseur.png",
  "2CV": "./images/2CV.png",
  "RunInLyon": "./images/run.png",
  "Marco Polo": "./images/marco.png",
  //--EPIQUE--
  "234 Player": "./images/234player.png",
  "1v1 Troupeau": "./images/1v1.png",
  "Jesus": "./images/jesus.png",
  "Trio de choc": "./images/triodechoc.png",
  "Pension": "./images/pension.png",
  "Minecraft": "./images/minecraft.png",
  "Euros en force": "./images/euro.png",
  //--LEGENDAIRE--
  "Mecs de st laurent": "./images/stlaurent.png",
  "Gémal": "./images/gemal.png",
  "Triple Identité": "./images/triple.png"
};
const cards = [];
for(const [rarity, names] of Object.entries(rawPool)){
  for(const name of names){
    cards.push({name, title:"", rarity, image: IMAGES[name] || null});
  }
}

const weights = {commune:74, rare:20, epique:5, legendaire:1};
function drawCard(){
  const pool = [];
  for(const [r,w] of Object.entries(weights)){
    for(let i=0;i<w;i++) pool.push(r);
  }
  const r = pool[Math.floor(Math.random()*pool.length)];
  const candidates = cards.filter(c=>c.rarity===r);
  return candidates[Math.floor(Math.random()*candidates.length)];
}

// ---- Score : somme, pour chaque carte possédée, de (points de sa rareté) × (multiplicateur de son niveau) ----
const LEVEL_SCORE_MULT = {1:1, 2:3, 3:6, 4:10, 5:15};
function cardScore(rarity, level){ return points[rarity] * (LEVEL_SCORE_MULT[level] || 1); }
function computeScore(){
  let total = 0;
  for(const c of cards){
    const e = collection[c.name];
    if(e) total += cardScore(c.rarity, Number(e.level) || 1);
  }
  return total;
}

// ---- Etat local (chargé par compte, voir onAuthStateChanged) ----
let uid = null;
let pseudo = localStorage.getItem("pdp_pseudo") || "";
let pendingPseudo = "";
let myScore = 0;
let coins = 0;
let packsOpened = 0;
let collection = {};
let bossProgress = {}; // PV persistants des boss, par identifiant
let lastDaily = "";   // date (AAAA-MM-JJ) de la dernière récompense du jour récupérée
let lastBadge = -1;   // dernier nombre affiché sur la pastille (pour déclencher l'animation quand il change)
// dernière ouverture de chaque pack (timestamp ms), synchronisée entre appareils via Firestore
let packTimes = {commun:0, rarete:0, mega:0};
let unsubscribeSelf = null;   // écouteur temps réel sur le document du joueur
// seuil de copies + coût en pièces pour passer du niveau courant au suivant
const LEVEL_THRESHOLDS = {1:4, 2:8, 3:16, 4:32}; // niveau 5 = max, pas de seuil
const LEVEL_COSTS_COMMUN = {1:10, 2:25, 3:50, 4:100};
const LEVEL_COSTS_RARE = {1:25, 2:50, 3:100, 4:500};
const LEVEL_COSTS_EPIQUE = {1:50, 2:100, 3:500, 4:1000};
const LEVEL_COSTS_LEG = {1:100, 2:500, 3:1000, 4:2500};

const LEVEL_COSTS = {
  commune: LEVEL_COSTS_COMMUN,
  rare: LEVEL_COSTS_RARE,
  epique: LEVEL_COSTS_EPIQUE,
  legendaire: LEVEL_COSTS_LEG
};

function localKey(){ return uid ? "pdp_account_"+uid : ""; }
function loadLocalCache(){
  if(!uid) return null;
  try{ return JSON.parse(localStorage.getItem(localKey())||"null"); }catch(e){ return null; }
}
// fusionne des timers distants/en cache dans packTimes en gardant toujours la valeur la plus récente
function mergePackTimes(t){
  if(!t || typeof t !== "object") return;
  for(const k of Object.keys(packTimes)){
    packTimes[k] = Math.max(packTimes[k] || 0, Number(t[k]) || 0);
  }
}
async function saveProgress(){
  if(!uid) return false;

  const data = {
    uid,
    pseudo: String(pseudo || "").slice(0,16),
    score: Number(myScore) || 0,
    coins: Number(coins) || 0,
    packsOpened: Number(packsOpened) || 0,
    collection: migrateCollection(collection),
    lastDaily: String(lastDaily || ""),
    packTimes: {...packTimes},
    bossProgress: {...bossProgress},
    weeklyBest: weeklyBest && weeklyBest.week === currentWeekKey() ? weeklyBest : null
  };

  // Cache séparé par UID : il ne peut pas mélanger les comptes.
  localStorage.setItem(localKey(), JSON.stringify(data));

  try{
    // Un seul document par utilisateur : scores/{uid}.
    await firestore.collection("scores").doc(uid).set(
      {...data, updatedAt: firebase.firestore.FieldValue.serverTimestamp()},
      {merge:true}
    );
    return true;
  }catch(e){
    console.error("Erreur de sauvegarde Firestore:", e);
    setAccountStatus("Sauvegarde locale active ; vérifie les règles Firestore.", true);
    return false;
  }
}
function resetLocalState(){
  stopSelfSync();
  myScore = 0; coins = 0; packsOpened = 0; collection = {};
  lastDaily = "";
  packTimes = {commun:0, rarete:0, mega:0};
  weeklyBest = null;
  bossProgress = {};
  lotteryPot = 0;
  lotteryBet = 0;
  updateScoreDisplay(); updatePackCount();
  refreshCooldowns();
  bossReset();
}

// ---- Synchronisation temps réel entre appareils ----
function stopSelfSync(){
  if(unsubscribeSelf){ unsubscribeSelf(); unsubscribeSelf = null; }
}
function startSelfSync(){
  stopSelfSync();
  if(!uid) return;
  const myUid = uid;
  unsubscribeSelf = firestore.collection("scores").doc(myUid).onSnapshot(doc=>{
    if(uid !== myUid || !doc.exists) return;
    // nos propres écritures locales déclenchent aussi un snapshot : inutile de les réappliquer
    if(doc.metadata.hasPendingWrites) return;
    const d = doc.data() || {};

    // les timers sont toujours fusionnés (valeur la plus récente gagne)
    mergePackTimes(d.packTimes);

    // pendant une ouverture de pack, l'état local est en cours de modification : on ne l'écrase pas
    if(!packBusy){
      if(d.pseudo) pseudo = d.pseudo;
      coins = Number(d.coins) || 0;
      packsOpened = Number(d.packsOpened) || 0;
      collection = migrateCollection(d.collection);
      lastDaily = d.lastDaily || "";
      weeklyBest = d.weeklyBest || null;
      myScore = computeScore();

      document.getElementById("userInput").value = pseudo;
      updateScoreDisplay();
      updatePackCount();
      if(document.getElementById("view-collection").style.display !== "none") renderCollection();
      if(document.getElementById("view-lottery").style.display !== "none" && lotteryPot <= 0) updateLotteryUI();
    }
    refreshCooldowns();
  }, err=>console.error("Synchronisation:", err));
}
// récupère les anciens timers stockés dans le localStorage (avant la synchro) pour ne pas les perdre
function migrateOldTimers(){
  if(!uid) return;
  const old = {};
  for(const k of Object.keys(packTimes)){
    old[k] = parseInt(localStorage.getItem(`pdp_last_${uid}_${k}`) || "0", 10) || 0;
  }
  mergePackTimes(old);
}

// nombre de cartes qui ont assez de copies pour monter de niveau (comme le bouton « ⬆ Niv. X »)
function updateUpgradeBadge(){
  let n = 0;
  for(const c of cards){
    const e = collection[c.name];
    if(!e) continue;
    const th = LEVEL_THRESHOLDS[e.level];
    if(th && e.count >= th) n++;
  }
  const b = document.getElementById("collBadge");
  b.textContent = n > 9 ? "9+" : n;
  b.setAttribute("aria-label", n + " carte(s) à améliorer");
  b.hidden = n === 0;
  // petit rebond quand le nombre change
  if(n !== lastBadge && n > 0){
    b.classList.remove("pop");
    void b.offsetWidth;   // force le navigateur à relancer l'animation
    b.classList.add("pop");
  }
  lastBadge = n;
}
  
updateScoreDisplay();
updatePackCount();
function updateScoreDisplay(){
  document.getElementById("myScore").textContent = uid ? `${myScore} pts - ${coins} 🪙` : "";
  const lc = document.getElementById("lotCoins");
  if(lc) lc.textContent = coins;
  updateUpgradeBadge();
}
function updatePackCount(){
  document.getElementById("packCount").textContent = packsOpened ? `${packsOpened} pack(s) ouvert(s)` : "";
}

// ---- Onglets ----
document.getElementById("tabPacks").addEventListener("click", ()=>switchTab("packs"));
document.getElementById("tabCollection").addEventListener("click", ()=>switchTab("collection"));
document.getElementById("tabLottery").addEventListener("click", ()=>switchTab("lottery"));
document.getElementById("tabBoss").addEventListener("click", ()=>switchTab("boss"));
function switchTab(tab){
  if(tab !== "lottery" && lotteryPot > 0) lotteryCash();   // on n'abandonne pas une cagnotte en changeant d'onglet
  ["packs","collection","lottery","boss"].forEach(t=>{
    document.getElementById("view-"+t).style.display = t===tab ? "" : "none";
    document.getElementById("tab"+t[0].toUpperCase()+t.slice(1)).classList.toggle("active", t===tab);
  });
  if(tab==="collection") renderCollection();
  if(tab==="lottery") updateLotteryUI();
  if(tab==="boss") renderBoss();
}
function spawnOrbs(count=18, duration=1400){
  const field = document.createElement("div");
  field.className = "orb-field";
  document.body.appendChild(field);

  for(let i=0;i<count;i++){
    const orb = document.createElement("span");
    orb.className = "orb";

    const angle = Math.random() * Math.PI * 2;
    const radius = 70 + Math.random()*130;
    const sx = (Math.random()-.5) * 180;
    const sy = (Math.random()-.5) * 120;
    const ex = Math.cos(angle) * radius;
    const ey = Math.sin(angle) * radius - 90;

    orb.style.left = "50%";
    orb.style.top = "50%";
    orb.style.setProperty("--sx", `${sx}px`);
    orb.style.setProperty("--sy", `${sy}px`);
    orb.style.setProperty("--ex", `${ex}px`);
    orb.style.setProperty("--ey", `${ey}px`);
    orb.style.setProperty("--orb-duration", `${duration + Math.random()*500}ms`);
    orb.style.animationDelay = `${Math.random()*180}ms`;
    field.appendChild(orb);
  }

  setTimeout(()=>field.remove(), duration + 900);
}

function spawnOrbsAroundCard(card, count=24){
  const field = document.createElement("div");
  field.className = "orb-field";
  document.body.appendChild(field);
  // les orbes reprennent la couleur de la rareté de la carte
  field.style.setProperty("--rc", getComputedStyle(card).getPropertyValue("--rc"));

  const rect = card.getBoundingClientRect();
  const cx = rect.left + rect.width/2;
  const cy = rect.top + rect.height/2;

  for(let i=0;i<count;i++){
    const orb = document.createElement("span");
    orb.className = "orb";
    const angle = Math.random()*Math.PI*2;
    const radius = Math.max(rect.width, rect.height)*.48 + Math.random()*45;
    const sx = cx - 5;
    const sy = cy - 5;
    const ex = cx + Math.cos(angle)*radius - 5;
    const ey = cy + Math.sin(angle)*radius - 5;

    orb.style.left = `${sx}px`;
    orb.style.top = `${sy}px`;
    orb.style.setProperty("--sx","0px");
    orb.style.setProperty("--sy","0px");
    orb.style.setProperty("--ex",`${ex-sx}px`);
    orb.style.setProperty("--ey",`${ey-sy}px`);
    orb.style.setProperty("--orb-duration",`${1000 + Math.random()*650}ms`);
    orb.style.animationDelay = `${Math.random()*220}ms`;
    field.appendChild(orb);
  }

  setTimeout(()=>field.remove(), 1900);
}

function addSparkles(card, count=8){
  for(let i=0;i<count;i++){
    const s = document.createElement("span");
    s.className = "sparkle";
    s.style.left = (5 + Math.random()*85) + "%";
    s.style.top = (5 + Math.random()*85) + "%";
    s.style.setProperty("--s", (7 + Math.random()*9) + "px");
    s.style.animationDelay = (Math.random()*1.8) + "s";
    s.style.animationDuration = (1.4 + Math.random()*1.2) + "s";
    card.appendChild(s);
  }
}

function openCardZoom(c, entry){
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  const div = document.createElement("div");
  div.className = `card r-${c.rarity}`;
  if(c.image){
    div.style.backgroundImage = `linear-gradient(rgba(0,0,0,.1),rgba(0,0,0,.55)), url('${c.image}')`;
  }
  const level = entry.level;
  const threshold = LEVEL_THRESHOLDS[level];
  const progress = threshold ? `${entry.count}/${threshold}` : "MAX";
  const stars = Array.from({length: level}, (_,i)=>`<span class="star ${i===4 ? "star5" : ""}">★</span>`).join("");
  div.innerHTML = `<span class="rar">${labels[c.rarity]}</span><div class="stars">${stars}</div><div class="name">${c.name}</div>${progressHTML(c.name)}`;
  const closeBtn = document.createElement("button");
  closeBtn.className = "modal-close";
  closeBtn.textContent = "✕";
  overlay.appendChild(div);
  overlay.appendChild(closeBtn);
  overlay.addEventListener("click", (e)=>{
    if(e.target === overlay || e.target === closeBtn) overlay.remove();
  });
  document.body.appendChild(overlay);

  // Aperçu grand écran : sparkles + glow pour une carte niveau max, orbes pour niveau max ou légendaire.
  if(level >= 5){
    div.classList.add("maxed");
    addSparkles(div, 14);
  }else if(c.rarity === "legendaire"){
    div.classList.add("orb-card-glow");
  }
  if(level >= 5 || c.rarity === "legendaire"){
    spawnOrbsAroundCard(div, c.rarity === "legendaire" ? 30 : 22);
  }
}

// ---- Tri de la collection ----
let collSort = localStorage.getItem("pdp_collsort") || "default";
const RARITY_RANK = {commune:0, rare:1, epique:2, legendaire:3};
function sortedCards(){
  const list = cards.map((c,i)=>({c,i}));
  if(collSort === "default") return cards;   // ordre d'origine (par rareté puis ordre de rawPool)
  list.sort((a,b)=>{
    const ea = collection[a.c.name], eb = collection[b.c.name];
    if(!!ea !== !!eb) return ea ? -1 : 1;   // les cartes pas encore trouvées restent à la fin
    const la = ea ? ea.level : 0, lb = eb ? eb.level : 0;
    const ra = RARITY_RANK[a.c.rarity], rb = RARITY_RANK[b.c.rarity];
    if(collSort === "rarity") return (rb - ra) || (lb - la) || (a.i - b.i);   // plus rares d'abord
    return (lb - la) || (rb - ra) || (a.i - b.i);                               // niveaux les plus hauts d'abord
  });
  return list.map(x=>x.c);
}
function updateSortButtons(){
  document.querySelectorAll(".sort-btn").forEach(b=>b.classList.toggle("active", b.dataset.sort === collSort));
}
document.querySelectorAll(".sort-btn").forEach(b=>b.addEventListener("click", ()=>{
  collSort = b.dataset.sort;
  localStorage.setItem("pdp_collsort", collSort);
  updateSortButtons();
  renderCollection();
}));
updateSortButtons();

function renderCollection(){
  const grid = document.getElementById("collectionGrid");
  grid.innerHTML = "";
  let owned = 0;
  sortedCards().forEach(c=>{
    const entry = collection[c.name];
    if(entry) owned++;
    const div = document.createElement("div");
    div.className = `card r-${c.rarity}` + (!entry ? " locked" : "");
    div.style.animation = "none"; div.style.opacity = 1;
    if(entry && c.image){
      div.style.backgroundImage = `linear-gradient(rgba(0,0,0,.1),rgba(0,0,0,.55)), url('${c.image}')`;
    }
    if(!entry){
      div.innerHTML = `<span class="rar">${labels[c.rarity]}</span><div class="name">?</div>`;
    }else{
      const level = entry.level;
      const rarity = entry.rarity;
      const threshold = LEVEL_THRESHOLDS[level];
      const cost = LEVEL_COSTS[rarity]?.[level];
      const canLevelUp = threshold && entry.count >= threshold;
      const isMax = !threshold;
      const progress = threshold ? `${entry.count}/${threshold}` : "MAX";
      const stars = Array.from({length: level}, (_,i)=>`<span class="star ${i===4 ? "star5" : ""}">★</span>`).join("");
      div.innerHTML = `<span class="rar">${labels[c.rarity]}</span><div class="stars">${stars}</div><div class="name">${c.name}</div>${canLevelUp ? `<button class="lvlup-btn" data-name="${c.name}">⬆ Niv. ${level+1} — 🪙${cost}</button>` : progressHTML(c.name)}`;
      div.style.cursor = "pointer";
      div.addEventListener("click", (e)=>{
        if(e.target.classList.contains("lvlup-btn")) return;
        openCardZoom(c, entry);
      });
      if(isMax){
        div.classList.add("maxed");
        div.style.animation = "";   // retire le "none" posé plus haut, sinon le halo ne joue pas
        addSparkles(div, 6);
      }
    }
    grid.appendChild(div);
  });
  document.getElementById("collStats").textContent = `${owned}/${cards.length}`;
  grid.querySelectorAll(".lvlup-btn").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const name = btn.dataset.name;
      const entry = collection[name];
      const threshold = LEVEL_THRESHOLDS[entry.level];
      const cost = LEVEL_COSTS[entry.rarity]?.[entry.level];
      if(!threshold || entry.count < threshold) return;
      if(coins < cost){ alert(`Pas assez de pièces — il te faut 🪙${cost} (tu as 🪙${coins})`); return; }
      coins -= cost;
      entry.count -= threshold; // le surplus de copies est reporté au niveau suivant
      entry.level += 1;
      myScore = computeScore();
      saveProgress();
      updateScoreDisplay();
      renderCollection();
    });
  });
}

// ---- Firebase (auth + classement) ----
const firebaseConfig = {
  apiKey: "AIzaSyDkBjbMuD-yT7yUl4i5Hs9pb0iYxD3fz4A",
  authDomain: "pack-aba2f.firebaseapp.com",
  projectId: "pack-aba2f",
  storageBucket: "pack-aba2f.firebasestorage.app",
  messagingSenderId: "647377058412",
  appId: "1:647377058412:web:f566d2d5b690ef8da93649"
};
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const firestore = firebase.firestore();

function usernameToEmail(u){
  return u.toLowerCase().replace(/[^a-z0-9_-]/g, "") + "@pack.local";
}
function setAccountStatus(msg, isError){
  const el = document.getElementById("accountHint");
  el.textContent = msg;
  el.style.color = isError ? "#ff6b6b" : "";
  el.style.display = msg ? "" : "none";
}
function setLoggedInUI(loggedIn){
  document.getElementById("userInput").disabled = loggedIn;
  document.getElementById("passInput").style.display = loggedIn ? "none" : "";
  document.getElementById("signupBtn").style.display = loggedIn ? "none" : "";
  document.getElementById("loginBtn").style.display = loggedIn ? "none" : "";
  document.getElementById("logoutBtn").style.display = loggedIn ? "" : "none";
}

document.getElementById("signupBtn").addEventListener("click", async ()=>{
  const u = document.getElementById("userInput").value.trim();
  const pass = document.getElementById("passInput").value;
  if(!u || u.length < 3){ setAccountStatus("Identifiant trop court (3 caractères min).", true); return; }
  if(!pass || pass.length < 6){ setAccountStatus("Mot de passe trop court (6 caractères min).", true); return; }
  pendingPseudo = u.slice(0,16);   // avant le await : onAuthStateChanged peut se déclencher avant la suite
  try{
    await auth.createUserWithEmailAndPassword(usernameToEmail(u), pass);
    localStorage.setItem("pdp_pseudo", pendingPseudo);
  }catch(err){
    pendingPseudo = "";
    setAccountStatus(err.code === "auth/email-already-in-use" ? "Cet identifiant est déjà pris." : "Erreur : " + err.message, true);
  }
});

document.getElementById("loginBtn").addEventListener("click", async ()=>{
  const u = document.getElementById("userInput").value.trim();
  const pass = document.getElementById("passInput").value;
  if(!u || !pass){ setAccountStatus("Renseigne ton identifiant et ton mot de passe.", true); return; }
  pendingPseudo = u.slice(0,16);
  try{
    await auth.signInWithEmailAndPassword(usernameToEmail(u), pass);
    localStorage.setItem("pdp_pseudo", pendingPseudo);
  }catch(err){
    pendingPseudo = "";
    setAccountStatus("Identifiant ou mot de passe incorrect.", true);
  }
});

document.getElementById("logoutBtn").addEventListener("click", ()=>{
  if(lotteryPot > 0) lotteryCash();
  auth.signOut();
});

function migrateCollection(coll){
  const out = (coll && typeof coll === "object") ? {...coll} : {};
  const now = Date.now();

  for(const k in out){
    const card = cards.find(c => c.name === k);
    const old = typeof out[k] === "object" && out[k] ? out[k] : {};
    const rarity = old.rarity || card?.rarity || "";
    const maxHp = cardMaxHp({rarity}, null);

    if(typeof out[k] === "number"){
      out[k] = {
        count: out[k],
        level: 1,
        rarity,
        hp: maxHp,
        hpUpdatedAt: now
      };
    }
    else if(!out[k] || typeof out[k] !== "object"){
      delete out[k];
    }
    else{
      out[k] = {
        count: Math.max(0, Number(old.count) || 0),
        level: Math.max(1, Number(old.level) || 1),
        rarity,
        hp: Math.max(0, Math.min(maxHp,
          Number.isFinite(Number(old.hp)) ? Number(old.hp) : maxHp
        )),
        hpUpdatedAt: Number(old.hpUpdatedAt) || now
      };
    }
  }

  return out;
}


auth.onAuthStateChanged(async (user)=>{
  startLeaderboard();
  startCoinBoard();
  if(user){
    uid = user.uid;
    setLoggedInUI(true);
    pseudo = pendingPseudo || (user.email || "").replace("@pack.local","");
    packTimes = {commun:0, rarete:0, mega:0};

    // affichage instantané depuis le cache local propre à ce compte, le temps de récupérer Firestore
    const cached = loadLocalCache();
    if(cached){
      pseudo = cached.pseudo || pseudo;
      myScore = cached.score || 0;
      coins = cached.coins || 0;
      packsOpened = cached.packsOpened || 0;
      collection = migrateCollection(cached.collection);
      lastDaily = cached.lastDaily || "";
      weeklyBest = cached.weeklyBest || null;
      bossProgress = cached.bossProgress || {};
      mergePackTimes(cached.packTimes);
      myScore = computeScore();
    }
    document.getElementById("userInput").value = pseudo;
    updateScoreDisplay();
    updatePackCount();
    setAccountStatus("");

    // Firestore est la source distante de vérité pour CE UID.
    let remoteLoaded = false;
    try{
      const doc = await firestore.collection("scores").doc(uid).get();
      if(doc.exists){
        const d = doc.data() || {};
        pseudo = d.pseudo || pseudo;
        myScore = Number(d.score) || 0;
        coins = Number(d.coins) || 0;
        packsOpened = Number(d.packsOpened) || 0;
        collection = migrateCollection(d.collection);
        lastDaily = d.lastDaily || "";
        weeklyBest = d.weeklyBest || null;
        bossProgress = d.bossProgress || {};
        mergePackTimes(d.packTimes);
        document.getElementById("userInput").value = pseudo;
        myScore = computeScore();
        remoteLoaded = true;
      }
    }catch(e){
      console.error("Lecture Firestore impossible:", e);
    }

    // reprend les anciens timers du localStorage (une seule fois utile, puis tout passe par Firestore)
    migrateOldTimers();

    updateScoreDisplay();
    updatePackCount();
    refreshCooldowns();
    // Ne jamais écraser Firestore avec un cache potentiellement ancien si la lecture distante a échoué.
    if(remoteLoaded || !cached) await saveProgress();
    if(document.getElementById("view-collection").style.display !== "none") renderCollection();

    // à partir de maintenant, tout changement venant d'un autre appareil est appliqué en direct
    startSelfSync();
  }else{
    uid = null;
    resetLocalState();
    setLoggedInUI(false);
    setAccountStatus("Crée un compte (identifiant + mot de passe) pour sauvegarder ta progression et apparaître au classement.");
  }
});

// ---- Cooldowns ----
let packBusy = false;
const PACKS = {
  commun:  {cooldownMs: 45*1000, count:1, label:"Pack Commun",  btnId:"openCommunBtn", cdId:"cdCommun"},
  rarete:  {cooldownMs: 10*60*1000, count:3, label:"Pack Rareté",  btnId:"openRareteBtn", cdId:"cdRarete"},
  mega:  {cooldownMs: 60*60*1000, count:5, label:"Pack Mega",  btnId:"openMegaBtn", cdId:"cdMega"}
};
// Les timers vivent dans packTimes, synchronisé via Firestore (scores/{uid}.packTimes).
function lastOpen(key){ return packTimes[key] || 0; }
function setLastOpen(key){
  const now = Date.now();
  packTimes[key] = now;
  if(uid){
    // écriture immédiate et ciblée : seul ce pack est modifié, les autres timers ne sont pas touchés
    firestore.collection("scores").doc(uid)
      .set({packTimes: {[key]: now}}, {merge:true})
      .catch(e=>console.error("Sauvegarde timer:", e));
  }
}
function remainingMs(key){
  const elapsed = Date.now() - lastOpen(key);
  return Math.max(0, PACKS[key].cooldownMs - elapsed);
}
function fmt(ms){
  const s = Math.ceil(ms/1000);
  const m = Math.floor(s/60);
  const sec = s%60;
  return `${m}:${sec.toString().padStart(2,"0")}`;
}
function refreshCooldowns(){
  for(const key of Object.keys(PACKS)){
    const p = PACKS[key];
    const rem = remainingMs(key);
    const btn = document.getElementById(p.btnId);
    const cd = document.getElementById(p.cdId);
    if(rem > 0 || packBusy){
      btn.disabled = true;
      cd.textContent = rem > 0 ? "Disponible dans " + fmt(rem) : "";
    }else{
      btn.disabled = false;
      cd.textContent = "";
    }
  }
  refreshDaily();
}
setInterval(refreshCooldowns, 1000);
refreshCooldowns();

const GLOW_COLORS = {commune:"#9aa0b8", rare:"#3aa0ff", epique:"#c65bff", legendaire:"#ffb23a"};
const SUSPENSE_MS = {commune:700, rare:1400, epique:2100, legendaire:3000};

function sleep(ms){ return new Promise(r=>setTimeout(r, ms)); }

// barre + compteur "copies / seuil" de la carte (fromCount = ancien total, pour l'animation)
function progressHTML(name, fromCount){
  const e = collection[name];
  if(!e) return "";
  const th = LEVEL_THRESHOLDS[e.level];
  if(!th) return `<div class="prog ready"><div class="prog-bar"><span style="width:100%"></span></div><div class="prog-txt">NIVEAU MAX</div></div>`;
  const pct = n => Math.min(100, Math.round(n / th * 100));
  const start = fromCount === undefined ? e.count : fromCount;
  return `<div class="prog${e.count >= th ? " ready" : ""}"><div class="prog-bar"><span data-w="${pct(e.count)}" style="width:${pct(start)}%"></span></div><div class="prog-txt">${e.count}/${th}</div></div>`;
}
function animateProgress(root){
  root.querySelectorAll(".prog-bar span[data-w]").forEach(s=>{
    requestAnimationFrame(()=>requestAnimationFrame(()=>{ s.style.width = s.dataset.w + "%"; }));
  });
}
  
async function openPack(key){
  if(!uid){ document.getElementById("userInput").focus(); setAccountStatus("Connecte-toi ou crée un compte pour ouvrir un pack.", true); return; }
  if(remainingMs(key) > 0 || packBusy) return;
  packBusy = true;
  document.getElementById("openCommunBtn").disabled = true;
  document.getElementById("openRareteBtn").disabled = true;
  document.getElementById("openMegaBtn").disabled = true;
  const p = PACKS[key];
  const reveal = document.getElementById("reveal");
  reveal.className = "reveal";
  reveal.innerHTML = "";
  setLastOpen(key);

  // écran de révélation plein écran
  const overlay = document.createElement("div");
  overlay.className = "pack-overlay";
  overlay.innerHTML = `<div class="pack-counter"></div><div class="pack-stage"></div><div class="pack-hint"></div>`;
  document.body.appendChild(overlay);
  const stage = overlay.querySelector(".pack-stage");
  const counter = overlay.querySelector(".pack-counter");
  const hint = overlay.querySelector(".pack-hint");

  // On tire tout le pack d'abord, puis on trie de la moins rare à la plus rare.
  const RARITY_ORDER = {commune:0, rare:1, epique:2, legendaire:3};
  const draws = Array.from({length:p.count}, drawCard).sort((a,b)=>RARITY_ORDER[a.rarity]-RARITY_ORDER[b.rarity]);

  const drawn = [];
  const convertedFlags = [];   // true si la carte tirée était déjà au niveau max
  const gainList = [];          // points gagnés par carte (carte nouvelle uniquement)
  let gained = 0;
  let gainedCoins = 0;
  for(let i=0;i<p.count;i++){
    const c = draws[i];
    drawn.push(c);
    if(p.count > 1) counter.textContent = `${i+1} / ${p.count}`;

    // Phase 1 : carte mystère au premier plan, pulsation colorée selon la rareté
    stage.innerHTML = "";
    const div = document.createElement("div");
    div.className = `card r-${c.rarity} mystery spawn`;
    div.style.setProperty("--glow-color", GLOW_COLORS[c.rarity]);
    div.innerHTML = `<span class="qmark">?</span>`;
    stage.appendChild(div);

    await sleep(SUSPENSE_MS[c.rarity]);

    // Phase 2 : révélation de cette carte, seule au premier plan
    div.classList.remove("mystery","spawn");
    div.classList.add("flip-in");
    const entryNow = collection[c.name];
    const dupMax = !!entryNow && !LEVEL_THRESHOLDS[entryNow.level];   // déjà au niveau max
    convertedFlags.push(dupMax);
    const scoreGain = entryNow ? 0 : cardScore(c.rarity, 1);   // une carte déjà possédée ne rapporte pas de points
    gained += scoreGain;
    gainList.push(scoreGain);
    if(c.image){
      div.style.backgroundImage = `linear-gradient(rgba(0,0,0,.1),rgba(0,0,0,.55)), url('${c.image}')`;
    }
    div.innerHTML = `<span class="rar">${labels[c.rarity]}</span>${scoreGain ? `<span class="pts">+${scoreGain}</span>` : ""}<div class="name">${c.name}</div><div class="title">${dupMax ? "Niveau max → " + MAX_DUPLICATE_COINS*coinRewards[c.rarity] + " 🪙" : c.title}</div>`;
    if(c.rarity === "legendaire"){
      const flash = document.createElement("div");
      flash.className = "screen-flash";
      document.body.appendChild(flash);
      setTimeout(()=>flash.remove(), 550);

      // Effet d'orbes à l'ouverture d'une légendaire.
      div.classList.add("orb-card-glow");
      spawnOrbs(34, 1700);
      setTimeout(()=>div.classList.remove("orb-card-glow"), 1800);
    }
    if(dupMax){
      // pas de copie ajoutée : la récompense de ce tirage devient MAX_DUPLICATE_COINS × la récompense de la rareté
      gainedCoins += MAX_DUPLICATE_COINS*coinRewards[c.rarity] - coinRewards[c.rarity];
    }else{
      const prevCount = collection[c.name] ? collection[c.name].count : 0;
      const isNew = !collection[c.name];
      if(isNew){
        // Argent gagné uniquement pour une nouvelle carte.
        gainedCoins += coinRewards[c.rarity];
      }
      collection[c.name] = collection[c.name] || {count:0, level:1};
      collection[c.name].count += 1;
      // barre de progression sous la carte, animée de l'ancien total vers le nouveau
      div.insertAdjacentHTML("beforeend", progressHTML(c.name, prevCount));
      animateProgress(div);
    }

    if(i < p.count-1) await sleep(1000); // temps pour voir la carte avant la suivante
  }

  // Bilan du pack : toutes les cartes obtenues, résumées
  // Sauvegarder avant l'attente du clic, pour ne pas perdre la progression.
  myScore = computeScore();
  coins += gainedCoins;
  packsOpened += 1;
  saveProgress();
  updateScoreDisplay();
  updatePackCount();

  hint.textContent = "Touche pour continuer";
  await new Promise(r => overlay.addEventListener("click", r, {once:true}));
  overlay.remove();

  await sleep(150);
  reveal.className = "reveal";
  reveal.innerHTML = "";
  drawn.forEach((c,i)=>{
    const div = document.createElement("div");
    div.className = `card r-${c.rarity}`;
    if(c.image){
      div.style.backgroundImage = `linear-gradient(rgba(0,0,0,.1),rgba(0,0,0,.55)), url('${c.image}')`;
    }
    div.innerHTML = `<span class="rar">${labels[c.rarity]}</span>${gainList[i] ? `<span class="pts">+${gainList[i]}</span>` : ""}<div class="name">${c.name}</div><div class="title">${convertedFlags[i] ? "Niveau max → " + MAX_DUPLICATE_COINS*coinRewards[c.rarity] + " 🪙" : c.title}</div>${convertedFlags[i] ? "" : progressHTML(c.name)}</div>`;
    reveal.appendChild(div);
  });
  const recapTitle = document.createElement("div");
  recapTitle.className = "recap-title";
  recapTitle.textContent = `Bilan du dernier pack ouvert — ${p.count} carte(s)`;
  reveal.parentNode.insertBefore(recapTitle, reveal);
  const recapTotal = document.createElement("div");
  recapTotal.className = "recap-total";
  recapTotal.textContent = `🪙${gainedCoins}`;
  reveal.parentNode.insertBefore(recapTotal, reveal);
  // nettoyage des anciens bilans si un pack a déjà été ouvert avant
  document.querySelectorAll(".recap-title, .recap-total").forEach(el=>{
    if(el !== recapTitle && el !== recapTotal) el.remove();
  });

  refreshCooldowns();
  packBusy = false;
}
document.getElementById("openCommunBtn").addEventListener("click", ()=>openPack("commun"));
document.getElementById("openRareteBtn").addEventListener("click", ()=>openPack("rarete"));
document.getElementById("openMegaBtn").addEventListener("click", ()=>openPack("mega"));

// ---- Récompense du jour ----
function todayStr(){
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
}
function fmtHMS(ms){
  const s = Math.max(0, Math.ceil(ms/1000));
  const h = Math.floor(s/3600), m = Math.floor((s%3600)/60), sec = s%60;
  return `${h}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`;
}
function refreshDaily(){
  const btn = document.getElementById("dailyBtn");
  const info = document.getElementById("dailyInfo");
  const claimed = !!uid && lastDaily === todayStr();
  btn.disabled = claimed;
  if(claimed){
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()+1);
    info.textContent = "Déjà récupérée — prochaine dans " + fmtHMS(midnight - now);
  }else{
    info.textContent = "";
  }
}
function claimDaily(){
  if(!uid){ setAccountStatus("Connecte-toi pour récupérer ta récompense du jour.", true); return; }
  if(lastDaily === todayStr()) return;
  lastDaily = todayStr();
  coins += DAILY_REWARD;
  saveProgress();
  updateScoreDisplay();
  refreshDaily();
}
document.getElementById("dailyBtn").addEventListener("click", claimDaily);

// ---- Lottery : mise, quitte ou double ----
const LOTTERY_START_CHANCE = 0.44;   // première mise
const LOTTERY_DOUBLE_CHANCE = 0.55;  // quitte ou double
let lotteryPot = 0;                  // cagnotte en jeu (déjà retirée de tes pièces)
let lotteryBet = 0;                  // mise initiale de la manche, conservée jusqu'à l'encaissement
let weeklyBest = null;               // record personnel de bénéfice net pour la semaine en cours

// Clé de semaine ISO (lundi-dimanche), calculée en heure locale.
function currentWeekKey(date = new Date()){
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-S${String(week).padStart(2,"0")}`;
}
function renderWeeklyBest(docs){
  const el = document.getElementById("weeklyBest");
  if(!el) return;
  const week = currentWeekKey();
  const rows = (docs || [])
    .map(r => r.data || r)
    .filter(r => r.weeklyBest && r.weeklyBest.week === week && Number(r.weeklyBest.net) > 0)
    .sort((a,b) => Number(b.weeklyBest.net) - Number(a.weeklyBest.net));
  if(!rows.length){
    el.innerHTML = '<div class="empty">Aucun bénéfice net enregistré cette semaine.</div>';
    return;
  }
  const best = rows[0];
  const record = best.weeklyBest;
  const dateText = record.date ? new Date(record.date).toLocaleString("fr-FR") : "";
  el.innerHTML = `<div class="lottery-box" style="max-width:none;margin:10px 0">
    <div style="font-size:.85rem;color:var(--sub)">👑 ${escapeHtml(best.pseudo || "Joueur")}</div>
    <div style="font-size:1.8rem;font-weight:800;color:#45d483;margin:8px 0">+${Number(record.net).toLocaleString("fr-FR")} 🪙</div>
    <div style="font-size:.85rem">Mise : ${Number(record.bet)||0} 🪙 · Gain encaissé : ${Number(record.gain)||0} 🪙</div>
    ${dateText ? `<div style="font-size:.75rem;color:var(--sub);margin-top:6px">${dateText}</div>` : ""}
  </div>`;
}

function lotteryMsg(text, bad){
  const el = document.getElementById("lotMsg");
  el.textContent = text;
  el.className = "lot-msg" + (bad ? " bad" : "");
}
// mises rapides : moins de 500 pièces → 1/3/5/10, à partir de 500 → 1/10/50/100
function renderQuickBets(){
  const bets = coins < 500 ? [1,3,5,10] : [1,10,50,100];
  document.getElementById("lotQuick").innerHTML =
    bets.map(b=>`<button class="lot-chip" data-bet="${b}">${b}</button>`).join("") +
    `<button class="lot-chip" data-bet="max">Tout</button>`;
}
function updateLotteryUI(){
  renderQuickBets();
  document.getElementById("lotCoins").textContent = coins;
  document.getElementById("lotPot").textContent = lotteryPot;
  const inRound = lotteryPot > 0;
  document.getElementById("lotSetup").style.display = inRound ? "none" : "";
  document.getElementById("lotRound").style.display = inRound ? "" : "none";
}
function lotteryStart(){
  if(!uid){ setAccountStatus("Connecte-toi pour jouer à la lottery.", true); return; }
  if(lotteryPot > 0) return;
  const bet = Math.floor(Number(document.getElementById("lotBet").value));
  if(!(bet >= 1)){ lotteryMsg("Mise invalide.", true); return; }
  if(bet > coins){ lotteryMsg(`Pas assez de pièces (tu as ${coins} 🪙).`, true); return; }
  coins -= bet;
  lotteryBet = bet;
  if(Math.random() < LOTTERY_START_CHANCE){
    lotteryPot = bet * 2;
    lotteryMsg(`Gagné ! La cagnotte passe à ${lotteryPot} 🪙. Encaisse, ou tente le quitte ou double.`);
  }else{
    lotteryMsg(`Perdu... −${bet} 🪙.`, true);
  }
  saveProgress(); updateScoreDisplay(); updateLotteryUI();
}
function lotteryDouble(){
  if(lotteryPot <= 0) return;
  if(Math.random() < LOTTERY_DOUBLE_CHANCE){
    lotteryPot *= 2;
    lotteryMsg(`Double ! La cagnotte monte à ${lotteryPot} 🪙.`);
  }else{
    lotteryMsg(`Perdu... la cagnotte de ${lotteryPot} 🪙 part en fumée.`, true);
    lotteryPot = 0;
  }
  updateLotteryUI();
}
function lotteryCash(){
  if(lotteryPot <= 0) return;
  const gain = lotteryPot;
  const net = gain - lotteryBet;
  coins += gain;
  if(net > 0){
    const week = currentWeekKey();
    if(!weeklyBest || weeklyBest.week !== week || net > Number(weeklyBest.net || 0)){
      weeklyBest = {week, net, bet:lotteryBet, gain, date:Date.now()};
    }
  }
  lotteryMsg(`Encaissé : +${gain} 🪙 ! Bénéfice net : ${net >= 0 ? "+" : ""}${net} 🪙.`);
  lotteryPot = 0;
  lotteryBet = 0;
  saveProgress(); updateScoreDisplay(); updateLotteryUI();
  // Met à jour le record partagé dès que le document Firestore est sauvegardé.
  if(typeof unsubscribeCoinBoard !== "undefined") startCoinBoard();
}
document.getElementById("lotPlay").addEventListener("click", lotteryStart);
document.getElementById("lotDouble").addEventListener("click", lotteryDouble);
document.getElementById("lotCash").addEventListener("click", lotteryCash);
document.getElementById("lotQuick").addEventListener("click", e=>{
  const b = e.target.closest(".lot-chip");
  if(!b) return;
  document.getElementById("lotBet").value = b.dataset.bet === "max" ? coins : Number(b.dataset.bet);
});
// avertit si on quitte la page avec une cagnotte en jeu (elle serait perdue)
window.addEventListener("beforeunload", e=>{
  if(lotteryPot > 0){ e.preventDefault(); e.returnValue = ""; }
});

// ================= ONGLET BOSS =================
// ---- À PERSONNALISER ----
// name : nom du boss (affiché dans la bulle une fois débloqué) · hp : cœurs du boss
// need : nombre de cartes DIFFÉRENTES découvertes à avoir, par rareté (commune / rare / epique / legendaire)
const BOSSES = [
  {id:"boss 1", name:"Boss 1", hp:20, requiredLevel: 1, need:[{rarity:"commune", n:8}, {rarity:"rare", n:4}, {rarity:"epique", n:1}]},
  {id:"boss 2", name:"Boss 2", hp:40, requiredLevel: 2, need:[{rarity:"commune", n:6, level:2}, {rarity:"rare", n:6}, {rarity:"epique", n:4}]},
  {id:"boss 3", name:"Boss 3", hp:70, requiredLevel: 3, need:[{rarity:"commune", n:6, level:3}, {rarity:"rare", n:6, level:2}, {rarity:"epique", n:5}, {rarity:"legendaire", n:1}]},
];
const CARD_HP = 5;      // cœurs d'une carte
const DECK_SIZE = 3;    // cartes dans le deck
const FIGHT_RULES = {attackDamage:1, defenseHeal:2, sneakyDamage:3};   // attaque bat sournois / défense bat attaque / sournois bat défense
function cardMaxHp(c, entry){
  // Récupère la rareté de la carte
  const rarity = (c?.rarity || entry?.rarity || "").toLowerCase();
  if(rarity === "commune") return 3;
  if(rarity === "rare") return 4;
  if(rarity === "epique") return 5;
  if(rarity === "legendaire") return 5;
  return CARD_HP;
}   // ex : CARD_HP + entry.level - 1 pour que le niveau donne plus de vie


function regenerateCardHp(entry, card){
  if(!entry) return;
  const now = Date.now();
  const max = cardMaxHp(card, entry);

  // Sécurise les PV enregistrés
  entry.hp = Math.max(0, Math.min(max, Number(entry.hp) || 0));
  entry.hpUpdatedAt = Number(entry.hpUpdatedAt) || now;

  // Une carte pleine ne stocke pas de temps d'avance
  if(entry.hp >= max){
    entry.hp = max;
    entry.hpUpdatedAt = now;
    return;
  }
  // Récupère 1 PV par heure complète
  const elapsed = Math.max(0, now - entry.hpUpdatedAt);
  const recovered = Math.floor(elapsed / 3600000);
  if(recovered > 0){
    entry.hp = Math.min(max, entry.hp + recovered);
    entry.hpUpdatedAt += recovered * 3600000;

    if(entry.hp >= max){
      entry.hpUpdatedAt = now;
    }
  }
}

async function onBossVictory(index, boss){
  // Récompenses en pièces selon la difficulté du boss
  const reward = [10, 25, 50, 75][index];
  coins += reward;
  bossProgress[boss.id] = boss.hp;
  // Sauvegarde les pièces et la collection
  await saveProgress();
  // Actualise l'affichage du score
  updateScoreDisplay();

  bossFight.reward = reward;
  bossFight.victoryName = boss.name;
}
const BOSS_RARITY_LABEL = {commune:"Communes", rare:"Rares", epique:"Épiques", legendaire:"Légendaires"};
const BOSS_ACTIONS = {
  attack:  {label:"Attaque",  icon:"⚔️", sub:`−${FIGHT_RULES.attackDamage} ❤️ au sournois`},
  defense: {label:"Défense",  icon:"🛡️", sub:`+${FIGHT_RULES.defenseHeal} ❤️ contre l’attaque`},
  sneaky:  {label:"Sournois", icon:"🥷", sub:`−${FIGHT_RULES.sneakyDamage} ❤️ à la défense`}
};
const BOSS_BEATS = {attack:"sneaky", defense:"attack", sneaky:"defense"};   // la clé bat la valeur
 
let bossScreen = "road";   // road | select | fight
let bossSel = -1;
let bossPicked = [];
let bossFight = null;
function bossReset(){ bossScreen = "road"; bossSel = -1; bossPicked = []; bossFight = null; }
 
function bossNeeds(b)
{
  if(Array.isArray(b.need)) return b.need.map(x => ({rarity:x.rarity, n:x.n, level:x.level || 1}));
  return Object.entries(b.need || {}).map(([rarity,n]) => ({rarity, n, level:1}));   // ancien format {commune:5}
}
// nombre de cartes de cette rareté possédées au niveau demandé OU PLUS
function bossCount(rarity, level)
{
  let n = 0;
  for(const c of cards){
    const e = collection[c.name];
    if(c.rarity === rarity && e && (Number(e.level) || 1) >= level) n++;
  }
  return n;
}
function bossReady(b){ return bossNeeds(b).every(r => bossCount(r.rarity, r.level) >= r.n); }
const bossReqLabel = r => BOSS_RARITY_LABEL[r.rarity] + (r.level > 1 ? ` niv. ${r.level}+` : "");
const bossHearts = (hp, max) => "❤️".repeat(Math.max(0, hp)) + "🖤".repeat(Math.max(0, max - hp));
const bossBg = c => c.image ? `style="background-image:linear-gradient(rgba(0,0,0,.1),rgba(0,0,0,.55)), url('${c.image}')"` : "";
 
function renderBoss()
{
  const area = document.getElementById("bossArea");
  if(bossScreen === "select") return renderBossSelect(area);
  if(bossScreen === "fight") return renderBossFight(area);
  renderBossRoad(area);
}

//affiche ecran de route des boss

function renderBossRoad(area) {
  // Conteneur général : chemin à gauche, informations à droite
  let html = `<div class="boss-layout"><div class="boss-road">`;
  BOSSES.forEach((b, i) => {
    const open = bossReady(b);
    if (i > 0) {
      html += `<div class="boss-link${open ? "" : " locked"}"></div>`;
    }
    html += `<button class="boss-node${open ? "" : " locked"}"
      data-i="${i}"
      aria-pressed="${i === bossSel}"
      aria-label="${open ? escapeHtml(b.name) + " (prêt à combattre)" : "Boss verrouillé"}">
      <span class="bn-name">${open ? escapeHtml(b.name) : "???"}</span>
      ${open ? '<span class="bn-badge" aria-hidden="true">⚔️</span>' : ""}
    </button>`;
  });
  // PROCHAINEMENT reste dans le chemin
  html += `<div class="boss-dashes" aria-hidden="true"></div>
    <div class="boss-soon">PROCHAINEMENT</div></div>`;
  // Informations du boss à droite
  if (bossSel < 0) {
    html += `<div class="boss-info">
      <span class="boss-hint">Touche un boss pour voir les cartes requises.</span>
    </div>`;
  } else {
    const b = BOSSES[bossSel], ok = bossReady(b);
    const rows = bossNeeds(b).map(r => {
      const have = bossCount(r.rarity, r.level);
      const met = have >= r.n;
      return `<div class="boss-req${met ? " met" : ""}">
        <span class="boss-dot" style="background:var(--${r.rarity})"></span>
        <span class="boss-rl">${bossReqLabel(r)}</span>
        <span class="boss-rc">${met ? "✓ " : ""}${Math.min(have, r.n)}/${r.n}</span>
      </div>`;
    }).join("");
    html += `<div class="boss-info">
      <span class="boss-name${ok ? "" : " locked"}">${ok ? escapeHtml(b.name) : "???"}</span>
      <div class="boss-need">Cartes requises</div>
      <div class="boss-reqs">${rows}</div>
      <button class="open-btn boss-fight" id="bossFightBtn" ${ok ? "" : "disabled"}>⚔️ Fight</button>
      <div class="boss-fhint">${ok ? "Tout est prêt, choisis ton deck !" : "Il te manque encore des cartes."}</div>
    </div>`;
  }
  // Ferme le conteneur général
  html += `</div>`;
  area.innerHTML = html;
}


// Determine le texte du temps restant avant prochain PV
function hpRechargeText(entry){
  if(entry.hp >= cardMaxHp(null, entry)) return "full life";
  const elapsed = Date.now() - entry.hpUpdatedAt;
  const remaining = Math.max(0, 3600000 - (elapsed % 3600000));
  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  return `+1 dans ${minutes}min`;
  //return `+1 dans ${minutes}min ${seconds}s`;
}

// affiche ecran de selection de cartes pour le combat
function renderBossSelect(area){
  const b = BOSSES[bossSel];
  const mine = cards.filter(c =>
    collection[c.name] &&
    collection[c.name].level >= b.requiredLevel
  );
  // Met à jour la régénération avant d'afficher les cartes.
  mine.forEach(c => regenerateCardHp(collection[c.name], c));
  // Retire automatiquement les cartes qui ne sont plus disponibles.
  bossPicked = bossPicked.filter(n =>
    mine.some(c => c.name === n && collection[c.name].hp > 0)
  );
  const grid = mine.length < DECK_SIZE
    ? `<div class="empty">Il te faut au moins ${DECK_SIZE} cartes pour constituer un deck.</div>`
    : `<div class="bf-grid">` + mine.map(c => {
        const entry = collection[c.name];
        const sel = bossPicked.includes(c.name);
        const max = Math.max(1, cardMaxHp(c, entry));
        const hp = entry.hp;
        const ko = hp <= 0;

        return `<button class="bfcard bf-pick r-${c.rarity}${sel ? " sel" : ""}${ko ? " ko" : ""}"
          data-n="${escapeHtml(c.name)}"
          aria-pressed="${sel}"
          ${ko ? "disabled" : ""}
          ${bossBg(c)}>
          <span class="bf-rar">${labels[c.rarity]}</span>
          <span class="bf-tick">✓</span>
          <div class="bf-nm">${escapeHtml(c.name)}</div>
          <div class="bf-hh">${bossHearts(hp, max)}</div>
          <div class="bf-hptxt">${hpRechargeText(collection[c.name])}</div>
          ${ko ? `<div class="bf-ko">💀 KO</div>` : ""}
        </button>`;
      }).join("") + `</div>`;
  area.innerHTML = `<button class="bf-back" id="bfBackRoad">← Retour aux boss</button>
    <div class="bf-panel bf-boss"><div class="bf-bubble">${escapeHtml(b.name)}</div>
    <div class="bf-bosshp">
      <div class="bf-hpbar">
        <span style="width:${((bossProgress[b.id] ?? b.hp) / b.hp) * 100}%"></span>
      </div>
    </div>
    <div class="bf-hptxt">❤️ ${bossProgress[b.id] ?? b.hp}/${b.hp}</div></div></div>
    <div class="bf-reward">🏆 Récompense : +${[10, 25, 50][bossSel]} 🪙</div>
    <div class="bf-sub">Choisis ${DECK_SIZE} cartes pour ton deck</div>
    ${grid}
    <div class="bf-count">${bossPicked.length}/${DECK_SIZE} cartes choisies</div>
    <button class="open-btn" id="bfGo" ${bossPicked.length === DECK_SIZE ? "" : "disabled"}>⚔️ Lancer le combat</button>`;
}
 
function bossStartFight(){
  const b = BOSSES[bossSel];
  // Vérifie que le deck contient 3 cartes distinctes.
  if(bossPicked.length !== DECK_SIZE ||
     new Set(bossPicked).size !== DECK_SIZE){
    bossScreen = "select";
    return renderBoss();
  }
  const deck = bossPicked.map(n => {
    const c = cards.find(x => x.name === n);
    const entry = collection[n];
    // Vérifie que la carte existe et possède encore des PV.
    if(!c || !entry || entry.level < b.requiredLevel){
      return null;
    }
    regenerateCardHp(entry, c);
    if(entry.hp <= 0){
      return null;
    }
    const max = Math.max(1, cardMaxHp(c, entry));
    return {c, hp: Math.min(max, entry.hp), max};
  });
  // Annule le lancement si une carte n'est pas valide.
  if(deck.some(d => !d)){
    bossScreen = "select";
    return renderBoss();
  }
  bossFight = {
    deck,
    active:0, 
    bossHp: bossProgress[b.id] ?? b.hp,
    lastP:null, lastB:null, streakP:0, streakB:0,
    shown:null, win:null, busy:false, over:null,
    log:"À toi de jouer : choisis ta première action."
  };
  bossScreen = "fight";
  renderBoss();
}

// affiche ecran de combat
function renderBossFight(area){
  const f = bossFight, b = BOSSES[bossSel];
  const pct = Math.max(0, f.bossHp) / b.hp * 100;
  const deck = f.deck.map((d,i) => {
    const cls = d.hp <= 0 ? "dead" : (i === f.active ? "active" : "wait");
    return `<div class="bfcard r-${d.c.rarity} ${cls}" ${i === f.active ? 'id="bfActive"' : ""} ${bossBg(d.c)}><span class="bf-rar">${labels[d.c.rarity]}</span><div class="bf-nm">${escapeHtml(d.c.name)}</div><div class="bf-hh">${bossHearts(d.hp, d.max)}</div></div>`;
  }).join("");
  const cp = f.shown ? BOSS_ACTIONS[f.shown.p].icon : "❔";
  const cb = f.shown && f.shown.b ? BOSS_ACTIONS[f.shown.b].icon : "❔";
  const wc = f.win === "me" ? ["win","lose"] : f.win === "boss" ? ["lose","win"] : ["",""];
  const acts = Object.entries(BOSS_ACTIONS).map(([k,a]) => {
    // Bloque uniquement la 3e utilisation consécutive.
    const banned = k === f.lastP && f.streakP >= 2;
    return `<button class="bf-act" data-a="${k}" ${f.busy || f.over || banned ? "disabled" : ""}><span class="bf-ico">${a.icon}</span>${a.label}<small>${banned ? "pas 3 fois de suite" : a.sub}</small></button>`;
  }).join("");
  area.innerHTML = `
    <div class="bf-panel bf-boss" id="bfBossPanel"><div class="bf-bubble">${escapeHtml(b.name)}</div>
      <div class="bf-bosshp" id="bfBossHp"><div class="bf-hpbar"><span style="width:${pct}%"></span></div><div class="bf-hptxt">❤️ ${Math.max(0, f.bossHp)}/${b.hp}</div></div></div>
    <div class="bf-versus">
      <div><div class="bf-choice ${wc[0]}">${cp}</div><div class="bf-who">Toi</div></div>
      <div class="bf-vs">VS</div>
      <div><div class="bf-choice ${wc[1]}">${cb}</div><div class="bf-who">Boss</div></div>
    </div>
    <div class="bf-log" aria-live="polite">${f.log}</div>
    <div class="bf-deck">${deck}</div>
    <div class="bf-actions">${acts}</div>
    <div class="bf-rules">⚔️ bat 🥷 · 🛡️ bat ⚔️ · 🥷 bat 🛡️<br>Pas deux fois de suite la même action (le boss non plus).</div>
    ${f.over ? bossEndBox() : ""}`;
}
 
function bossEndBox(){
  const f = bossFight, won = f.over === "win", b = BOSSES[bossSel];
  const left = f.deck.filter(d => d.hp > 0).length;
  return `<div class="bf-end">
    <div class="bf-endbox">
      <h2>${won ? "🏆 Victoire !" : "💀 Défaite"}</h2>
      <p>${won
        ? `${escapeHtml(b.name)} est vaincu ! Il te reste ${left} carte(s) en vie.`
        : `Tes ${DECK_SIZE} cartes sont tombées face à ${escapeHtml(b.name)}.`
      }</p>

      ${won ? `<div class="bf-reward-win">
        🪙 +${f.reward} pièces remportées !
      </div>` : ""}

      <button class="open-btn" id="bfChange">Changer de deck</button>
      <button class="open-btn" id="bfLeave">Retour aux boss</button>
      </div>
  </div>`;
}
 
function bossFloat(id, text, kind){
  const el = document.getElementById(id);
  if(!el) return;
  const s = document.createElement("span");
  s.className = "bf-float " + kind;
  s.textContent = text;
  el.appendChild(s);
  setTimeout(() => s.remove(), 1200);
}
function bossShake(id){
  const el = document.getElementById(id);
  if(el){ el.classList.add("bf-shake"); setTimeout(() => el.classList.remove("bf-shake"), 400); }
}
 
async function bossPlay(a){
  const f = bossFight, b = BOSSES[bossSel];
  if(!f || f.busy || f.over) return;
  // Interdit une 3e action identique consécutive
  if(a === f.lastP && f.streakP >= 2) return;
  f.busy = true;
  
  // Le boss ne peut pas répéter une action plus de 2 fois
  const opts = Object.keys(BOSS_ACTIONS).filter(k =>
    !(k === f.lastB && f.streakB >= 2)
  );
  const bAct = opts[Math.floor(Math.random() * opts.length)];
  f.shown = {p:a, b:null}; f.win = null; f.log = "Le boss réfléchit…";
  renderBoss();
  await sleep(700);
 
  f.shown.b = bAct;
  // Compte les actions identiques du joueur à la suite
  if(a === f.lastP){
    f.streakP = f.streakP + 1;
  }else{
    f.streakP = 1;
  }
  // Compte les actions identiques du boss à la suite
  if(bAct === f.lastB){
    f.streakB = f.streakB + 1;
  }else{
    f.streakB = 1;
  }
  f.lastP = a;
  f.lastB = bAct;
  const R = FIGHT_RULES;
  let text = "Même choix : il ne se passe rien.", fx = null;
  if(a !== bAct){
    const meWins = BOSS_BEATS[a] === bAct;
    const w = meWins ? a : bAct;
    f.win = meWins ? "me" : "boss";
    const card = f.deck[f.active];
    if(w === "attack"){
      fx = {t: meWins ? "boss" : "me", d:-R.attackDamage};
      text = meWins ? `Ton attaque surprend son coup sournois : −${R.attackDamage} ❤️ pour le boss.` : `Son attaque surprend ton coup sournois : −${R.attackDamage} ❤️ pour ta carte.`;
    }else if(w === "sneaky"){
      fx = {t: meWins ? "boss" : "me", d:-R.sneakyDamage};
      text = meWins ? `Ton coup sournois perce sa défense : −${R.sneakyDamage} ❤️ pour le boss.` : `Son coup sournois perce ta défense : −${R.sneakyDamage} ❤️ pour ta carte.`;
    }else{
      fx = {t: meWins ? "me" : "boss", d:R.defenseHeal};
      text = meWins ? `Ta défense bloque son attaque : +${R.defenseHeal} ❤️ pour ta carte.` : `Sa défense bloque ton attaque : +${R.defenseHeal} ❤️ pour le boss.`;
    }
    if(fx.t === "boss"){
      const before = f.bossHp;
      f.bossHp = Math.min(b.hp, f.bossHp + fx.d);
      fx.real = f.bossHp - before;
    }else{
      const before = card.hp;
      card.hp = Math.min(card.max, card.hp + fx.d);
      fx.real = card.hp - before;
    }
    if(fx.d > 0 && fx.real === 0) text += " (déjà au maximum)";
  }
  f.log = text;
  renderBoss();
  if(fx){
    const id = fx.t === "boss" ? "bfBossHp" : "bfActive";
    if(fx.real !== 0) bossFloat(id, (fx.real > 0 ? "+" : "") + fx.real + " ❤️", fx.real > 0 ? "heal" : "dmg");
    if(fx.real < 0) bossShake(fx.t === "boss" ? "bfBossPanel" : "bfActive");
  }
  await sleep(1000);
  
  // Sauvegarde les PV de toutes les cartes du deck.
  for(const d of f.deck){
    const entry = collection[d.c.name];
    if(entry){
      // Ne réinitialise le délai de régénération que si les PV ont changé.
      if(entry.hp !== d.hp){
        entry.hp = d.hp;
        entry.hpUpdatedAt = Date.now();
      }
    }
  }
  // Conserve les PV du boss après chaque tour.
  bossProgress[b.id] = f.bossHp;
  await saveProgress();
  
  if(f.bossHp <= 0){
    f.over = "win";
    await onBossVictory(bossSel, b);
  }else if(f.deck[f.active].hp <= 0){
    const k = f.deck[f.active].c.name;
    const next = f.deck.findIndex(d => d.hp > 0);
    if(next === -1){ f.over = "lose"; }
    else{ f.active = next; f.log = `💀 ${k} est KO ! ${f.deck[next].c.name} prend le relais.`; }
  }
  f.busy = false;
  if(bossScreen === "fight") renderBoss();
}
 
// un seul écouteur pour tout l'onglet (survit aux re-rendus)
document.getElementById("bossArea").addEventListener("click", e => {
  const t = e.target;
  const node = t.closest(".boss-node");
  if(node){
    const i = Number(node.dataset.i);
    bossSel = (bossSel === i) ? -1 : i;
    return renderBoss();
  }
  if(t.closest("#bossFightBtn")){
    if(bossSel < 0 || !bossReady(BOSSES[bossSel])) return;
    bossPicked = []; bossScreen = "select";
    return renderBoss();
  }
  const pick = t.closest(".bf-pick");
  if(pick){
    const n = pick.dataset.n;
    if(bossPicked.includes(n)) bossPicked = bossPicked.filter(x => x !== n);
    else if(bossPicked.length < DECK_SIZE) bossPicked.push(n);
    return renderBoss();
  }
  if(t.closest("#bfGo")){ if(bossPicked.length === DECK_SIZE) bossStartFight(); return; }
  if(t.closest("#bfBackRoad")){ bossScreen = "road"; return renderBoss(); }
  const act = t.closest(".bf-act");
  if(act) return bossPlay(act.dataset.a);
  if(t.closest("#bfChange")){ bossPicked = []; bossFight = null; bossScreen = "select"; return renderBoss(); }
  if(t.closest("#bfLeave")){ bossFight = null; bossScreen = "road"; return renderBoss(); }
});

// ---- Leaderboard partagé (Firestore) ----
let unsubscribeLeaderboard = null;
function startLeaderboard(){
  if(unsubscribeLeaderboard){ unsubscribeLeaderboard(); unsubscribeLeaderboard = null; }
  unsubscribeLeaderboard = firestore.collection("scores")
    .orderBy("score","desc").limit(15)
    .onSnapshot(snap=>{
      renderLeaderboard(snap.docs.map(d=>d.data()));
    }, err=>{
      console.error("Classement:", err);
      document.getElementById("leaderboard").innerHTML =
        '<div class="empty">Classement indisponible (' + (err.code || "erreur") + ').</div>';
    });
}
startLeaderboard();
// ---- Classement des pièces (Firestore) ----
let unsubscribeCoinBoard = null;
function startCoinBoard(){
  if(unsubscribeCoinBoard){ unsubscribeCoinBoard(); unsubscribeCoinBoard = null; }
  unsubscribeCoinBoard = firestore.collection("scores")
    .orderBy("coins","desc").limit(15)
    .onSnapshot(snap=>{
      const docs = snap.docs.map(d=>d.data());
      renderCoinBoard(docs);
      renderWeeklyBest(docs);
    }, err=>{
      console.error("Classement pièces:", err);
      document.getElementById("coinBoard").innerHTML =
        '<div class="empty">Classement indisponible (' + (err.code || "erreur") + ').</div>';
      document.getElementById("weeklyBest").innerHTML =
        '<div class="empty">Record hebdomadaire indisponible.</div>';
    });
}
startCoinBoard();

function renderCoinBoard(docs){
  const el = document.getElementById("coinBoard");
  const rows = (docs || []).filter(r => Number(r.coins) > 0).slice(0,15);
  if(!rows.length){
    el.innerHTML = '<div class="empty">Personne n\'a encore de pièces.</div>';
    return;
  }
  const medals = ["🥇","🥈","🥉"];
  let html = "<table><tr><th class='rank'>#</th><th>Pseudo</th><th>Pièces</th></tr>";
  rows.forEach((r,i)=>{
    const mine = r.uid && r.uid === uid ? "me" : "";
    html += `<tr class="${mine}">
      <td class="rank">${medals[i] || (i+1)}</td>
      <td>${escapeHtml(r.pseudo || "Joueur")}</td>
      <td>${Number(r.coins)||0} 🪙</td>
    </tr>`;
  });
  html += "</table>";
  el.innerHTML = html;
}

function escapeHtml(value){
  return String(value ?? "")
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;")
    .replace(/'/g,"&#039;");
}

function renderLeaderboard(docs){
  const el = document.getElementById("leaderboard");
  if(!docs || !docs.length){
    el.innerHTML = '<div class="empty">Aucun score pour l\'instant — ouvre le premier pack !</div>';
    return;
  }

  const rows = docs
    .map(d => d.data || d)
    .sort((a,b)=>(Number(b.score)||0)-(Number(a.score)||0))
    .slice(0,15);

  const total = cards.length;
  const MAX_LEVEL = Object.keys(LEVEL_THRESHOLDS).length + 1; // 5
  let html = "<table><tr><th class='rank'>#</th><th>Pseudo</th><th>Score</th><th>Découvertes</th><th>★ Max</th><th>Packs</th></tr>";
  rows.forEach((r,i)=>{
    const mine = r.uid && r.uid === uid ? "me" : "";
    // on ne compte que les cartes qui existent encore dans le jeu
    const owned = cards.filter(c => r.collection && r.collection[c.name]);
    const found = owned.length;
    const maxed = owned.filter(c => Number(r.collection[c.name].level) >= MAX_LEVEL).length;
    html += `<tr class="${mine}">
      <td class="rank">${i+1}</td>
      <td>${escapeHtml(r.pseudo || "Joueur")}</td>
      <td>${Number(r.score)||0}</td>
      <td>${found}/${total}</td>
      <td>${maxed}/${total}</td>
      <td>${Number(r.packsOpened)||0}</td>
    </tr>`;
  });
  html += "</table>";
  el.innerHTML = html;
}
