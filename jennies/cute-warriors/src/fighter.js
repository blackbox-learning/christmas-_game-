(function (global) {
  "use strict";
  const NS = (global.CuteWarriors = global.CuteWarriors || {});

  const GRAVITY = 1950;
  const GROUND_Y = NS.Renderer.GROUND_Y;

  class Fighter {
    constructor(opts) {
      this.slot = opts.slot; // 1 or 2
      this.warrior = opts.warrior;
      this.appearance = opts.appearance;
      this.x = opts.x;
      this.y = GROUND_Y;
      this.vx = 0;
      this.vy = 0;
      this.facing = opts.facing || 1;
      this.isAI = !!opts.isAI;

      this.maxHp = this.warrior.maxHp;
      this.hp = this.maxHp;
      this.energy = opts.practice ? 100 : 25;
      this.state = "idle";
      this.stateTimer = 0;
      this.jumpsUsed = 0;
      this.comboStep = 0;
      this.comboCount = 0;
      this.comboResetTimer = 0;
      this.attackHitApplied = false;
      this.queuedCombo = false;
      this.blockStartTime = 0;
      this.hurtFlash = 0;
      this.slowTimer = 0;
      this.dodgeCooldown = 0;

      // Match stats
      this.damageDealt = 0;
      this.maxCombo = 0;
      this.blocksLanded = 0;

      // Edge-trigger input tracking
      this.prev = { jump: false, attack: false, heavy: false, special: false, dodge: false };
    }

    onGround() {
      return this.y >= GROUND_Y - 0.5;
    }

    update(dt, input, opponent, battle) {
      this.stateTimer += dt;
      if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
      if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
      if (this.comboResetTimer > 0) {
        this.comboResetTimer -= dt;
        if (this.comboResetTimer <= 0) this.comboCount = 0;
      }

      // Passive energy recharge (fast enough for exciting specials)
      if (this.state !== "defeat" && this.state !== "victory") {
        this.energy = Math.min(100, this.energy + dt * (battle.mode === "practice" ? 28 : 9));
      }

      if (this.state === "victory" || this.state === "defeat") {
        this._applyPhysics(dt);
        return;
      }

      // Hitstun recovery
      if (this.state === "hit") {
        this._applyPhysics(dt);
        if (this.stateTimer >= 0.28) {
          this.state = this.onGround() ? "idle" : "jump";
          this.stateTimer = 0;
        }
        this._syncPrev(input);
        return;
      }

      // Dodge roll
      if (this.state === "dodge") {
        this._applyPhysics(dt);
        if (this.stateTimer >= 0.26) {
          this.state = this.onGround() ? "idle" : "jump";
          this.stateTimer = 0;
          this.vx *= 0.3;
        }
        this._syncPrev(input);
        return;
      }

      // Counter flash
      if (this.state === "counter") {
        if (this.stateTimer >= 0.16 && !this.attackHitApplied) {
          this.attackHitApplied = true;
          this._checkMeleeHit(opponent, battle, 18, 420, true, "COUNTER!");
        }
        if (this.stateTimer >= 0.34) {
          this.state = "idle";
          this.stateTimer = 0;
        }
        this._applyPhysics(dt);
        this._syncPrev(input);
        return;
      }

      // Active Attack states
      if (this.state === "attack1" || this.state === "attack2" || this.state === "attack3") {
        if (input.attack && !this.prev.attack && this.state !== "attack3") {
          this.queuedCombo = true;
        }
        const dur = this.state === "attack3" ? 0.34 : 0.24;
        if (this.stateTimer >= 0.08 && !this.attackHitApplied) {
          this.attackHitApplied = true;
          const dmg = (this.state === "attack3" ? 14 : 9) + this.warrior.atk * 0.6;
          const kb = this.state === "attack3" ? 420 : 210;
          this._checkMeleeHit(opponent, battle, dmg, kb, this.state === "attack3");
        }
        if (this.stateTimer >= dur) {
          if (this.queuedCombo && this.state === "attack1") {
            this._startAttack("attack2");
          } else if (this.queuedCombo && this.state === "attack2") {
            this._startAttack("attack3");
          } else {
            this.state = this.onGround() ? "idle" : "jump";
            this.stateTimer = 0;
            this.comboStep = 0;
          }
        }
        this.vx *= 0.86;
        this._applyPhysics(dt);
        this._syncPrev(input);
        return;
      }

      if (this.state === "heavy") {
        if (this.stateTimer >= 0.18 && !this.attackHitApplied) {
          this.attackHitApplied = true;
          const dmg = 19 + this.warrior.atk * 0.9;
          this._checkMeleeHit(opponent, battle, dmg, 520, true, "HEAVY!");
        }
        if (this.stateTimer >= 0.44) {
          this.state = this.onGround() ? "idle" : "jump";
          this.stateTimer = 0;
        }
        this.vx *= 0.85;
        this._applyPhysics(dt);
        this._syncPrev(input);
        return;
      }

      if (this.state === "special") {
        if (this.stateTimer >= 0.14 && !this.attackHitApplied) {
          this.attackHitApplied = true;
          this._executeSpecial(opponent, battle);
        }
        if (this.stateTimer >= 0.45) {
          this.state = this.onGround() ? "idle" : "jump";
          this.stateTimer = 0;
        }
        this._applyPhysics(dt);
        this._syncPrev(input);
        return;
      }

      // Face opponent when idle/moving
      if (opponent && Math.abs(opponent.x - this.x) > 12) {
        this.facing = opponent.x >= this.x ? 1 : -1;
      }

      // Trigger Special (L)
      if (input.special && !this.prev.special && this.energy >= 100) {
        this.energy = 0;
        this.state = "special";
        this.stateTimer = 0;
        this.attackHitApplied = false;
        NS.Audio.playSpecial();
        battle.spawnText(this.x, this.y - 105, this.warrior.specialName + "!", "#fde047");
        this._syncPrev(input);
        return;
      }

      // Trigger Block (I)
      if (input.block && this.onGround()) {
        if (this.state !== "block") {
          this.state = "block";
          this.stateTimer = 0;
          this.blockStartTime = performance.now();
        }
        this.vx = 0;
        this._applyPhysics(dt);
        this._syncPrev(input);
        return;
      } else if (this.state === "block") {
        this.state = "idle";
      }

      // Trigger Dodge (Shift + press, or Shift when dodging)
      if (input.dodge && !this.prev.dodge && this.dodgeCooldown <= 0) {
        const dir = input.left ? -1 : input.right ? 1 : -this.facing;
        this.state = "dodge";
        this.stateTimer = 0;
        this.dodgeCooldown = 0.55;
        this.vx = dir * 680;
        NS.Audio.playDodge();
        battle.spawnSparks(this.x, this.y - 35, "#ffffff", 6);
        this._syncPrev(input);
        return;
      }

      // Trigger Attacks (J / K)
      if (input.attack && !this.prev.attack) {
        this._startAttack("attack1");
        this._syncPrev(input);
        return;
      }
      if (input.heavy && !this.prev.heavy) {
        this.state = "heavy";
        this.stateTimer = 0;
        this.attackHitApplied = false;
        this.vx = this.facing * 200;
        NS.Audio.playSwing(true);
        this._syncPrev(input);
        return;
      }

      // Crouch (S / Down)
      if (input.down && this.onGround()) {
        this.state = "crouch";
        this.vx = 0;
        this._applyPhysics(dt);
        this._syncPrev(input);
        return;
      }

      // Jump & Double Jump (W / Up)
      if (input.jump && !this.prev.jump && this.jumpsUsed < 2) {
        const isDbl = this.jumpsUsed === 1;
        this.vy = isDbl ? -710 : -770;
        this.jumpsUsed++;
        this.state = isDbl ? "doubleJump" : "jump";
        this.stateTimer = 0;
        NS.Audio.playJump(isDbl);
        battle.spawnSparks(this.x, this.y, "#e0f2fe", 5);
      }

      // Horizontal Walk / Run
      const baseSpd = (230 + this.warrior.spd * 21) * (this.slowTimer > 0 ? 0.65 : 1);
      const running = !!input.run;
      const moveSpd = running ? baseSpd * 1.48 : baseSpd;

      if (input.left && !input.right) {
        this.vx = -moveSpd;
        if (this.onGround()) this.state = running ? "run" : "walk";
      } else if (input.right && !input.left) {
        this.vx = moveSpd;
        if (this.onGround()) this.state = running ? "run" : "walk";
      } else {
        this.vx = 0;
        if (this.onGround()) this.state = "idle";
      }

      this._applyPhysics(dt);
      this._syncPrev(input);
    }

    _syncPrev(input) {
      this.prev.jump = !!input.jump;
      this.prev.attack = !!input.attack;
      this.prev.heavy = !!input.heavy;
      this.prev.special = !!input.special;
      this.prev.dodge = !!input.dodge;
    }

    _startAttack(name) {
      this.state = name;
      this.stateTimer = 0;
      this.attackHitApplied = false;
      this.queuedCombo = false;
      this.vx = this.facing * 120;
      NS.Audio.playSwing(false);
    }

    _applyPhysics(dt) {
      this.vy += GRAVITY * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.jumpsUsed = 0;
        if (this.state === "jump" || this.state === "doubleJump") {
          this.state = "idle";
        }
      }
      // Keep inside arena bounds
      this.x = Math.max(58, Math.min(1222, this.x));
    }

    _checkMeleeHit(opponent, battle, damage, knockback, isHeavy, customLabel) {
      if (!opponent || opponent.state === "defeat" || opponent.state === "dodge") return;
      const dx = (opponent.x - this.x) * this.facing;
      const dy = Math.abs(opponent.y - this.y);
      const reach = isHeavy ? 128 : 106;
      if (dx >= -20 && dx <= reach && dy < 88) {
        opponent.receiveHit(damage, knockback * this.facing, isHeavy, this, battle, customLabel);
      }
    }

    _executeSpecial(opponent, battle) {
      const sp = this.warrior.specialType;
      const col = this.appearance.sword.color || this.warrior.swordColor;
      const glow = this.appearance.sword.glow || "#fde047";
      const dmg = 26 + this.warrior.atk * 1.1;

      if (sp === "wave" || sp === "slash_wave" || sp === "ice_proj" || sp === "dragon_wave") {
        battle.spawnProjectile({
          owner: this,
          x: this.x + this.facing * 48,
          y: this.y - 42,
          vx: this.facing * (sp === "ice_proj" ? 780 : 650),
          r: sp === "dragon_wave" ? 30 : 22,
          color: col,
          glow,
          damage: dmg,
          slow: sp === "ice_proj",
          life: 1.5
        });
        if (sp === "slash_wave") {
          this.vx = this.facing * 380;
          this._checkMeleeHit(opponent, battle, 14, 340, true, "ENERGY SLASH!");
        }
      } else if (sp === "teleport") {
        battle.spawnSparks(this.x, this.y - 40, col, 10);
        if (opponent) {
          this.x = Math.max(70, Math.min(1210, opponent.x - opponent.facing * 70));
          this.facing = opponent.x >= this.x ? 1 : -1;
        }
        battle.spawnSparks(this.x, this.y - 40, glow, 12);
        this._checkMeleeHit(opponent, battle, dmg, 420, true, "SHADOW BLINK!");
      } else if (sp === "spin" || sp === "explosion" || sp === "bloom") {
        battle.spawnRing(this.x, this.y - 36, col, sp === "explosion" ? 185 : 155);
        if (sp === "bloom") {
          this.hp = Math.min(this.maxHp, this.hp + 18);
          battle.spawnText(this.x, this.y - 80, "+18 HP", "#22c55e");
        }
        if (opponent && Math.hypot(opponent.x - this.x, opponent.y - this.y) < 175) {
          const dir = opponent.x >= this.x ? 1 : -1;
          opponent.receiveHit(dmg, dir * 480, true, this, battle, sp === "spin" ? "WHIRLWIND!" : "BURST!");
        }
      } else if (sp === "dash" || sp === "moon_dash") {
        this.vx = this.facing * 920;
        if (sp === "moon_dash") this.vy = -340;
        battle.spawnSparks(this.x, this.y - 40, glow, 14);
        this._checkMeleeHit(opponent, battle, dmg, 460, true, sp === "dash" ? "THUNDER DASH!" : "MOON SLASH!");
      }
    }

    receiveHit(rawDamage, knockVx, isHeavy, attacker, battle, label) {
      if (this.state === "defeat") return;

      // Check block & timed parry counterattack!
      if (this.state === "block" && this.facing !== attacker.facing) {
        const elapsed = performance.now() - this.blockStartTime;
        this.blocksLanded++;
        this.energy = Math.min(100, this.energy + 16);
        NS.Audio.playClash();
        battle.spawnSparks((this.x + attacker.x) / 2, this.y - 44, "#38bdf8", 10);

        if (elapsed < 260) {
          // Perfect parry -> Counterattack!
          this.state = "counter";
          this.stateTimer = 0;
          this.attackHitApplied = false;
          battle.spawnText(this.x, this.y - 96, "PARRY COUNTER!", "#fde047");
          return;
        }
        const chip = Math.max(1, Math.round(rawDamage * 0.2));
        this.hp = Math.max(0, this.hp - chip);
        this.vx = knockVx * 0.35;
        battle.spawnText(this.x, this.y - 85, `BLOCK -${chip}`, "#93c5fd");
        if (this.hp <= 0) this._ko(battle);
        return;
      }

      // Reduce damage by defense
      const defFactor = 1 - this.warrior.def * 0.032;
      const finalDmg = Math.max(3, Math.round(rawDamage * defFactor));
      this.hp = Math.max(0, this.hp - finalDmg);
      this.vx = knockVx;
      this.vy = isHeavy ? -260 : -110;
      this.state = "hit";
      this.stateTimer = 0;
      this.hurtFlash = 0.16;
      this.energy = Math.min(100, this.energy + 10);

      if (attacker) {
        attacker.damageDealt += finalDmg;
        attacker.energy = Math.min(100, attacker.energy + 15);
        attacker.comboCount++;
        attacker.comboResetTimer = 1.6;
        attacker.maxCombo = Math.max(attacker.maxCombo, attacker.comboCount);
      }

      NS.Audio.playHit(isHeavy);
      battle.shake = isHeavy ? 11 : 5;
      battle.hitstop = isHeavy ? 0.055 : 0.025;
      battle.spawnSparks(this.x, this.y - 42, isHeavy ? "#fbbf24" : "#ffffff", isHeavy ? 12 : 7);
      battle.spawnText(this.x, this.y - 88, `${label ? label + " " : ""}-${finalDmg}`, isHeavy ? "#fde047" : "#fb7185");

      if (this.hp <= 0) {
        this._ko(battle);
      }
    }

    _ko(battle) {
      this.hp = 0;
      this.state = "defeat";
      this.stateTimer = 0;
      this.vx = -this.facing * 260;
      this.vy = -340;
      battle.onFighterKO(this);
    }
  }

  NS.Fighter = Fighter;
})(window);
