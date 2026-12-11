"""Map loading, spawn selection, and gift drop point selection."""

import json
import math
import random
from dataclasses import dataclass
from pathlib import Path

from config import MAP_DATA_PATH


@dataclass(frozen=True)
class GameMap:
    """Authoritative 2D map data loaded from JSON."""

    width: int
    height: int
    spawn_x: int
    spawn_y: int
    spawn_w: int
    spawn_h: int
    spawn_center_x: float
    spawn_center_y: float
    gift_edge_margin: float
    gift_min_spawn_dist: float
    gift_obstacle_margin: float
    obstacles: tuple[tuple[float, float, float, float], ...]

    def spawn_point(self) -> tuple[int, int]:
        """Return a randomized spawn position within the spawn area."""
        return (
            self.spawn_x + random.randint(0, self.spawn_w),
            self.spawn_y + random.randint(0, self.spawn_h),
        )

    def free_spot(self) -> tuple[float, float]:
        """Return a random open spot far from spawn and clear of obstacles."""
        margin = self.gift_edge_margin
        obs_margin = self.gift_obstacle_margin
        while True:
            x = random.uniform(margin, self.width - margin)
            y = random.uniform(margin, self.height - margin)
            if math.hypot(x - self.spawn_center_x, y - self.spawn_center_y) < self.gift_min_spawn_dist:
                continue
            if any(
                ox - obs_margin <= x <= ox + w + obs_margin
                and oy - obs_margin <= y <= oy + h + obs_margin
                for ox, oy, w, h in self.obstacles
            ):
                continue
            return x, y


def load_map(path: Path = MAP_DATA_PATH) -> GameMap:
    """Load map geometry and rules from JSON."""
    raw = json.loads(path.read_text(encoding="utf-8"))
    spawn = raw["spawn"]
    gift = raw["giftDrop"]
    obstacles = tuple(
        (float(o["x"]), float(o["y"]), float(o["w"]), float(o["h"]))
        for o in raw["obstacles"]
    )
    return GameMap(
        width=int(raw["width"]),
        height=int(raw["height"]),
        spawn_x=int(spawn["x"]),
        spawn_y=int(spawn["y"]),
        spawn_w=int(spawn["w"]),
        spawn_h=int(spawn["h"]),
        spawn_center_x=float(spawn["centerX"]),
        spawn_center_y=float(spawn["centerY"]),
        gift_edge_margin=float(gift["edgeMargin"]),
        gift_min_spawn_dist=float(gift["minSpawnDist"]),
        gift_obstacle_margin=float(gift["obstacleMargin"]),
        obstacles=obstacles,
    )


GAME_MAP = load_map()
