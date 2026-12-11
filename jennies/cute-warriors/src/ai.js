(function (global) {
  "use strict";
  const NS = (global.CuteWarriors = global.CuteWarriors || {});

  class EnemyAI {
    constructor(difficulty, isPractice) {
      this.difficulty = difficulty || "medium";
      this.isPractice = !!isPractice;
      this.thinkTimer = 0;
      this.currentPlan = "idle";
      this.blockTimer = 0;
    }

    computeInput(dt, self, player, battle) {
      const inp = {
        left: false, right: false, run: false,
        jump: false, down: false,
        attack: false, heavy: false, special: false, block: false, dodge: false
      };

      if (self.state === "defeat" || self.state === "victory") return inp;

      // Practice dummy gently regenerates HP so you can practice combos endlessly
      if (this.isPractice) {
        if (self.hp < self.maxHp * 0.35) {
          self.hp = Math.min(self.maxHp, self.hp + dt * 28);
        }
        this.thinkTimer -= dt;
        if (this.thinkTimer <= 0) {
          this.thinkTimer = 0.7;
          const dist = Math.abs(player.x - self.x);
          if (dist > 340) this.currentPlan = "approach";
          else if (Math.random() < 0.25) this.currentPlan = "block_brief";
          else this.currentPlan = "idle";
        }
        if (this.currentPlan === "approach") {
          if (player.x < self.x - 100) inp.left = true;
          else if (player.x > self.x + 100) inp.right = true;
        } else if (this.currentPlan === "block_brief") {
          inp.block = true;
        }
        return inp;
      }

      const cfg =
        this.difficulty === "hard"
          ? { reactRate: 0.08, aggro: 0.85, blockChance: 0.45, dodgeChance: 0.34, specialChance: 0.9, comboChance: 0.8 }
          : this.difficulty === "medium"
          ? { reactRate: 0.16, aggro: 0.65, blockChance: 0.28, dodgeChance: 0.18, specialChance: 0.65, comboChance: 0.52 }
          : { reactRate: 0.28, aggro: 0.42, blockChance: 0.12, dodgeChance: 0.06, specialChance: 0.35, comboChance: 0.22 };

      const dx = player.x - self.x;
      const dist = Math.abs(dx);
      const dy = player.y - self.y;

      // Threat check: dodge/jump incoming projectiles
      const incomingProj = battle.projectiles.find(
        (p) => p.owner !== self && Math.abs(p.x - self.x) < 190 && Math.sign(p.vx) === Math.sign(self.x - p.x)
      );
      if (incomingProj && self.onGround() && Math.random() < cfg.blockChance + 0.3) {
        inp.jump = true;
      }

      if (this.blockTimer > 0) {
        this.blockTimer -= dt;
        inp.block = true;
        return inp;
      }

      // React to player attacking up close
      const playerAttacking =
        player.state === "attack1" || player.state === "attack2" || player.state === "heavy" || player.state === "special";
      if (playerAttacking && dist < 135 && self.state === "idle") {
        const roll = Math.random();
        if (roll < cfg.dodgeChance && self.dodgeCooldown <= 0) {
          inp.dodge = true;
          inp.left = dx > 0;
          inp.right = dx < 0;
          return inp;
        } else if (roll < cfg.dodgeChance + cfg.blockChance) {
          this.blockTimer = 0.26;
          inp.block = true;
          return inp;
        }
      }

      // Special unleash when ready
      if (self.energy >= 100 && dist < 440 && Math.random() < cfg.specialChance) {
        inp.special = true;
        return inp;
      }

      this.thinkTimer -= dt;
      if (this.thinkTimer <= 0) {
        this.thinkTimer = cfg.reactRate;
        if (dist > 110) {
          this.currentPlan = "chase";
        } else if (Math.random() < cfg.aggro) {
          this.currentPlan = Math.random() < 0.28 ? "heavy" : "attack";
        } else {
          this.currentPlan = Math.random() < 0.4 ? "hop_back" : "idle";
        }
      }

      // Execute plan
      if (this.currentPlan === "chase") {
        if (dx < -85) inp.left = true;
        else if (dx > 85) inp.right = true;
        inp.run = dist > 260 && this.difficulty !== "easy";
        if (dy < -80 && self.onGround() && Math.random() < 0.15) inp.jump = true;
      } else if (this.currentPlan === "attack") {
        if (dist < 118) {
          inp.attack = true;
          if (Math.random() > cfg.comboChance) this.currentPlan = "idle";
        } else {
          if (dx < 0) inp.left = true;
          else inp.right = true;
        }
      } else if (this.currentPlan === "heavy") {
        if (dist < 130) {
          inp.heavy = true;
          this.currentPlan = "idle";
        } else {
          if (dx < 0) inp.left = true;
          else inp.right = true;
        }
      } else if (this.currentPlan === "hop_back") {
        if (dx > 0) inp.left = true;
        else inp.right = true;
        if (self.onGround() && Math.random() < 0.2) inp.jump = true;
      }

      return inp;
    }
  }

  NS.EnemyAI = EnemyAI;
})(window);
