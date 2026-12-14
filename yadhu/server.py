"""FastAPI application, WebSocket endpoint, heartbeat, and 20 Hz game loop."""

import asyncio
import json
import math
import random
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from config import CONFIG, STATIC_DIR
from map import GAME_MAP
from room import Room, new_code, rooms


async def _safe_send(ws: WebSocket, text: str) -> None:
    try:
        await asyncio.wait_for(ws.send_text(text), timeout=0.15)
    except Exception:
        pass


async def game_loop() -> None:
    last = time.perf_counter()
    while True:
        now = time.perf_counter()
        dt, last = now - last, now
        sends = []
        for code in list(rooms):
            room = rooms[code]

            # Heartbeat timeout sweep: drop unresponsive sockets quickly
            for pid, p in list(room.players.items()):
                if p["online"] and now - p.get("last_seen", now) > CONFIG.heartbeat_timeout_s:
                    ws = room.sockets.pop(pid, None)
                    room.drop_held_gift(pid)
                    p["online"] = False
                    p["dx"] = p["dy"] = 0.0
                    p["sprint"] = False
                    p["left_at"] = now
                    if ws is not None:
                        try:
                            await ws.close()
                        except Exception:
                            pass

            room.step(now, dt)
            if not room.players:
                rooms.pop(code, None)
                continue
            base_state = room.build_base_state(now)
            for pid, ws in list(room.sockets.items()):
                sends.append(_safe_send(ws, room.state_for_player(now, pid, base_state)))
        if sends:
            await asyncio.gather(*sends, return_exceptions=True)
        await asyncio.sleep(max(0.0, CONFIG.tick - (time.perf_counter() - now)))


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(game_loop())
    yield
    task.cancel()


app = FastAPI(lifespan=lifespan)


@app.middleware("http")
async def cache_headers(request, call_next):
    response = await call_next(request)
    path = request.url.path
    if path == "/" or (path.startswith("/static/") and not path.startswith("/static/vendor/")):
        response.headers["Cache-Control"] = "no-store, must-revalidate"
    return response


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/")
async def index():
    return FileResponse(str(STATIC_DIR / "index.html"))


@app.get("/healthz")
async def healthz():
    return {"ok": True}


async def refuse(ws: WebSocket, text: str) -> None:
    await ws.send_text(json.dumps({"error": text}))
    await ws.close()


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await ws.accept()
    qp = ws.query_params
    token = qp.get("token", "")[:64]
    name = qp.get("name", "")[:12]

    if qp.get("create"):
        code = new_code()
        mode = qp.get("mode", "krampus").strip().lower()
        rooms[code] = Room(code, GAME_MAP, CONFIG, mode=mode)
    else:
        code = qp.get("room", "").strip().upper()[:8]
    room = rooms.get(code)
    if room is None:
        await refuse(ws, "Room not found. Check the code.")
        return

    now = time.perf_counter()
    pid = room.tokens.get(token) if token else None
    if pid in room.players:
        old = room.sockets.get(pid)
        room.sockets[pid] = ws
        if old is not None:
            try:
                await old.close()
            except Exception:
                pass
        p = room.players[pid]
        p["online"] = True
        p["dx"] = p["dy"] = 0.0
        p["sprint"] = False
        p["last_seen"] = now
    else:
        if sum(1 for p in room.players.values() if p["online"]) >= CONFIG.max_players:
            await refuse(ws, "That room is full.")
            return
        pid, room.next_id = room.next_id, room.next_id + 1
        name = name or f"P{pid}"
        team = room.assign_team()
        x, y = room.spawn_for_team(team)
        mid_round = room.game["phase"] in ("intro", "countdown", "playing")
        color = (
            "hsl(352,82%,54%)" if team == 1
            else "hsl(142,72%,44%)" if team == 2
            else f"hsl({random.randint(0, 359)},80%,55%)"
        )
        room.players[pid] = {
            "x": x,
            "y": y,
            "vx": 0.0,
            "vy": 0.0,
            "dx": 0.0,
            "dy": 0.0,
            "sprint": False,
            "seq": 0,
            "stamina": CONFIG.stamina_max,
            "hp": CONFIG.team_max_hp,
            "carry": 0,
            "respawn_at": 0.0,
            "ram_cd": 0.0,
            "stun_until": 0.0,
            "boost_until": 0.0,
            "chilled_until": 0.0,
            "slip_until": 0.0,
            "dash_until": 0.0,
            "dash_cd": 0.0,
            "throw_cd": 0.0,
            "portal_cd": 0.0,
            "spectator": mid_round,
            "team": team,
            "name": name,
            "color": color,
            "online": True,
            "left_at": 0.0,
            "last_seen": now,
        }
        room.scores[pid] = {"name": name, "pts": 0, "hold": 0.0}
        if token:
            room.tokens[token] = pid
        room.sockets[pid] = ws

    await ws.send_text(
        json.dumps({
            "you": pid,
            "room": room.code,
            "w": GAME_MAP.width,
            "h": GAME_MAP.height,
            "mode": room.mode,
        })
    )

    msg_window_start = time.perf_counter()
    msg_count = 0
    explicit_leave = False
    try:
        while True:
            raw_text = await ws.receive_text()
            t_now = time.perf_counter()
            if pid in room.players:
                room.players[pid]["last_seen"] = t_now

            if t_now - msg_window_start >= 1.0:
                msg_window_start = t_now
                msg_count = 0
            msg_count += 1
            if msg_count > CONFIG.max_msgs_per_sec:
                continue

            msg = json.loads(raw_text)
            if not isinstance(msg, dict):
                continue

            if "ping" in msg:
                await ws.send_text(json.dumps({"pong": msg["ping"]}))
                continue

            if msg.get("leave"):
                explicit_leave = True
                break

            if msg.get("start"):
                if pid == room.host_id() and room.game["phase"] in ("lobby", "game_over"):
                    room.start_game(t_now)
                continue

            if msg.get("dash"):
                ddx, ddy = float(msg.get("dx", 0)), float(msg.get("dy", 0))
                if math.isfinite(ddx) and math.isfinite(ddy):
                    room.trigger_dash(pid, ddx, ddy, t_now)
                continue

            if msg.get("throw"):
                tx, ty = float(msg.get("tx", 0)), float(msg.get("ty", 0))
                if math.isfinite(tx) and math.isfinite(ty):
                    room.throw_snowball(pid, tx, ty, t_now)
                continue

            dx, dy = float(msg.get("dx", 0)), float(msg.get("dy", 0))
            if not (math.isfinite(dx) and math.isfinite(dy)):
                continue
            length = math.hypot(dx, dy)
            if length > 1.0:
                dx, dy = dx / length, dy / length
            seq = int(msg.get("seq", 0))
            sprint = bool(msg.get("sprint", False))
            p = room.players[pid]
            p["dx"], p["dy"] = dx, dy
            p["sprint"] = sprint
            if seq > p["seq"]:
                p["seq"] = seq
    except Exception:
        pass
    finally:
        if room.sockets.get(pid) is ws:
            room.sockets.pop(pid, None)
            p = room.players.get(pid)
            if p:
                room.drop_held_gift(pid)
                if explicit_leave:
                    room.players.pop(pid, None)
                    room.scores.pop(pid, None)
                    for t in [t for t, owner in room.tokens.items() if owner == pid]:
                        room.tokens.pop(t, None)
                else:
                    p["online"] = False
                    p["dx"] = p["dy"] = 0.0
                    p["sprint"] = False
                    p["left_at"] = time.perf_counter()
