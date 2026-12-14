"""Room state machine, sleigh intro, shrinking search zone, and scoring logic."""

import json
import math
import random

from collision import resolve_player_bounds_and_obstacles
from config import CONFIG, GameConfig
from map import GAME_MAP, GameMap


class Room:
    """One independent game room."""

    def __init__(self, code: str, game_map: GameMap = GAME_MAP, cfg: GameConfig = CONFIG):
        self.code = code
        self.game_map = game_map
        self.cfg = cfg
        self.players: dict[int, dict] = {}
        self.sockets: dict[int, object] = {}
        self.scores: dict[int, dict] = {}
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
        self.gift = {"x": 0.0, "y": 0.0, "holder": 0, "protect_until": 0.0}
        self.zone_offset = (0.0, 0.0)
        self.sleigh = None
        self.pulse = {"seq": 0, "x": 0.0, "y": 0.0, "next_at": 0.0}
        self.respawn_gift()

    def host_id(self) -> int:
        online = [i for i, p in self.players.items() if p["online"]]
        return min(online) if online else 0

    def _reset_zone_offset(self) -> None:
        angle = random.uniform(0.0, math.tau)
        mag = random.uniform(0.32, 0.65)
        self.zone_offset = (math.cos(angle) * mag, math.sin(angle) * mag)

    def respawn_gift(self) -> None:
        self.gift["x"], self.gift["y"] = self.game_map.free_spot()
        self.gift["holder"] = 0
        self.gift["protect_until"] = 0.0
        self._reset_zone_offset()

    def _build_sleigh_path(self) -> dict:
        gx, gy = self.gift["x"], self.gift["y"]
        sx = self.game_map.spawn_center_x - 520.0
        sy = self.game_map.spawn_center_y + random.uniform(-200.0, 200.0)
        # Pass roughly over the drop area with random jitter so exact spot stays hidden
        ox = gx + random.uniform(-170.0, 170.0)
        oy = gy + random.uniform(-170.0, 170.0)
        ex = ox + (ox - sx) * 0.68
        ey = oy + (oy - sy) * 0.68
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
        if p and self.gift["holder"] == pid:
            self.gift["x"], self.gift["y"] = p["x"], p["y"]
            self.gift["holder"] = 0
            self.gift["protect_until"] = 0.0

    def start_round(self, now: float) -> None:
        self.game["round"] += 1
        self.game["phase"] = "intro"
        self.game["intro_start"] = now
        self.game["until"] = now + self.cfg.intro_s
        self.game["msg"] = ""
        for p in self.players.values():
            p["x"], p["y"] = self.game_map.spawn_point()
        for s in self.scores.values():
            s["hold"] = 0.0
        self.pulse = {"seq": 0, "x": 0.0, "y": 0.0, "next_at": 0.0}
        self.respawn_gift()
        self.sleigh = self._build_sleigh_path()

    def start_game(self, now: float) -> None:
        self.scores.clear()
        for i, p in self.players.items():
            self.scores[i] = {"name": p["name"], "pts": 0, "hold": 0.0}
        self.game["round"] = 0
        self.start_round(now)

    def end_round(self, now: float) -> None:
        winner = self.gift["holder"]
        if winner in self.scores:
            self.scores[winner]["pts"] += self.cfg.win_points
            self.game["msg"] = (
                f'{self.scores[winner]["name"]} wins round {self.game["round"]}!  '
                f'(+{self.cfg.win_points})'
            )
        else:
            self.game["msg"] = f'Nobody held the gift at the end of round {self.game["round"]}.'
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

    def update_gift(self, now: float, dt: float) -> None:
        gift = self.gift
        holder = self.players.get(gift["holder"])
        if holder is None:
            gift["holder"] = 0
            for i, p in self.players.items():
                if p["online"] and math.hypot(p["x"] - gift["x"], p["y"] - gift["y"]) < self.cfg.pick_radius:
                    gift["holder"] = i
                    gift["protect_until"] = now + self.cfg.protect_s
                    self.pulse["next_at"] = now + self.cfg.holder_pulse_s
                    break
        else:
            s = self.scores.get(gift["holder"])
            if s:
                before = int(s["hold"] // self.cfg.hold_bonus_s)
                s["hold"] += dt
                if int(s["hold"] // self.cfg.hold_bonus_s) > before:
                    s["pts"] += 1
            if now >= self.pulse["next_at"]:
                self.pulse["seq"] += 1
                self.pulse["x"] = holder["x"]
                self.pulse["y"] = holder["y"]
                self.pulse["next_at"] = now + self.cfg.holder_pulse_s
            if now >= gift["protect_until"]:
                for i, p in self.players.items():
                    if (
                        i != gift["holder"]
                        and p["online"]
                        and math.hypot(p["x"] - holder["x"], p["y"] - holder["y"]) < self.cfg.steal_radius
                    ):
                        gift["holder"] = i
                        gift["protect_until"] = now + self.cfg.protect_s
                        self.pulse["next_at"] = now + self.cfg.holder_pulse_s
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
                if not p["online"]:
                    continue
                speed = self.cfg.speed * (self.cfg.holder_slow if self.gift["holder"] == i else 1.0)
                p["x"] += p["dx"] * speed * dt
                p["y"] += p["dy"] * speed * dt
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
            game["until"] = now + self.cfg.round_s
        elif phase == "playing":
            self.update_gift(now, dt)
            if now >= game["until"]:
                self.end_round(now)
        elif phase == "round_end" and now >= game["until"]:
            if game["round"] >= self.cfg.rounds:
                game["phase"] = "game_over"
            else:
                self.start_round(now)

    def build_base_state(self, now: float) -> dict:
        """Build the shared portion of the tick state (without leaking unrevealed gift pos)."""
        game = self.game
        phase = game["phase"]
        base = {
            "p": [
                [i, round(p["x"]), round(p["y"]), p["name"], p["color"]]
                for i, p in self.players.items()
                if p["online"]
            ],
            "s": [
                phase,
                game["round"],
                self.cfg.rounds,
                max(0, math.ceil(game["until"] - now)),
                game["msg"],
                sorted(([s["name"], s["pts"], i] for i, s in self.scores.items()), key=lambda r: -r[1]),
            ],
            "h": self.host_id(),
        }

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

        if phase == "playing" and self.gift["holder"] == 0:
            zx, zy, zr = self.current_search_zone(now)
            if zr > 0:
                base["z"] = [round(zx), round(zy), zr]

        if phase == "playing" and self.gift["holder"] != 0 and self.pulse["seq"] > 0:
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

        if holder_id != 0:
            holder = self.players.get(holder_id)
            hx = holder["x"] if holder else g["x"]
            hy = holder["y"] if holder else g["y"]
            gift_field = [round(hx), round(hy), holder_id, prot]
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
        return json.dumps(payload)


rooms: dict[str, Room] = {}


def new_code() -> str:
    """Generate a unique 4-letter room code omitting ambiguous I and O."""
    while True:
        code = "".join(random.choices("ABCDEFGHJKLMNPQRSTUVWXYZ", k=4))
        if code not in rooms:
            return code
