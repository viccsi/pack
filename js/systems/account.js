// ==========================================
// GESTION DES COMPTES
// ==========================================

// Conversion du pseudo en adresse utilisée par Firebase
function usernameToEmail(u){
  return u.toLowerCase().replace(/[^a-z0-9_-]/g, "") + "@pack.local";
}

// Affichage des messages de connexion
function setAccountStatus(msg, isError){
  const el = document.getElementById("accountHint");
  el.textContent = msg;
  el.style.color = isError ? "#ff6b6b" : "";
  el.style.display = msg ? "" : "none";
}

// Mise à jour de l'interface selon l'état de connexion
function setLoggedInUI(loggedIn){
  document.getElementById("userInput").disabled = loggedIn;
  document.getElementById("passInput").style.display = loggedIn ? "none" : "";
  document.getElementById("signupBtn").style.display = loggedIn ? "none" : "";
  document.getElementById("loginBtn").style.display = loggedIn ? "none" : "";
  document.getElementById("logoutBtn").style.display = loggedIn ? "" : "none";
}

// Inscription
document.getElementById("signupBtn").addEventListener("click", async ()=>{
  const u = document.getElementById("userInput").value.trim();
  const pass = document.getElementById("passInput").value;
  if(!u || u.length < 3){
    setAccountStatus("Identifiant trop court (3 caractères min).", true);
    return;
  }
  if(!pass || pass.length < 6){
    setAccountStatus("Mot de passe trop court (6 caractères min).", true);
    return;
  }

  pendingPseudo = u.slice(0,16);

  try{
    await auth.createUserWithEmailAndPassword(usernameToEmail(u), pass);
    localStorage.setItem("pdp_pseudo", pendingPseudo);
  }catch(err){
    pendingPseudo = "";
    setAccountStatus(
      err.code === "auth/email-already-in-use"
        ? "Cet identifiant est déjà pris."
        : "Erreur : " + err.message,
      true
    );
  }
});

// Connexion
document.getElementById("loginBtn").addEventListener("click", async ()=>{
  const u = document.getElementById("userInput").value.trim();
  const pass = document.getElementById("passInput").value;

  if(!u || !pass){
    setAccountStatus("Renseigne ton identifiant et ton mot de passe.", true);
    return;
  }

  pendingPseudo = u.slice(0,16);

  try{
    await auth.signInWithEmailAndPassword(usernameToEmail(u), pass);
    localStorage.setItem("pdp_pseudo", pendingPseudo);
  }catch(err){
    pendingPseudo = "";
    setAccountStatus("Identifiant ou mot de passe incorrect.", true);
  }
});

// Déconnexion
document.getElementById("logoutBtn").addEventListener("click", ()=>{
  if(lotteryPot > 0) lotteryCash();
  auth.signOut();
});
