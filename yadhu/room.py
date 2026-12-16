"""Room state machine supporting Krampus Night, Team Elves vs Grinch, and Fruitcake Chaos."""

import json
import math
import random

from collision import is_spot_clear, resolve_player_bounds_and_obstacles
from config import CONFIG, GameConfig
from map import GAME_MAP, GameMap

NIGHT_EVENTS = ("blizzard", "blood_moon", "blackout")
NIGHT_EVENT_MSGS = {
    "blizzard": "❄️ BLIZZARD! Thick fog & howling snow!",
    "blood_moon": "🌕 BLOOD MOON! Enraged chaos · Steals give +2 pts!",
    "blackout": "🕯️ BLACKOUT! Village lights went out!",
}


WEAPON_IDS = {
    "blaster": 0,
    "bomb": 1,
    "shotgun": 2,
    "rocket": 3,
    "mine": 4,
    "minigun": 5,
    "freeze": 6,
    "shockwave": 7,
    "shield": 8,
}
WEAPON_LABELS = {
    "bomb": ("💣 Bomb Launcher", 3),
    "shotgun": ("💥 3-Way Spread Gun", 4),
    "rocket": ("🚀 Homing Snow-Rocket", 2),
    "mine": ("🪤 Present Landmine", 3),
    "minigun": ("🔥 Candy Minigun", 12),
    "freeze": ("❄️ Freeze Cannon", 3),
    "shockwave": ("⚡ Shockwave EMP", 2),
    "shield": ("🛡️ Magnet Shield", 2),
}


