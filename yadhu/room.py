"""Room state machine, scoring, and gift chase game logic."""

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
        self.game = {"phase": "lobby", "round": 0, "until": 0.0, "msg": ""}
        self.gift = {"x": 0.0, "y": 0.0, "holder": 0, "protect_until": 0.0}
        self.respawn_gift()

    def host_id(self) -> int:
        online = [i for i, p in self.players.items() if p["online"]]
        return min(online) if online else 0

    def respawn_gift(self) -> None:
        self.gift["x"], self.gift["y"] = self.game_map.free_spot()
        self.gift["holder"] = 0
        self.gift["protect_until"] = 0.0

    def drop_held_gift(self, pid: int) -> None:
        """Drop the gift at the player's current position if they were holding it."""
        p = self.players.get(pid)
        if p and self.gift["holder"] == pid:
            self.gift["x"], self.gift["y"] = p["x"], p["y"]
            self.gift["holder"] = 0
            self.gift["protect_until"] = 0.0

    def start_round(self, now: float) -> None:
        self.game["round"] += 1
        self.game["phase"] = "countdown"
        self.game["until"] = now + self.cfg.countdown_s
        self.game["msg"] = ""
        for p in self.players.values():
            p["x"], p["y"] = self.game_map.spawn_point()
        for s in self.scores.values():
            s["hold"] = 0.0
        self.respawn_gift()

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

    def update_gift(self, now: float, dt: float) -> None:
        gift = self.gift
        holder = self.players.get(gift["holder"])
        if holder is None:
            gift["holder"] = 0
            for i, p in self.players.items():
                if p["online"] and math.hypot(p["x"] - gift["x"], p["y"] - gift["y"]) < self.cfg.pick_radius:
                    gift["holder"] = i
                    gift["protect_until"] = now + self.cfg.protect_s
                    break
        else:
            s = self.scores.get(gift["holder"])
            if s:
                before = int(s["hold"] // self.cfg.hold_bonus_s)
                s["hold"] += dt
                if int(s["hold"] // self.cfg.hold_bonus_s) > before:
                    s["pts"] += 1
            if now >= gift["protect_until"]:
                for i, p in self.players.items():
                    if (
                        i != gift["holder"]
                        and p["online"]
                        and math.hypot(p["x"] - holder["x"], p["y"] - holder["y"]) < self.cfg.steal_radius
                    ):
                        gift["holder"] = i
                        gift["protect_until"] = now + self.cfg.protect_s
                        break

    def step(self, now: float, dt: float) -> None:
        game = self.game
        phase = game["phase"]

        for i in [i for i, p in self.players.items() if not p["online"] and now - p["left_at"] > self.cfg.grace_s]:
            self.players.pop(i, None)
            self.scores.pop(i, None)
            for t in [t for t, pid in self.tokens.items() if pid == i]:
                self.tokens.pop(t, None)

        if phase not in ("countdown", "round_end"):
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

        if phase == "countdown" and now >= game["until"]:
            game["phase"] = "playing"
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

    def state(self, now: float) -> str:
        g, game = self.gift, self.game
        return json.dumps({
            "p": [
                [i, round(p["x"]), round(p["y"]), p["name"], p["color"]]
                for i, p in self.players.items()
                if p["online"]
            ],
            "g": [round(g["x"]), round(g["y"]), g["holder"], 1 if now < g["protect_until"] else 0],
            "s": [
                game["phase"],
                game["round"],
                self.cfg.rounds,
                max(0, math.ceil(game["until"] - now)),
                game["msg"],
                sorted(([s["name"], s["pts"], i] for i, s in self.scores.items()), key=lambda r: -r[1]),
            ],
            "h": self.host_id(),
        })


rooms: dict[str, Room] = {}


def new_code() -> str:
    """Generate a unique 4-letter room code omitting ambiguous I and O."""
    while True:
        code = "".join(random.choices("ABCDEFGHJKLMNPQRSTUVWXYZ", k=4))
        if code not in rooms:
            return code
