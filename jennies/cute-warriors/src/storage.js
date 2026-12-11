(function (global) {
  "use strict";
  const NS = (global.CuteWarriors = global.CuteWarriors || {});
  const KEY = "cute_warriors_sword_battle_v1";

  function defaultSave() {
    return {
      coins: 100, // Starter coins so players can test unlocking right away too!
      stars: 0,
      wins: 0,
      muted: false,
      volume: 0.65,
      unlockedArenas: ["forest", "castle", "candy", "snow"],
      unlockedCostumes: {}, // { [warriorId]: ["default", ...] }
      unlockedSwords: {},   // { [warriorId]: ["default", ...] }
      equippedCostume: {},  // { [warriorId]: "default" }
      equippedSword: {}     // { [warriorId]: "default" }
    };
  }

  function load() {
    try {
      const raw = global.localStorage.getItem(KEY);
      if (!raw) return defaultSave();
      return Object.assign(defaultSave(), JSON.parse(raw) || {});
    } catch (e) {
      return defaultSave();
    }
  }

  function save(st) {
    try {
      global.localStorage.setItem(KEY, JSON.stringify(st));
    } catch (e) {}
  }

  function isArenaUnlocked(st, arenaId) {
    return (st.unlockedArenas || []).includes(arenaId);
  }

  function isCostumeUnlocked(st, wId, cId) {
    if (cId === "default") return true;
    return ((st.unlockedCostumes && st.unlockedCostumes[wId]) || []).includes(cId);
  }

  function isSwordUnlocked(st, wId, sId) {
    if (sId === "default") return true;
    return ((st.unlockedSwords && st.unlockedSwords[wId]) || []).includes(sId);
  }

  function getEquippedAppearance(st, warrior) {
    const cId = (st.equippedCostume && st.equippedCostume[warrior.id]) || "default";
    const sId = (st.equippedSword && st.equippedSword[warrior.id]) || "default";
    const costume = warrior.costumes.find((c) => c.id === cId) || warrior.costumes[0];
    const sword = warrior.swords.find((s) => s.id === sId) || warrior.swords[0];
    return { costume, sword };
  }

  NS.Storage = {
    load,
    save,
    isArenaUnlocked,
    isCostumeUnlocked,
    isSwordUnlocked,
    getEquippedAppearance
  };
})(window);
