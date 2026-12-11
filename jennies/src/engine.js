(function (global) {
  "use strict";
  const NS = (global.XmasChef = global.XmasChef || {});

  class CookingEngine {
    constructor(callbacks) {
      this.cb = callbacks || {};
      this.recipe = null;
      this.stageIdx = 0;
      this.state = {};
      this.score = 1000;
      this.mistakes = 0;
      this.drag = null;
      this.bakeTimer = null;

      this.elPantry = document.getElementById("pantry-items");
      this.elPantryTitle = document.getElementById("pantry-title");
      this.elPantryHint = document.getElementById("pantry-hint");
      this.elStage = document.getElementById("station-stage");
      this.elDragLayer = document.getElementById("drag-layer");
      this.elFxLayer = document.getElementById("fx-layer");

      this._bindGlobalPointers();
    }

    startLevel(recipe) {
      this._clearBakeTimer();
      this.recipe = recipe;
      this.stageIdx = 0;
      this.score = 1000;
      this.mistakes = 0;
      this._initStageState();
      this.render();
    }

    resetCurrentLevel() {
      if (this.recipe) {
        this.startLevel(this.recipe);
      }
    }

    _clearBakeTimer() {
      if (this.bakeTimer) {
        clearInterval(this.bakeTimer);
        this.bakeTimer = null;
      }
    }

    _initStageState() {
      this._clearBakeTimer();
      const stage = this.currentStage();
      this.state = {
        added: [],
        pendingEgg: false,
        eggTaps: 0,
        chopIndex: 0,
        chopProgress: 0,
        mixProgress: 0,
        rollProgress: 0,
        cutsDone: 0,
        transferred: false,
        burnerOn: false,
        cookAdded: [],
        cookProgress: 0,
        ovenDoorOpen: false,
        dishInsideOven: false,
        bakingActive: false,
        bakeProgress: 0,
        icingProgress: 0,
        icingStrokes: [],
        placedToppings: [],
        plated: false,
        activeTool: this._defaultToolForStage(stage)
      };
    }

    _defaultToolForStage(stage) {
      if (!stage) return null;
      if (stage.type === "chop") return "knife";
      if (stage.type === "mix") return stage.tool || "whisk";
      if (stage.type === "roll") return "rolling_pin";
      if (stage.type === "cook") return "spatula";
      if (stage.type === "decorate") return "piping_bag";
      return null;
    }

    currentStage() {
      return this.recipe ? this.recipe.stages[this.stageIdx] : null;
    }

    _advanceStage() {
      this._clearBakeTimer();
      NS.Audio.playSparkle();
      if (this.stageIdx + 1 < this.recipe.stages.length) {
        this.stageIdx++;
        this._initStageState();
        this.render();
      } else {
        this._finishRecipe();
      }
    }

    _finishRecipe() {
      const base = 800;
      const bonus = Math.max(0, 200 - this.mistakes * 40);
      const total = base + bonus;
      const stars = bonus >= 150 ? 3 : bonus >= 70 ? 2 : 1;
      NS.Audio.playServe();
      if (this.cb.onComplete) {
        this.cb.onComplete(this.recipe, stars, base, bonus, total);
      }
    }

    _spawnFX(x, y, text, color) {
      if (text) {
        const el = document.createElement("div");
        el.className = "fx-float";
        el.style.left = x + "px";
        el.style.top = y + "px";
        el.textContent = text;
        this.elFxLayer.appendChild(el);
        setTimeout(() => el.remove(), 950);
      }
      const pColor = color || "#ffd54f";
      for (let i = 0; i < 8; i++) {
        const p = document.createElement("div");
        p.className = "fx-particle";
        p.style.left = x + "px";
        p.style.top = y + "px";
        p.style.background = pColor;
        p.style.setProperty("--dx", (Math.random() - 0.5) * 90 + "px");
        p.style.setProperty("--dy", (Math.random() - 0.3) * 80 + "px");
        this.elFxLayer.appendChild(p);
        setTimeout(() => p.remove(), 650);
      }
    }

    _penalize(x, y, msg) {
      this.mistakes++;
      this.score = Math.max(800, 1000 - this.mistakes * 40);
      NS.Audio.playOops();
      this._spawnFX(x, y, msg || "Oops!", "#ef5350");
      this._notifyHeader();
    }

    _notifyHeader() {
      if (this.cb.onUpdateUI) {
        this.cb.onUpdateUI({
          recipe: this.recipe,
          stageIdx: this.stageIdx,
          stage: this.currentStage(),
          score: this.score,
          progressRatio: this._computeStageProgressRatio()
        });
      }
    }

    _computeStageProgressRatio() {
      const s = this.currentStage();
      if (!s) return 1;
      switch (s.type) {
        case "add": return this.state.added.length / Math.max(1, s.items.length);
        case "chop": return (this.state.chopIndex + this.state.chopProgress) / Math.max(1, s.items.length);
        case "mix": return this.state.mixProgress;
        case "roll": return s.cutShapes ? (this.state.rollProgress * 0.6 + (this.state.cutsDone / 3) * 0.4) : this.state.rollProgress;
        case "transfer": return this.state.transferred ? 1 : 0;
        case "cook": {
          const itemPart = (this.state.cookAdded.length / Math.max(1, (s.items || []).length)) * 0.5;
          return (this.state.burnerOn ? 0.1 : 0) + itemPart * 0.8 + this.state.cookProgress * 0.5;
        }
        case "bake": return this.state.bakeProgress;
        case "decorate": return this.state.icingProgress * 0.5 + (this.state.placedToppings.length / Math.max(1, s.toppings.length)) * 0.5;
        case "serve": return this.state.plated ? 1 : 0;
        default: return 0;
      }
    }

    render() {
      if (!this.recipe) return;
      const stage = this.currentStage();
      this._notifyHeader();
      this._renderPantry(stage);
      this._renderStation(stage);
    }

    _renderPantry(stage) {
      this.elPantry.innerHTML = "";
      const addItem = (opts) => this.elPantry.appendChild(NS.Stations.renderPantryItem(opts));

      if (stage.type === "add") {
        this.elPantryTitle.textContent = "🧺 Ingredients";
        this.elPantryHint.textContent = "Drag into bowl";
        stage.items.forEach((item) => {
          const used = this.state.added.includes(item.id);
          addItem({
            id: item.id,
            name: item.name,
            kind: "ingredient",
            used,
            badge: item.action === "crack" ? "Crack!" : "Add",
            svg: NS.Art.getIngredientSVG(item.id)
          });
        });
      } else if (stage.type === "chop") {
        this.elPantryTitle.textContent = "🔪 Knife & Prep";
        this.elPantryHint.textContent = "Swipe knife on board";
        addItem({
          id: "knife",
          name: "Chef's Knife",
          kind: "gesture_tool",
          active: true,
          badge: "Swipe!",
          svg: NS.Art.getToolSVG("knife")
        });
        stage.items.forEach((it, idx) => {
          addItem({
            id: it.id,
            name: it.name,
            kind: "info",
            used: idx < this.state.chopIndex,
            badge: idx === this.state.chopIndex ? "On Board" : idx < this.state.chopIndex ? "Chopped" : "Waiting",
            svg: NS.Art.getIngredientSVG(it.id)
          });
        });
      } else if (stage.type === "mix") {
        this.elPantryTitle.textContent = "🥣 Mixing Tool";
        this.elPantryHint.textContent = "Swirl inside bowl";
        const toolId = stage.tool || "whisk";
        const labels = { whisk: "Hand Whisk", beater: "Electric Beater", spoon: "Wooden Spoon", shaker: "Cocktail Shaker" };
        addItem({
          id: toolId,
          name: labels[toolId] || "Whisk",
          kind: "gesture_tool",
          active: true,
          badge: "Stir!",
          svg: NS.Art.getToolSVG(toolId)
        });
      } else if (stage.type === "roll") {
        this.elPantryTitle.textContent = "🥖 Pastry Tools";
        this.elPantryHint.textContent = this.state.rollProgress < 1 ? "Roll dough" : "Cut shapes";
        addItem({
          id: "rolling_pin",
          name: "Rolling Pin",
          kind: "gesture_tool",
          used: this.state.rollProgress >= 1,
          active: this.state.rollProgress < 1,
          badge: "Roll!",
          svg: NS.Art.getToolSVG("rolling_pin")
        });
        if (stage.cutShapes) {
          addItem({
            id: "cookie_cutter",
            name: "Star Cutter",
            kind: "cutter",
            active: this.state.rollProgress >= 1,
            badge: "Stamp!",
            svg: NS.Art.getToolSVG("cookie_cutter")
          });
        }
      } else if (stage.type === "transfer") {
        this.elPantryTitle.textContent = "🥣 Prepared Mix";
        this.elPantryHint.textContent = "Drag to Tin";
        addItem({
          id: "filled_bowl",
          name: "Prepared Batter",
          kind: "transfer_bowl",
          used: this.state.transferred,
          active: !this.state.transferred,
          badge: "Pour!",
          svg: NS.Art.getBowlSVG(["flour", "egg", "butter"], 1, { batterColor: this.recipe.visual.batterColor })
        });
      } else if (stage.type === "cook") {
        this.elPantryTitle.textContent = "🍳 Stove Items";
        this.elPantryHint.textContent = "Add & Stir";
        (stage.items || []).forEach((item) => {
          const used = this.state.cookAdded.includes(item.id);
          addItem({
            id: item.id,
            name: item.name,
            kind: "cook_ingredient",
            used,
            badge: "Drop in",
            svg: NS.Art.getIngredientSVG(item.id)
          });
        });
        addItem({
          id: "spatula",
          name: "Cooking Spatula",
          kind: "gesture_tool",
          active: this.state.cookAdded.length >= (stage.items || []).length,
          badge: "Stir!",
          svg: NS.Art.getToolSVG("spatula")
        });
      } else if (stage.type === "bake") {
        this.elPantryTitle.textContent = "♨️ Ready for Oven";
        this.elPantryHint.textContent = "Drag into open oven";
        addItem({
          id: "raw_dish",
          name: this.recipe.name,
          kind: "oven_dish",
          used: this.state.dishInsideOven,
          active: !this.state.dishInsideOven,
          badge: "Bake!",
          svg: NS.Art.getDishSVG(this.recipe, { baked: false, decorated: false })
        });
      } else if (stage.type === "decorate") {
        this.elPantryTitle.textContent = "🎨 Icing & Toppings";
        this.elPantryHint.textContent = this.state.icingProgress < 1 ? "Spread icing first" : "Drop toppings";
        addItem({
          id: "piping_bag",
          name: stage.icingLabel || "Icing Tool",
          kind: "gesture_tool",
          used: this.state.icingProgress >= 1,
          active: this.state.icingProgress < 1,
          badge: "Spread!",
          svg: NS.Art.getToolSVG("piping_bag")
        });
        stage.toppings.forEach((tp) => {
          const placed = this.state.placedToppings.some((p) => p.id === tp.id);
          addItem({
            id: tp.id,
            name: tp.name,
            kind: "topping",
            used: placed,
            active: this.state.icingProgress >= 1 && !placed,
            badge: "Place",
            svg: NS.Art.getIngredientSVG(tp.id)
          });
        });
      } else if (stage.type === "serve") {
        this.elPantryTitle.textContent = "🍽️ Ready to Serve";
        this.elPantryHint.textContent = "Drag onto Platter";
        addItem({
          id: "finished_dish",
          name: this.recipe.name,
          kind: "serve_dish",
          used: this.state.plated,
          active: !this.state.plated,
          badge: "Serve!",
          svg: NS.Art.getDishSVG(this.recipe, { baked: true, decorated: true })
        });
      }
    }

    _renderStation(stage) {
      this.elStage.innerHTML = "";
      const ctx = { stage, state: this.state, recipe: this.recipe };
      let el = null;

      switch (stage.type) {
        case "add": el = NS.Stations.renderAddStage(ctx); break;
        case "chop": el = NS.Stations.renderChopStage(ctx); break;
        case "mix": el = NS.Stations.renderMixStage(ctx); break;
        case "roll": el = NS.Stations.renderRollStage(ctx); break;
        case "transfer": el = NS.Stations.renderTransferStage(ctx); break;
        case "cook": el = NS.Stations.renderCookStage(ctx); break;
        case "bake": el = NS.Stations.renderBakeStage(ctx); break;
        case "decorate": el = NS.Stations.renderDecorateStage(ctx); break;
        case "serve": el = NS.Stations.renderServeStage(ctx); break;
      }

      if (el) {
        this.elStage.appendChild(el);
        this._bindStationButtons(stage);
      }
    }

    _bindStationButtons(stage) {
      // Egg crack tap button
      const crackBtn = document.getElementById("btn-crack-egg");
      if (crackBtn) {
        crackBtn.addEventListener("click", () => {
          this.state.eggTaps++;
          NS.Audio.playCrack();
          if (this.state.eggTaps >= 2) {
            this.state.pendingEgg = false;
            this.state.added.push("egg");
            const rect = crackBtn.getBoundingClientRect();
            this._spawnFX(rect.left + rect.width / 2, rect.top + rect.height / 2, "🥚 Cracked!", "#ffb300");
            if (this.state.added.length >= stage.items.length) {
              this.render();
              setTimeout(() => this._advanceStage(), 550);
              return;
            }
          }
          this.render();
        });
      }

      // Stove burner toggle
      const burnerBtn = document.getElementById("btn-toggle-burner");
      if (burnerBtn) {
        burnerBtn.addEventListener("click", () => {
          this.state.burnerOn = !this.state.burnerOn;
          NS.Audio.playOvenDoor();
          if (this.state.burnerOn) NS.Audio.playSizzle();
          this.render();
        });
      }

      // Oven door & baking
      const toggleDoor = () => {
        if (this.state.bakingActive) return;
        this.state.ovenDoorOpen = !this.state.ovenDoorOpen;
        NS.Audio.playOvenDoor();
        this.render();
      };
      const doorBtn = document.getElementById("btn-oven-door");
      const doorEl = document.getElementById("oven-door-el");
      if (doorBtn) doorBtn.addEventListener("click", toggleDoor);
      if (doorEl) doorEl.addEventListener("click", toggleDoor);

      const bakeBtn = document.getElementById("btn-start-bake");
      if (bakeBtn) {
        bakeBtn.addEventListener("click", () => {
          if (this.state.ovenDoorOpen || !this.state.dishInsideOven || this.state.bakingActive) return;
          this.state.bakingActive = true;
          const totalMs = stage.durationMs || 3600;
          const stepMs = 80;
          this._clearBakeTimer();
          this.bakeTimer = setInterval(() => {
            this.state.bakeProgress = Math.min(1, this.state.bakeProgress + stepMs / totalMs);
            if (this.state.bakeProgress >= 1) {
              this._clearBakeTimer();
              this.state.bakingActive = false;
              NS.Audio.playOvenBell();
            }
            this._notifyHeader();
            this._renderStation(stage);
          }, stepMs);
        });
      }

      const takeOutBtn = document.getElementById("btn-take-out");
      if (takeOutBtn) {
        takeOutBtn.addEventListener("click", () => {
          const r = takeOutBtn.getBoundingClientRect();
          this._spawnFX(r.left + r.width / 2, r.top, "♨️ Baked Golden!", "#f4b400");
          this._advanceStage();
        });
      }

      // Serve bell button
      const serveBtn = document.getElementById("btn-ring-serve");
      if (serveBtn) {
        serveBtn.addEventListener("click", () => {
          const r = serveBtn.getBoundingClientRect();
          this._spawnFX(r.left + r.width / 2, r.top, "🔔 Bon Appétit!", "#ffd54f");
          this._advanceStage();
        });
      }
    }

    _bindGlobalPointers() {
      // Pantry pointerdown -> start dragging item or tool
      this.elPantry.addEventListener("pointerdown", (e) => {
        const card = e.target.closest(".pantry-item");
        if (!card || card.classList.contains("used")) return;
        const kind = card.dataset.dragKind;
        if (kind === "info") return;

        e.preventDefault();
        NS.Audio.init();
        const id = card.dataset.dragId;
        const svg = card.querySelector(".pantry-item-art").innerHTML;
        this._startDrag(id, kind, svg, e.clientX, e.clientY);
      });

      // Direct swiping inside station when a gesture tool is active (smooth UX!)
      this.elStage.addEventListener("pointerdown", (e) => {
        if (e.target.closest("button") || e.target.closest("#oven-door-el")) return;
        const drop = e.target.closest("#main-drop-zone");
        if (!drop) return;
        const stage = this.currentStage();
        if (!stage) return;

        const isGestureStage =
          stage.type === "chop" ||
          stage.type === "mix" ||
          (stage.type === "roll" && this.state.rollProgress < 1) ||
          (stage.type === "cook" && this.state.cookAdded.length >= (stage.items || []).length && this.state.burnerOn) ||
          (stage.type === "decorate" && this.state.icingProgress < 1);

        if (isGestureStage && this.state.activeTool) {
          e.preventDefault();
          NS.Audio.init();
          const toolSvg = NS.Art.getToolSVG(this.state.activeTool);
          this._startDrag(this.state.activeTool, "gesture_tool", toolSvg, e.clientX, e.clientY);
        }
      });

      global.addEventListener("pointermove", (e) => {
        if (!this.drag) return;
        this._onDragMove(e.clientX, e.clientY);
      });

      const endDrag = (e) => {
        if (!this.drag) return;
        this._onDragEnd(e.clientX, e.clientY);
      };
      global.addEventListener("pointerup", endDrag);
      global.addEventListener("pointercancel", endDrag);
    }

    _startDrag(id, kind, svg, x, y) {
      const ghost = document.createElement("div");
      ghost.className = "drag-ghost";
      ghost.innerHTML = svg;
      ghost.style.left = x + "px";
      ghost.style.top = y + "px";
      this.elDragLayer.innerHTML = "";
      this.elDragLayer.appendChild(ghost);

      this.drag = { id, kind, ghost, lastX: x, lastY: y, activeStroke: false };
    }

    _isOverDropZone(x, y) {
      const dz = document.getElementById("main-drop-zone");
      if (!dz) return null;
      const r = dz.getBoundingClientRect();
      const hit = x >= r.left - 14 && x <= r.right + 14 && y >= r.top - 14 && y <= r.bottom + 14;
      return hit ? { dz, rect: r } : null;
    }

    _onDragMove(x, y) {
      const d = this.drag;
      d.ghost.style.left = x + "px";
      d.ghost.style.top = y + "px";

      const hit = this._isOverDropZone(x, y);
      const dzEl = document.getElementById("main-drop-zone");
      if (dzEl) dzEl.classList.toggle("drag-over", !!hit);

      // Pour tilt preview
      if (hit && (d.kind === "ingredient" || d.kind === "cook_ingredient" || d.kind === "transfer_bowl")) {
        d.ghost.classList.add("pouring");
      } else {
        d.ghost.classList.remove("pouring");
      }

      const dist = Math.hypot(x - d.lastX, y - d.lastY);
      d.lastX = x;
      d.lastY = y;

      if (hit && d.kind === "gesture_tool" && dist > 2) {
        this._handleGestureMotion(d, dist, x, y);
      }
    }

    _handleGestureMotion(d, dist, x, y) {
      const stage = this.currentStage();
      if (!stage) return;

      if (stage.type === "chop" && d.id === "knife") {
        NS.Audio.playChop();
        this.state.chopProgress = Math.min(1, this.state.chopProgress + dist / 320);
        if (Math.random() < 0.28) {
          const item = stage.items[this.state.chopIndex];
          this._spawnFX(x, y, null, item ? NS.Art.getIngredientColor(item.id) : "#fff");
        }
        if (this.state.chopProgress >= 1) {
          this.state.chopIndex++;
          this.state.chopProgress = 0;
          this._spawnFX(x, y, "🔪 Chopped!", "#43a047");
          if (this.state.chopIndex >= stage.items.length) {
            this._stopDrag();
            this._advanceStage();
            return;
          }
          this.render();
        } else {
          this._renderStation(stage);
          this._notifyHeader();
        }
      } else if (stage.type === "mix") {
        NS.Audio.playMix();
        this.state.mixProgress = Math.min(1, this.state.mixProgress + dist / 520);
        this._renderStation(stage);
        this._notifyHeader();
        if (this.state.mixProgress >= 1) {
          this._spawnFX(x, y, "✨ Blended!", "#f4b400");
          this._stopDrag();
          this._advanceStage();
        }
      } else if (stage.type === "roll" && d.id === "rolling_pin") {
        NS.Audio.playRoll();
        this.state.rollProgress = Math.min(1, this.state.rollProgress + dist / 460);
        this._renderStation(stage);
        this._notifyHeader();
        if (this.state.rollProgress >= 1) {
          this._spawnFX(x, y, "🥖 Rolled Flat!", "#43a047");
          this._stopDrag();
          if (!stage.cutShapes) {
            this._advanceStage();
          } else {
            this.render();
          }
        }
      } else if (stage.type === "cook" && d.id === "spatula") {
        if (!this.state.burnerOn || this.state.cookAdded.length < (stage.items || []).length) return;
        NS.Audio.playSizzle();
        this.state.cookProgress = Math.min(1, this.state.cookProgress + dist / 520);
        if (Math.random() < 0.25) this._spawnFX(x, y, null, "#ffd54f");
        this._renderStation(stage);
        this._notifyHeader();
        if (this.state.cookProgress >= 1) {
          this._spawnFX(x, y, "🍳 Cooked!", "#43a047");
          this._stopDrag();
          this._advanceStage();
        }
      } else if (stage.type === "decorate" && d.id === "piping_bag") {
        const surf = document.getElementById("decorate-surface");
        const canvas = document.getElementById("decorate-canvas");
        if (surf && canvas) {
          const sr = surf.getBoundingClientRect();
          const cx = ((x - sr.left) / sr.width) * canvas.width;
          const cy = ((y - sr.top) / sr.height) * canvas.height;
          if (cx >= 0 && cx <= canvas.width && cy >= 0 && cy <= canvas.height) {
            this.state.icingStrokes.push({ x: cx, y: cy, move: !d.activeStroke });
            d.activeStroke = true;
            this.state.icingProgress = Math.min(1, this.state.icingProgress + dist / 460);
            if (Math.random() < 0.16) NS.Audio.playSparkle();
            this._renderStation(stage);
            this._notifyHeader();
            if (this.state.icingProgress >= 1) {
              this._spawnFX(x, y, "🎨 Frosted!", "#f4b400");
              this._stopDrag();
              this.render();
            }
          }
        }
      }
    }

    _onDragEnd(x, y) {
      const d = this.drag;
      const hit = this._isOverDropZone(x, y);
      const stage = this.currentStage();
      this._stopDrag();
      if (!hit || !stage) return;

      if (stage.type === "add" && d.kind === "ingredient") {
        if (this.state.added.includes(d.id)) return;
        if (d.id === "egg") {
          this.state.pendingEgg = true;
          this.state.eggTaps = 0;
          this.render();
          return;
        }
        this.state.added.push(d.id);
        NS.Audio.playPour();
        this._spawnFX(x, y, "+ Added!", NS.Art.getIngredientColor(d.id));
        this.render();
        if (this.state.added.length >= stage.items.length) {
          setTimeout(() => this._advanceStage(), 480);
        }
      } else if (stage.type === "roll" && d.kind === "cutter") {
        if (this.state.rollProgress < 1) {
          this._penalize(x, y, "Roll dough flat first!");
          return;
        }
        this.state.cutsDone++;
        NS.Audio.playChop();
        this._spawnFX(x, y, `⭐ Cut ${this.state.cutsDone}/3`, "#f4b400");
        this.render();
        if (this.state.cutsDone >= 3) {
          setTimeout(() => this._advanceStage(), 480);
        }
      } else if (stage.type === "transfer" && d.kind === "transfer_bowl") {
        this.state.transferred = true;
        NS.Audio.playPour();
        this._spawnFX(x, y, "🥣 Poured!", this.recipe.visual.batterColor);
        this.render();
        setTimeout(() => this._advanceStage(), 550);
      } else if (stage.type === "cook" && d.kind === "cook_ingredient") {
        if (!this.state.burnerOn) {
          this._penalize(x, y, "Turn ON Burner First!");
          return;
        }
        if (!this.state.cookAdded.includes(d.id)) {
          this.state.cookAdded.push(d.id);
          NS.Audio.playSizzle();
          this._spawnFX(x, y, "🔥 Sizzling!", NS.Art.getIngredientColor(d.id));
          this.render();
        }
      } else if (stage.type === "bake" && d.kind === "oven_dish") {
        if (!this.state.ovenDoorOpen) {
          this._penalize(x, y, "Open Oven Door First!");
          return;
        }
        this.state.dishInsideOven = true;
        NS.Audio.playDrop();
        this._spawnFX(x, y, "📥 Inside Oven!", "#ffd54f");
        this.render();
      } else if (stage.type === "decorate" && d.kind === "topping") {
        if (this.state.icingProgress < 1) {
          this._penalize(x, y, "Spread Icing First!");
          return;
        }
        const surf = document.getElementById("decorate-surface");
        const sr = surf ? surf.getBoundingClientRect() : hit.rect;
        const px = Math.max(15, Math.min(85, ((x - sr.left) / sr.width) * 100));
        const py = Math.max(18, Math.min(80, ((y - sr.top) / sr.height) * 100));
        this.state.placedToppings.push({ id: d.id, x: px, y: py });
        NS.Audio.playSparkle();
        this._spawnFX(x, y, "✨ Decorated!", NS.Art.getIngredientColor(d.id));
        this.render();
        if (this.state.placedToppings.length >= stage.toppings.length) {
          setTimeout(() => this._advanceStage(), 600);
        }
      } else if (stage.type === "serve" && d.kind === "serve_dish") {
        this.state.plated = true;
        NS.Audio.playDrop();
        this._spawnFX(x, y, "🍽️ Plated!", "#ffd54f");
        this.render();
      }
    }

    _stopDrag() {
      this.drag = null;
      this.elDragLayer.innerHTML = "";
      const dz = document.getElementById("main-drop-zone");
      if (dz) dz.classList.remove("drag-over");
    }
  }

  NS.Engine = CookingEngine;
})(window);
