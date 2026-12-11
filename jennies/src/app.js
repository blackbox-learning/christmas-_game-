(function (global) {
  "use strict";
  const NS = (global.XmasChef = global.XmasChef || {});

  let saveState = NS.Storage.load();
  let selectedChapter = 0; // 0 = All 100
  let currentLevelId = saveState.lastPlayedLevel || 1;
  let engine = null;

  // ==================== SNOW & FAIRY LIGHTS ====================
  function initAtmosphere() {
    const lights = document.getElementById("fairy-lights");
    const colors = ["red", "gold", "green", "blue"];
    const count = Math.max(18, Math.floor(global.innerWidth / 52));
    lights.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const b = document.createElement("div");
      b.className = "fairy-bulb " + colors[i % colors.length];
      lights.appendChild(b);
    }

    const canvas = document.getElementById("snow-canvas");
    const ctx = canvas.getContext("2d");
    let w = (canvas.width = global.innerWidth);
    let h = (canvas.height = global.innerHeight);

    const flakes = Array.from({ length: 65 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.5 + Math.random() * 3.2,
      vy: 0.6 + Math.random() * 1.3,
      vx: (Math.random() - 0.5) * 0.6,
      alpha: 0.35 + Math.random() * 0.55
    }));

    global.addEventListener("resize", () => {
      w = canvas.width = global.innerWidth;
      h = canvas.height = global.innerHeight;
    });

    function tick() {
      ctx.clearRect(0, 0, w, h);
      flakes.forEach((f) => {
        f.y += f.vy;
        f.x += f.vx;
        if (f.y > h + 8) {
          f.y = -6;
          f.x = Math.random() * w;
        }
        if (f.x > w + 6) f.x = -6;
        if (f.x < -6) f.x = w + 6;
        ctx.fillStyle = `rgba(255,255,255,${f.alpha})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      });
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // ==================== NAVIGATION & MUTE ====================
  function showScreen(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    document.getElementById(id).classList.add("active");
    if (id === "title-screen") refreshTitleStats();
    if (id === "levels-screen") renderLevelsScreen();
  }

  function syncMuteUI() {
    NS.Audio.setMuted(saveState.muted);
    const icon = saveState.muted ? "🔇" : "🔊";
    const label = saveState.muted ? "Muted" : "Sound On";
    document.querySelectorAll("#btn-mute-title, #btn-mute-levels, #btn-mute-kitchen").forEach((btn) => {
      if (btn.querySelector(".mute-icon")) {
        btn.querySelector(".mute-icon").textContent = icon;
        btn.querySelector(".mute-label").textContent = label;
      } else {
        btn.textContent = icon;
      }
    });
  }

  function toggleMute() {
    saveState.muted = !saveState.muted;
    NS.Storage.save(saveState);
    syncMuteUI();
  }

  // ==================== TITLE SCREEN ====================
  function refreshTitleStats() {
    saveState = NS.Storage.load();
    const stats = NS.Storage.getStats(saveState);
    document.getElementById("stat-stars").textContent = `${stats.totalStars} / 300`;
    document.getElementById("stat-completed").textContent = `${stats.completed} / 100`;
    document.getElementById("stat-score").textContent = stats.totalScore.toLocaleString();

    const nextLv = Math.min(100, saveState.unlockedLevel || 1);
    const nextRecipe = NS.Recipes.getRecipe(nextLv);
    document.getElementById("btn-continue-label").textContent =
      stats.completed > 0 ? `Continue: Level ${nextLv} (${nextRecipe.name})` : `Start Level 1: ${nextRecipe.name}`;
  }

  // ==================== LEVEL SELECT ====================
  function renderChapterTabs() {
    const container = document.getElementById("chapter-tabs");
    container.innerHTML = "";

    const allBtn = document.createElement("button");
    allBtn.className = "chapter-tab" + (selectedChapter === 0 ? " active" : "");
    allBtn.textContent = "🎄 All 100";
    allBtn.onclick = () => { selectedChapter = 0; renderLevelsScreen(); };
    container.appendChild(allBtn);

    NS.Recipes.CHAPTERS.forEach((ch) => {
      const btn = document.createElement("button");
      btn.className = "chapter-tab" + (selectedChapter === ch.id ? " active" : "");
      btn.textContent = `${ch.icon} ${ch.range[0]}–${ch.range[1]} ${ch.name}`;
      btn.onclick = () => { selectedChapter = ch.id; renderLevelsScreen(); };
      container.appendChild(btn);
    });
  }

  function renderLevelsScreen() {
    saveState = NS.Storage.load();
    renderChapterTabs();

    const stats = NS.Storage.getStats(saveState);
    document.getElementById("levels-stars-summary").textContent = `⭐ ${stats.totalStars}/300`;

    const query = (document.getElementById("level-search").value || "").trim().toLowerCase();
    const unlockedOnly = document.getElementById("filter-unlocked-only").checked;
    const grid = document.getElementById("levels-grid");
    grid.innerHTML = "";

    const filtered = NS.Recipes.RECIPES.filter((r) => {
      if (selectedChapter !== 0 && r.chapter !== selectedChapter) return false;
      if (unlockedOnly && r.id > saveState.unlockedLevel) return false;
      if (query && !r.name.toLowerCase().includes(query) && !String(r.id).includes(query)) return false;
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:#fff;padding:40px;font-weight:700;">No recipes match your filter.</div>`;
      return;
    }

    filtered.forEach((r) => {
      const unlocked = r.id <= saveState.unlockedLevel;
      const saved = saveState.levels[r.id];
      const stars = saved ? saved.stars : 0;
      const isNext = r.id === saveState.unlockedLevel && stars === 0;

      const card = document.createElement("div");
      card.className = "level-card" + (!unlocked ? " locked" : stars > 0 ? " completed" : "") + (isNext ? " current-next" : "");

      let starsHtml = "";
      for (let i = 1; i <= 3; i++) {
        starsHtml += `<span class="${i <= stars ? "filled" : ""}">★</span>`;
      }

      card.innerHTML = `
        <div class="lc-top">
          <span class="lc-num">${unlocked ? "LVL " + r.id : "🔒 " + r.id}</span>
          <span class="lc-stars">${starsHtml}</span>
        </div>
        <div class="lc-art">${NS.Art.getDishSVG(r, { baked: true, decorated: true })}</div>
        <h3 class="lc-title">${r.name}</h3>
        <div class="lc-meta">
          <span class="lc-diff">${r.difficulty}</span>
          <span>${saved ? "Best: " + saved.score : unlocked ? "Playable" : "Locked"}</span>
        </div>
      `;

      if (unlocked) {
        card.addEventListener("click", () => launchLevel(r.id));
      }
      grid.appendChild(card);
    });
  }

  // ==================== LAUNCH & KITCHEN UI ====================
  function launchLevel(levelId) {
    currentLevelId = levelId;
    const recipe = NS.Recipes.getRecipe(levelId);
    const ch = NS.Recipes.getChapter(recipe.chapter);

    document.getElementById("kh-level-num").textContent = `LVL ${recipe.id}`;
    document.getElementById("kh-dish-name").textContent = recipe.name;
    document.getElementById("kh-chapter-name").textContent = `${ch.icon} ${ch.name}`;
    document.getElementById("victory-modal").classList.add("hidden");

    showScreen("kitchen-screen");
    engine.startLevel(recipe);
  }

  function updateKitchenUI(info) {
    const { recipe, stageIdx, stage, score, progressRatio } = info;
    document.getElementById("kh-live-score").textContent = score;
    document.getElementById("instruction-text").textContent = stage.title;
    document.getElementById("instruction-sub").textContent = stage.hint;

    const total = recipe.stages.length;
    document.getElementById("stage-progress-label").textContent = `Step ${stageIdx + 1} / ${total}`;
    const overallPct = ((stageIdx + Math.min(1, progressRatio)) / total) * 100;
    document.getElementById("stage-progress-fill").style.width = overallPct + "%";

    const stepper = document.getElementById("stage-stepper");
    stepper.innerHTML = "";
    recipe.stages.forEach((st, idx) => {
      const dot = document.createElement("div");
      dot.className = "step-dot" + (idx < stageIdx ? " done" : idx === stageIdx ? " active" : "");
      dot.textContent = idx < stageIdx ? `✓ ${idx + 1}` : `${idx + 1}. ${st.type.toUpperCase()}`;
      stepper.appendChild(dot);
    });

    const chefSlot = document.getElementById("kitchen-chef-slot");
    chefSlot.innerHTML = NS.Art.getChefSVG(stage.type === "serve" ? "cheer" : "focus");
  }

  function handleLevelComplete(recipe, stars, base, bonus, total) {
    saveState = NS.Storage.recordLevelComplete(recipe.id, stars, total);

    document.getElementById("victory-dish-name").textContent = `Level ${recipe.id}: ${recipe.name}`;
    document.getElementById("victory-dish-art").innerHTML = NS.Art.getDishSVG(recipe, { baked: true, decorated: true });
    document.getElementById("vs-base").textContent = base;
    document.getElementById("vs-bonus").textContent = "+" + bonus;
    document.getElementById("vs-total").textContent = total;

    const msgs = [
      "Warm & tasty! Practice a little more for 3 festive stars!",
      "Delicious work, Chef! Almost restaurant perfection!",
      recipe.id === 100
        ? "HOORAY! You mastered all 100 Christmas Cooking Adventure recipes! Merry Christmas, Master Chef!"
        : "Magnificent! Every guest at the Christmas feast loves it!"
    ];
    document.getElementById("victory-message").textContent = msgs[stars - 1];

    const starsEl = document.querySelectorAll("#victory-stars .v-star");
    starsEl.forEach((el, i) => {
      el.classList.remove("lit");
      if (i < stars) {
        setTimeout(() => el.classList.add("lit"), 160 * (i + 1));
      }
    });

    const nextBtn = document.getElementById("btn-next-level");
    if (recipe.id >= 100) {
      nextBtn.textContent = "🏆 Back to Recipe Book";
    } else {
      nextBtn.textContent = `Next: Level ${recipe.id + 1} ➜`;
    }

    document.getElementById("victory-modal").classList.remove("hidden");
  }

  // ==================== BOOTSTRAP ====================
  function init() {
    initAtmosphere();
    syncMuteUI();

    document.getElementById("title-chef-slot").innerHTML = NS.Art.getChefSVG("happy");
    document.getElementById("backdrop-tree").innerHTML = NS.Art.getTreeSVG();
    refreshTitleStats();

    engine = new NS.Engine({
      onUpdateUI: updateKitchenUI,
      onComplete: handleLevelComplete
    });

    // Title buttons
    document.getElementById("btn-continue").addEventListener("click", () => {
      NS.Audio.init();
      const target = Math.min(100, NS.Storage.load().unlockedLevel || 1);
      launchLevel(target);
    });
    document.getElementById("btn-level-select").addEventListener("click", () => showScreen("levels-screen"));
    document.getElementById("btn-howto").addEventListener("click", () => {
      document.getElementById("howto-modal").classList.remove("hidden");
    });

    // How-to modal
    document.getElementById("btn-close-howto").addEventListener("click", () => {
      document.getElementById("howto-modal").classList.add("hidden");
    });
    document.getElementById("btn-howto-start").addEventListener("click", () => {
      document.getElementById("howto-modal").classList.add("hidden");
    });

    // Levels screen controls
    document.getElementById("btn-levels-back").addEventListener("click", () => showScreen("title-screen"));
    document.getElementById("level-search").addEventListener("input", renderLevelsScreen);
    document.getElementById("filter-unlocked-only").addEventListener("change", renderLevelsScreen);

    // Reset progress confirmation
    document.getElementById("btn-reset-all-save").addEventListener("click", () => {
      document.getElementById("confirm-modal").classList.remove("hidden");
    });
    document.getElementById("btn-confirm-cancel").addEventListener("click", () => {
      document.getElementById("confirm-modal").classList.add("hidden");
    });
    document.getElementById("btn-confirm-ok").addEventListener("click", () => {
      saveState = NS.Storage.resetAll();
      document.getElementById("confirm-modal").classList.add("hidden");
      renderLevelsScreen();
      refreshTitleStats();
    });

    // Kitchen controls
    document.getElementById("btn-kitchen-levels").addEventListener("click", () => showScreen("levels-screen"));
    document.getElementById("btn-reset-recipe").addEventListener("click", () => {
      engine.resetCurrentLevel();
    });

    // Mute buttons
    document.getElementById("btn-mute-title").addEventListener("click", toggleMute);
    document.getElementById("btn-mute-levels").addEventListener("click", toggleMute);
    document.getElementById("btn-mute-kitchen").addEventListener("click", toggleMute);

    // Victory modal controls
    document.getElementById("btn-replay-level").addEventListener("click", () => {
      document.getElementById("victory-modal").classList.add("hidden");
      launchLevel(currentLevelId);
    });
    document.getElementById("btn-victory-levels").addEventListener("click", () => {
      document.getElementById("victory-modal").classList.add("hidden");
      showScreen("levels-screen");
    });
    document.getElementById("btn-next-level").addEventListener("click", () => {
      document.getElementById("victory-modal").classList.add("hidden");
      if (currentLevelId < 100) {
        launchLevel(currentLevelId + 1);
      } else {
        showScreen("levels-screen");
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
