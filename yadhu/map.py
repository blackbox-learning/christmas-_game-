"""Map loading, spatial grid indexing, hazard zones, spawn, and gift drop zones."""

import json
import math
import random
from dataclasses import dataclass
from pathlib import Path

from collision import BoxCollider, CircleCollider, SpatialGrid, is_spot_clear
from config import CONFIG, MAP_DATA_PATH


@dataclass(frozen=True)
class GiftZone:
    """Valid named gift-drop zone."""

    name: str
    x: float
    y: float
    r: float


@dataclass(frozen=True)
class GameMap:
    """Authoritative 2D map data, hazards, and spatial collision index loaded from JSON."""

    width: int
    height: int
    bounds: tuple[float, float, float, float]
    spawn_x: int
    spawn_y: int
    spawn_w: int
    spawn_h: int
    spawn_center_x: float
    spawn_center_y: float
    krampus_spawn: tuple[float, float]
    lake: tuple[float, float, float, float] | None  # x, y, rx, ry
    snowdrifts: tuple[tuple[float, float, float], ...]
    bonfires: tuple[tuple[float, float, float], ...]  # x, y, aura_r
    boost_spots: tuple[tuple[float, float], ...]
    portals: tuple[tuple[float, float], ...]
    shrines: tuple[tuple[str, float, float], ...]
    gift_edge_margin: float
    gift_min_spawn_dist: float
    gift_obstacle_margin: float
    gift_zones: tuple[GiftZone, ...]
    box_colliders: tuple[BoxCollider, ...]
    circle_colliders: tuple[CircleCollider, ...]
    grid: SpatialGrid

    def spawn_point(self) -> tuple[int, int]:
        """Return a randomized spawn position within the village gate spawn area."""
        return (
            self.spawn_x + random.randint(0, self.spawn_w),
            self.spawn_y + random.randint(0, self.spawn_h),
        )

    def is_on_lake(self, x: float, y: float) -> bool:
        if not self.lake:
            return False
        lx, ly, rx, ry = self.lake
        dx = (x - lx) / rx
        dy = (y - ly) / ry
        return dx * dx + dy * dy <= 1.0

    def in_snowdrift(self, x: float, y: float) -> bool:
        return any(math.hypot(x - sx, y - sy) <= sr for sx, sy, sr in self.snowdrifts)

    def near_bonfire(self, x: float, y: float) -> bool:
        return any(math.hypot(x - bx, y - by) <= br for bx, by, br in self.bonfires)

    def free_spot(self) -> tuple[float, float]:
        """Return a random open spot from valid gift zones, clear of all colliders."""
        min_x, min_y, max_x, max_y = self.bounds
        margin = self.gift_obstacle_margin

        if self.gift_zones:
            for _ in range(80):
                zone = random.choice(self.gift_zones)
                angle = random.uniform(0.0, math.tau)
                dist = zone.r * math.sqrt(random.random())
                x = zone.x + math.cos(angle) * dist
                y = zone.y + math.sin(angle) * dist
                if not (min_x + margin <= x <= max_x - margin and min_y + margin <= y <= max_y - margin):
                    continue
                if math.hypot(x - self.spawn_center_x, y - self.spawn_center_y) < self.gift_min_spawn_dist:
                    continue
                if is_spot_clear(x, y, margin, self):
                    return x, y

        edge = self.gift_edge_margin
        while True:
            x = random.uniform(max(min_x + margin, edge), min(max_x - margin, self.width - edge))
            y = random.uniform(max(min_y + margin, edge), min(max_y - margin, self.height - edge))
            if math.hypot(x - self.spawn_center_x, y - self.spawn_center_y) < self.gift_min_spawn_dist:
                continue
            if is_spot_clear(x, y, margin, self):
                return x, y

    def nearby_clear_spot(self, ox: float, oy: float, min_r: float = 160.0, max_r: float = 260.0) -> tuple[float, float]:
        """Return an open spot near (ox, oy) when Krampus knocks the gift loose."""
        min_x, min_y, max_x, max_y = self.bounds
        margin = self.gift_obstacle_margin
        for _ in range(40):
            ang = random.uniform(0.0, math.tau)
            dist = random.uniform(min_r, max_r)
            nx = min(max_x - margin, max(min_x + margin, ox + math.cos(ang) * dist))
            ny = min(max_y - margin, max(min_y + margin, oy + math.sin(ang) * dist))
            if is_spot_clear(nx, ny, margin, self):
                return nx, ny
        return self.free_spot()


