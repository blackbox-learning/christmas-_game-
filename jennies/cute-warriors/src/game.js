(function (global) {
  "use strict";
  const NS = (global.CuteWarriors = global.CuteWarriors || {});

  let save = NS.Storage.load();
  let gameMode = "single"; // single | tournament | survival | two_player | practice
  let difficulty = "medium";
  let selectedArenaId = "forest";
  let p1WarriorId = "luna";
  let p2WarriorId = "kai";
  let pickingTarget = 1; // 1 or 2

  // Tournament & Survival trackers
  let tournamentRound = 1;
  let tournamentOpponents = [];
  let survivalWave = 1;

  // Input state
  const keys = {};
  const touchInput = { left: false, right: false, run: false, jump: false, down: false, attack: false, heavy: false, special: false, block: false, dodge: false };
  let touchVisible = "ontouchstart" in global || navigator.maxTouchPoints > 0;

  // Battle runtime state
  let battle = null;
  let rafId = null;
  let lastTs = 0;

  function showScreen(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    document.getElementById(id).classList.add("active");
    if (id !== "battle-screen") {
      NS.Audio.stopBattleMusic();
    }
    if (id === "hub-screen") refreshHubUI();
    if (id === "select-screen") refreshSelectUI();
  }

  function syncAudioUI() {
    NS.Audio.setMuted(save.muted);
    NS.Audio.setVolume(save.volume);
    const icon = save.muted ? "🔇" : "🔊";
    ["btn-mute-hub", "btn-mute-sel", "btn-battle-mute"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = icon;
    });
    const slider = document.getElementById("vol-slider-hub");
    if (slider) slider.value = Math.round(save.volume * 100);
  }

  function populateArenaDropdown(selEl) {
    selEl.innerHTML = "";
    NS.Data.ARENAS.forEach((a) => {
      const unlocked = NS.Storage.isArenaUnlocked(save, a.id);
      const opt = document.createElement("option");
      opt.value = a.id;
      opt.disabled = !unlocked;
      opt.textContent = unlocked ? a.name : `🔒 ${a.name} (${a.cost}🪙)`;
      if (a.id === selectedArenaId && unlocked) opt.selected = true;
      selEl.appendChild(opt);
    });
    if (!NS.Storage.isArenaUnlocked(save, selectedArenaId)) {
      selectedArenaId = "forest";
      selEl.value = "forest";
    }
  }

  function refreshHubUI() {
    save = NS.Storage.load();
    document.getElementById("hub-coins").textContent = save.coins;
    document.getElementById("hub-stars").textContent = save.stars;
    document.getElementById("hub-wins").textContent = save.wins;
    populateArenaDropdown(document.getElementById("hub-arena-select"));
    document.getElementById("difficulty-group").style.display = gameMode === "two_player" ? "none" : "block";
  }

  // ==================== CHARACTER SELECT ====================
  function renderStatsBars(containerId, w) {
    const el = document.getElementById(containerId);
    el.innerHTML = `
      <div class="stat-row"><span>ATK</span><div class="stat-track"><div class="stat-fill" style="width:${w.atk * 10}%"></div></div></div>
      <div class="stat-row"><span>DEF</span><div class="stat-track"><div class="stat-fill" style="width:${w.def * 10}%"></div></div></div>
      <div class="stat-row"><span>SPD</span><div class="stat-track"><div class="stat-fill" style="width:${w.spd * 10}%"></div></div></div>
    `;
  }

  function refreshSkinPickers(warrior) {
    const cSel = document.getElementById("p1-costume-select");
    const sSel = document.getElementById("p1-sword-select");
    cSel.innerHTML = "";
    sSel.innerHTML = "";

    warrior.costumes.forEach((c) => {
      const unlocked = NS.Storage.isCostumeUnlocked(save, warrior.id, c.id);
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.disabled = !unlocked;
      opt.textContent = unlocked ? c.name : `🔒 ${c.name} (${c.cost}🪙)`;
      if ((save.equippedCostume[warrior.id] || "default") === c.id) opt.selected = true;
      cSel.appendChild(opt);
    });

    warrior.swords.forEach((s) => {
      const unlocked = NS.Storage.isSwordUnlocked(save, warrior.id, s.id);
      const opt = document.createElement("option");
      opt.value = s.id;
      opt.disabled = !unlocked;
      opt.textContent = unlocked ? s.name : `🔒 ${s.name} (${s.cost}🪙)`;
      if ((save.equippedSword[warrior.id] || "default") === s.id) opt.selected = true;
      sSel.appendChild(opt);
    });
  }

  function refreshSelectUI() {
    save = NS.Storage.load();
    document.getElementById("sel-coins").textContent = save.coins;
    const modeNames = { single: "Single Battle", tournament: "Tournament Cup", survival: "Survival Mode", two_player: "2-Player Local", practice: "Practice Arena" };
    document.getElementById("select-mode-heading").textContent = `Select Your Warrior — ${modeNames[gameMode]}`;
    document.getElementById("p2-role-tag").textContent = gameMode === "two_player" ? "PLAYER 2" : "CPU OPPONENT";

    const w1 = NS.Data.getWarrior(p1WarriorId);
    const w2 = NS.Data.getWarrior(p2WarriorId);

    document.getElementById("p1-name").textContent = w1.name;
    document.getElementById("p1-title").textContent = w1.title;
    renderStatsBars("p1-stats", w1);
    document.getElementById("p1-special-desc").textContent = `✨ ${w1.specialName}: ${w1.specialDesc}`;
    refreshSkinPickers(w1);

    document.getElementById("p2-name").textContent = w2.name;
    document.getElementById("p2-title").textContent = w2.title;
    renderStatsBars("p2-stats", w2);
    document.getElementById("p2-special-desc").textContent = `✨ ${w2.specialName}: ${w2.specialDesc}`;

    populateArenaDropdown(document.getElementById("sel-arena-select"));

    // Roster Grid (all 10 warriors unlocked from beginning!)
    const grid = document.getElementById("roster-grid");
    grid.innerHTML = "";
    NS.Data.WARRIORS.forEach((w) => {
      const tile = document.createElement("div");
      tile.className = "char-tile" + (w.id === p1WarriorId ? " p1-selected" : "") + (w.id === p2WarriorId ? " p2-selected" : "");
      tile.innerHTML = `
        <div class="char-dot" style="background:${w.bodyColor}">${w.name[0]}</div>
        <strong>${w.name}</strong>
        <small>${w.title.split(" ")[0]}</small>
      `;
      tile.addEventListener("click", () => {
        NS.Audio.playSelect();
        if (pickingTarget === 1) p1WarriorId = w.id;
        else p2WarriorId = w.id;
        refreshSelectUI();
      });
      grid.appendChild(tile);
    });
  }

  // ==================== COLLECTION & UNLOCKABLES ====================
  let colTab = "warriors";
  function openCollectionModal() {
    save = NS.Storage.load();
    document.getElementById("col-coins").textContent = save.coins;
    document.getElementById("col-stars").textContent = save.stars;
    const body = document.getElementById("collection-body");
    body.innerHTML = "";

    if (colTab === "warriors") {
      NS.Data.WARRIORS.forEach((w) => {
        const card = document.createElement("div");
        card.className = "col-item";
        let html = `<h4>${w.name} — ${w.title}</h4><small>ATK ${w.atk} • DEF ${w.def} • SPD ${w.spd} • HP ${w.maxHp}</small>`;
        w.costumes.filter((c) => c.id !== "default").forEach((c) => {
          const unlocked = NS.Storage.isCostumeUnlocked(save, w.id, c.id);
          const equipped = save.equippedCostume[w.id] === c.id;
          html += `<div class="skin-row"><span>👗 ${c.name}</span>
            <button class="btn btn-sm ${equipped ? "btn-secondary" : unlocked ? "btn-ghost" : "btn-primary"}" data-buy="costume" data-w="${w.id}" data-id="${c.id}" data-cost="${c.cost}">
              ${equipped ? "Equipped" : unlocked ? "Equip" : c.cost + "🪙"}
            </button></div>`;
        });
        w.swords.filter((s) => s.id !== "default").forEach((s) => {
          const unlocked = NS.Storage.isSwordUnlocked(save, w.id, s.id);
          const equipped = save.equippedSword[w.id] === s.id;
          html += `<div class="skin-row"><span>⚔️ ${s.name}</span>
            <button class="btn btn-sm ${equipped ? "btn-secondary" : unlocked ? "btn-ghost" : "btn-primary"}" data-buy="sword" data-w="${w.id}" data-id="${s.id}" data-cost="${s.cost}">
              ${equipped ? "Equipped" : unlocked ? "Equip" : s.cost + "🪙"}
            </button></div>`;
        });
        card.innerHTML = html;
        body.appendChild(card);
      });
    } else {
      NS.Data.ARENAS.forEach((a) => {
        const unlocked = NS.Storage.isArenaUnlocked(save, a.id);
        const card = document.createElement("div");
        card.className = "col-item";
        card.innerHTML = `
          <h4>🏟️ ${a.name}</h4>
          <small>Environment: ${a.particle} particles</small>
          <div class="skin-row">
            <span>${unlocked ? "Unlocked!" : "Locked Arena"}</span>
            ${unlocked
              ? `<button class="btn btn-sm btn-secondary" data-use-arena="${a.id}">Select</button>`
              : `<button class="btn btn-sm btn-primary" data-buy="arena" data-id="${a.id}" data-cost="${a.cost}">Unlock ${a.cost}🪙</button>`}
          </div>`;
        body.appendChild(card);
      });
    }

    body.querySelectorAll("[data-buy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kind = btn.dataset.buy;
        const id = btn.dataset.id;
        const wId = btn.dataset.w;
        const cost = Number(btn.dataset.cost);
        if (kind === "arena") {
          if (save.coins < cost) return alert("Not enough coins! Win battles to earn more 🪙");
          save.coins -= cost;
          save.unlockedArenas.push(id);
          selectedArenaId = id;
        } else if (kind === "costume") {
          if (NS.Storage.isCostumeUnlocked(save, wId, id)) {
            save.equippedCostume[wId] = id;
          } else {
            if (save.coins < cost) return alert("Not enough coins!");
            save.coins -= cost;
            save.unlockedCostumes[wId] = save.unlockedCostumes[wId] || [];
            save.unlockedCostumes[wId].push(id);
            save.equippedCostume[wId] = id;
          }
        } else if (kind === "sword") {
          if (NS.Storage.isSwordUnlocked(save, wId, id)) {
            save.equippedSword[wId] = id;
          } else {
            if (save.coins < cost) return alert("Not enough coins!");
            save.coins -= cost;
            save.unlockedSwords[wId] = save.unlockedSwords[wId] || [];
            save.unlockedSwords[wId].push(id);
            save.equippedSword[wId] = id;
          }
        }
        NS.Audio.playSelect();
        NS.Storage.save(save);
        openCollectionModal();
        refreshHubUI();
      });
    });

    body.querySelectorAll("[data-use-arena]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedArenaId = btn.dataset.useArena;
        document.getElementById("collection-modal").classList.add("hidden");
        refreshHubUI();
      });
    });

    document.getElementById("collection-modal").classList.remove("hidden");
  }

  // ==================== BATTLE ENGINE ====================
  function startNewSession() {
    tournamentRound = 1;
    survivalWave = 1;
    if (gameMode === "tournament") {
      const others = NS.Data.WARRIORS.filter((w) => w.id !== p1WarriorId).sort(() => Math.random() - 0.5);
      tournamentOpponents = others.slice(0, 4).map((w) => w.id);
      p2WarriorId = tournamentOpponents[0];
    } else if (gameMode === "survival") {
      const others = NS.Data.WARRIORS.filter((w) => w.id !== p1WarriorId);
      p2WarriorId = others[Math.floor(Math.random() * others.length)].id;
    }
    launchBattle();
  }

  function launchBattle() {
    save = NS.Storage.load();
    const w1 = NS.Data.getWarrior(p1WarriorId);
    const w2 = NS.Data.getWarrior(p2WarriorId);
    const arena = NS.Data.getArena(selectedArenaId);

    const p1 = new NS.Fighter({
      slot: 1,
      warrior: w1,
      appearance: NS.Storage.getEquippedAppearance(save, w1),
      x: 300,
      facing: 1,
      isAI: false,
      practice: gameMode === "practice"
    });
    const p2 = new NS.Fighter({
      slot: 2,
      warrior: w2,
      appearance: { costume: w2.costumes[0], sword: w2.swords[0] },
      x: 980,
      facing: -1,
      isAI: gameMode !== "two_player",
      practice: gameMode === "practice"
    });

    const aiDiff = gameMode === "tournament" ? (tournamentRound >= 3 ? "hard" : "medium") : gameMode === "survival" ? (survivalWave >= 3 ? "hard" : "medium") : difficulty;
    const ai = gameMode === "two_player" ? null : new NS.EnemyAI(aiDiff, gameMode === "practice");

    const particles = Array.from({ length: 34 }, () => ({
      x: Math.random() * 1280,
      y: Math.random() * NS.Renderer.GROUND_Y,
      r: 2 + Math.random() * 3.5,
      vy: arena.particle === "snow" || arena.particle === "leaf" ? 30 + Math.random() * 40 : -20 - Math.random() * 25,
      vx: (Math.random() - 0.5) * 35,
      alpha: 0.4 + Math.random() * 0.5
    }));

    battle = {
      mode: gameMode,
      arena,
      p1,
      p2,
      ai,
      timer: gameMode === "practice" ? 999 : 99,
      elapsed: 0,
      paused: false,
      ended: false,
      shake: 0,
      hitstop: 0,
      projectiles: [],
      effects: [],
      particles,
      spawnProjectile(proj) { this.projectiles.push(proj); },
      spawnSparks(x, y, color, count) {
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 120 + Math.random() * 260;
          this.effects.push({ kind: "spark", x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: 12 + Math.random() * 10, color, rot: a, life: 0.28, maxLife: 0.28 });
        }
      },
      spawnRing(x, y, color, maxR) {
        this.effects.push({ kind: "ring", x, y, vx: 0, vy: 0, color, maxR, life: 0.35, maxLife: 0.35 });
      },
      spawnText(x, y, text, color) {
        this.effects.push({ kind: "text", x, y, vx: 0, vy: -55, text, color, life: 0.75, maxLife: 0.75 });
      },
      onFighterKO(loser) {
        if (this.ended) return;
        const winner = loser === this.p1 ? this.p2 : this.p1;
        endBattle(winner);
      }
    };

    document.getElementById("result-modal").classList.add("hidden");
    document.getElementById("hud-p1-name").textContent = w1.name;
    document.getElementById("hud-p2-name").textContent = w2.name + (gameMode === "two_player" ? " (P2)" : " (CPU)");
    const modeLabel =
      gameMode === "tournament" ? `TOURNAMENT R${tournamentRound}/4`
      : gameMode === "survival" ? `SURVIVAL WAVE ${survivalWave}`
      : gameMode === "practice" ? "PRACTICE"
      : gameMode === "two_player" ? "2P LOCAL"
      : `SINGLE (${difficulty.toUpperCase()})`;
    document.getElementById("hud-mode-label").textContent = modeLabel;

    document.getElementById("touch-controls").classList.toggle("hidden", !touchVisible);

    showScreen("battle-screen");
    NS.Audio.startBattleMusic();
    showBanner("FIGHT!");
    lastTs = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(battleLoop);
  }

  function showBanner(txt) {
    const b = document.getElementById("banner-announce");
    b.textContent = txt;
    b.classList.remove("hidden");
    setTimeout(() => b.classList.add("hidden"), 900);
  }

  function readP1Input() {
    const single = gameMode !== "two_player";
    return {
      left: !!(keys["KeyA"] || (single && keys["ArrowLeft"]) || touchInput.left),
      right: !!(keys["KeyD"] || (single && keys["ArrowRight"]) || touchInput.right),
      run: !!(keys["ShiftLeft"] || (single && keys["ShiftRight"]) || touchInput.run),
      jump: !!(keys["KeyW"] || (single && keys["ArrowUp"]) || touchInput.jump),
      down: !!(keys["KeyS"] || (single && keys["ArrowDown"]) || touchInput.down),
      attack: !!(keys["KeyJ"] || touchInput.attack),
      heavy: !!(keys["KeyK"] || touchInput.heavy),
      special: !!(keys["KeyL"] || touchInput.special),
      block: !!(keys["KeyI"] || touchInput.block),
      dodge: !!(keys["ShiftLeft"] || (single && keys["ShiftRight"]) || touchInput.dodge)
    };
  }

  function readP2Input() {
    return {
      left: !!keys["ArrowLeft"],
      right: !!keys["ArrowRight"],
      run: !!keys["Slash"],
      jump: !!keys["ArrowUp"],
      down: !!keys["ArrowDown"],
      attack: !!(keys["Numpad1"] || keys["KeyN"]),
      heavy: !!(keys["Numpad2"] || keys["KeyM"]),
      special: !!(keys["Numpad3"] || keys["Comma"]),
      block: !!(keys["Numpad0"] || keys["Period"]),
      dodge: !!keys["Slash"]
    };
  }

  function battleLoop(ts) {
    const rawDt = Math.min(0.033, (ts - lastTs) / 1000);
    lastTs = ts;
    if (!battle) return;

    if (!battle.paused) {
      if (battle.hitstop > 0) {
        battle.hitstop -= rawDt;
      } else {
        updateBattle(rawDt);
      }
      renderBattle();
      updateBattleHUD();
    }
    rafId = requestAnimationFrame(battleLoop);
  }

  function updateBattle(dt) {
    battle.elapsed += dt;
    if (battle.shake > 0) battle.shake = Math.max(0, battle.shake - dt * 28);

    // Arena particles
    battle.particles.forEach((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > NS.Renderer.GROUND_Y) p.y = 10;
      if (p.y < 0) p.y = NS.Renderer.GROUND_Y - 10;
      if (p.x > 1280) p.x = 0;
      if (p.x < 0) p.x = 1280;
    });

    // Timer
    if (!battle.ended && battle.mode !== "practice") {
      battle.timer -= dt;
      if (battle.timer <= 0) {
        battle.timer = 0;
        const winner = battle.p1.hp >= battle.p2.hp ? battle.p1 : battle.p2;
        endBattle(winner);
      }
    }

    // Update Fighters
    const inp1 = readP1Input();
    const inp2 = battle.ai ? battle.ai.computeInput(dt, battle.p2, battle.p1, battle) : readP2Input();

    if (!battle.ended) {
      battle.p1.update(dt, inp1, battle.p2, battle);
      battle.p2.update(dt, inp2, battle.p1, battle);
    } else {
      battle.p1._applyPhysics(dt);
      battle.p2._applyPhysics(dt);
    }

    // Projectiles
    for (let i = battle.projectiles.length - 1; i >= 0; i--) {
      const pr = battle.projectiles[i];
      pr.x += pr.vx * dt;
      pr.life -= dt;
      const target = pr.owner === battle.p1 ? battle.p2 : battle.p1;
      if (target && target.state !== "defeat" && target.state !== "dodge") {
        if (Math.abs(pr.x - target.x) < pr.r + 24 && Math.abs(pr.y - (target.y - 42)) < pr.r + 36) {
          if (pr.slow) target.slowTimer = 2.0;
          target.receiveHit(pr.damage, Math.sign(pr.vx) * 340, true, pr.owner, battle, "SPECIAL!");
          battle.projectiles.splice(i, 1);
          continue;
        }
      }
      if (pr.life <= 0 || pr.x < -60 || pr.x > 1340) {
        battle.projectiles.splice(i, 1);
      }
    }

    // Effects
    for (let i = battle.effects.length - 1; i >= 0; i--) {
      const fx = battle.effects[i];
      fx.x += (fx.vx || 0) * dt;
      fx.y += (fx.vy || 0) * dt;
      fx.life -= dt;
      if (fx.life <= 0) battle.effects.splice(i, 1);
    }
  }

  function renderBattle() {
    const canvas = document.getElementById("battle-canvas");
    const ctx = canvas.getContext("2d");
    ctx.save();
    if (battle.shake > 0) {
      ctx.translate((Math.random() - 0.5) * battle.shake * 2, (Math.random() - 0.5) * battle.shake * 2);
    }
    NS.Renderer.drawArena(ctx, battle.arena, battle.elapsed, battle.particles);
    NS.Renderer.drawFighter(ctx, battle.p1, battle.elapsed);
    NS.Renderer.drawFighter(ctx, battle.p2, battle.elapsed);
    battle.projectiles.forEach((p) => NS.Renderer.drawEffect(ctx, { kind: "proj", ...p, maxLife: 1.5 }));
    battle.effects.forEach((fx) => NS.Renderer.drawEffect(ctx, fx));
    ctx.restore();
  }

  function updateBattleHUD() {
    document.getElementById("hud-p1-hp").style.width = `${(battle.p1.hp / battle.p1.maxHp) * 100}%`;
    document.getElementById("hud-p2-hp").style.width = `${(battle.p2.hp / battle.p2.maxHp) * 100}%`;
    document.getElementById("hud-p1-sp").style.width = `${battle.p1.energy}%`;
    document.getElementById("hud-p2-sp").style.width = `${battle.p2.energy}%`;
    document.getElementById("hud-timer").textContent = battle.mode === "practice" ? "∞" : Math.ceil(battle.timer);

    const c1 = document.getElementById("hud-p1-combo");
    const c2 = document.getElementById("hud-p2-combo");
    c1.classList.toggle("hidden", battle.p1.comboCount < 2);
    c1.textContent = `${battle.p1.comboCount}x COMBO!`;
    c2.classList.toggle("hidden", battle.p2.comboCount < 2);
    c2.textContent = `${battle.p2.comboCount}x COMBO!`;
  }

  function endBattle(winner) {
    battle.ended = true;
    const p1Won = winner === battle.p1;
    winner.state = "victory";
    const loser = p1Won ? battle.p2 : battle.p1;
    if (loser.state !== "defeat") loser.state = "defeat";

    showBanner(p1Won ? `${battle.p1.warrior.name.toUpperCase()} WINS!` : `${battle.p2.warrior.name.toUpperCase()} WINS!`);

    setTimeout(() => {
      NS.Audio.stopBattleMusic();
      if (p1Won) NS.Audio.playVictory();
      else NS.Audio.playDefeat();

      const coinsEarned = p1Won ? (gameMode === "practice" ? 15 : difficulty === "hard" ? 65 : difficulty === "medium" ? 45 : 30) : 10;
      const starsEarned = p1Won && gameMode !== "practice" ? (battle.p1.hp > battle.p1.maxHp * 0.6 ? 3 : 2) : p1Won ? 1 : 0;

      save.coins += coinsEarned;
      save.stars += starsEarned;
      if (p1Won && gameMode !== "practice") save.wins++;
      NS.Storage.save(save);

      document.getElementById("result-banner").textContent = p1Won ? "🏆 VICTORY!" : gameMode === "two_player" ? "🏆 PLAYER 2 WINS!" : "💫 DEFEAT";
      document.getElementById("result-headline").textContent = `${winner.warrior.name} Wins the Duel!`;
      document.getElementById("result-sub").textContent =
        gameMode === "tournament" && p1Won && tournamentRound < 4
          ? `Tournament Round ${tournamentRound}/4 cleared! Ready for Round ${tournamentRound + 1}?`
          : gameMode === "tournament" && p1Won && tournamentRound === 4
          ? "👑 CHAMPION! You conquered the 4-Round Cute Warriors Tournament!"
          : gameMode === "survival" && p1Won
          ? `Survival Wave ${survivalWave} Cleared! Next challenger awaits!`
          : p1Won
          ? "Glorious swordsmanship!"
          : "Keep practicing your blocks & combos!";

      document.getElementById("result-rewards").innerHTML = `<span class="pill pill-coin">+${coinsEarned} 🪙</span><span class="pill pill-star">+${starsEarned} ⭐</span>`;
      document.getElementById("result-stats").innerHTML = `Damage Dealt: <b>${battle.p1.damageDealt}</b> • Max Combo: <b>${battle.p1.maxCombo}x</b> • Blocks: <b>${battle.p1.blocksLanded}</b>`;

      const nextBtn = document.getElementById("btn-result-next");
      const hasNext = p1Won && ((gameMode === "tournament" && tournamentRound < 4) || gameMode === "survival");
      nextBtn.classList.toggle("hidden", !hasNext);
      if (hasNext) {
        nextBtn.textContent = gameMode === "tournament" ? `Next Round (${tournamentRound + 1}/4) ➜` : `Next Wave (${survivalWave + 1}) ➜`;
      }

      // Render winner pose on result canvas
      const rc = document.getElementById("result-canvas");
      const rctx = rc.getContext("2d");
      rctx.clearRect(0, 0, rc.width, rc.height);
      const previewF = {
        warrior: winner.warrior,
        appearance: winner.appearance,
        x: 110,
        y: 138,
        facing: 1,
        state: "victory",
        stateTimer: 0,
        hurtFlash: 0
      };
      NS.Renderer.drawFighter(rctx, previewF, 0.2);

      document.getElementById("result-modal").classList.remove("hidden");
    }, 950);
  }

  // ==================== PREVIEW ANIMATION LOOP ====================
  function startPreviewLoop() {
    let t = 0;
    function frame() {
      t += 0.016;
      if (document.getElementById("hub-screen").classList.contains("active")) {
        const c = document.getElementById("hub-preview-canvas");
        const ctx = c.getContext("2d");
        ctx.clearRect(0, 0, c.width, c.height);
        const w = NS.Data.getWarrior(p1WarriorId);
        NS.Renderer.drawFighter(ctx, {
          warrior: w,
          appearance: NS.Storage.getEquippedAppearance(save, w),
          x: 110, y: 162, facing: 1, state: Math.sin(t * 2) > 0.7 ? "attack1" : "idle", stateTimer: (t % 0.3), hurtFlash: 0
        }, t);
      }
      if (document.getElementById("select-screen").classList.contains("active")) {
        [
          { id: "p1-preview-canvas", wId: p1WarriorId, app: true, facing: 1 },
          { id: "p2-preview-canvas", wId: p2WarriorId, app: false, facing: -1 }
        ].forEach((p) => {
          const c = document.getElementById(p.id);
          const ctx = c.getContext("2d");
          ctx.clearRect(0, 0, c.width, c.height);
          const w = NS.Data.getWarrior(p.wId);
          NS.Renderer.drawFighter(ctx, {
            warrior: w,
            appearance: p.app ? NS.Storage.getEquippedAppearance(save, w) : { costume: w.costumes[0], sword: w.swords[0] },
            x: 120, y: 155, facing: p.facing, state: "idle", stateTimer: t, hurtFlash: 0
          }, t);
        });
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // ==================== VIRTUAL JOYSTICK & TOUCH ====================
  function initTouchControls() {
    const joyZone = document.getElementById("joystick-zone");
    const knob = document.getElementById("joystick-knob");
    let joyPtr = null;

    function updateJoy(cx, cy) {
      const r = joyZone.getBoundingClientRect();
      const ox = r.left + r.width / 2;
      const oy = r.top + r.height / 2;
      const dx = cx - ox;
      const dy = cy - oy;
      const maxR = 42;
      const dist = Math.min(maxR, Math.hypot(dx, dy));
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * dist;
      const ky = Math.sin(ang) * dist;
      knob.style.transform = `translate(${kx}px, ${ky}px)`;

      touchInput.left = dx < -14;
      touchInput.right = dx > 14;
      touchInput.run = Math.abs(dx) > 34;
      touchInput.jump = dy < -26;
      touchInput.down = dy > 26;
    }

    joyZone.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      joyPtr = e.pointerId;
      updateJoy(e.clientX, e.clientY);
    });
    global.addEventListener("pointermove", (e) => {
      if (e.pointerId === joyPtr) updateJoy(e.clientX, e.clientY);
    });
    const endJoy = (e) => {
      if (e.pointerId === joyPtr) {
        joyPtr = null;
        knob.style.transform = "translate(0px, 0px)";
        touchInput.left = touchInput.right = touchInput.run = touchInput.jump = touchInput.down = false;
      }
    };
    global.addEventListener("pointerup", endJoy);
    global.addEventListener("pointercancel", endJoy);

    document.querySelectorAll(".touch-buttons .t-btn").forEach((btn) => {
      const act = btn.dataset.act;
      btn.addEventListener("pointerdown", (e) => { e.preventDefault(); touchInput[act] = true; });
      const off = () => { touchInput[act] = false; };
      btn.addEventListener("pointerup", off);
      btn.addEventListener("pointercancel", off);
      btn.addEventListener("pointerleave", off);
    });
  }

  // ==================== INIT ====================
  function init() {
    syncAudioUI();
    refreshHubUI();
    initTouchControls();
    startPreviewLoop();

    // Keyboard listeners
    global.addEventListener("keydown", (e) => {
      keys[e.code] = true;
      if (e.code === "Escape" && document.getElementById("battle-screen").classList.contains("active") && battle && !battle.ended) {
        openControlsModal(true);
      }
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        if (document.getElementById("battle-screen").classList.contains("active")) e.preventDefault();
      }
    });
    global.addEventListener("keyup", (e) => { keys[e.code] = false; });

    // Mode & Difficulty buttons
    document.querySelectorAll("#mode-grid .mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#mode-grid .mode-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        gameMode = btn.dataset.mode;
        NS.Audio.playSelect();
        refreshHubUI();
      });
    });

    document.querySelectorAll("#diff-buttons .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#diff-buttons .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        difficulty = btn.dataset.diff;
        NS.Audio.playSelect();
      });
    });

    document.getElementById("hub-arena-select").addEventListener("change", (e) => { selectedArenaId = e.target.value; });
    document.getElementById("sel-arena-select").addEventListener("change", (e) => { selectedArenaId = e.target.value; });

    // Navigation
    document.getElementById("btn-to-char-select").addEventListener("click", () => { NS.Audio.init(); showScreen("select-screen"); });
    document.getElementById("btn-select-back").addEventListener("click", () => showScreen("hub-screen"));
    document.getElementById("btn-start-fight").addEventListener("click", startNewSession);

    // Roster tabs & skin pickers
    document.querySelectorAll("#roster-target-tabs .rt-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll("#roster-target-tabs .rt-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        pickingTarget = Number(tab.dataset.target);
      });
    });
    document.getElementById("p1-costume-select").addEventListener("change", (e) => {
      save.equippedCostume[p1WarriorId] = e.target.value;
      NS.Storage.save(save);
    });
    document.getElementById("p1-sword-select").addEventListener("change", (e) => {
      save.equippedSword[p1WarriorId] = e.target.value;
      NS.Storage.save(save);
    });

    // Audio controls
    const toggleMute = () => {
      save.muted = !save.muted;
      NS.Storage.save(save);
      syncAudioUI();
    };
    ["btn-mute-hub", "btn-mute-sel", "btn-battle-mute"].forEach((id) => {
      document.getElementById(id).addEventListener("click", toggleMute);
    });
    document.getElementById("vol-slider-hub").addEventListener("input", (e) => {
      save.volume = Number(e.target.value) / 100;
      NS.Storage.save(save);
      syncAudioUI();
    });

    // Collection
    document.getElementById("btn-to-collection").addEventListener("click", openCollectionModal);
    document.getElementById("btn-close-collection").addEventListener("click", () => document.getElementById("collection-modal").classList.add("hidden"));
    document.querySelectorAll(".col-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".col-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        colTab = tab.dataset.tab;
        openCollectionModal();
      });
    });

    // Controls & Pause
    function openControlsModal(isPause) {
      if (isPause && battle) battle.paused = true;
      document.getElementById("controls-modal-title").textContent = isPause ? "⏸ Battle Paused — Controls" : "🎮 Warrior Controls";
      document.getElementById("btn-resume-battle").classList.toggle("hidden", !isPause);
      document.getElementById("btn-quit-battle").classList.toggle("hidden", !isPause);
      document.getElementById("btn-controls-ok").classList.toggle("hidden", isPause);
      document.getElementById("controls-modal").classList.remove("hidden");
    }
    document.getElementById("btn-open-controls").addEventListener("click", () => openControlsModal(false));
    document.getElementById("btn-battle-pause").addEventListener("click", () => openControlsModal(true));
    document.getElementById("btn-toggle-touch").addEventListener("click", () => {
      touchVisible = !touchVisible;
      document.getElementById("touch-controls").classList.toggle("hidden", !touchVisible);
    });
    const closeCtrl = () => {
      document.getElementById("controls-modal").classList.add("hidden");
      if (battle) battle.paused = false;
    };
    document.getElementById("btn-close-controls").addEventListener("click", closeCtrl);
    document.getElementById("btn-controls-ok").addEventListener("click", closeCtrl);
    document.getElementById("btn-resume-battle").addEventListener("click", closeCtrl);
    document.getElementById("btn-quit-battle").addEventListener("click", () => {
      document.getElementById("controls-modal").classList.add("hidden");
      battle = null;
      showScreen("hub-screen");
    });

    // Result Modal buttons
    document.getElementById("btn-result-rematch").addEventListener("click", launchBattle);
    document.getElementById("btn-result-next").addEventListener("click", () => {
      if (gameMode === "tournament") {
        tournamentRound++;
        p2WarriorId = tournamentOpponents[tournamentRound - 1];
      } else if (gameMode === "survival") {
        survivalWave++;
        const others = NS.Data.WARRIORS.filter((w) => w.id !== p1WarriorId);
        p2WarriorId = others[Math.floor(Math.random() * others.length)].id;
      }
      launchBattle();
    });
    document.getElementById("btn-result-select").addEventListener("click", () => {
      document.getElementById("result-modal").classList.add("hidden");
      showScreen("select-screen");
    });
    document.getElementById("btn-result-hub").addEventListener("click", () => {
      document.getElementById("result-modal").classList.add("hidden");
      showScreen("hub-screen");
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(window);
