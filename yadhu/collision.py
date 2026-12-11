"""2D collision resolution and wall-sliding helpers."""

import math


def clamp_to_map(player: dict, width: float, height: float, radius: float) -> None:
    """Keep a player circle within the rectangular map bounds."""
    player["x"] = min(width - radius, max(radius, player["x"]))
    player["y"] = min(height - radius, max(radius, player["y"]))


def push_out(player: dict, obstacles, radius: float) -> None:
    """If the player overlaps an obstacle box, push them out for wall-sliding."""
    for ox, oy, w, h in obstacles:
        cx = min(max(player["x"], ox), ox + w)
        cy = min(max(player["y"], oy), oy + h)
        dx, dy = player["x"] - cx, player["y"] - cy
        d = math.hypot(dx, dy)
        if d >= radius:
            continue
        if d > 0:
            player["x"] += dx / d * (radius - d)
            player["y"] += dy / d * (radius - d)
        else:
            sides = [
                (player["x"] - ox, "l"),
                (ox + w - player["x"], "r"),
                (player["y"] - oy, "t"),
                (oy + h - player["y"], "b"),
            ]
            _, side = min(sides)
            if side == "l":
                player["x"] = ox - radius
            elif side == "r":
                player["x"] = ox + w + radius
            elif side == "t":
                player["y"] = oy - radius
            else:
                player["y"] = oy + h + radius


def resolve_player_bounds_and_obstacles(player: dict, game_map, radius: float) -> None:
    """Clamp player to map edges and slide out of overlapping obstacles."""
    clamp_to_map(player, game_map.width, game_map.height, radius)
    push_out(player, game_map.obstacles, radius)
