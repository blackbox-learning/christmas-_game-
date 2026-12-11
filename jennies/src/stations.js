(function (global) {
  "use strict";
  const NS = (global.XmasChef = global.XmasChef || {});

  function renderPantryItem(opts) {
    const div = document.createElement("div");
    div.className = "pantry-item" + (opts.used ? " used" : "") + (opts.active ? " active-tool" : "");
    div.dataset.dragId = opts.id;
    div.dataset.dragKind = opts.kind || "ingredient";
    if (opts.meta) {
      div.dataset.meta = JSON.stringify(opts.meta);
    }

    const art = document.createElement("div");
    art.className = "pantry-item-art";
    art.innerHTML = opts.svg;

    const label = document.createElement("div");
    label.className = "pantry-item-label";
    label.textContent = opts.name;

    div.appendChild(art);
    div.appendChild(label);

    if (opts.badge) {
      const badge = document.createElement("div");
      badge.className = "pantry-item-badge";
      badge.textContent = opts.badge;
      div.appendChild(badge);
    }
    return div;
  }

  function renderAddStage(ctx) {
    const { stage, state, recipe } = ctx;
    const isDrink = recipe.visual.shape === "drink_cold";
    const station = document.createElement("div");
    station.className = "station-card";

    const pill = document.createElement("div");
    pill.className = "station-title-pill";
    pill.textContent = isDrink ? "🍹 Festive Shaker Pitcher" : "🥣 Mixing Bowl";

    const drop = document.createElement("div");
    drop.className = "drop-zone";
    drop.id = "main-drop-zone";
    drop.innerHTML = isDrink
      ? getPitcherSVG(state.added, recipe.visual.batterColor)
      : NS.Art.getBowlSVG(state.added, 0, { batterColor: recipe.visual.batterColor });

    const controls = document.createElement("div");
    controls.className = "station-controls";
    controls.innerHTML = `<div class="action-meter-wrap">
      <div class="action-meter-label">Ingredients Added: ${state.added.length} / ${stage.items.length}</div>
      <div class="action-meter-track"><div class="action-meter-fill" style="width:${(state.added.length / stage.items.length) * 100}%"></div></div>
    </div>`;

    station.appendChild(pill);
    station.appendChild(drop);
    station.appendChild(controls);

    if (state.pendingEgg) {
      const overlay = document.createElement("div");
      overlay.className = "egg-crack-overlay";
      overlay.innerHTML = `
        <div style="font-weight:900;font-size:1.1rem;">🥚 Tap the Egg ${2 - state.eggTaps}x to Crack It!</div>
        <button class="egg-crack-btn" id="btn-crack-egg">
          <div style="width:68px;height:68px;">${NS.Art.getIngredientSVG("egg")}</div>
          <small style="color:#8e1616;font-weight:900;">TAP!</small>
        </button>
      `;
      station.appendChild(overlay);
    }

    return station;
  }

  function getPitcherSVG(added, color) {
    const fillPct = Math.min(1, added.length / 4);
    const liquidH = Math.round(fillPct * 88);
    const liquidY = 136 - liquidH;
    return `
      <svg viewBox="0 0 220 180" width="210" height="175">
        <ellipse cx="110" cy="162" rx="54" ry="10" fill="rgba(0,0,0,0.12)"/>
        <path d="M72 34 L148 34 L140 150 C140 156 80 156 80 150 Z" fill="#e8f7ff" stroke="#607d8b" stroke-width="3.5" opacity="0.88"/>
        ${fillPct > 0 ? `<rect x="81" y="${liquidY}" width="58" height="${liquidH}" rx="6" fill="${color || "#c62828"}" opacity="0.85"/>` : ""}
        <path d="M148 52 C172 52 172 108 143 108" fill="none" stroke="#607d8b" stroke-width="6" stroke-linecap="round"/>
      </svg>`;
  }

  function renderChopStage(ctx) {
    const { stage, state } = ctx;
    const station = document.createElement("div");
    station.className = "station-card";

    const pill = document.createElement("div");
    pill.className = "station-title-pill";
    pill.textContent = "🪵 Wooden Chopping Board — Drag Knife Back & Forth";

    const drop = document.createElement("div");
    drop.className = "drop-zone";
    drop.id = "main-drop-zone";

    const currentItem = stage.items[state.chopIndex];
    const chopPct = Math.min(100, Math.round(state.chopProgress * 100));

    drop.innerHTML = `
      <div style="position:relative;width:300px;height:185px;display:flex;align-items:center;justify-content:center;">
        <svg viewBox="0 0 300 180" width="300" height="180">
          <rect x="20" y="24" width="260" height="134" rx="22" fill="#d7a86e" stroke="#8d5524" stroke-width="5"/>
          <rect x="34" y="36" width="232" height="110" rx="14" fill="#e5bd87"/>
          <circle cx="44" cy="90" r="8" fill="#8d5524"/>
        </svg>
        <div id="chop-target-item" style="position:absolute;width:110px;height:110px;display:flex;align-items:center;justify-content:center;pointer-events:none;transform:scale(${1 - state.chopProgress * 0.15});">
          ${currentItem ? NS.Art.getIngredientSVG(currentItem.id) : ""}
        </div>
        ${state.chopProgress > 0.2 ? `<div style="position:absolute;width:120px;height:4px;background:#fff;opacity:0.85;transform:rotate(-20deg);box-shadow:0 0 6px #000;"></div>` : ""}
        ${state.chopProgress > 0.55 ? `<div style="position:absolute;width:120px;height:4px;background:#fff;opacity:0.85;transform:rotate(25deg);box-shadow:0 0 6px #000;"></div>` : ""}
      </div>
    `;

    const controls = document.createElement("div");
    controls.className = "station-controls";
    controls.innerHTML = `<div class="action-meter-wrap">
      <div class="action-meter-label">Chopping ${currentItem ? currentItem.name : "Done"} (${state.chopIndex + 1}/${stage.items.length}) — ${chopPct}%</div>
      <div class="action-meter-track"><div class="action-meter-fill" style="width:${chopPct}%"></div></div>
    </div>`;

    station.appendChild(pill);
    station.appendChild(drop);
    station.appendChild(controls);
    return station;
  }

  function renderMixStage(ctx) {
    const { stage, state, recipe } = ctx;
    const pct = Math.min(100, Math.round(state.mixProgress * 100));
    const station = document.createElement("div");
    station.className = "station-card";

    const pill = document.createElement("div");
    pill.className = "station-title-pill";
    const toolLabel = stage.tool === "beater" ? "⚡ Electric Beater" : stage.tool === "shaker" ? "🍸 Cocktail Shaker" : stage.tool === "spoon" ? "🥄 Wooden Spoon" : "🥣 Hand Whisk";
    pill.textContent = `${toolLabel} — Drag in Circles Inside Bowl!`;

    const drop = document.createElement("div");
    drop.className = "drop-zone";
    drop.id = "main-drop-zone";

    const prevAdded = recipe.stages.find((s) => s.type === "add")?.items.map((x) => x.id) || ["flour", "sugar", "egg", "butter"];
    drop.innerHTML =
      stage.tool === "shaker"
        ? getPitcherSVG(prevAdded, stage.targetColor || recipe.visual.batterColor)
        : NS.Art.getBowlSVG(prevAdded, state.mixProgress, { batterColor: stage.targetColor || recipe.visual.batterColor });

    const controls = document.createElement("div");
    controls.className = "station-controls";
    controls.innerHTML = `<div class="action-meter-wrap">
      <div class="action-meter-label">Mixing Texture: ${pct}% ${pct >= 100 ? "— Silky Smooth!" : "(Swipe around bowl)"}</div>
      <div class="action-meter-track"><div class="action-meter-fill" style="width:${pct}%"></div></div>
    </div>`;

    station.appendChild(pill);
    station.appendChild(drop);
    station.appendChild(controls);
    return station;
  }

  function renderRollStage(ctx) {
    const { stage, state, recipe } = ctx;
    const rollPct = Math.min(100, Math.round(state.rollProgress * 100));
    const flattened = rollPct >= 100;
    const station = document.createElement("div");
    station.className = "station-card";

    const pill = document.createElement("div");
    pill.className = "station-title-pill";
    pill.textContent = !flattened
      ? "🥖 Pastry Mat — Drag Rolling Pin Across Dough!"
      : "⭐ Dough Flattened — Drag Cookie Cutter to Cut Shapes!";

    const drop = document.createElement("div");
    drop.className = "drop-zone";
    drop.id = "main-drop-zone";

    const rx = 44 + state.rollProgress * 66;
    const ry = 40 + state.rollProgress * 24;
    const doughCol = recipe.visual.batterColor || "#e7bd84";

    let cutsMarkup = "";
    for (let i = 0; i < state.cutsDone; i++) {
      const cx = 100 + i * 50;
      const cy = 92 + (i % 2 === 0 ? -12 : 12);
      cutsMarkup += `<polygon points="${cx},${cy - 18} ${cx + 6},${cy - 5} ${cx + 19},${cy - 3} ${cx + 9},${cy + 6} ${cx + 12},${cy + 19} ${cx},${cy + 12} ${cx - 12},${cy + 19} ${cx - 9},${cy + 6} ${cx - 19},${cy - 3} ${cx - 6},${cy - 5}" fill="${doughCol}" stroke="#8d5524" stroke-width="2.5"/>`;
    }

    drop.innerHTML = `
      <svg viewBox="0 0 300 180" width="300" height="180">
        <rect x="16" y="18" width="268" height="144" rx="18" fill="#fffdf8" stroke="#c62828" stroke-width="3" stroke-dasharray="10 6"/>
        <ellipse cx="150" cy="92" rx="${rx}" ry="${ry}" fill="${doughCol}" stroke="#a6723b" stroke-width="3"/>
        ${cutsMarkup}
      </svg>
    `;

    const controls = document.createElement("div");
    controls.className = "station-controls";
    if (!flattened || !stage.cutShapes) {
      controls.innerHTML = `<div class="action-meter-wrap">
        <div class="action-meter-label">Rolling Dough: ${rollPct}%</div>
        <div class="action-meter-track"><div class="action-meter-fill" style="width:${rollPct}%"></div></div>
      </div>`;
    } else {
      controls.innerHTML = `<div class="action-meter-wrap">
        <div class="action-meter-label">Shapes Cut: ${state.cutsDone} / 3 (Drag Cutter onto Dough)</div>
        <div class="action-meter-track"><div class="action-meter-fill" style="width:${(state.cutsDone / 3) * 100}%"></div></div>
      </div>`;
    }

    station.appendChild(pill);
    station.appendChild(drop);
    station.appendChild(controls);
    return station;
  }

  function renderTransferStage(ctx) {
    const { stage, state, recipe } = ctx;
    const station = document.createElement("div");
    station.className = "station-card";

    const names = {
      cake_tin: "🎂 Round Cake Tin",
      baking_tray: "🍪 Parchment Baking Tray",
      pie_dish: "🥧 Fluted Pie / Casserole Dish",
      pudding_mould: "🍮 Steaming Pudding Mould",
      serving_bowl: "🥣 Serving Dish"
    };
    const pill = document.createElement("div");
    pill.className = "station-title-pill";
    pill.textContent = names[stage.target] || "🎂 Baking Tin";

    const drop = document.createElement("div");
    drop.className = "drop-zone";
    drop.id = "main-drop-zone";

    const fillColor = state.transferred ? recipe.visual.batterColor || "#d7a46e" : "transparent";
    drop.innerHTML = `
      <svg viewBox="0 0 260 170" width="250" height="165">
        <ellipse cx="130" cy="142" rx="88" ry="12" fill="rgba(0,0,0,0.12)"/>
        <path d="M52 62 L62 126 C62 138 198 138 198 126 L208 62 Z" fill="#90a4ae" stroke="#455a64" stroke-width="3"/>
        <ellipse cx="130" cy="62" rx="78" ry="20" fill="#cfd8dc" stroke="#455a64" stroke-width="3"/>
        ${state.transferred ? `<ellipse cx="130" cy="70" rx="68" ry="16" fill="${fillColor}"/>` : `<text x="130" y="68" text-anchor="middle" font-size="13" font-weight="800" fill="#546e7a">DROP BOWL HERE</text>`}
      </svg>
    `;

    const controls = document.createElement("div");
    controls.className = "station-controls";
    controls.innerHTML = `<div class="action-meter-wrap">
      <div class="action-meter-label">${state.transferred ? "Filled & Ready for Oven!" : "Drag the Filled Bowl from Pantry to Pour"}</div>
    </div>`;

    station.appendChild(pill);
    station.appendChild(drop);
    station.appendChild(controls);
    return station;
  }

  function renderCookStage(ctx) {
    const { stage, state, recipe } = ctx;
    const station = document.createElement("div");
    station.className = "station-card";

    const vesselNames = { pan: "🍳 Skillet Pan", pot: "🍲 Simmering Pot", grill: "🔥 Grill Pan", steamer: "♨️ Steamer" };
    const pill = document.createElement("div");
    pill.className = "station-title-pill";
    pill.textContent = vesselNames[stage.vessel] || "🍳 Stove Top";

    const drop = document.createElement("div");
    drop.className = "drop-zone";
    drop.id = "main-drop-zone";

    const items = stage.items || [];
    const addedCount = state.cookAdded.length;
    const allAdded = addedCount >= items.length;
    const stirPct = Math.min(100, Math.round(state.cookProgress * 100));
    const foodCol = recipe.visual.primary || "#c97434";

    let blobs = "";
    state.cookAdded.forEach((id, i) => {
      const col = NS.Art.getIngredientColor(id);
      blobs += `<circle cx="${105 + i * 24}" cy="64" r="13" fill="${state.cookProgress > 0.5 ? foodCol : col}" stroke="rgba(0,0,0,0.15)"/>`;
    });

    drop.innerHTML = `
      <div class="stove-unit">
        <svg viewBox="0 0 280 128" width="275" height="126">
          <!-- Pan Handle -->
          <rect x="200" y="66" width="66" height="13" rx="6" fill="#4e342e"/>
          <!-- Pan / Pot Body -->
          <path d="M52 54 L66 106 C66 116 196 116 196 106 L210 54 Z" fill="${stage.vessel === "pot" ? "#cfd8dc" : "#37474f"}" stroke="#263238" stroke-width="3"/>
          <ellipse cx="131" cy="54" rx="79" ry="18" fill="${stage.burnerOn ? "#546e7a" : "#607d8b"}" stroke="#263238" stroke-width="3"/>
          <ellipse cx="131" cy="58" rx="68" ry="13" fill="${addedCount > 0 ? foodCol : "#455a64"}" opacity="${addedCount > 0 ? 0.55 + state.cookProgress * 0.45 : 1}"/>
          ${blobs}
        </svg>
        <div class="burner-base">
          <div class="burner-flame ${state.burnerOn ? "on" : ""}"></div>
        </div>
      </div>
    `;

    const controls = document.createElement("div");
    controls.className = "station-controls";
    const burnerBtn = `<button class="btn btn-sm ${state.burnerOn ? "btn-secondary" : "btn-primary"}" id="btn-toggle-burner">
      ${state.burnerOn ? "🔥 Burner: ON" : "🔘 Turn ON Burner"}
    </button>`;

    const statusMsg = !state.burnerOn
      ? "Step 1: Turn ON the stove burner!"
      : !allAdded
      ? `Step 2: Drag ingredients into the ${stage.vessel || "pan"} (${addedCount}/${items.length})`
      : `Step 3: Drag Spatula/Spoon to stir & sear (${stirPct}%)`;

    controls.innerHTML = `
      ${burnerBtn}
      <div class="action-meter-wrap" style="width:240px;">
        <div class="action-meter-label">${statusMsg}</div>
        <div class="action-meter-track"><div class="action-meter-fill" style="width:${allAdded ? stirPct : (addedCount / Math.max(1, items.length)) * 100}%"></div></div>
      </div>
    `;

    station.appendChild(pill);
    station.appendChild(drop);
    station.appendChild(controls);
    return station;
  }

  function renderBakeStage(ctx) {
    const { stage, state, recipe } = ctx;
    const station = document.createElement("div");
    station.className = "station-card";

    const modeLabel = stage.mode === "roast" ? "Roasting" : stage.mode === "steam" ? "Steaming" : "Baking";
    const pill = document.createElement("div");
    pill.className = "station-title-pill";
    pill.textContent = `♨️ Festive Oven (${stage.temp || "180°C"}) — ${modeLabel}`;

    const drop = document.createElement("div");
    drop.className = "drop-zone";
    drop.id = "main-drop-zone";

    const bakePct = Math.min(100, Math.round(state.bakeProgress * 100));
    const dishMarkup = state.dishInsideOven
      ? `<div style="width:155px;height:105px;z-index:2;transform:scale(${0.86 + state.bakeProgress * 0.16});transition:transform 0.2s;">
          ${NS.Art.getDishSVG(recipe, { baked: state.bakeProgress > 0.65, decorated: false })}
         </div>`
      : `<div style="color:#ffd54f;font-weight:800;font-size:0.9rem;z-index:2;opacity:0.85;">
          ${state.ovenDoorOpen ? "⬇ Drop Dish Tin Into Oven!" : "👆 Tap Door to Open Oven"}
         </div>`;

    drop.innerHTML = `
      <div class="oven-unit">
        <div class="oven-panel">
          <span>${modeLabel.toUpperCase()}</span>
          <span>${stage.temp || "180°C"}</span>
          <span>${bakePct}%</span>
        </div>
        <div class="oven-cavity ${state.bakingActive ? "baking-on" : ""}">
          ${dishMarkup}
          <div class="oven-rack"></div>
          <div class="oven-door ${state.ovenDoorOpen ? "open" : ""}" id="oven-door-el"></div>
        </div>
      </div>
    `;

    const controls = document.createElement("div");
    controls.className = "station-controls";
    let actionBtn = "";
    if (!state.dishInsideOven) {
      actionBtn = `<button class="btn btn-sm btn-secondary" id="btn-oven-door">${state.ovenDoorOpen ? "Close Door" : "🔓 Open Oven Door"}</button>`;
    } else if (!state.bakingActive && bakePct < 100) {
      actionBtn = `
        <button class="btn btn-sm btn-ghost" id="btn-oven-door">${state.ovenDoorOpen ? "🔒 Close Oven Door" : "🔓 Open Door"}</button>
        <button class="btn btn-sm btn-primary" id="btn-start-bake" ${state.ovenDoorOpen ? "disabled style='opacity:0.5;cursor:not-allowed'" : ""}>🔥 Start ${modeLabel}</button>
      `;
    } else if (bakePct >= 100) {
      actionBtn = `
        <button class="btn btn-sm btn-secondary" id="btn-oven-door">${state.ovenDoorOpen ? "Door Open!" : "🔓 Open Door & Take Out"}</button>
        ${state.ovenDoorOpen ? `<button class="btn btn-sm btn-primary" id="btn-take-out">🧤 Remove Baked Dish</button>` : ""}
      `;
    } else {
      actionBtn = `<div class="action-meter-wrap" style="width:260px;">
        <div class="action-meter-label">Cooking in Oven... ${bakePct}%</div>
        <div class="action-meter-track"><div class="action-meter-fill" style="width:${bakePct}%"></div></div>
      </div>`;
    }

    controls.innerHTML = actionBtn;
    station.appendChild(pill);
    station.appendChild(drop);
    station.appendChild(controls);
    return station;
  }

  function renderDecorateStage(ctx) {
    const { stage, state, recipe } = ctx;
    const station = document.createElement("div");
    station.className = "station-card";

    const icingPct = Math.min(100, Math.round(state.icingProgress * 100));
    const pill = document.createElement("div");
    pill.className = "station-title-pill";
    pill.textContent = icingPct < 100
      ? `🎨 Spread ${stage.icingLabel || "Frosting"} Across Dish (${icingPct}%)`
      : `✨ Drag Festive Toppings onto Dish (${state.placedToppings.length}/${stage.toppings.length})`;

    const drop = document.createElement("div");
    drop.className = "drop-zone";
    drop.id = "main-drop-zone";

    const surface = document.createElement("div");
    surface.className = "decorate-surface";
    surface.id = "decorate-surface";
    surface.innerHTML = NS.Art.getDishSVG(recipe, { baked: true, decorated: icingPct >= 100 });

    const canvas = document.createElement("canvas");
    canvas.className = "decorate-canvas";
    canvas.id = "decorate-canvas";
    canvas.width = 290;
    canvas.height = 230;
    surface.appendChild(canvas);

    // Draw existing icing strokes on canvas
    const c2d = canvas.getContext("2d");
    if (state.icingStrokes && state.icingStrokes.length) {
      c2d.lineCap = "round";
      c2d.lineJoin = "round";
      c2d.lineWidth = 22;
      c2d.strokeStyle = stage.icingColor || "#ffffff";
      c2d.globalAlpha = 0.72;
      c2d.beginPath();
      state.icingStrokes.forEach((pt, idx) => {
        if (pt.move || idx === 0) c2d.moveTo(pt.x, pt.y);
        else c2d.lineTo(pt.x, pt.y);
      });
      c2d.stroke();
    }

    // Placed toppings
    state.placedToppings.forEach((tp) => {
      const pin = document.createElement("div");
      pin.className = "topping-pin";
      pin.style.left = tp.x + "%";
      pin.style.top = tp.y + "%";
      pin.innerHTML = NS.Art.getIngredientSVG(tp.id);
      surface.appendChild(pin);
    });

    drop.appendChild(surface);

    const controls = document.createElement("div");
    controls.className = "station-controls";
    controls.innerHTML = `<div class="action-meter-wrap">
      <div class="action-meter-label">${icingPct < 100 ? "Swipe Icing Tool Over Dish: " + icingPct + "%" : "Toppings Placed: " + state.placedToppings.length + " / " + stage.toppings.length}</div>
      <div class="action-meter-track"><div class="action-meter-fill" style="width:${icingPct < 100 ? icingPct : (state.placedToppings.length / Math.max(1, stage.toppings.length)) * 100}%"></div></div>
    </div>`;

    station.appendChild(pill);
    station.appendChild(drop);
    station.appendChild(controls);
    return station;
  }

  function renderServeStage(ctx) {
    const { state, recipe } = ctx;
    const station = document.createElement("div");
    station.className = "station-card";

    const pill = document.createElement("div");
    pill.className = "station-title-pill";
    pill.textContent = "🍽️ Grand Serving Station — Plate & Ring Bell!";

    const drop = document.createElement("div");
    drop.className = "drop-zone";
    drop.id = "main-drop-zone";

    drop.innerHTML = state.plated
      ? `<div style="width:250px;height:175px;">${NS.Art.getDishSVG(recipe, { baked: true, decorated: true })}</div>`
      : `<div style="text-align:center;">
          <div style="width:200px;height:120px;margin:0 auto;">${NS.Art.getToolSVG("plate")}</div>
          <div style="font-weight:800;color:#8e1616;">Drag Your Finished Dish Here!</div>
        </div>`;

    const controls = document.createElement("div");
    controls.className = "station-controls";
    controls.innerHTML = state.plated
      ? `<button class="btn btn-primary btn-lg" id="btn-ring-serve">🔔 Ring Bell &amp; Serve Dish!</button>`
      : `<div class="action-meter-wrap"><div class="action-meter-label">Drag finished dish from Pantry onto the Platter</div></div>`;

    station.appendChild(pill);
    station.appendChild(drop);
    station.appendChild(controls);
    return station;
  }

  NS.Stations = {
    renderPantryItem,
    renderAddStage,
    renderChopStage,
    renderMixStage,
    renderRollStage,
    renderTransferStage,
    renderCookStage,
    renderBakeStage,
    renderDecorateStage,
    renderServeStage
  };
})(window);
