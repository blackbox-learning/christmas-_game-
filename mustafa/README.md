# STEAL THE PRESENTS 🎁🎅
Multiplayer Christmas arena game for the browser — up to 6 elves, Red vs Green, one patrolling Santa.

## Requirements
- **Node.js**: `>=18` (specified in `package.json` `engines.node`)
- **Production dependencies** (`package.json`):
  - `express` (`^4.19.2`) — HTTP server & static file serving
  - `socket.io` (`^4.7.5`) — real-time WebSocket multiplayer
- **Environment variables** (see `.env.example`, never commit `.env`):
  - `PORT` (default `3000`)
  - `CORS_ORIGINS` (optional comma-separated allowed origins)
  - `SANTA_DETECT_RADIUS` (optional, default `340`)

## Run locally
```bash
npm install
npm start          # http://localhost:3000
```
Open the page in two browsers (or two computers on the same network, using `http://<your-LAN-IP>:3000`), click **Create Room** in one, **Join Room** with the 4-letter code in the other, press **Ready**, then the host presses **Start Game**.

`npm test` runs a headless smoke test: two real Socket.IO clients against the real server (31 checks: rooms, teams, movement, collision, Santa line-of-sight, snowballs, presents, scoring, reconnect, results, rematch).

## Deploy (any host that supports WebSockets)
Render / Railway / Fly.io / a VPS: build `npm install`, start `npm start`. The server reads `PORT` (see `.env.example`). Everything — game client and WebSocket server — is one Node service, so players on different computers just open the deployed URL. Free tiers that sleep will drop live matches. Behind a reverse proxy, make sure WebSocket upgrade is enabled. `SANTA_DETECT_RADIUS` (default 340) is configurable.

## Controls
| Desktop | |
|---|---|
| WASD / arrows | move (diagonals normalised) |
| Mouse / left click (hold) | aim / throw snowball |
| Space · Shift · E · Q | jump · dash · grab/steal · emote |
| 1 · 2 · 3 | Speed Boost · Snowball Power · Shield |
| Enter · M · Esc | chat · enlarge minimap · pause menu |

Mobile: left joystick, tap the playfield to aim-and-throw, plus Throw / Dash / Jump / Grab / Emote buttons.

## How it works
- **Server (`server.js`)** — authoritative 30 Hz simulation, 15 Hz snapshots. Validates movement, collisions, snowball hits, pickups, delivery and scoring; clients only send input. Santa AI (patrol → idle → detect → chase → catch → return) uses real line-of-sight against solid obstacles, a detection radius, bush/invisibility hiding, and BFS path-finding around obstacles.
- **Client (`public/game.js`)** — canvas renderer, snapshot interpolation, HUD, synthesized audio.
- **Map (`map.js`)** — shared by server and client. Lake, bridges, houses, trees, fences (low — jump over them), bushes (hiding), 2 tunnel pairs, bases, present and power-up spawns.
- **Elf sprites** — sliced from your sheet by `tools_slice_sprites.py` → `public/assets/elf_atlas.png/.json`.

## Honest limitations
- **Sprite animation is limited by the source sheet.** The supplied image is a 316×632 promo preview with *one still per pose* (run, rest, walk, jump, die). Run/walk are made by alternating those stills plus procedural bob/lean; idle uses "rest" with a breathing squash; jump and death use their stills. It's your exact character but low-resolution and not a true multi-frame cycle. Drop in the full sprite-sheet PNG, replace `elf_atlas.*` and edit `elfFrame()` for a real cycle.
- Rendering is a 2D top-down / three-quarter canvas scene with depth sorting, not real 3D or true isometric.
- Music and sound effects are synthesized in the browser (music is a "Jingle Bells" melody); there are no recorded audio assets. Icons are emoji.
- No client-side prediction: your own movement is smoothed from server snapshots, so very high latency will feel laggy.
- Pause only opens a menu — the live match continues.
- The faint cone around Santa is cosmetic; detection is a radius plus line-of-sight.
- **Not verified:** real Chrome/Edge/Firefox, real touch devices, play over the internet between machines, or load/performance on low-end phones. I verified the server with two scripted socket clients, and the client by running its real code in a simulated DOM against the server (no JS errors, frames rendered and inspected).
