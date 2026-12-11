import asyncio, json, math, random, time
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

MAP_W, MAP_H = 2000, 1200
SPEED = 220          # map units per second
TICK = 1 / 20        # 20 updates per second
RADIUS = 10          # player size for collisions

PICK_R = 30          # how close you must be to pick the gift up
STEAL_R = 28         # how close to the holder to steal it
PROTECT_S = 2.0      # seconds the holder can't be robbed after a grab
HOLDER_SLOW = 0.9    # holder moves 10% slower

ROUNDS = 5
ROUND_S = 120        # seconds per round
COUNTDOWN_S = 5
RESULT_S = 7
WIN_POINTS = 10
HOLD_BONUS_S = 10    # +1 point each time hold time this round reaches another multiple of this
GRACE_S = 15         # seconds a disconnected player can come back
MAX_PLAYERS = 15     # per room

OBSTACLES = [
    (400, 200, 160, 120), (800, 150, 120, 200), (1200, 300, 200, 140),
    (300, 700, 140, 160), (700, 600, 220, 120), (1100, 750, 160, 200),
    (1500, 200, 140, 140), (1600, 650, 180, 160), (900, 950, 200, 120),
    (500, 450, 100, 100),
]

def push_out(p):
    """If the player overlaps a house, move them back out (this gives wall-sliding)."""
    for ox, oy, w, h in OBSTACLES:
        cx = min(max(p["x"], ox), ox + w)
        cy = min(max(p["y"], oy), oy + h)
        dx, dy = p["x"] - cx, p["y"] - cy
        d = math.hypot(dx, dy)
        if d >= RADIUS:
            continue
        if d > 0:
            p["x"] += dx / d * (RADIUS - d)
            p["y"] += dy / d * (RADIUS - d)
        else:
            sides = [(p["x"] - ox, "l"), (ox + w - p["x"], "r"), (p["y"] - oy, "t"), (oy + h - p["y"], "b")]
            _, side = min(sides)
            if side == "l": p["x"] = ox - RADIUS
            elif side == "r": p["x"] = ox + w + RADIUS
            elif side == "t": p["y"] = oy - RADIUS
            else: p["y"] = oy + h + RADIUS

def spawn_point():
    return 100 + random.randint(0, 60), 100 + random.randint(0, 60)

def free_spot():
    """A random open spot far from the spawn and not inside or next to a house."""
    while True:
        x, y = random.uniform(60, MAP_W - 60), random.uniform(60, MAP_H - 60)
        if math.hypot(x - 130, y - 130) < 1200:
            continue
        if any(ox - 40 <= x <= ox + w + 40 and oy - 40 <= y <= oy + h + 40
               for ox, oy, w, h in OBSTACLES):
            continue
        return x, y

