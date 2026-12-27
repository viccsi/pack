// ==========================================
// GESTION DE LA COLLECTION (permet de mettre à jour le format des sauvegardes dans la firebase)
// ==========================================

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
