(function (global) {
  "use strict";
  const NS = (global.CuteWarriors = global.CuteWarriors || {});

  const GROUND_Y = 585;

  function drawArena(ctx, arena, time, particles) {
    const W = 1280;
    const H = 720;

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, arena.sky[0]);
    sky.addColorStop(0.55, arena.sky[1]);
    sky.addColorStop(1, arena.sky[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, GROUND_Y);

    // Arena-specific landmarks
    ctx.save();
    if (arena.id === "forest") {
      // Sunbeams & Enchanted Trees
      for (let i = 0; i < 6; i++) {
        const tx = 110 + i * 220;
        ctx.fillStyle = "#1b4332";
        ctx.fillRect(tx - 16, 260, 32, GROUND_Y - 260);
        ctx.fillStyle = i % 2 === 0 ? "#2d6a4f" : "#40916c";
        ctx.beginPath();
        ctx.arc(tx, 250, 88, 0, Math.PI * 2);
        ctx.arc(tx - 55, 290, 58, 0, Math.PI * 2);
        ctx.arc(tx + 55, 290, 58, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (arena.id === "castle") {
      ctx.fillStyle = "rgba(30, 41, 59, 0.45)";
      for (let i = 0; i < 5; i++) {
        const cx = 80 + i * 260;
        ctx.fillRect(cx, 260, 120, GROUND_Y - 260);
        ctx.fillStyle = "#1e3a8a";
        ctx.beginPath();
        ctx.moveTo(cx - 10, 260);
        ctx.lineTo(cx + 60, 165);
        ctx.lineTo(cx + 130, 260);
        ctx.fill();
        ctx.fillStyle = "rgba(30, 41, 59, 0.45)";
      }
    } else if (arena.id === "candy") {
      // Lollipops & pastel hills
      ctx.fillStyle = "#fbcfe8";
      ctx.beginPath();
      ctx.arc(320, GROUND_Y, 260, Math.PI, 0);
      ctx.arc(960, GROUND_Y, 290, Math.PI, 0);
      ctx.fill();
      [180, 500, 820, 1110].forEach((lx, idx) => {
        ctx.fillStyle = "#fff";
        ctx.fillRect(lx - 5, 340, 10, GROUND_Y - 340);
        ctx.fillStyle = idx % 2 === 0 ? "#fb7185" : "#38bdf8";
        ctx.beginPath();
        ctx.arc(lx, 325, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(lx, 325, 24, 0, Math.PI * 1.4);
        ctx.stroke();
      });
    } else if (arena.id === "snow") {
      ctx.fillStyle = "#cbd5e1";
      [0, 320, 640, 960].forEach((mx) => {
        ctx.beginPath();
        ctx.moveTo(mx - 60, GROUND_Y);
        ctx.lineTo(mx + 180, 190);
        ctx.lineTo(mx + 420, GROUND_Y);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(mx + 180, 190);
        ctx.lineTo(mx + 115, 290);
        ctx.lineTo(mx + 245, 290);
        ctx.fill();
        ctx.fillStyle = "#cbd5e1";
      });
    } else if (arena.id === "volcano") {
      ctx.fillStyle = "#451a03";
      ctx.beginPath();
      ctx.moveTo(340, GROUND_Y);
      ctx.lineTo(540, 210);
      ctx.lineTo(740, 210);
      ctx.lineTo(940, GROUND_Y);
      ctx.fill();
      // Glowing lava crater
      ctx.fillStyle = "#f97316";
      ctx.fillRect(550, 204, 180, 18);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(580, 208, 120, 10);
    } else if (arena.id === "cloud") {
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 250 + time * 14) % (W + 200)) - 100;
        const cy = 150 + (i % 3) * 85;
        ctx.beginPath();
        ctx.arc(cx, cy, 50, 0, Math.PI * 2);
        ctx.arc(cx + 45, cy + 10, 38, 0, Math.PI * 2);
        ctx.arc(cx - 45, cy + 12, 36, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (arena.id === "temple") {
      ctx.fillStyle = "rgba(68, 64, 60, 0.72)";
      [140, 340, 940, 1140].forEach((px) => {
        ctx.fillRect(px - 22, 210, 44, GROUND_Y - 210);
        ctx.fillRect(px - 34, 195, 68, 20);
      });
      // Glowing rune circle
      ctx.strokeStyle = "rgba(34, 211, 238, 0.45)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(640, 340, 110, 0, Math.PI * 2);
      ctx.stroke();
    } else if (arena.id === "moonlight") {
      ctx.fillStyle = "#fef9c3";
      ctx.shadowColor = "#fde047";
      ctx.shadowBlur = 45;
      ctx.beginPath();
      ctx.arc(640, 180, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();

    // Ambient Arena Particles
    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color || arena.accent;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Arena Floor
    const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    floorGrad.addColorStop(0, arena.floor);
    floorGrad.addColorStop(1, "#0f172a");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

    ctx.fillStyle = arena.accent;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(0, GROUND_Y, W, 6);
    ctx.globalAlpha = 1;
  }

  function drawSword(ctx, warrior, swordSkin, state, animT) {
    const col = swordSkin.color || warrior.swordColor;
    const glow = swordSkin.glow || "#ffffff";
    const style = warrior.swordStyle;

    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = state === "special" || state === "heavy" ? 18 : 9;

    // Handle & Guard
    ctx.fillStyle = "#5c3a21";
    ctx.fillRect(-4, -10, 8, 18);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-13, -14, 26, 7);

    // Blade by style
    ctx.fillStyle = col;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;

    if (style === "katana") {
      ctx.beginPath();
      ctx.moveTo(-3, -14);
      ctx.quadraticCurveTo(6, -55, 2, -92);
      ctx.lineTo(-5, -80);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (style === "crescent") {
      ctx.beginPath();
      ctx.arc(0, -52, 34, -Math.PI * 0.6, Math.PI * 0.6);
      ctx.arc(10, -52, 26, Math.PI * 0.5, -Math.PI * 0.5, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (style === "flame") {
      ctx.beginPath();
      ctx.moveTo(-8, -14);
      ctx.lineTo(-12, -45);
      ctx.lineTo(-4, -64);
      ctx.lineTo(0, -96 - Math.sin(animT * 18) * 5);
      ctx.lineTo(10, -58);
      ctx.lineTo(8, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (style === "bolt") {
      ctx.beginPath();
      ctx.moveTo(-6, -14);
      ctx.lineTo(-10, -45);
      ctx.lineTo(2, -48);
      ctx.lineTo(-4, -92);
      ctx.lineTo(12, -50);
      ctx.lineTo(2, -44);
      ctx.lineTo(8, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-8, -14);
      ctx.lineTo(-7, -74);
      ctx.lineTo(0, -92);
      ctx.lineTo(7, -74);
      ctx.lineTo(8, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Heart / Flower / Dragon ornament on hilt
    if (style === "heart") {
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(0, -14, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === "leaf") {
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(0, -15, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTrait(ctx, warrior, costume, time) {
    const t = warrior.trait;
    ctx.save();
    if (t === "crown") {
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(-18, -74);
      ctx.lineTo(-14, -92);
      ctx.lineTo(-5, -80);
      ctx.lineTo(0, -96);
      ctx.lineTo(5, -80);
      ctx.lineTo(14, -92);
      ctx.lineTo(18, -74);
      ctx.closePath();
      ctx.fill();
    } else if (t === "helmet") {
      ctx.fillStyle = costume.body;
      ctx.beginPath();
      ctx.arc(0, -54, 28, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.fillRect(-4, -92, 8, 16);
    } else if (t === "ninja") {
      // Ninja headband + flowing scarf tail
      ctx.fillStyle = costume.accent;
      ctx.fillRect(-26, -66, 52, 9);
      ctx.beginPath();
      ctx.moveTo(-24, -40);
      ctx.quadraticCurveTo(-48, -38 + Math.sin(time * 9) * 8, -56, -24);
      ctx.lineTo(-42, -18);
      ctx.closePath();
      ctx.fill();
    } else if (t === "flower") {
      ctx.fillStyle = "#f472b6";
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(16 + Math.cos(a) * 6, -74 + Math.sin(a) * 6, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(16, -74, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (t === "flame") {
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.moveTo(-12, -76);
      ctx.lineTo(-4, -98 - Math.sin(time * 12) * 4);
      ctx.lineTo(4, -82);
      ctx.lineTo(12, -95);
      ctx.lineTo(16, -76);
      ctx.fill();
    } else if (t === "crystal") {
      ctx.fillStyle = "#bae6fd";
      ctx.beginPath();
      ctx.moveTo(-10, -76);
      ctx.lineTo(0, -100);
      ctx.lineTo(10, -76);
      ctx.fill();
    } else if (t === "bolt") {
      ctx.fillStyle = "#fde047";
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, -74);
      ctx.lineTo(-24, -96);
      ctx.lineTo(-8, -80);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(18, -74);
      ctx.lineTo(24, -96);
      ctx.lineTo(8, -80);
      ctx.fill();
      ctx.stroke();
    } else if (t === "bunny") {
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = costume.body;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(-12, -92, 7, 20, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(12, -92, 7, 20, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (t === "dragon") {
      // Cute dragon horns & mini wings
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(-18, -70);
      ctx.lineTo(-26, -94);
      ctx.lineTo(-8, -76);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(18, -70);
      ctx.lineTo(26, -94);
      ctx.lineTo(8, -76);
      ctx.fill();
      // Wing behind back
      ctx.fillStyle = costume.body;
      ctx.beginPath();
      ctx.moveTo(-18, -26);
      ctx.lineTo(-48, -46 + Math.sin(time * 8) * 5);
      ctx.lineTo(-34, -12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFighter(ctx, fighter, time) {
    const w = fighter.warrior;
    const costume = fighter.appearance.costume;
    const swordSkin = fighter.appearance.sword;
    const st = fighter.state;

    ctx.save();
    ctx.translate(fighter.x, fighter.y);

    // Shadow on ground
    const groundDist = Math.max(0, GROUND_Y - fighter.y);
    const shScale = Math.max(0.35, 1 - groundDist / 320);
    ctx.save();
    ctx.translate(0, groundDist);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 4, 34 * shScale, 9 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.scale(fighter.facing, 1);

    // State transforms
    let bobY = Math.sin(time * 6) * 3;
    let bodyScaleY = 1;
    let bodyRot = 0;
    let legSwing = 0;
    let armRot = 0.25;

    if (st === "walk" || st === "run") {
      const spd = st === "run" ? 18 : 11;
      bobY = Math.abs(Math.sin(time * spd)) * -6;
      legSwing = Math.sin(time * spd) * (st === "run" ? 0.55 : 0.35);
      bodyRot = st === "run" ? 0.14 : 0.05;
    } else if (st === "jump" || st === "doubleJump") {
      bobY = -4;
      bodyRot = st === "doubleJump" ? fighter.stateTimer * 18 : -0.06;
    } else if (st === "crouch") {
      bodyScaleY = 0.72;
      bobY = 14;
    } else if (st === "dodge") {
      bodyRot = fighter.stateTimer * 22;
      ctx.globalAlpha = 0.72;
    } else if (st === "attack1" || st === "attack2" || st === "attack3") {
      const p = Math.min(1, fighter.stateTimer / 0.24);
      armRot = st === "attack2" ? 2.1 - p * 2.8 : -1.2 + p * 2.9;
      bodyRot = 0.12;
    } else if (st === "heavy") {
      const p = Math.min(1, fighter.stateTimer / 0.42);
      armRot = p < 0.35 ? -1.9 : -1.9 + ((p - 0.35) / 0.65) * 3.6;
      bodyRot = p < 0.35 ? -0.14 : 0.24;
    } else if (st === "special") {
      armRot = 1.1 + Math.sin(time * 24) * 0.4;
      bodyRot = 0.1;
    } else if (st === "block" || st === "counter") {
      armRot = -0.35;
      bodyRot = -0.08;
    } else if (st === "hit") {
      bodyRot = -0.32;
      bobY = -3;
    } else if (st === "victory") {
      bobY = Math.abs(Math.sin(time * 9)) * -14;
      armRot = -1.6;
    } else if (st === "defeat") {
      bodyRot = -1.35;
      bobY = 26;
    }

    ctx.translate(0, bobY);
    ctx.rotate(bodyRot);
    ctx.scale(1, bodyScaleY);

    // Invincibility blink
    if (fighter.hurtFlash > 0) {
      ctx.filter = "brightness(1.7)";
    }

    // Back leg
    ctx.save();
    ctx.translate(-9, -18);
    ctx.rotate(-legSwing);
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.roundRect(-6, 0, 12, 20, 5);
    ctx.fill();
    ctx.restore();

    // Front leg
    ctx.save();
    ctx.translate(9, -18);
    ctx.rotate(legSwing);
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.roundRect(-6, 0, 12, 20, 5);
    ctx.fill();
    ctx.restore();

    // Chibi Torso / Outfit
    ctx.fillStyle = costume.body;
    ctx.strokeStyle = "#1e1b33";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    if (w.trait === "mochi") {
      ctx.ellipse(0, -34, 27, 24, 0, 0, Math.PI * 2);
    } else {
      ctx.roundRect(-21, -46, 42, 34, 14);
    }
    ctx.fill();
    ctx.stroke();

    // Outfit chest emblem
    ctx.fillStyle = costume.accent;
    ctx.beginPath();
    ctx.arc(4, -30, 7, 0, Math.PI * 2);
    ctx.fill();

    // Cute Big Head
    ctx.fillStyle = w.trait === "mochi" ? costume.body : "#ffe4c9";
    ctx.strokeStyle = "#1e1b33";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -58, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair tuft (except Mochi)
    if (w.trait !== "mochi") {
      ctx.fillStyle = w.hairColor;
      ctx.beginPath();
      ctx.arc(0, -64, 24, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fill();
    }

    // Character Unique Headgear / Trait
    drawTrait(ctx, w, costume, time);

    // Big Expressive Anime Eyes
    if (st === "hit" || st === "defeat") {
      // Funny > < dizzy eyes
      ctx.strokeStyle = "#1e1b33";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(4, -62); ctx.lineTo(11, -57); ctx.lineTo(4, -52);
      ctx.stroke();
    } else if (st === "victory") {
      ctx.strokeStyle = "#1e1b33";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(8, -56, 6, Math.PI, 0);
      ctx.stroke();
    } else {
      // Sparkling big eye
      ctx.fillStyle = "#1e1b33";
      ctx.beginPath();
      ctx.ellipse(10, -56, 5.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(12, -59, 2.3, 0, Math.PI * 2);
      ctx.fill();
      // Rosy cheek
      ctx.fillStyle = "#fb7185";
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(2, -49, 4.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Cute Mouth
    ctx.strokeStyle = "#7c2d12";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (st === "hit" || st === "defeat") {
      ctx.arc(11, -46, 3.5, 0, Math.PI * 2);
    } else if (st === "attack1" || st === "heavy" || st === "special") {
      ctx.arc(11, -46, 4, 0, Math.PI);
    } else {
      ctx.arc(10, -48, 4, 0.1, Math.PI - 0.1);
    }
    ctx.stroke();

    // Sword Arm + Glowing Trail
    ctx.save();
    ctx.translate(14, -30);
    ctx.rotate(armRot);

    // Draw swing arc trail during active attacks
    if (st === "attack1" || st === "attack2" || st === "attack3" || st === "heavy" || st === "special") {
      ctx.save();
      ctx.strokeStyle = swordSkin.glow || w.swordColor;
      ctx.lineWidth = st === "heavy" || st === "special" ? 18 : 11;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(0, 0, 74, -1.7, -0.2);
      ctx.stroke();
      ctx.restore();
    }

    drawSword(ctx, w, swordSkin, st, time);
    ctx.restore();

    // Energy Shield when Blocking / Countering
    if (st === "block" || st === "counter") {
      ctx.save();
      ctx.strokeStyle = st === "counter" ? "#fde047" : "#38bdf8";
      ctx.fillStyle = st === "counter" ? "rgba(253,224,71,0.28)" : "rgba(56,189,248,0.22)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(16, -40, 44, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawEffect(ctx, fx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, fx.life / fx.maxLife);
    if (fx.kind === "spark") {
      ctx.fillStyle = fx.color;
      ctx.translate(fx.x, fx.y);
      ctx.rotate(fx.rot || 0);
      ctx.fillRect(-fx.size / 2, -2, fx.size, 4);
      ctx.fillRect(-2, -fx.size / 2, 4, fx.size);
    } else if (fx.kind === "wave" || fx.kind === "proj") {
      ctx.fillStyle = fx.color;
      ctx.shadowColor = fx.glow || fx.color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.ellipse(fx.x, fx.y, fx.r * 1.3, fx.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.ellipse(fx.x, fx.y, fx.r * 0.6, fx.r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (fx.kind === "ring") {
      const progress = 1 - fx.life / fx.maxLife;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 8 * (1 - progress);
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 20 + progress * (fx.maxR || 150), 0, Math.PI * 2);
      ctx.stroke();
    } else if (fx.kind === "text") {
      ctx.font = "900 24px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#1e1b33";
      ctx.lineWidth = 5;
      ctx.strokeText(fx.text, fx.x, fx.y);
      ctx.fillStyle = fx.color;
      ctx.fillText(fx.text, fx.x, fx.y);
    }
    ctx.restore();
  }

  NS.Renderer = {
    GROUND_Y,
    drawArena,
    drawFighter,
    drawEffect
  };
})(window);
