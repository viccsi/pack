// ==========================================
// CONFIGURATION GÉNÉRALE DE PACK DE POTES
// ==========================================
// Ce fichier regroupe les paramètres que tu peux
// modifier sans toucher au fonctionnement du jeu.

// ---- VERSION DU JEU ----
window.PDP_CONFIG = {
  APP_VERSION: "1.3.1",
  UPDATE_NOTES: [
    "<b>Economie</b> : le coût des améliorations change en fonction de la rareté de la carte<br><b>Timer pack</b> : les packs rares prennent désormais 10min à se recharger"
  ],

  // Noms affichés dans le jeu
  labels: {
    commune: "Commune",
    rare: "Rare",
    epique: "Épique",
    legendaire: "Légendaire"
  },

  // ---- RÉCOMPENSES ----

  // Pièces gagnées à chaque nouvelle carte tirée
  coinRewards: {
    commune: 1,
    rare: 5,
    epique: 20,
    legendaire: 50
  },

  DAILY_REWARD: 50, // pièces offertes une fois par jour
  MAX_DUPLICATE_COINS: 10, // pièces données quand on tire une carte déjà au niveau max

  // ---- PROBABILITÉS DE TIRAGE ----
  // Plus le nombre est élevé, plus la rareté est fréquente.
  // Ici, le total est de 100 : 74 + 20 + 5 + 1.
  weights: {
    commune: 74,
    rare: 20,
    epique: 5,
    legendaire: 1
  },

  // ---- SCORE ----
  // Score : somme, pour chaque carte possédée, de (points de sa rareté) × (multiplicateur de son niveau)
  
  //points par rareté
  points: {
    commune: 1,
    rare: 5,
    epique: 20,
    legendaire: 50
  },
  //multiplicateur par niveau
  LEVEL_SCORE_MULT: {
    1: 1, 
    2: 3, 
    3: 6, 
    4: 10,
    5: 15
  },

  // ---- AMÉLIORATIONS ----
  // Nombre de copies nécessaires pour passer au niveau suivant
  // Le niveau 5 est le niveau max actuel
  LEVEL_THRESHOLDS: {
    1: 4,
    2: 8,
    3: 16,
    4: 32
  },

  // Coût en pièces pour chaque passage de niveau.
  LEVEL_COSTS: {
    commune: { 1: 10, 2: 25, 3: 50, 4: 100 },
    rare: { 1: 25, 2: 50, 3: 100, 4: 500 },
    epique: { 1: 50, 2: 100, 3: 500, 4: 1000 },
    legendaire: { 1: 100, 2: 500, 3: 1000, 4: 2500 }
  }
};
