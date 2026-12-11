(function (global) {
  "use strict";
  const NS = (global.XmasChef = global.XmasChef || {});
  const KEY = "xmas_cooking_adventure_save_v1";

  function defaultState() {
    return {
      unlockedLevel: 1,
      lastPlayedLevel: 1,
      muted: false,
      levels: {} // { [id]: { stars: 1..3, score: number } }
    };
  }

  function load() {
    try {
      const raw = global.localStorage.getItem(KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed || {}, {
        levels: (parsed && parsed.levels) || {}
      });
    } catch (e) {
      return defaultState();
    }
  }

  function save(state) {
    try {
      global.localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore storage quota errors cleanly
    }
  }

  function recordLevelComplete(levelId, stars, score) {
    const st = load();
    const prev = st.levels[levelId] || { stars: 0, score: 0 };
    st.levels[levelId] = {
      stars: Math.max(prev.stars || 0, stars),
      score: Math.max(prev.score || 0, score)
    };
    if (levelId >= st.unlockedLevel && levelId < 100) {
      st.unlockedLevel = levelId + 1;
    }
    st.lastPlayedLevel = Math.min(100, levelId + 1);
    save(st);
    return st;
  }

  function getStats(state) {
    const st = state || load();
    let totalStars = 0;
    let totalScore = 0;
    let completed = 0;
    Object.keys(st.levels).forEach((k) => {
      const entry = st.levels[k];
      if (entry && entry.stars > 0) {
        completed++;
        totalStars += entry.stars;
        totalScore += entry.score || 0;
      }
    });
    return { totalStars, totalScore, completed };
  }

  function resetAll() {
    const st = defaultState();
    save(st);
    return st;
  }

  NS.Storage = {
    load,
    save,
    recordLevelComplete,
    getStats,
    resetAll
  };
})(window);
