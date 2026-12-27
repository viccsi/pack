// ==========================================
// DONNÉES DES BOSS
// ==========================================

window.PDP_BOSS_DATA = {

  BOSS: [
    {
      id: "boss 1", name: "Boss 1", 
      hp: 20,
      requiredLevel: 1,
      need: [
        { rarity: "commune", n: 8 },
        { rarity: "rare", n: 4 },
        { rarity: "epique", n: 1 }
      ]
    },
    {
      id: "boss 2", name: "Boss 2", 
      hp: 40,
      requiredLevel: 2,
      need: [
        { rarity: "commune", n: 6, level: 2 },
        { rarity: "rare", n: 6 },
        { rarity: "epique", n: 4 }
      ]
    },
    {
      id: "boss 3", name: "Boss 3",
      hp: 70,
      requiredLevel: 3,
      need: [
        { rarity: "commune", n: 8, level: 3 },
        { rarity: "rare", n: 6, level: 2 },
        { rarity: "epique", n: 5 },
        { rarity: "legendaire", n: 1 }
      ]
    },
    {
      id: "boss 4", name: "Boss 4",
      hp: 100,
      requiredLevel: 4,
      need: [
        { rarity: "commune", n: 14, level: 3 },
        { rarity: "rare", n: 6, level: 3 },
        { rarity: "epique", n: 2, level: 2 },
        { rarity: "legendaire", n: 1, level: 2 }
      ]
    }
  ]

};
