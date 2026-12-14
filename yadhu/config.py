"""Central configuration block for Gift Chase (Krampus Night) server."""

from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
MAP_DATA_PATH = STATIC_DIR / "map.json"


@dataclass(frozen=True)
class GameConfig:
    """Tunable gameplay, hazard, Krampus AI, event, and server parameters."""

    # Movement & simulation (tuned for 6000x4000 map: ~31-38s crossing)
    speed: float = 190.0            # base map units per second
    tick_hz: int = 20               # server updates per second
    player_radius: float = 10.0     # player collision radius
    spatial_cell_size: int = 200    # uniform spatial grid cell size
    collision_iterations: int = 3   # solver passes to prevent corner snagging

    # Sprint, snow-dash & stamina
    sprint_mult: float = 1.38
    stamina_max: float = 100.0
    stamina_drain: float = 34.0     # per second while sprinting
    stamina_regen: float = 20.0     # per second while not sprinting
    dash_speed_mult: float = 2.15
    dash_dur_s: float = 0.26
    dash_cooldown_s: float = 5.5
    dash_stamina_cost: float = 22.0

    # Snowballs
    snowball_speed: float = 520.0
    snowball_radius: float = 15.0
    snowball_ttl_s: float = 0.95
    snowball_cooldown_s: float = 2.6
    snowball_slow_mult: float = 0.52
    snowball_slow_dur_s: float = 1.6

    # Bonus presents (risk/reward side objectives)
    bonus_gift_count: int = 3
    bonus_gift_pts: int = 2
    bonus_gift_pick_r: float = 32.0
    bonus_gift_respawn_s: float = 24.0

    # Dynamic night events
    event_interval_s: float = 38.0
    event_dur_s: float = 14.0
    blood_moon_steal_pts: int = 2

    # Environmental hazards & pickups
    snowdrift_slow: float = 0.62    # speed multiplier inside deep snowdrifts
    ice_speed_mult: float = 1.12    # speed bonus on frozen lake
    ice_accel: float = 3.2          # slippery traction rate on lake
    bonfire_regen_mult: float = 2.2 # stamina regen multiplier near bonfire
    bonfire_krampus_slow: float = 0.65
    boost_mult: float = 1.32        # peppermint frost-dash speed multiplier
    boost_dur_s: float = 3.5
    boost_respawn_s: float = 22.0
    boost_pick_r: float = 32.0

    # Gift / Cursed Relic & steal rules
    pick_radius: float = 32.0       # distance to pick up dropped relic
    steal_radius: float = 28.0      # distance to steal from holder
    protect_s: float = 2.0          # seconds after grab before steal is allowed
    holder_slow: float = 0.9        # holder speed multiplier (10% slower)

    # Krampus stalker AI
    krampus_base_speed: float = 148.0
    krampus_max_speed: float = 188.0
    krampus_surge_speed: float = 218.0
    krampus_surge_interval_s: float = 18.0
    krampus_surge_dur_s: float = 3.5
    krampus_catch_r: float = 34.0
    krampus_stun_s: float = 1.8
    krampus_swipe_stun_s: float = 1.2
    krampus_pause_s: float = 2.2
    krampus_penalty_pts: int = 2
    krampus_radius: float = 14.0

    # Search zone, sleigh intro & holder pulse
    intro_s: float = 9.0
    sleigh_drop_t: float = 5.6
    zone_radii: tuple[int, ...] = (620, 420, 260, 140, 0)
    zone_step_s: float = 20.0
    gift_reveal_dist: float = 550.0
    holder_pulse_s: float = 12.0

    # Rounds, scoring & lifecycle
    rounds: int = 5
    round_s: int = 180
    countdown_s: int = 3
    result_s: int = 7
    win_points: int = 10
    hold_bonus_s: float = 10.0
    grace_s: float = 15.0
    heartbeat_timeout_s: float = 12.0
    max_msgs_per_sec: int = 60
    max_players: int = 15

    @property
    def tick(self) -> float:
        return 1.0 / self.tick_hz


CONFIG = GameConfig()
