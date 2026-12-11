"""Uniform spatial grid and 2D circle/box collision resolution."""

import math
from dataclasses import dataclass


@dataclass(frozen=True)
class BoxCollider:
    """Axis-aligned rectangular obstacle (building, wall, fence)."""

    cid: int
    x: float
    y: float
    w: float
    h: float
    kind: str = "building"

    @property
    def min_x(self) -> float:
        return self.x

    @property
    def min_y(self) -> float:
        return self.y

    @property
    def max_x(self) -> float:
        return self.x + self.w

    @property
    def max_y(self) -> float:
        return self.y + self.h


@dataclass(frozen=True)
class CircleCollider:
    """Circular obstacle (tree trunk, rock, well)."""

    cid: int
    x: float
    y: float
    r: float
    kind: str = "tree"

    @property
    def min_x(self) -> float:
        return self.x - self.r

    @property
    def min_y(self) -> float:
        return self.y - self.r

    @property
    def max_x(self) -> float:
        return self.x + self.r

    @property
    def max_y(self) -> float:
        return self.y + self.r


Collider = BoxCollider | CircleCollider


class SpatialGrid:
    """Uniform 2D grid accelerating nearby obstacle lookups to O(1) average."""

    def __init__(self, width: float, height: float, cell_size: int = 200):
        self.cell_size = max(1, int(cell_size))
        self.cols = max(1, math.ceil(width / self.cell_size))
        self.rows = max(1, math.ceil(height / self.cell_size))
        self.cells: dict[tuple[int, int], list[Collider]] = {}

    def _cell_range(self, min_x: float, min_y: float, max_x: float, max_y: float):
        cs = self.cell_size
        cx0 = max(0, min(self.cols - 1, int(math.floor(min_x / cs))))
        cx1 = max(0, min(self.cols - 1, int(math.floor(max_x / cs))))
        cy0 = max(0, min(self.rows - 1, int(math.floor(min_y / cs))))
        cy1 = max(0, min(self.rows - 1, int(math.floor(max_y / cs))))
        return cx0, cx1, cy0, cy1

    def insert(self, collider: Collider) -> None:
        cx0, cx1, cy0, cy1 = self._cell_range(
            collider.min_x, collider.min_y, collider.max_x, collider.max_y
        )
        for cx in range(cx0, cx1 + 1):
            for cy in range(cy0, cy1 + 1):
                self.cells.setdefault((cx, cy), []).append(collider)

    def query_circle(self, x: float, y: float, r: float) -> list[Collider]:
        """Return deduplicated colliders whose cells overlap the circle's AABB."""
        cx0, cx1, cy0, cy1 = self._cell_range(x - r, y - r, x + r, y + r)
        seen: set[int] = set()
        result: list[Collider] = []
        for cx in range(cx0, cx1 + 1):
            for cy in range(cy0, cy1 + 1):
                bucket = self.cells.get((cx, cy))
                if not bucket:
                    continue
                for col in bucket:
                    if col.cid not in seen:
                        seen.add(col.cid)
                        result.append(col)
        return result


def clamp_to_bounds(player: dict, bounds: tuple[float, float, float, float], radius: float) -> None:
    """Keep player circle inside playable map bounds (min_x, min_y, max_x, max_y)."""
    min_x, min_y, max_x, max_y = bounds
    player["x"] = min(max_x - radius, max(min_x + radius, player["x"]))
    player["y"] = min(max_y - radius, max(min_y + radius, player["y"]))


def _push_out_box(px: float, py: float, radius: float, box: BoxCollider) -> tuple[float, float]:
    cx = min(max(px, box.x), box.x + box.w)
    cy = min(max(py, box.y), box.y + box.h)
    dx, dy = px - cx, py - cy
    d = math.hypot(dx, dy)
    if d >= radius:
        return px, py
    if d > 1e-6:
        push = radius - d
        return px + (dx / d) * push, py + (dy / d) * push
    sides = [
        (px - box.x, "l"),
        (box.x + box.w - px, "r"),
        (py - box.y, "t"),
        (box.y + box.h - py, "b"),
    ]
    _, side = min(sides)
    if side == "l":
        return box.x - radius, py
    if side == "r":
        return box.x + box.w + radius, py
    if side == "t":
        return px, box.y - radius
    return px, box.y + box.h + radius


def _push_out_circle(px: float, py: float, radius: float, circle: CircleCollider) -> tuple[float, float]:
    min_dist = radius + circle.r
    dx = px - circle.x
    dy = py - circle.y
    d = math.hypot(dx, dy)
    if d >= min_dist:
        return px, py
    if d > 1e-6:
        push = min_dist - d
        return px + (dx / d) * push, py + (dy / d) * push
    return circle.x + min_dist, py


def push_out_nearby(player: dict, colliders: list[Collider], radius: float) -> None:
    """Resolve overlaps against a list of box and circle colliders."""
    px, py = player["x"], player["y"]
    for col in colliders:
        if isinstance(col, BoxCollider):
            px, py = _push_out_box(px, py, radius, col)
        else:
            px, py = _push_out_circle(px, py, radius, col)
    player["x"], player["y"] = px, py


def is_spot_clear(x: float, y: float, margin: float, game_map) -> bool:
    """Return True if a circle (x, y, margin) does not overlap any collider."""
    for col in game_map.grid.query_circle(x, y, margin):
        if isinstance(col, BoxCollider):
            if (
                col.x - margin <= x <= col.x + col.w + margin
                and col.y - margin <= y <= col.y + col.h + margin
            ):
                return False
        else:
            if math.hypot(x - col.x, y - col.y) < col.r + margin:
                return False
    return True


def resolve_player_bounds_and_obstacles(
    player: dict, game_map, radius: float, iterations: int = 3
) -> None:
    """Iteratively resolve obstacle overlaps via spatial grid and clamp to bounds."""
    for _ in range(iterations):
        clamp_to_bounds(player, game_map.bounds, radius)
        nearby = game_map.grid.query_circle(player["x"], player["y"], radius + 2.0)
        if not nearby:
            break
        push_out_nearby(player, nearby, radius)
    clamp_to_bounds(player, game_map.bounds, radius)