def load_map(path: Path = MAP_DATA_PATH, cell_size: int = CONFIG.spatial_cell_size) -> GameMap:
    """Load map geometry, hazards, zones, and build the spatial collision grid from JSON."""
    raw = json.loads(path.read_text(encoding="utf-8"))
    width = int(raw["width"])
    height = int(raw["height"])
    b = raw.get("bounds", {"minX": 0, "minY": 0, "maxX": width, "maxY": height})
    bounds = (float(b["minX"]), float(b["minY"]), float(b["maxX"]), float(b["maxY"]))
    spawn = raw["spawn"]
    gift = raw["giftDrop"]
    ks = raw.get("krampusSpawn", {"x": width * 0.82, "y": height * 0.5})

    lake_raw = raw.get("lake")
    lake = (
        (float(lake_raw["x"]), float(lake_raw["y"]), float(lake_raw["rx"]), float(lake_raw["ry"]))
        if lake_raw
        else None
    )

    snowdrifts = tuple(
        (float(s["x"]), float(s["y"]), float(s["r"]))
        for s in raw.get("snowdrifts", [])
    )
    bonfires = tuple(
        (float(bf["x"]), float(bf["y"]), float(bf.get("r", 120)))
        for bf in raw.get("bonfires", [])
    )
    boost_spots = tuple(
        (float(bs["x"]), float(bs["y"]))
        for bs in raw.get("boosts", [])
    )
    portals = tuple(
        (float(pt["x"]), float(pt["y"]))
        for pt in raw.get("portals", [])
    )
    shrines = tuple(
        (str(sh["name"]), float(sh["x"]), float(sh["y"]))
        for sh in raw.get("shrines", [])
    )

    grid = SpatialGrid(width, height, cell_size=cell_size)
    box_colliders: list[BoxCollider] = []
    circle_colliders: list[CircleCollider] = []
    cid = 1

    box_sources = raw.get("buildings", []) + raw.get("walls", []) + raw.get("obstacles", [])
    for item in box_sources:
        col = BoxCollider(
            cid=cid,
            x=float(item["x"]),
            y=float(item["y"]),
            w=float(item["w"]),
            h=float(item["h"]),
            kind=str(item.get("type", "building")),
        )
        cid += 1
        box_colliders.append(col)
        grid.insert(col)

    for item in raw.get("landmarks", []) + raw.get("rocks", []):
        col = CircleCollider(
            cid=cid,
            x=float(item["x"]),
            y=float(item["y"]),
            r=float(item["r"]),
            kind=str(item.get("type", "rock")),
        )
        cid += 1
        circle_colliders.append(col)
        grid.insert(col)

    for item in raw.get("bonfires", []):
        col = CircleCollider(
            cid=cid,
            x=float(item["x"]),
            y=float(item["y"]),
            r=float(item.get("collideR", 22)),
            kind="bonfire",
        )
        cid += 1
        circle_colliders.append(col)
        grid.insert(col)

    for item in raw.get("trees", []):
        col = CircleCollider(
            cid=cid,
            x=float(item["x"]),
            y=float(item["y"]),
            r=min(float(item["r"]), 7.5),
            kind="tree",
        )
        cid += 1
        circle_colliders.append(col)
        grid.insert(col)

    zones = tuple(
        GiftZone(name=str(z["name"]), x=float(z["x"]), y=float(z["y"]), r=float(z["r"]))
        for z in gift.get("zones", [])
    )

    return GameMap(
        width=width,
        height=height,
        bounds=bounds,
        spawn_x=int(spawn["x"]),
        spawn_y=int(spawn["y"]),
        spawn_w=int(spawn["w"]),
        spawn_h=int(spawn["h"]),
        spawn_center_x=float(spawn["centerX"]),
        spawn_center_y=float(spawn["centerY"]),
        krampus_spawn=(float(ks["x"]), float(ks["y"])),
        lake=lake,
        snowdrifts=snowdrifts,
        bonfires=bonfires,
        boost_spots=boost_spots,
        portals=portals,
        shrines=shrines,
        gift_edge_margin=float(gift["edgeMargin"]),
        gift_min_spawn_dist=float(gift["minSpawnDist"]),
        gift_obstacle_margin=float(gift["obstacleMargin"]),
        gift_zones=zones,
        box_colliders=tuple(box_colliders),
        circle_colliders=tuple(circle_colliders),
        grid=grid,
    )


GAME_MAP = load_map()
