"""Central configuration block for Gift Chase (multi-mode) server."""

from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
MAP_DATA_PATH = STATIC_DIR / "map.json"


@dataclass(frozen=True)
class GameConfig:
    """Tunable gameplay, mode, hazard, NPC AI, shrine, portal, and server parameters."""

    valid_modes: tuple[str, ...] = ("team", "chaos", "krampus")
    default_mode: str = "team"

    # Movement & simulation (tuned for 8000x5400 map: ~35s crossing)
    speed: float = 215.0            # base map units per second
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

    # Tactical snowballs
    snowball_speed: float = 540.0
    snowball_radius: float = 16.0
    snowball_ttl_s: float = 0.95
    snowball_cooldown_s: float = 2.4
    chaos_snowball_cd_s: float = 1.0
    snowball_slow_mult: float = 0.45
    snowball_slow_dur_s: float = 1.8
    snowball_holder_pts: int = 1
    snowball_npc_stun_s: float = 1.6
    slip_dur_s: float = 1.4

    # Fruitcake Chaos hot-potato bomb
    chaos_bomb_fuse_s: float = 14.0
    chaos_bomb_blast_r: float = 260.0
    chaos_hold_bonus_s: float = 4.0

    # Team Bumper Kart Arena (Elves vs Grinch — Double Map Beach-Buggy Style, No Timer!)
    team_target_pts: int = 25
    team_gift_count: int = 14
    team_carry_max: int = 3
    team_gift_pick_r: float = 48.0
    team_gift_deliver_pts: int = 3
    team_ko_pts: int = 2
    team_base_radius: float = 160.0
    team_kart_speed_mult: float = 1.95
    team_kart_carry_slow: float = 0.94
    team_blaster_cd_s: float = 0.26
    team_blaster_speed: float = 1150.0
    team_blaster_ttl_s: float = 1.00
    team_blaster_dmg: int = 25
    team_crate_count: int = 14
    team_crate_pick_r: float = 52.0
    team_crate_respawn_s: float = 10.0
    team_bomb_speed: float = 700.0
    team_bomb_ttl_s: float = 1.45
    team_bomb_cd_s: float = 0.50
    team_bomb_blast_r: float = 260.0
    team_bomb_dmg: int = 55
    team_shotgun_cd_s: float = 0.45
    team_shotgun_dmg: int = 22
    team_rocket_speed: float = 900.0
    team_rocket_ttl_s: float = 2.6
    team_rocket_cd_s: float = 0.60
    team_rocket_dmg: int = 50
    team_mine_ttl_s: float = 24.0
    team_mine_cd_s: float = 0.45
    team_mine_dmg: int = 48
    team_minigun_cd_s: float = 0.09
    team_minigun_dmg: int = 16
    team_freeze_cd_s: float = 0.60
    team_freeze_speed: float = 1100.0
    team_freeze_dmg: int = 35
    team_freeze_stun_s: float = 2.1
    team_shockwave_cd_s: float = 0.80
    team_shockwave_r: float = 380.0
    team_shockwave_dmg: int = 35
    team_shield_cd_s: float = 0.80
    team_shield_dur_s: float = 5.5
    team_magnet_r: float = 360.0
    team_bumper_radius: float = 28.0
    team_bumper_bounce: float = 360.0
    team_bumper_ram_bounce: float = 560.0
    team_bumper_damping: float = 5.2
    team_max_hp: int = 100
    team_respawn_s: float = 2.4
    team_ram_knockback: float = 180.0
    team_base_1: tuple[float, float] = (1120.0, 5400.0)
    team_base_2: tuple[float, float] = (13280.0, 5360.0)

    # Bonus presents (risk/reward side objectives)
    bonus_gift_count: int = 3
    bonus_gift_pts: int = 2
    bonus_gift_pick_r: float = 32.0
    bonus_gift_respawn_s: float = 20.0

    # Extraction Shrine & Fast-Travel Snow Portals
    shrine_activate_s: float = 18.0 # seconds into play when extraction shrine opens
    shrine_radius: float = 90.0
    shrine_capture_s: float = 3.0   # seconds holder must stay inside to extract & win
    extract_points: int = 12
    portal_radius: float = 42.0
    portal_cooldown_s: float = 12.0

    # Dynamic night events
    event_interval_s: float = 28.0
    event_dur_s: float = 14.0
    blood_moon_steal_pts: int = 2

    # Environmental hazards & pickups
    snowdrift_slow: float = 0.62
    ice_speed_mult: float = 1.12
    ice_accel: float = 3.2
    bonfire_regen_mult: float = 2.2
    bonfire_npc_slow: float = 0.65
    boost_mult: float = 1.32
    boost_dur_s: float = 3.5
    boost_respawn_s: float = 20.0
    boost_pick_r: float = 32.0

    # Gift & steal rules
    pick_radius: float = 32.0
    steal_radius: float = 28.0
    protect_s: float = 2.0
    holder_slow: float = 0.9

    # Krampus / Frosty NPC AI
    npc_base_speed: float = 165.0
    npc_max_speed: float = 208.0
    npc_surge_speed: float = 240.0
    npc_surge_interval_s: float = 16.0
    npc_surge_dur_s: float = 3.5
    npc_catch_r: float = 34.0
    npc_stun_s: float = 1.8
    npc_swipe_stun_s: float = 1.2
    npc_pause_s: float = 2.2
    npc_penalty_pts: int = 2
    npc_radius: float = 14.0

    # Search zone, sleigh intro & holder pulse
    intro_s: float = 10.0
    sleigh_drop_t: float = 5.2
    zone_radii: tuple[int, ...] = (1300, 850, 500, 260, 0)
    zone_step_s: float = 16.0
    gift_reveal_dist: float = 820.0
    holder_pulse_s: float = 10.0

    # Rounds, scoring & lifecycle
    rounds: int = 3
    round_s: int = 90
    countdown_s: int = 3
    result_s: int = 7
    win_points: int = 8
    hold_bonus_s: float = 10.0
    grace_s: float = 15.0
    heartbeat_timeout_s: float = 12.0
    max_msgs_per_sec: int = 60
    max_players: int = 15

    @property
    def tick(self) -> float:
        return 1.0 / self.tick_hz


CONFIG = GameConfig()