# ---------- one Room = one independent game ----------
class Room:
    def __init__(self, code):
        self.code = code
        self.players = {}      # id -> dict
        self.sockets = {}      # id -> websocket
        self.scores = {}       # id -> {"name", "pts", "hold"}
        self.tokens = {}       # browser token -> player id
        self.next_id = 1
        self.game = {"phase": "lobby", "round": 0, "until": 0.0, "msg": ""}
        self.gift = {"x": 0.0, "y": 0.0, "holder": 0, "protect_until": 0.0}
        self.respawn_gift()

    def host_id(self):
        online = [i for i, p in self.players.items() if p["online"]]
        return min(online) if online else 0

    def respawn_gift(self):
        self.gift["x"], self.gift["y"] = free_spot()
        self.gift["holder"] = 0
        self.gift["protect_until"] = 0.0

    def start_round(self, now):
        self.game["round"] += 1
        self.game["phase"] = "countdown"
        self.game["until"] = now + COUNTDOWN_S
        self.game["msg"] = ""
        for p in self.players.values():
            p["x"], p["y"] = spawn_point()
        for s in self.scores.values():
            s["hold"] = 0.0
        self.respawn_gift()

    def start_game(self, now):
        self.scores.clear()
        for i, p in self.players.items():
            self.scores[i] = {"name": p["name"], "pts": 0, "hold": 0.0}
        self.game["round"] = 0
        self.start_round(now)

    def end_round(self, now):
        winner = self.gift["holder"]
        if winner in self.scores:
            self.scores[winner]["pts"] += WIN_POINTS
            self.game["msg"] = f'{self.scores[winner]["name"]} wins round {self.game["round"]}!  (+{WIN_POINTS})'
        else:
            self.game["msg"] = f'Nobody held the gift at the end of round {self.game["round"]}.'
        self.game["phase"] = "round_end"
        self.game["until"] = now + RESULT_S

    def update_gift(self, now, dt):
        gift = self.gift
        holder = self.players.get(gift["holder"])
        if holder is None:                                   # gift is on the ground
            gift["holder"] = 0
            for i, p in self.players.items():
                if p["online"] and math.hypot(p["x"] - gift["x"], p["y"] - gift["y"]) < PICK_R:
                    gift["holder"] = i
                    gift["protect_until"] = now + PROTECT_S
                    break
        else:
            s = self.scores.get(gift["holder"])
            if s:
                before = int(s["hold"] // HOLD_BONUS_S)
                s["hold"] += dt
                if int(s["hold"] // HOLD_BONUS_S) > before:
                    s["pts"] += 1                            # shows up on the scoreboard right away
            if now >= gift["protect_until"]:                 # it can be stolen now
                for i, p in self.players.items():
                    if (i != gift["holder"] and p["online"]
                            and math.hypot(p["x"] - holder["x"], p["y"] - holder["y"]) < STEAL_R):
                        gift["holder"] = i
                        gift["protect_until"] = now + PROTECT_S
                        break

    def step(self, now, dt):
        game = self.game
        phase = game["phase"]

        for i in [i for i, p in self.players.items() if not p["online"] and now - p["left_at"] > GRACE_S]:
            self.players.pop(i, None)                        # didn't come back in time
            self.scores.pop(i, None)
            for t in [t for t, pid in self.tokens.items() if pid == i]:
                self.tokens.pop(t, None)

        if phase not in ("countdown", "round_end"):          # frozen during countdown and results
            for i, p in self.players.items():
                if not p["online"]:
                    continue
                speed = SPEED * (HOLDER_SLOW if self.gift["holder"] == i else 1)
                p["x"] += p["dx"] * speed * dt
                p["y"] += p["dy"] * speed * dt
                p["x"] = min(MAP_W - RADIUS, max(RADIUS, p["x"]))
                p["y"] = min(MAP_H - RADIUS, max(RADIUS, p["y"]))
                push_out(p)

        if phase == "countdown" and now >= game["until"]:
            game["phase"] = "playing"
            game["until"] = now + ROUND_S
        elif phase == "playing":
            self.update_gift(now, dt)
            if now >= game["until"]:
                self.end_round(now)
        elif phase == "round_end" and now >= game["until"]:
            if game["round"] >= ROUNDS:
                game["phase"] = "game_over"
            else:
                self.start_round(now)

    def state(self, now):
        g, game = self.gift, self.game
        return json.dumps({
            "p": [[i, round(p["x"]), round(p["y"]), p["name"], p["color"]]
                  for i, p in self.players.items() if p["online"]],
            "g": [round(g["x"]), round(g["y"]), g["holder"], 1 if now < g["protect_until"] else 0],
            "s": [game["phase"], game["round"], ROUNDS, max(0, math.ceil(game["until"] - now)), game["msg"],
                  sorted(([s["name"], s["pts"], i] for i, s in self.scores.items()), key=lambda r: -r[1])],
            "h": self.host_id(),
        })

rooms = {}   # code -> Room

def new_code():
    while True:
        code = "".join(random.choices("ABCDEFGHJKLMNPQRSTUVWXYZ", k=4))   # no I or O, they look like 1 and 0
        if code not in rooms:
            return code

async def game_loop():
    last = time.perf_counter()
    while True:
        now = time.perf_counter()
        dt, last = now - last, now
        for code in list(rooms):
            room = rooms[code]
            room.step(now, dt)
            if not room.players:                             # everyone left: close the room
                rooms.pop(code, None)
                continue
            state = room.state(now)
            for ws in list(room.sockets.values()):
                try:
                    await ws.send_text(state)
                except Exception:
                    pass
        await asyncio.sleep(max(0, TICK - (time.perf_counter() - now)))

@asynccontextmanager
async def lifespan(app):
    task = asyncio.create_task(game_loop())
    yield
    task.cancel()

app = FastAPI(lifespan=lifespan)
app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
async def index():
    return FileResponse("static/index.html")

async def refuse(ws, text):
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
        rooms[code] = Room(code)
    else:
        code = qp.get("room", "").strip().upper()[:8]
    room = rooms.get(code)
    if room is None:
        await refuse(ws, "Room not found. Check the code.")
        return

    pid = room.tokens.get(token) if token else None
    if pid in room.players:                                  # coming back: same player, same score
        old = room.sockets.get(pid)
        room.sockets[pid] = ws                               # set first, so the old socket's cleanup is skipped
        if old is not None:
            try:
                await old.close()
            except Exception:
                pass
        room.players[pid]["online"] = True
        room.players[pid]["dx"] = room.players[pid]["dy"] = 0.0
    else:
        if sum(1 for p in room.players.values() if p["online"]) >= MAX_PLAYERS:
            await refuse(ws, "That room is full.")
            return
        pid, room.next_id = room.next_id, room.next_id + 1
        name = name or f"P{pid}"
        x, y = spawn_point()
        room.players[pid] = {"x": x, "y": y, "dx": 0.0, "dy": 0.0, "name": name,
                             "color": f"hsl({random.randint(0, 359)},80%,55%)",
                             "online": True, "left_at": 0.0}
        room.scores[pid] = {"name": name, "pts": 0, "hold": 0.0}
        if token:
            room.tokens[token] = pid
        room.sockets[pid] = ws

    await ws.send_text(json.dumps({"you": pid, "room": room.code, "w": MAP_W, "h": MAP_H, "obstacles": OBSTACLES}))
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
        if room.sockets.get(pid) is ws:                      # skip if a newer connection took over
            room.sockets.pop(pid, None)
            p = room.players.get(pid)
            if p:
                if room.gift["holder"] == pid:               # drop the gift where they stood
                    room.gift["x"], room.gift["y"] = p["x"], p["y"]
                    room.gift["holder"] = 0
                    room.gift["protect_until"] = 0.0
                p["online"] = False
                p["dx"] = p["dy"] = 0.0
                p["left_at"] = time.perf_counter()