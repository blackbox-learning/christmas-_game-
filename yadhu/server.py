"""FastAPI application, WebSocket endpoint, and authoritative 20 Hz game loop."""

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


async def game_loop() -> None:
    last = time.perf_counter()
    while True:
        now = time.perf_counter()
        dt, last = now - last, now
        for code in list(rooms):
            room = rooms[code]
            room.step(now, dt)
            if not room.players:
                rooms.pop(code, None)
                continue
            base_state = room.build_base_state(now)
            for pid, ws in list(room.sockets.items()):
                try:
                    await ws.send_text(room.state_for_player(now, pid, base_state))
                except Exception:
                    pass
        await asyncio.sleep(max(0.0, CONFIG.tick - (time.perf_counter() - now)))


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(game_loop())
    yield
    task.cancel()


app = FastAPI(lifespan=lifespan)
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
        rooms[code] = Room(code, GAME_MAP, CONFIG)
    else:
        code = qp.get("room", "").strip().upper()[:8]
    room = rooms.get(code)
    if room is None:
        await refuse(ws, "Room not found. Check the code.")
        return

    pid = room.tokens.get(token) if token else None
    if pid in room.players:
        old = room.sockets.get(pid)
        room.sockets[pid] = ws
        if old is not None:
            try:
                await old.close()
            except Exception:
                pass
        room.players[pid]["online"] = True
        room.players[pid]["dx"] = room.players[pid]["dy"] = 0.0
    else:
        if sum(1 for p in room.players.values() if p["online"]) >= CONFIG.max_players:
            await refuse(ws, "That room is full.")
            return
        pid, room.next_id = room.next_id, room.next_id + 1
        name = name or f"P{pid}"
        x, y = GAME_MAP.spawn_point()
        room.players[pid] = {
            "x": x,
            "y": y,
            "dx": 0.0,
            "dy": 0.0,
            "name": name,
            "color": f"hsl({random.randint(0, 359)},80%,55%)",
            "online": True,
            "left_at": 0.0,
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
        })
    )
    try:
        while True:
            msg = json.loads(await ws.receive_text())
            if msg.get("start"):
                if pid == room.host_id() and room.game["phase"] in ("lobby", "game_over"):
                    room.start_game(time.perf_counter())
                continue
            dx, dy = float(msg.get("dx", 0)), float(msg.get("dy", 0))
            if not (math.isfinite(dx) and math.isfinite(dy)):
                continue
            length = math.hypot(dx, dy)
            if length > 1:
                dx, dy = dx / length, dy / length
            room.players[pid]["dx"], room.players[pid]["dy"] = dx, dy
    except Exception:
        pass
    finally:
        if room.sockets.get(pid) is ws:
            room.sockets.pop(pid, None)
            p = room.players.get(pid)
            if p:
                room.drop_held_gift(pid)
                p["online"] = False
                p["dx"] = p["dy"] = 0.0
                p["left_at"] = time.perf_counter()
