// ==========================================
// DONNÉES DES BOSS
// ==========================================

window.PDP_BOSS_DATA = {

  BOSSES: [
    {
      id: "boss 1",
      name: "Boss 1",
      hp: 20,
      requiredLevel: 1,
      need: [
        { rarity: "commune", n: 8 },
        { rarity: "rare", n: 4 },
        { rarity: "epique", n: 1 }
      ]
    },
    {
      id: "boss 2",
      name: "Boss 2",
      hp: 40,
      requiredLevel: 2,
      need: [
        { rarity: "commune", n: 6, level: 2 },
        { rarity: "rare", n: 6 },
        { rarity: "epique", n: 4 }
      ]
    },
    {
      id: "boss 3",
      name: "Boss 3",
      hp: 70,
      requiredLevel: 3,
      need: [
        { rarity: "commune", n: 6, level: 3 },
        { rarity: "rare", n: 6, level: 2 },
        { rarity: "epique", n: 5 },
        { rarity: "legendaire", n: 1 }
      ]
    }
  ]

};
