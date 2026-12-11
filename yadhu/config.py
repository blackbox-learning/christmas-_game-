"""Central configuration block for Gift Chase server."""

from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
MAP_DATA_PATH = STATIC_DIR / "map.json"


@dataclass(frozen=True)
class GameConfig:
    """Tunable gameplay and server timing parameters."""

    # Movement & simulation (tuned for 6000x4000 map: ~31-38s crossing)
    speed: float = 190.0          # map units per second
    tick_hz: int = 20             # server updates per second
    player_radius: float = 10.0   # player collision radius
    spatial_cell_size: int = 200  # uniform spatial grid cell size
    collision_iterations: int = 3 # solver passes to prevent corner snagging

    # Gift & steal rules
    pick_radius: float = 30.0     # distance to pick up a dropped gift
    steal_radius: float = 28.0    # distance to steal from holder
    protect_s: float = 2.0        # seconds after grab before steal is allowed
    holder_slow: float = 0.9      # holder speed multiplier (10% slower)

    # Search zone, sleigh intro & holder pulse
    intro_s: float = 9.0          # Santa sleigh flyover duration before countdown
    sleigh_drop_t: float = 5.6    # seconds into intro when Santa drops the gift light
    zone_radii: tuple[int, ...] = (850, 560, 340, 180, 0)
    zone_step_s: float = 25.0     # seconds per search-zone shrink step
    gift_reveal_dist: float = 420.0  # distance at which unheld gift is revealed to player
    holder_pulse_s: float = 12.0  # seconds between periodic holder pulse pings

    # Rounds, scoring & lifecycle
    rounds: int = 5
    round_s: int = 180            # 3 minutes per round on the bigger map
    countdown_s: int = 3
    result_s: int = 7
    win_points: int = 10
    hold_bonus_s: float = 10.0    # +1 point each multiple of this held
    grace_s: float = 15.0         # seconds a disconnected player slot is kept
    max_players: int = 15         # per room

    @property
    def tick(self) -> float:
        return 1.0 / self.tick_hz


CONFIG = GameConfig()