class Room:
    """One independent game room."""

    def __init__(self, code: str, game_map: GameMap = GAME_MAP, cfg: GameConfig = CONFIG, mode: str = "team"):
        self.code = code
        self.game_map = game_map
        self.cfg = cfg
        self.mode = mode if mode in cfg.valid_modes else cfg.default_mode
        self.players: dict[int, dict] = {}
        self.sockets: dict[int, object] = {}
        self.scores: dict[int, dict] = {}
        self.team_scores = {1: 0, 2: 0}
        self.round_team_scores = {1: 0, 2: 0}
        self.tokens: dict[str, int] = {}
        self.next_id = 1
        self.game = {
            "phase": "lobby",
            "round": 0,
            "until": 0.0,
            "intro_start": 0.0,
            "play_start": 0.0,
            "msg": "",
        }
        self.gift = {"x": 0.0, "y": 0.0, "holder": 0, "protect_until": 0.0, "held_since": 0.0}
        self.team_gifts: list[dict] = []
        self.weapon_crates: list[dict] = []
        self.next_tg_id = 1
        self.bomb_left = cfg.chaos_bomb_fuse_s
        self.zone_offset = (0.0, 0.0)
        self.sleigh = None
        self.pulse = {"seq": 0, "x": 0.0, "y": 0.0, "next_at": 0.0}
        self.event_seq = 0
        self.latest_event: list | None = None
        self.boosts = [{"x": bx, "y": by, "ready_at": 0.0} for bx, by in self.game_map.boost_spots]
        self.bonus_gifts: list[dict] = []
        self.snowballs: list[dict] = []
        self.next_sb_id = 1
        self.night_event = {"kind": "", "until": 0.0, "next_at": 0.0}
        self.shrine = {"name": "", "x": 3800.0, "y": 2460.0, "active": False, "progress": 0.0}
        kx, ky = self.game_map.krampus_spawn
        self.krampus = {
            "x": kx,
            "y": ky,
            "enraged": False,
            "surge_at": 0.0,
            "surge_until": 0.0,
            "pause_until": 0.0,
            "patrol_idx": 0,
        }
        self.respawn_gift()

    def host_id(self) -> int:
        online = [i for i, p in self.players.items() if p["online"]]
        return min(online) if online else 0

    def assign_team(self) -> int:
        if self.mode != "team":
            return 0
        c1 = sum(1 for p in self.players.values() if p.get("team") == 1)
        c2 = sum(1 for p in self.players.values() if p.get("team") == 2)
        return 1 if c1 <= c2 else 2

    def spawn_for_team(self, team: int) -> tuple[float, float]:
        if self.mode != "team" or team not in (1, 2):
            return self.game_map.spawn_point()
        bx, by = self.cfg.team_base_1 if team == 1 else self.cfg.team_base_2
        for _ in range(20):
            ang = random.uniform(0.0, math.tau)
            dist = random.uniform(15.0, 58.0)
            sx = bx + math.cos(ang) * dist
            sy = by + math.sin(ang) * dist
            if is_spot_clear(sx, sy, self.cfg.player_radius + 4.0, self.game_map):
                return sx, sy
        return bx, by

    def _team_gift_spot(self) -> tuple[float, float]:
        b1x, b1y = self.cfg.team_base_1
        b2x, b2y = self.cfg.team_base_2
        for _ in range(40):
            gx, gy = self.game_map.free_spot()
            if math.hypot(gx - b1x, gy - b1y) >= 1100.0 and math.hypot(gx - b2x, gy - b2y) >= 1100.0:
                return gx, gy
        return self.game_map.free_spot()

    def _spawn_team_gifts(self) -> None:
        self.team_gifts = []
        for _ in range(self.cfg.team_gift_count):
            gx, gy = self._team_gift_spot()
            self.team_gifts.append({"id": self.next_tg_id, "x": gx, "y": gy})
            self.next_tg_id += 1

    def _spawn_weapon_crates(self) -> None:
        self.weapon_crates = []
        for _ in range(self.cfg.team_crate_count):
            cx, cy = self._team_gift_spot()
            self.weapon_crates.append({"x": cx, "y": cy, "ready_at": 0.0})

    def _spill_player_gifts(self, p: dict) -> int:
        count = int(p.get("carry", 0))
        p["carry"] = 0
        for _ in range(count):
            nx, ny = self.game_map.nearby_clear_spot(p["x"], p["y"], min_r=45.0, max_r=135.0)
            self.team_gifts.append({"id": self.next_tg_id, "x": nx, "y": ny})
            self.next_tg_id += 1
        return count

    def _award_points(self, pid: int, pts: int) -> None:
        s = self.scores.get(pid)
        if s:
            s["pts"] = max(0, s["pts"] + pts)
        if self.mode == "team":
            p = self.players.get(pid)
            if p and p.get("team") in (1, 2):
                t = p["team"]
                self.team_scores[t] = max(0, self.team_scores[t] + pts)
                self.round_team_scores[t] = max(0, self.round_team_scores[t] + pts)

    def emit_event(self, text: str, kind: str, x: float, y: float) -> None:
        self.event_seq += 1
        self.latest_event = [self.event_seq, text, kind, round(x), round(y)]

    def _reset_zone_offset(self) -> None:
        angle = random.uniform(0.0, math.tau)
        mag = random.uniform(0.32, 0.65)
        self.zone_offset = (math.cos(angle) * mag, math.sin(angle) * mag)

    def respawn_gift(self) -> None:
        self.gift["x"], self.gift["y"] = self.game_map.free_spot()
        self.gift["holder"] = 0
        self.gift["protect_until"] = 0.0
        self.gift["held_since"] = 0.0
        self.bomb_left = self.cfg.chaos_bomb_fuse_s
        self._reset_zone_offset()

    def _spawn_bonus_gifts(self) -> None:
        self.bonus_gifts = []
        count = self.cfg.bonus_gift_count + (2 if self.mode == "chaos" else 0)
        for _ in range(count):
            bx, by = self.game_map.free_spot()
            self.bonus_gifts.append({"x": bx, "y": by, "ready_at": 0.0})

    def _pick_shrine(self) -> None:
        if self.game_map.shrines:
            name, sx, sy = random.choice(self.game_map.shrines)
            self.shrine = {"name": name, "x": sx, "y": sy, "active": False, "progress": 0.0}
        else:
            self.shrine = {"name": "Village Square", "x": 3800.0, "y": 2460.0, "active": False, "progress": 0.0}

    def _build_sleigh_path(self) -> dict:
        if self.mode == "team":
            # Fly straight along the main valley road so both Red & Green bases see Santa drop gifts!
            return {
                "sx": round(self.cfg.team_base_1[0] - 240.0),
                "sy": round(self.cfg.team_base_1[1] + random.uniform(-80.0, 80.0)),
                "ox": round(self.game_map.width * 0.50),
                "oy": round(self.game_map.height * 0.50 + random.uniform(-220.0, 220.0)),
                "ex": round(self.cfg.team_base_2[0] + 1400.0),
                "ey": round(self.game_map.team_base_2[1] if hasattr(self.game_map, "team_base_2") else self.cfg.team_base_2[1] + random.uniform(-90.0, 90.0)),
                "drop_t": self.cfg.sleigh_drop_t,
                "dur": self.cfg.intro_s,
            }
        gx, gy = self.gift["x"], self.gift["y"]
        # Start right behind West Gate so Santa passes directly in front of every player's camera!
        sx = self.game_map.spawn_center_x - 240.0
        sy = self.game_map.spawn_center_y + random.uniform(-60.0, 60.0)
        ox = gx + random.uniform(-180.0, 180.0)
        oy = gy + random.uniform(-180.0, 180.0)
        ex = ox + (ox - sx) * 0.50
        ey = oy + (oy - sy) * 0.50
        return {
            "sx": round(sx),
            "sy": round(sy),
            "ox": round(ox),
            "oy": round(oy),
            "ex": round(ex),
            "ey": round(ey),
            "drop_t": self.cfg.sleigh_drop_t,
            "dur": self.cfg.intro_s,
        }

    def drop_held_gift(self, pid: int) -> None:
        """Drop the gift at the player's current position if they were holding it."""
        p = self.players.get(pid)
        if not p:
            return
        if self.mode == "team":
            if p.get("carry", 0) > 0:
                self._spill_player_gifts(p)
            return
        if self.gift["holder"] == pid:
            self.gift["x"], self.gift["y"] = p["x"], p["y"]
            self.gift["holder"] = 0
            self.gift["protect_until"] = 0.0
            self.gift["held_since"] = 0.0

    def trigger_dash(self, pid: int, dx: float, dy: float, now: float) -> None:
        p = self.players.get(pid)
        if (
            not p
            or not p["online"]
            or p["spectator"]
            or self.game["phase"] != "playing"
            or (self.mode != "team" and self.gift["holder"] == pid)
            or now < p["stun_until"]
            or now < p["dash_cd"]
            or p["stamina"] < self.cfg.dash_stamina_cost
        ):
            return
        length = math.hypot(dx, dy)
        if length < 0.05:
            return
        p["dash_dir"] = (dx / length, dy / length)
        p["dash_until"] = now + self.cfg.dash_dur_s
        p["dash_cd"] = now + self.cfg.dash_cooldown_s
        p["stamina"] = max(0.0, p["stamina"] - self.cfg.dash_stamina_cost)

    def throw_snowball(self, pid: int, tx: float, ty: float, now: float) -> None:
        p = self.players.get(pid)
        if (
            not p
            or not p["online"]
            or p["spectator"]
            or self.game["phase"] != "playing"
            or (self.mode != "team" and self.gift["holder"] == pid)
            or now < p["stun_until"]
            or now < p["throw_cd"]
        ):
            return
        length = math.hypot(tx, ty)
        if length < 0.05:
            return
        ux, uy = tx / length, ty / length
        team = p.get("team", 0)
        if self.mode == "team":
            weapon = p.get("weapon", "blaster")
            if weapon != "blaster" and p.get("ammo", 0) <= 0:
                weapon = "blaster"
                p["weapon"] = "blaster"

            if weapon == "bomb":
                p["throw_cd"] = now + self.cfg.team_bomb_cd_s
                self.snowballs.append({
                    "id": self.next_sb_id, "owner": pid, "team": team, "kind": 1,
                    "x": p["x"] + ux * 20.0, "y": p["y"] + uy * 20.0,
                    "vx": ux * self.cfg.team_bomb_speed, "vy": uy * self.cfg.team_bomb_speed,
                    "until": now + self.cfg.team_bomb_ttl_s,
                })
                self.next_sb_id += 1
            elif weapon == "shotgun":
                p["throw_cd"] = now + self.cfg.team_shotgun_cd_s
                base_ang = math.atan2(uy, ux)
                for offset in (-0.24, 0.0, 0.24):
                    ang = base_ang + offset
                    ax, ay = math.cos(ang), math.sin(ang)
                    self.snowballs.append({
                        "id": self.next_sb_id, "owner": pid, "team": team, "kind": 0,
                        "dmg": self.cfg.team_shotgun_dmg,
                        "x": p["x"] + ax * 18.0, "y": p["y"] + ay * 18.0,
                        "vx": ax * 1060.0, "vy": ay * 1060.0,
                        "until": now + 0.72,
                    })
                    self.next_sb_id += 1
            elif weapon == "rocket":
                p["throw_cd"] = now + self.cfg.team_rocket_cd_s
                self.snowballs.append({
                    "id": self.next_sb_id, "owner": pid, "team": team, "kind": 2,
                    "x": p["x"] + ux * 20.0, "y": p["y"] + uy * 20.0,
                    "vx": ux * self.cfg.team_rocket_speed, "vy": uy * self.cfg.team_rocket_speed,
                    "until": now + self.cfg.team_rocket_ttl_s,
                })
                self.next_sb_id += 1
            elif weapon == "mine":
                p["throw_cd"] = now + self.cfg.team_mine_cd_s
                self.snowballs.append({
                    "id": self.next_sb_id, "owner": pid, "team": team, "kind": 3,
                    "x": p["x"] - ux * 18.0, "y": p["y"] - uy * 18.0,
                    "vx": 0.0, "vy": 0.0,
                    "until": now + self.cfg.team_mine_ttl_s,
                })
                self.next_sb_id += 1
            elif weapon == "minigun":
                p["throw_cd"] = now + self.cfg.team_minigun_cd_s
                ang = math.atan2(uy, ux) + random.uniform(-0.06, 0.06)
                ax, ay = math.cos(ang), math.sin(ang)
                self.snowballs.append({
                    "id": self.next_sb_id, "owner": pid, "team": team, "kind": 4,
                    "dmg": self.cfg.team_minigun_dmg,
                    "x": p["x"] + ax * 18.0, "y": p["y"] + ay * 18.0,
                    "vx": ax * 1240.0, "vy": ay * 1240.0,
                    "until": now + 0.85,
                })
                self.next_sb_id += 1
            elif weapon == "freeze":
                p["throw_cd"] = now + self.cfg.team_freeze_cd_s
                self.snowballs.append({
                    "id": self.next_sb_id, "owner": pid, "team": team, "kind": 5,
                    "dmg": self.cfg.team_freeze_dmg,
                    "x": p["x"] + ux * 20.0, "y": p["y"] + uy * 20.0,
                    "vx": ux * self.cfg.team_freeze_speed, "vy": uy * self.cfg.team_freeze_speed,
                    "until": now + 1.05,
                })
                self.next_sb_id += 1
            elif weapon == "shockwave":
                p["throw_cd"] = now + self.cfg.team_shockwave_cd_s
                self._trigger_shockwave(pid, now)
            elif weapon == "shield":
                p["throw_cd"] = now + self.cfg.team_shield_cd_s
                p["shield_until"] = now + self.cfg.team_shield_dur_s
                p["boost_until"] = max(p["boost_until"], now + self.cfg.team_shield_dur_s)
                self.emit_event(f'🛡️ {p["name"]} activated Magnet Shield!', "shield", p["x"], p["y"])
            else:
                p["throw_cd"] = now + self.cfg.team_blaster_cd_s
                self.snowballs.append({
                    "id": self.next_sb_id, "owner": pid, "team": team, "kind": 0,
                    "x": p["x"] + ux * 18.0, "y": p["y"] + uy * 18.0,
                    "vx": ux * self.cfg.team_blaster_speed, "vy": uy * self.cfg.team_blaster_speed,
                    "until": now + self.cfg.team_blaster_ttl_s,
                })
                self.next_sb_id += 1

            if weapon != "blaster":
                p["ammo"] = max(0, int(p.get("ammo", 0)) - 1)
                if p["ammo"] <= 0:
                    p["weapon"] = "blaster"
            return

        if self.mode == "chaos":
            cd = self.cfg.chaos_snowball_cd_s
            spd = self.cfg.snowball_speed
            ttl = self.cfg.snowball_ttl_s
        else:
            cd = self.cfg.snowball_cooldown_s
            spd = self.cfg.snowball_speed
            ttl = self.cfg.snowball_ttl_s
        p["throw_cd"] = now + cd
        self.snowballs.append({
            "id": self.next_sb_id,
            "owner": pid,
            "team": team,
            "kind": 0,
            "x": p["x"] + ux * 18.0,
            "y": p["y"] + uy * 18.0,
            "vx": ux * spd,
            "vy": uy * spd,
            "until": now + ttl,
        })
        self.next_sb_id += 1

    def start_round(self, now: float) -> None:
        self.game["round"] += 1
        self.game["phase"] = "intro"
        self.game["intro_start"] = now
        self.game["until"] = now + self.cfg.intro_s
        self.game["msg"] = ""
        self.round_team_scores = {1: 0, 2: 0}
        for i, p in self.players.items():
            p["x"], p["y"] = self.spawn_for_team(p.get("team", 0))
            p["vx"] = p["vy"] = 0.0
            p["bvx"] = p["bvy"] = 0.0
            p["stamina"] = self.cfg.stamina_max
            p["hp"] = self.cfg.team_max_hp
            p["carry"] = 0
            p["weapon"] = "blaster"
            p["ammo"] = 0
            p["shield_until"] = 0.0
            p["respawn_at"] = 0.0
            p["ram_cd"] = 0.0
            p["stun_until"] = 0.0
            p["boost_until"] = 0.0
            p["chilled_until"] = 0.0
            p["slip_until"] = 0.0
            p["dash_until"] = 0.0
            p["dash_cd"] = 0.0
            p["throw_cd"] = 0.0
            p["portal_cd"] = 0.0
            p["spectator"] = False
            if i not in self.scores:
                self.scores[i] = {"name": p["name"], "pts": 0, "hold": 0.0}
        for s in self.scores.values():
            s["hold"] = 0.0
        for b in self.boosts:
            b["ready_at"] = 0.0
        self.snowballs.clear()
        self._spawn_bonus_gifts()
        self._pick_shrine()
        self.night_event = {
            "kind": "",
            "until": 0.0,
            "next_at": now + self.cfg.intro_s + self.cfg.countdown_s + self.cfg.event_interval_s,
        }
        kx, ky = self.game_map.krampus_spawn
        self.krampus = {
            "x": kx,
            "y": ky,
            "enraged": False,
            "surge_at": now + self.cfg.intro_s + self.cfg.countdown_s + self.cfg.npc_surge_interval_s,
            "surge_until": 0.0,
            "pause_until": 0.0,
            "patrol_idx": 0,
        }
        self.pulse = {"seq": 0, "x": 0.0, "y": 0.0, "next_at": 0.0}
        self.latest_event = None
        self.respawn_gift()
        if self.mode == "team":
            self._spawn_team_gifts()
            self._spawn_weapon_crates()
        else:
            self.team_gifts = []
            self.weapon_crates = []
        self.sleigh = self._build_sleigh_path()

    def start_game(self, now: float) -> None:
        self.scores.clear()
        self.team_scores = {1: 0, 2: 0}
        self.round_team_scores = {1: 0, 2: 0}
        for i, p in self.players.items():
            self.scores[i] = {"name": p["name"], "pts": 0, "hold": 0.0}
        self.game["round"] = 0
        self.start_round(now)

    def end_round(self, now: float, extracted_by: int = 0) -> None:
        if self.mode == "team":
            r1, r2 = self.round_team_scores[1], self.round_team_scores[2]
            if r1 > r2:
                self.game["msg"] = f"🔴 Red Elves WON Round {self.game['round']}! ({r1} - {r2})"
            elif r2 > r1:
                self.game["msg"] = f"🟢 Green Grinches WON Round {self.game['round']}! ({r2} - {r1})"
            else:
                self.game["msg"] = f"Tied round {self.game['round']}! ({r1} - {r2})"
            self.game["phase"] = "round_end"
            self.game["until"] = now + self.cfg.result_s
            return
        if extracted_by and extracted_by in self.scores:
            self._award_points(extracted_by, self.cfg.extract_points)
            team_tag = ""
            if self.mode == "team":
                team_tag = " [Red Elves]" if self.players.get(extracted_by, {}).get("team") == 1 else " [Green Grinches]"
            self.game["msg"] = (
                f'{self.scores[extracted_by]["name"]}{team_tag} EXTRACTED the Gift at {self.shrine["name"]}!  '
                f'(+{self.cfg.extract_points})'
            )
        else:
            winner = self.gift["holder"]
            if winner in self.scores:
                self._award_points(winner, self.cfg.win_points)
                self.game["msg"] = (
                    f'{self.scores[winner]["name"]} held the Gift when round {self.game["round"]} ended!  '
                    f'(+{self.cfg.win_points})'
                )
            else:
                self.game["msg"] = f'Nobody held the Gift at the end of round {self.game["round"]}.'
        self.game["phase"] = "round_end"
        self.game["until"] = now + self.cfg.result_s

    def current_search_zone(self, now: float) -> tuple[float, float, int]:
        """Return (zone_x, zone_y, zone_radius) for an unheld gift in playing phase."""
        elapsed = max(0.0, now - self.game["play_start"])
        step_idx = min(len(self.cfg.zone_radii) - 1, int(elapsed // self.cfg.zone_step_s))
        radius = int(self.cfg.zone_radii[step_idx])
        if radius <= 0:
            return self.gift["x"], self.gift["y"], 0
        min_x, min_y, max_x, max_y = self.game_map.bounds
        zx = min(max_x, max(min_x, self.gift["x"] + self.zone_offset[0] * radius))
        zy = min(max_y, max(min_y, self.gift["y"] + self.zone_offset[1] * radius))
        return zx, zy, radius

    def _active_night_event(self, now: float) -> str:
        if self.night_event["kind"] and now < self.night_event["until"]:
            return self.night_event["kind"]
        return ""

    def _update_night_events(self, now: float) -> None:
        if self.night_event["kind"] and now >= self.night_event["until"]:
            self.night_event["kind"] = ""
        if not self.night_event["kind"] and now >= self.night_event["next_at"]:
            kind = random.choice(NIGHT_EVENTS)
            self.night_event["kind"] = kind
            self.night_event["until"] = now + self.cfg.event_dur_s
            self.night_event["next_at"] = now + self.cfg.event_dur_s + self.cfg.event_interval_s
            self.emit_event(NIGHT_EVENT_MSGS[kind], f"event_{kind}", self.game_map.width / 2, self.game_map.height / 2)

    def _update_shrine(self, now: float, dt: float) -> bool:
        if self.mode in ("chaos", "team"):
            return False  # Chaos is hot-potato; Team mode delivers multiple gifts to team bases
        if not self.shrine["active"] and now - self.game["play_start"] >= self.cfg.shrine_activate_s:
            self.shrine["active"] = True
            self.emit_event(
                f'⛩️ Extraction Shrine opened at {self.shrine["name"]}!',
                "shrine_open",
                self.shrine["x"],
                self.shrine["y"],
            )
        if not self.shrine["active"]:
            return False

        holder_id = self.gift["holder"]
        holder = self.players.get(holder_id) if holder_id else None
        if holder and holder["online"] and not holder["spectator"]:
            if math.hypot(holder["x"] - self.shrine["x"], holder["y"] - self.shrine["y"]) <= self.cfg.shrine_radius:
                self.shrine["progress"] += dt
                if self.shrine["progress"] >= self.cfg.shrine_capture_s:
                    self.emit_event(
                        f'🏆 {holder["name"]} extracted the Gift!',
                        "extract",
                        self.shrine["x"],
                        self.shrine["y"],
                    )
                    self.end_round(now, extracted_by=holder_id)
                    return True
                return False

        self.shrine["progress"] = max(0.0, self.shrine["progress"] - dt * 0.7)
        return False

    def _update_portals(self, now: float) -> None:
        portals = self.game_map.portals
        if len(portals) < 2:
            return
        for p in self.players.values():
            if not p["online"] or p["spectator"] or now < p["stun_until"] or now < p["portal_cd"]:
                continue
            for idx, (px, py) in enumerate(portals):
                if math.hypot(p["x"] - px, p["y"] - py) <= self.cfg.portal_radius:
                    nx, ny = portals[(idx + 1) % len(portals)]
                    p["x"], p["y"] = nx + 55.0, ny
                    p["vx"] = p["vy"] = 0.0
                    p["portal_cd"] = now + self.cfg.portal_cooldown_s
                    resolve_player_bounds_and_obstacles(p, self.game_map, self.cfg.player_radius, iterations=2)
                    self.emit_event(f'🌀 {p["name"]} warped through a Snow Portal!', "portal", nx, ny)
                    break

    def _update_boosts_and_bonuses(self, now: float) -> None:
        for b in self.boosts:
            if now < b["ready_at"]:
                continue
            for p in self.players.values():
                if not p["online"] or p["spectator"]:
                    continue
                if math.hypot(p["x"] - b["x"], p["y"] - b["y"]) <= self.cfg.boost_pick_r:
                    p["boost_until"] = now + self.cfg.boost_dur_s
                    p["stamina"] = self.cfg.stamina_max
                    b["ready_at"] = now + self.cfg.boost_respawn_s
                    self.emit_event(f'{p["name"]} grabbed a Frost Boost!', "boost", b["x"], b["y"])
                    break

        for bg in self.bonus_gifts:
            if now < bg["ready_at"]:
                continue
            for pid, p in self.players.items():
                if not p["online"] or p["spectator"]:
                    continue
                if math.hypot(p["x"] - bg["x"], p["y"] - bg["y"]) <= self.cfg.bonus_gift_pick_r:
                    self._award_points(pid, self.cfg.bonus_gift_pts)
                    self.emit_event(
                        f'{p["name"]} found a Bonus Present! (+{self.cfg.bonus_gift_pts} pts)',
                        "bonus",
                        bg["x"],
                        bg["y"],
                    )
                    bg["x"], bg["y"] = self.game_map.free_spot()
                    bg["ready_at"] = now + self.cfg.bonus_gift_respawn_s
                    break

    def _trigger_shockwave(self, owner_id: int, now: float) -> None:
        owner = self.players.get(owner_id)
        if not owner:
            return
        bx, by = owner["x"], owner["y"]
        owner_team = owner.get("team", 0)
        zapped = 0
        for pid, p in self.players.items():
            if pid == owner_id or not p["online"] or p["spectator"] or now < p["stun_until"]:
                continue
            if self.mode == "team" and owner_team and p.get("team") == owner_team:
                continue
            dist = math.hypot(p["x"] - bx, p["y"] - by)
            if dist > self.cfg.team_shockwave_r:
                continue
            if now < p.get("shield_until", 0.0):
                continue
            zapped += 1
            ang = math.atan2(p["y"] - by, p["x"] - bx) if dist > 1.0 else random.uniform(0.0, math.tau)
            p["bvx"] = p.get("bvx", 0.0) + math.cos(ang) * self.cfg.team_bumper_ram_bounce
            p["bvy"] = p.get("bvy", 0.0) + math.sin(ang) * self.cfg.team_bumper_ram_bounce
            p["slip_until"] = max(p["slip_until"], now + self.cfg.slip_dur_s)
            if p.get("carry", 0) > 0 and owner.get("carry", 0) < self.cfg.team_carry_max:
                p["carry"] -= 1
                owner["carry"] += 1
            p["hp"] = max(0, int(p.get("hp", self.cfg.team_max_hp)) - self.cfg.team_shockwave_dmg)
            if p["hp"] <= 0:
                self._spill_player_gifts(p)
                p["stun_until"] = now + self.cfg.team_respawn_s
                p["respawn_at"] = now + self.cfg.team_respawn_s
                self._award_points(owner_id, self.cfg.team_ko_pts)
        self.emit_event(
            f'⚡ {owner["name"]} unleashed Shockwave EMP!' + (f' ({zapped} zapped!)' if zapped else ''),
            "shockwave",
            bx,
            by,
        )

    def _explode_at(
        self,
        bx: float,
        by: float,
        owner_id: int,
        owner_team: int,
        radius: float,
        dmg: int,
        now: float,
        title: str = "BOOM",
    ) -> None:
        owner_name = self.players.get(owner_id, {}).get("name", "Someone")
        hits = 0
        for pid, p in self.players.items():
            if not p["online"] or p["spectator"] or now < p["stun_until"]:
                continue
            if self.mode == "team" and owner_team and p.get("team") == owner_team:
                continue
            dist = math.hypot(p["x"] - bx, p["y"] - by)
            if dist > radius:
                continue
            if now < p.get("shield_until", 0.0):
                continue
            hits += 1
            ang = math.atan2(p["y"] - by, p["x"] - bx) if dist > 1.0 else random.uniform(0.0, math.tau)
            push = self.cfg.team_bumper_ram_bounce * (1.0 - 0.35 * (dist / max(1.0, radius)))
            p["bvx"] = p.get("bvx", 0.0) + math.cos(ang) * push
            p["bvy"] = p.get("bvy", 0.0) + math.sin(ang) * push
            p["slip_until"] = max(p["slip_until"], now + self.cfg.slip_dur_s)
            p["hp"] = max(0, int(p.get("hp", self.cfg.team_max_hp)) - dmg)
            if p["hp"] <= 0:
                dropped = self._spill_player_gifts(p)
                p["stun_until"] = now + self.cfg.team_respawn_s
                p["respawn_at"] = now + self.cfg.team_respawn_s
                self._award_points(owner_id, self.cfg.team_ko_pts)
                drop_note = f" (Dropped {dropped}🎁!)" if dropped else ""
                self.emit_event(
                    f'💥 {owner_name} {title} wrecked {p["name"]}! (+{self.cfg.team_ko_pts}){drop_note}',
                    "ko",
                    bx,
                    by,
                )
        if hits == 0 or not self.latest_event or self.latest_event[2] != "ko":
            self.emit_event(f'💣 {owner_name}\'s {title} exploded!', "bomb_boom", bx, by)

    def _update_snowballs(self, now: float, dt: float) -> None:
        min_x, min_y, max_x, max_y = self.game_map.bounds
        kept = []
        k = self.krampus
        npc_name = "Krampus" if self.mode == "krampus" else "Frosty"
        for sb in self.snowballs:
            kind = sb.get("kind", 0)  # 0=bolt/snowball, 1=bomb, 2=rocket, 3=mine
            if now >= sb["until"]:
                if self.mode == "team" and kind == 1:
                    self._explode_at(sb["x"], sb["y"], sb["owner"], sb.get("team", 0), self.cfg.team_bomb_blast_r, self.cfg.team_bomb_dmg, now, "Bomb")
                continue

            # Homing Snow-Rocket gentle steering toward closest visible enemy kart
            if kind == 2:
                best_d = 700.0
                target = None
                for pid, p in self.players.items():
                    if pid == sb["owner"] or not p["online"] or p["spectator"] or now < p["stun_until"]:
                        continue
                    if sb.get("team") and p.get("team") == sb.get("team"):
                        continue
                    d = math.hypot(p["x"] - sb["x"], p["y"] - sb["y"])
                    if d < best_d:
                        best_d = d
                        target = p
                if target is not None:
                    spd = math.hypot(sb["vx"], sb["vy"]) or self.cfg.team_rocket_speed
                    tx = (target["x"] - sb["x"]) / max(1.0, best_d)
                    ty = (target["y"] - sb["y"]) / max(1.0, best_d)
                    cur_x, cur_y = sb["vx"] / spd, sb["vy"] / spd
                    nx = cur_x + (tx - cur_x) * min(1.0, dt * 4.2)
                    ny = cur_y + (ty - cur_y) * min(1.0, dt * 4.2)
                    nlen = math.hypot(nx, ny) or 1.0
                    sb["vx"], sb["vy"] = (nx / nlen) * spd, (ny / nlen) * spd

            sb["x"] += sb["vx"] * dt
            sb["y"] += sb["vy"] * dt
            if not (min_x <= sb["x"] <= max_x and min_y <= sb["y"] <= max_y):
                if self.mode == "team" and kind == 1:
                    self._explode_at(sb["x"], sb["y"], sb["owner"], sb.get("team", 0), self.cfg.team_bomb_blast_r, self.cfg.team_bomb_dmg, now, "Bomb")
                continue
            if kind != 3 and not is_spot_clear(sb["x"], sb["y"], 4.0, self.game_map):
                if self.mode == "team" and kind in (1, 2):
                    self._explode_at(sb["x"], sb["y"], sb["owner"], sb.get("team", 0), self.cfg.team_bomb_blast_r * 0.85, self.cfg.team_bomb_dmg if kind == 1 else self.cfg.team_rocket_dmg, now, "Bomb" if kind == 1 else "Rocket")
                continue

            if math.hypot(k["x"] - sb["x"], k["y"] - sb["y"]) <= self.cfg.snowball_radius + self.cfg.npc_radius:
                k["pause_until"] = max(k["pause_until"], now + self.cfg.snowball_npc_stun_s)
                k["enraged"] = False
                owner_name = self.players.get(sb["owner"], {}).get("name", "Someone")
                self.emit_event(f'❄️ {owner_name} froze {npc_name}!', "snowball", k["x"], k["y"])
                continue

            hit = False
            owner = self.players.get(sb["owner"])
            extra_r = 18.0 if kind in (1, 2, 3, 5) else 6.0 if self.mode == "team" else 0.0
            hit_radius = self.cfg.snowball_radius + self.cfg.player_radius + extra_r
            for pid, p in self.players.items():
                if pid == sb["owner"] or not p["online"] or p["spectator"] or now < p["stun_until"]:
                    continue
                if self.mode == "team" and owner and owner.get("team") == p.get("team"):
                    continue
                if math.hypot(p["x"] - sb["x"], p["y"] - sb["y"]) <= hit_radius:
                    owner_name = owner["name"] if owner else "Someone"
                    if self.mode == "team":
                        if now < p.get("shield_until", 0.0):
                            self.emit_event(f'🛡️ {p["name"]}\'s Shield blocked {owner_name}!', "shield", p["x"], p["y"])
                            hit = True
                            break
                        if kind == 1:
                            self._explode_at(sb["x"], sb["y"], sb["owner"], sb.get("team", 0), self.cfg.team_bomb_blast_r, self.cfg.team_bomb_dmg, now, "Bomb")
                            hit = True
                            break
                        if kind == 2:
                            self._explode_at(sb["x"], sb["y"], sb["owner"], sb.get("team", 0), 160.0, self.cfg.team_rocket_dmg, now, "Snow-Rocket")
                            hit = True
                            break
                        if kind == 3:
                            self._explode_at(sb["x"], sb["y"], sb["owner"], sb.get("team", 0), 175.0, self.cfg.team_mine_dmg, now, "Landmine")
                            hit = True
                            break
                        if kind == 5:
                            p["stun_until"] = max(p["stun_until"], now + self.cfg.team_freeze_stun_s)
                            p["slip_until"] = now + 1.0
                            p["hp"] = max(0, int(p.get("hp", self.cfg.team_max_hp)) - self.cfg.team_freeze_dmg)
                            if p["hp"] <= 0:
                                dropped = self._spill_player_gifts(p)
                                p["stun_until"] = now + self.cfg.team_respawn_s
                                p["respawn_at"] = now + self.cfg.team_respawn_s
                                self._award_points(sb["owner"], self.cfg.team_ko_pts)
                                self.emit_event(f'🥶💥 {owner_name} shattered {p["name"]}! (+{self.cfg.team_ko_pts})', "ko", p["x"], p["y"])
                            else:
                                self.emit_event(f'❄️ {owner_name} FROZE {p["name"]} solid!', "freeze_hit", p["x"], p["y"])
                            hit = True
                            break

                        dmg = int(sb.get("dmg", self.cfg.team_blaster_dmg))
                        p["hp"] = max(0, int(p.get("hp", self.cfg.team_max_hp)) - dmg)
                        if p["hp"] <= 0:
                            dropped = self._spill_player_gifts(p)
                            p["stun_until"] = now + self.cfg.team_respawn_s
                            p["respawn_at"] = now + self.cfg.team_respawn_s
                            self._award_points(sb["owner"], self.cfg.team_ko_pts)
                            drop_note = f" (Dropped {dropped}🎁!)" if dropped else ""
                            self.emit_event(
                                f'💥 {owner_name} wrecked {p["name"]}\'s kart! (+{self.cfg.team_ko_pts}){drop_note}',
                                "ko",
                                p["x"],
                                p["y"],
                            )
                        else:
                            p["chilled_until"] = now + 0.35
                            self.emit_event(
                                f'🔫 {owner_name} zapped {p["name"]}! ({p["hp"]} HP)',
                                "bolt_hit",
                                sb["x"],
                                sb["y"],
                            )
                        hit = True
                        break
                    if self.mode == "chaos":
                        p["slip_until"] = now + self.cfg.slip_dur_s
                    else:
                        p["chilled_until"] = now + self.cfg.snowball_slow_dur_s
                    extra = ""
                    if pid == self.gift["holder"]:
                        self._award_points(sb["owner"], self.cfg.snowball_holder_pts)
                        extra = f" (+{self.cfg.snowball_holder_pts} pt)"
                    verb = "slipped up" if self.mode == "chaos" else "pelted"
                    self.emit_event(f'😂 {owner_name} {verb} {p["name"]}!{extra}', "snowball", sb["x"], sb["y"])
                    hit = True
                    break
            if not hit:
                kept.append(sb)
        self.snowballs = kept

    def _update_npc(self, now: float, dt: float) -> None:
        k = self.krampus
        if now < k["pause_until"]:
            k["enraged"] = False
            return

        holder_id = self.gift["holder"]
        holder = self.players.get(holder_id) if holder_id else None
        if holder and (not holder["online"] or holder["spectator"]):
            holder = None

        if now >= k["surge_at"]:
            k["surge_until"] = now + self.cfg.npc_surge_dur_s
            k["surge_at"] = now + self.cfg.npc_surge_interval_s

        active_ev = self._active_night_event(now)
        surging = now < k["surge_until"] or active_ev == "blood_moon"
        k["enraged"] = surging or holder is not None

        target_x, target_y = k["x"], k["y"]
        if holder:
            target_x, target_y = holder["x"], holder["y"]
        else:
            best_d = 460.0
            nearest = None
            for p in self.players.values():
                if not p["online"] or p["spectator"] or now < p["stun_until"]:
                    continue
                d = math.hypot(p["x"] - k["x"], p["y"] - k["y"])
                if d < best_d:
                    best_d = d
                    nearest = p
            if nearest:
                target_x, target_y = nearest["x"], nearest["y"]
            elif self.game_map.gift_zones:
                zone = self.game_map.gift_zones[k["patrol_idx"] % len(self.game_map.gift_zones)]
                target_x, target_y = zone.x, zone.y
                if math.hypot(target_x - k["x"], target_y - k["y"]) < 110.0:
                    k["patrol_idx"] = (k["patrol_idx"] + 1) % len(self.game_map.gift_zones)

        dx = target_x - k["x"]
        dy = target_y - k["y"]
        dist = math.hypot(dx, dy)
        if dist > 1.0:
            if surging and holder:
                kspeed = self.cfg.npc_surge_speed
            elif holder:
                held_dur = max(0.0, now - self.gift["held_since"])
                kspeed = min(self.cfg.npc_max_speed, self.cfg.npc_base_speed + held_dur * 0.85)
            else:
                kspeed = self.cfg.npc_base_speed * 0.92
            if active_ev == "blizzard":
                kspeed *= 0.85
            elif active_ev == "blood_moon":
                kspeed *= 1.12
            if self.game_map.near_bonfire(k["x"], k["y"]):
                kspeed *= self.cfg.bonfire_npc_slow
            k["x"] += (dx / dist) * kspeed * dt
            k["y"] += (dy / dist) * kspeed * dt
            resolve_player_bounds_and_obstacles(
                k, self.game_map, self.cfg.npc_radius, iterations=self.cfg.collision_iterations
            )

        funny_npc = self.mode in ("team", "chaos")
        for pid, p in self.players.items():
            if not p["online"] or p["spectator"]:
                continue
            if math.hypot(p["x"] - k["x"], p["y"] - k["y"]) < self.cfg.npc_catch_r:
                if funny_npc:
                    # Frosty Bouncer yeets players sideways with hilarious knockback & slip!
                    ang = math.atan2(p["y"] - k["y"], p["x"] - k["x"])
                    p["x"] += math.cos(ang) * 140.0
                    p["y"] += math.sin(ang) * 140.0
                    resolve_player_bounds_and_obstacles(p, self.game_map, self.cfg.player_radius, iterations=2)
                    p["slip_until"] = now + self.cfg.slip_dur_s
                    if pid == self.gift["holder"]:
                        nx, ny = self.game_map.nearby_clear_spot(p["x"], p["y"])
                        self.gift["x"], self.gift["y"] = nx, ny
                        self.gift["holder"] = 0
                        self.gift["protect_until"] = 0.0
                        self.gift["held_since"] = 0.0
                        self._reset_zone_offset()
                    if self.mode == "team" and p.get("carry", 0) > 0:
                        self._spill_player_gifts(p)
                    k["pause_until"] = now + 1.8
                    self.emit_event(f'⛄ Frosty YEETED {p["name"]}!', "frosty_boing", p["x"], p["y"])
                    break

                if pid == self.gift["holder"]:
                    nx, ny = self.game_map.nearby_clear_spot(p["x"], p["y"])
                    self.gift["x"], self.gift["y"] = nx, ny
                    self.gift["holder"] = 0
                    self.gift["protect_until"] = 0.0
                    self.gift["held_since"] = 0.0
                    self._reset_zone_offset()
                    p["stun_until"] = now + self.cfg.npc_stun_s
                    self._award_points(pid, -self.cfg.npc_penalty_pts)
                    k["pause_until"] = now + self.cfg.npc_pause_s
                    self.emit_event(
                        f'KRAMPUS caught {p["name"]}! (-{self.cfg.npc_penalty_pts} pts)',
                        "krampus_hit",
                        p["x"],
                        p["y"],
                    )
                    break
                if now >= p["stun_until"]:
                    p["stun_until"] = now + self.cfg.npc_swipe_stun_s
                    k["pause_until"] = now + 1.4
                    self.emit_event(f'Krampus swiped {p["name"]}!', "krampus_swipe", p["x"], p["y"])
                    break

    def _update_team_gifts(self, now: float, dt: float) -> None:
        # 1. Respawn wrecked karts at their team base
        for pid, p in self.players.items():
            if not p["online"] or p["spectator"]:
                continue
            if p.get("respawn_at", 0.0) > 0.0 and now >= p["respawn_at"]:
                p["respawn_at"] = 0.0
                p["hp"] = self.cfg.team_max_hp
                p["stun_until"] = 0.0
                p["slip_until"] = 0.0
                p["bvx"] = p["bvy"] = 0.0
                p["x"], p["y"] = self.spawn_for_team(p.get("team", 0))
                p["vx"] = p["vy"] = 0.0

        # 2. Bumpy Kart collisions + Turbo-Dash Ramming!
        pids = list(self.players.keys())
        min_bump_dist = self.cfg.team_bumper_radius * 2.0
        for idx_a, aid in enumerate(pids):
            pa = self.players[aid]
            if not pa["online"] or pa["spectator"] or now < pa["stun_until"]:
                continue
            for bid in pids[idx_a + 1:]:
                pb = self.players[bid]
                if not pb["online"] or pb["spectator"] or now < pb["stun_until"]:
                    continue
                dx = pb["x"] - pa["x"]
                dy = pb["y"] - pa["y"]
                dist = math.hypot(dx, dy)
                if dist >= min_bump_dist:
                    continue

                nx = (dx / dist) if dist > 0.5 else 1.0
                ny = (dy / dist) if dist > 0.5 else 0.0
                overlap = (min_bump_dist - dist) * 0.52
                pa["x"] -= nx * overlap
                pa["y"] -= ny * overlap
                pb["x"] += nx * overlap
                pb["y"] += ny * overlap
                resolve_player_bounds_and_obstacles(pa, self.game_map, self.cfg.player_radius, iterations=2)
                resolve_player_bounds_and_obstacles(pb, self.game_map, self.cfg.player_radius, iterations=2)

                same_team = pa.get("team") == pb.get("team")
                a_dash = not same_team and now < pa["dash_until"] and now >= pa.get("ram_cd", 0.0)
                b_dash = not same_team and now < pb["dash_until"] and now >= pb.get("ram_cd", 0.0)

                if a_dash or b_dash:
                    rammer, victim, rid = (pa, pb, aid) if a_dash else (pb, pa, bid)
                    rammer["ram_cd"] = now + 0.85
                    if now < victim.get("shield_until", 0.0):
                        sign = 1.0 if rammer is pa else -1.0
                        rammer["bvx"] = -sign * nx * self.cfg.team_bumper_ram_bounce
                        rammer["bvy"] = -sign * ny * self.cfg.team_bumper_ram_bounce
                        self.emit_event(f'🛡️ {victim["name"]}\'s Shield deflected {rammer["name"]}!', "shield", victim["x"], victim["y"])
                        continue
                    sign = 1.0 if rammer is pa else -1.0
                    victim["bvx"] = sign * nx * self.cfg.team_bumper_ram_bounce
                    victim["bvy"] = sign * ny * self.cfg.team_bumper_ram_bounce
                    rammer["bvx"] = -sign * nx * (self.cfg.team_bumper_bounce * 0.45)
                    rammer["bvy"] = -sign * ny * (self.cfg.team_bumper_bounce * 0.45)
                    victim["slip_until"] = now + self.cfg.slip_dur_s
                    victim["hp"] = max(0, int(victim.get("hp", self.cfg.team_max_hp)) - self.cfg.team_blaster_dmg)
                    dropped = 0
                    if victim["hp"] <= 0:
                        dropped = self._spill_player_gifts(victim)
                        victim["stun_until"] = now + self.cfg.team_respawn_s
                        victim["respawn_at"] = now + self.cfg.team_respawn_s
                        self._award_points(rid, self.cfg.team_ko_pts)
                    elif victim.get("carry", 0) > 0:
                        victim["carry"] -= 1
                        gx, gy = self.game_map.nearby_clear_spot(victim["x"], victim["y"], min_r=45.0, max_r=120.0)
                        self.team_gifts.append({"id": self.next_tg_id, "x": gx, "y": gy})
                        self.next_tg_id += 1
                        dropped = 1
                    drop_txt = f" (Dropped {dropped}🎁!)" if dropped else ""
                    self.emit_event(
                        f'🏎️ {rammer["name"]} RAMMED {victim["name"]}!{drop_txt}',
                        "kart_ram",
                        victim["x"],
                        victim["y"],
                    )
                else:
                    # Springy bumper-car bounce between karts
                    bounce = self.cfg.team_bumper_bounce * (0.55 if same_team else 0.90)
                    pa["bvx"] = -nx * bounce
                    pa["bvy"] = -ny * bounce
                    pb["bvx"] = nx * bounce
                    pb["bvy"] = ny * bounce
                    if not same_team and now >= pa.get("ram_cd", 0.0) and now >= pb.get("ram_cd", 0.0):
                        pa["ram_cd"] = now + 0.55
                        pb["ram_cd"] = now + 0.55
                        self.emit_event(
                            f'💥 {pa["name"]} bumped {pb["name"]}!',
                            "bumper",
                            (pa["x"] + pb["x"]) * 0.5,
                            (pa["y"] + pb["y"]) * 0.5,
                        )

        # 3. Mystery Weapon Crates pickup
        for wc in self.weapon_crates:
            if now < wc["ready_at"]:
                continue
            for p in self.players.values():
                if not p["online"] or p["spectator"] or now < p["stun_until"]:
                    continue
                if math.hypot(p["x"] - wc["x"], p["y"] - wc["y"]) <= self.cfg.team_crate_pick_r:
                    wkey = random.choice(tuple(WEAPON_LABELS.keys()))
                    wlabel, wammo = WEAPON_LABELS[wkey]
                    p["weapon"] = wkey
                    p["ammo"] = wammo
                    wc["ready_at"] = now + self.cfg.team_crate_respawn_s
                    wc["x"], wc["y"] = self._team_gift_spot()
                    self.emit_event(f'❓ {p["name"]} got {wlabel} (x{wammo})!', "crate", p["x"], p["y"])
                    break

        # Magnet Shield gift vacuum pulls nearby loose gifts toward shielded karts
        for p in self.players.values():
            if not p["online"] or p["spectator"] or now >= p.get("shield_until", 0.0):
                continue
            if p.get("carry", 0) >= self.cfg.team_carry_max:
                continue
            for g in self.team_gifts:
                dx = p["x"] - g["x"]
                dy = p["y"] - g["y"]
                d = math.hypot(dx, dy)
                if 1.0 < d <= self.cfg.team_magnet_r:
                    pull = min(d, 520.0 * dt)
                    g["x"] += (dx / d) * pull
                    g["y"] += (dy / d) * pull

        # 4. Collect loose gifts into kart rack & deliver at home Team Base (with Combo Haul bonus!)
        remaining: list[dict] = []
        for g in self.team_gifts:
            picked = False
            for pid, p in self.players.items():
                if (
                    p["online"]
                    and not p["spectator"]
                    and now >= p["stun_until"]
                    and p.get("carry", 0) < self.cfg.team_carry_max
                    and math.hypot(p["x"] - g["x"], p["y"] - g["y"]) <= self.cfg.team_gift_pick_r
                ):
                    p["carry"] += 1
                    picked = True
                    self.emit_event(
                        f'🎁 {p["name"]} scooped a Gift! ({p["carry"]}/{self.cfg.team_carry_max})',
                        "pickup",
                        g["x"],
                        g["y"],
                    )
                    break
            if not picked:
                remaining.append(g)
        self.team_gifts = remaining

        for pid, p in self.players.items():
            if not p["online"] or p["spectator"] or now < p["stun_until"]:
                continue
            carry = int(p.get("carry", 0))
            if carry <= 0:
                continue
            team = p.get("team", 0)
            if team not in (1, 2):
                continue
            bx, by = self.cfg.team_base_1 if team == 1 else self.cfg.team_base_2
            if math.hypot(p["x"] - bx, p["y"] - by) <= self.cfg.team_base_radius:
                combo = 0 if carry == 1 else 1 if carry == 2 else 3
                pts = carry * self.cfg.team_gift_deliver_pts + combo
                p["carry"] = 0
                p["hp"] = min(self.cfg.team_max_hp, int(p.get("hp", self.cfg.team_max_hp)) + 35)
                self._award_points(pid, pts)
                base_name = "Red Elves Base" if team == 1 else "Green Grinches Base"
                combo_txt = f" (+{combo} Combo!)" if combo else ""
                self.emit_event(
                    f'🎄 {p["name"]} delivered {carry} Gift(s) to {base_name}! (+{pts} pts){combo_txt}',
                    "extract",
                    bx,
                    by,
                )

        # 5. Replenish active gifts around the village
        total_carried = sum(int(p.get("carry", 0)) for p in self.players.values() if p["online"])
        while len(self.team_gifts) + total_carried < self.cfg.team_gift_count:
            gx, gy = self._team_gift_spot()
            self.team_gifts.append({"id": self.next_tg_id, "x": gx, "y": gy})
            self.next_tg_id += 1

        # 6. Check Target Score Win (No Time Limit!)
        if (
            self.round_team_scores[1] >= self.cfg.team_target_pts
            or self.round_team_scores[2] >= self.cfg.team_target_pts
        ):
            self.end_round(now)

    def update_gift(self, now: float, dt: float) -> None:
        gift = self.gift
        holder = self.players.get(gift["holder"])
        if holder is None or not holder["online"] or holder["spectator"]:
            gift["holder"] = 0
            for i, p in self.players.items():
                if (
                    p["online"]
                    and not p["spectator"]
                    and now >= p["stun_until"]
                    and math.hypot(p["x"] - gift["x"], p["y"] - gift["y"]) < self.cfg.pick_radius
                ):
                    gift["holder"] = i
                    gift["protect_until"] = now + self.cfg.protect_s
                    gift["held_since"] = now
                    self.bomb_left = self.cfg.chaos_bomb_fuse_s
                    self.pulse["next_at"] = now + self.cfg.holder_pulse_s
                    label = "Fruitcake Bomb" if self.mode == "chaos" else "Cursed Gift"
                    self.emit_event(f'{p["name"]} grabbed the {label}!', "pickup", p["x"], p["y"])
                    break
        else:
            s = self.scores.get(gift["holder"])
            bonus_s = self.cfg.chaos_hold_bonus_s if self.mode == "chaos" else self.cfg.hold_bonus_s
            if s:
                before = int(s["hold"] // bonus_s)
                s["hold"] += dt
                if int(s["hold"] // bonus_s) > before:
                    self._award_points(gift["holder"], 1)

            # Fruitcake Chaos hot-potato bomb countdown!
            if self.mode == "chaos":
                self.bomb_left -= dt
                if self.bomb_left <= 0:
                    bx, by = holder["x"], holder["y"]
                    self._award_points(gift["holder"], -2)
                    holder["slip_until"] = now + 1.8
                    for opid, op in self.players.items():
                        if op["online"] and not op["spectator"] and math.hypot(op["x"] - bx, op["y"] - by) <= self.cfg.chaos_bomb_blast_r:
                            ang = math.atan2(op["y"] - by, op["x"] - bx) if opid != gift["holder"] else random.uniform(0, math.tau)
                            op["x"] += math.cos(ang) * 150.0
                            op["y"] += math.sin(ang) * 150.0
                            op["slip_until"] = now + 1.4
                            resolve_player_bounds_and_obstacles(op, self.game_map, self.cfg.player_radius, iterations=2)
                    self.emit_event(f'💥 FRUITCAKE EXPLODED on {holder["name"]}! (-2 pts)', "bomb_boom", bx, by)
                    self.respawn_gift()
                    return

            if now >= self.pulse["next_at"]:
                self.pulse["seq"] += 1
                self.pulse["x"] = holder["x"]
                self.pulse["y"] = holder["y"]
                self.pulse["next_at"] = now + self.cfg.holder_pulse_s

            if now >= gift["protect_until"]:
                for i, p in self.players.items():
                    if self.mode == "team" and p.get("team") == holder.get("team"):
                        continue  # Teammates cannot steal from each other
                    if (
                        i != gift["holder"]
                        and p["online"]
                        and not p["spectator"]
                        and now >= p["stun_until"]
                        and math.hypot(p["x"] - holder["x"], p["y"] - holder["y"]) < self.cfg.steal_radius
                    ):
                        old_name = holder["name"]
                        gift["holder"] = i
                        gift["protect_until"] = now + self.cfg.protect_s
                        gift["held_since"] = now
                        if self.mode == "chaos":
                            self.bomb_left = min(self.cfg.chaos_bomb_fuse_s, max(6.0, self.bomb_left + 3.0))
                        self.pulse["next_at"] = now + self.cfg.holder_pulse_s
                        bonus_txt = ""
                        if self._active_night_event(now) == "blood_moon":
                            self._award_points(i, self.cfg.blood_moon_steal_pts)
                            bonus_txt = f" (+{self.cfg.blood_moon_steal_pts} Blood Moon!)"
                        self.emit_event(
                            f'{p["name"]} stole it from {old_name}!{bonus_txt}',
                            "steal",
                            holder["x"],
                            holder["y"],
                        )
                        break

    def step(self, now: float, dt: float) -> None:
        game = self.game
        phase = game["phase"]

        for i in [i for i, p in self.players.items() if not p["online"] and now - p["left_at"] > self.cfg.grace_s]:
            self.players.pop(i, None)
            self.scores.pop(i, None)
            for t in [t for t, pid in self.tokens.items() if pid == i]:
                self.tokens.pop(t, None)

        if phase not in ("intro", "countdown", "round_end"):
            for i, p in self.players.items():
                if not p["online"] or p["spectator"]:
                    continue

                is_holder = self.mode != "team" and self.gift["holder"] == i
                stunned = now < p["stun_until"]
                slipping = now < p["slip_until"]
                dashing = now < p["dash_until"] and not stunned and not slipping
                chilled = now < p["chilled_until"]
                on_ice = self.game_map.is_on_lake(p["x"], p["y"])
                in_drift = self.game_map.in_snowdrift(p["x"], p["y"])
                near_fire = self.game_map.near_bonfire(p["x"], p["y"])
                boosted = now < p["boost_until"]

                moving = math.hypot(p["dx"], p["dy"]) > 0.05 and not stunned
                sprinting = bool(p["sprint"] and moving and not is_holder and not dashing and p["stamina"] > 1.0)
                if sprinting:
                    p["stamina"] = max(0.0, p["stamina"] - self.cfg.stamina_drain * dt)
                elif not dashing:
                    regen = self.cfg.stamina_regen * (self.cfg.bonfire_regen_mult if near_fire else 1.0)
                    p["stamina"] = min(self.cfg.stamina_max, p["stamina"] + regen * dt)

                speed = self.cfg.speed
                if self.mode == "team":
                    speed *= self.cfg.team_kart_speed_mult
                    carry = p.get("carry", 0)
                    if carry > 0:
                        speed *= (self.cfg.team_kart_carry_slow ** carry)
                if is_holder:
                    speed *= self.cfg.holder_slow
                elif dashing:
                    speed *= self.cfg.dash_speed_mult
                elif sprinting:
                    speed *= self.cfg.sprint_mult
                if in_drift and not dashing:
                    speed *= self.cfg.snowdrift_slow
                if on_ice:
                    speed *= self.cfg.ice_speed_mult
                if boosted:
                    speed *= self.cfg.boost_mult
                if chilled or slipping:
                    speed *= self.cfg.snowball_slow_mult

                if stunned:
                    tvx, tvy = 0.0, 0.0
                elif slipping:
                    # Funny sideways wobble when slipping on fruitcake / Frosty boing
                    wobble = math.sin(now * 14.0 + i) * 0.75
                    tvx = (p["dx"] - p["dy"] * wobble) * speed
                    tvy = (p["dy"] + p["dx"] * wobble) * speed
                elif dashing:
                    ddx, ddy = p.get("dash_dir", (p["dx"], p["dy"]))
                    tvx, tvy = ddx * speed, ddy * speed
                else:
                    tvx, tvy = p["dx"] * speed, p["dy"] * speed

                if on_ice and not dashing:
                    alpha = min(1.0, dt * self.cfg.ice_accel)
                    p["vx"] += (tvx - p["vx"]) * alpha
                    p["vy"] += (tvy - p["vy"]) * alpha
                else:
                    p["vx"], p["vy"] = tvx, tvy

                bvx = p.get("bvx", 0.0)
                bvy = p.get("bvy", 0.0)
                damp = math.exp(-self.cfg.team_bumper_damping * dt)
                p["bvx"] = bvx * damp
                p["bvy"] = bvy * damp
                if abs(p["bvx"]) < 1.0:
                    p["bvx"] = 0.0
                if abs(p["bvy"]) < 1.0:
                    p["bvy"] = 0.0

                p["x"] += (p["vx"] + bvx) * dt
                p["y"] += (p["vy"] + bvy) * dt
                resolve_player_bounds_and_obstacles(
                    p,
                    self.game_map,
                    self.cfg.player_radius,
                    iterations=self.cfg.collision_iterations,
                )

        if phase == "intro" and now >= game["until"]:
            game["phase"] = "countdown"
            game["until"] = now + self.cfg.countdown_s
        elif phase == "countdown" and now >= game["until"]:
            game["phase"] = "playing"
            game["play_start"] = now
            game["until"] = now + (3600.0 if self.mode == "team" else self.cfg.round_s)
        elif phase == "playing":
            self._update_night_events(now)
            self._update_portals(now)
            self._update_boosts_and_bonuses(now)
            self._update_snowballs(now, dt)
            if self.mode == "team":
                self._update_team_gifts(now, dt)
            else:
                self.update_gift(now, dt)
            self._update_npc(now, dt)
            if self.mode != "team":
                if not self._update_shrine(now, dt) and now >= game["until"]:
                    self.end_round(now)
        elif phase == "round_end" and now >= game["until"]:
            if game["round"] >= self.cfg.rounds:
                game["phase"] = "game_over"
            else:
                self.start_round(now)

    def _player_flags(self, p: dict, now: float) -> int:
        flags = 0
        if now < p["stun_until"]:
            flags |= 1
        if now < p["boost_until"]:
            flags |= 2
        if p["spectator"]:
            flags |= 4
        if self.game_map.is_on_lake(p["x"], p["y"]):
            flags |= 8
        if self.game_map.in_snowdrift(p["x"], p["y"]):
            flags |= 16
        if now < p["chilled_until"]:
            flags |= 32
        if now < p["dash_until"]:
            flags |= 64
        if now < p["slip_until"]:
            flags |= 128
        if now < p.get("shield_until", 0.0):
            flags |= 256
        return flags

    def build_base_state(self, now: float) -> dict:
        """Build the shared portion of the tick state (without leaking unrevealed gift pos)."""
        game = self.game
        phase = game["phase"]
        base: dict = {
            "m": self.mode,
            "p": [
                [
                    i,
                    round(p["x"], 1),
                    round(p["y"], 1),
                    p["name"],
                    p["color"],
                    self._player_flags(p, now),
                    p.get("team", 0),
                    p.get("carry", 0),
                    p.get("hp", self.cfg.team_max_hp),
                ]
                for i, p in self.players.items()
                if p["online"] and not p["spectator"]
            ],
            "s": [
                phase,
                game["round"],
                self.cfg.rounds,
                max(0, math.ceil(game["until"] - now)),
                game["msg"],
                sorted(
                    ([s["name"], s["pts"], i, round(s["hold"], 1), self.players.get(i, {}).get("team", 0)] for i, s in self.scores.items()),
                    key=lambda r: -r[1],
                ),
            ],
            "h": self.host_id(),
            "b": [1 if now >= b["ready_at"] else 0 for b in self.boosts],
        }

        if self.mode == "team":
            base["ts"] = [self.team_scores[1], self.team_scores[2]]
            base["rts"] = [self.round_team_scores[1], self.round_team_scores[2], self.cfg.team_target_pts]
            b1x, b1y = self.cfg.team_base_1
            b2x, b2y = self.cfg.team_base_2
            base["tb"] = [[round(b1x), round(b1y), round(self.cfg.team_base_radius)], [round(b2x), round(b2y), round(self.cfg.team_base_radius)]]

        if self.latest_event:
            base["ev"] = self.latest_event

        if phase == "intro" and self.sleigh:
            sl = self.sleigh
            base["sl"] = [
                sl["sx"],
                sl["sy"],
                sl["ox"],
                sl["oy"],
                sl["ex"],
                sl["ey"],
                round(max(0.0, now - game["intro_start"]), 2),
                sl["drop_t"],
                sl["dur"],
            ]

        if phase == "playing":
            k = self.krampus
            npc_kind = 1 if self.mode == "krampus" else 2  # 1=Krampus, 2=Frosty Bouncer
            base["k"] = [round(k["x"], 1), round(k["y"], 1), 1 if k["enraged"] else 0, 1 if now < k["pause_until"] else 0, npc_kind]
            if self.mode not in ("chaos", "team"):
                base["sh"] = [
                    round(self.shrine["x"]),
                    round(self.shrine["y"]),
                    1 if self.shrine["active"] else 0,
                    round(min(1.0, self.shrine["progress"] / self.cfg.shrine_capture_s), 2),
                    max(0, math.ceil(self.cfg.shrine_activate_s - (now - game["play_start"]))),
                    self.shrine["name"],
                ]
            if self.mode == "team":
                base["tg"] = [[round(tg["x"]), round(tg["y"])] for tg in self.team_gifts]
                ready_wc = [[round(c["x"]), round(c["y"])] for c in self.weapon_crates if now >= c["ready_at"]]
                if ready_wc:
                    base["wc"] = ready_wc
            if self.mode == "chaos" and self.gift["holder"] != 0:
                base["fb"] = round(max(0.0, self.bomb_left), 1)
            if self.snowballs:
                base["sb"] = [[sb["id"], round(sb["x"], 1), round(sb["y"], 1), sb.get("team", 0), sb.get("kind", 0)] for sb in self.snowballs]
            ready_bg = [[round(bg["x"]), round(bg["y"])] for bg in self.bonus_gifts if now >= bg["ready_at"]]
            if ready_bg:
                base["bg"] = ready_bg
            active_ev = self._active_night_event(now)
            if active_ev:
                base["ne"] = [active_ev, max(1, math.ceil(self.night_event["until"] - now))]
            if self.mode != "team":
                if self.gift["holder"] == 0:
                    zx, zy, zr = self.current_search_zone(now)
                    if zr > 0:
                        base["z"] = [round(zx), round(zy), zr]
                elif self.pulse["seq"] > 0:
                    base["pu"] = [self.pulse["seq"], round(self.pulse["x"]), round(self.pulse["y"])]

        return base

    def state_for_player(self, now: float, pid: int, base: dict | None = None) -> str:
        """Serialize tick state for a specific player, hiding exact gift coords until revealed."""
        if base is None:
            base = self.build_base_state(now)
        g = self.gift
        phase = self.game["phase"]
        holder_id = g["holder"]
        prot = 1 if now < g["protect_until"] else 0

        if self.mode == "team":
            gift_field = [None, None, 0, 0]
        elif holder_id != 0:
            holder = self.players.get(holder_id)
            hx = holder["x"] if holder else g["x"]
            hy = holder["y"] if holder else g["y"]
            gift_field = [round(hx, 1), round(hy, 1), holder_id, prot]
        elif phase == "playing":
            _, _, zr = self.current_search_zone(now)
            p = self.players.get(pid)
            near = (
                p is not None
                and math.hypot(p["x"] - g["x"], p["y"] - g["y"]) <= self.cfg.gift_reveal_dist
            )
            if zr == 0 or near:
                gift_field = [round(g["x"]), round(g["y"]), 0, 0]
            else:
                gift_field = [None, None, 0, 0]
        else:
            gift_field = [None, None, 0, 0]

        payload = dict(base)
        payload["g"] = gift_field
        p = self.players.get(pid)
        if p:
            payload["me"] = [
                p["seq"],
                round(p["stamina"]),
                1 if p["spectator"] else 0,
                1 if self.game_map.near_bonfire(p["x"], p["y"]) else 0,
                1 if now < p["boost_until"] else 0,
                1 if now < p["stun_until"] else 0,
                round(max(0.0, p["dash_cd"] - now), 1),
                round(max(0.0, p["throw_cd"] - now), 1),
                1 if now < p["chilled_until"] else 0,
                1 if now < p["dash_until"] else 0,
                round(max(0.0, p["portal_cd"] - now), 1),
                1 if now < p["slip_until"] else 0,
                p.get("carry", 0),
                p.get("hp", self.cfg.team_max_hp),
                WEAPON_IDS.get(p.get("weapon", "blaster"), 0),
                p.get("ammo", 0),
            ]
        return json.dumps(payload)


rooms: dict[str, Room] = {}


def new_code() -> str:
    """Generate a unique 4-letter room code omitting ambiguous I and O."""
    while True:
        code = "".join(random.choices("ABCDEFGHJKLMNPQRSTUVWXYZ", k=4))
        if code not in rooms:
            return code
