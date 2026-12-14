# Gift Chase

A 3D multiplayer Christmas party game built with **FastAPI + WebSockets** and **Three.js** (vendored locally—zero internet CDN dependencies). Supports up to **15 players** in a snowy mountain village across three modes:

- **👹 Krampus Night** — Solo horror chase with Krampus AI, aurora search zones, night events, Snow Portals, and Extraction Shrine.
- **🎄 Elves vs Grinch** — 2-team Holiday Battle Karts with Candy-Cane Blasters, Turbo-Ram (`Space`), and 8 collectible gifts delivered to Red/Green Team Bases.
- **💣 Fruitcake Chaos** — Fast-paced hot-potato bomb mode with Frosty Bouncer and rapid slip snowballs.

---

## Play on Same Wi-Fi (No Internet Needed)

Playing over local Wi-Fi gives **`2–15 ms` ping** with zero cloud lag or stutter.

1. Make sure Python `3.11+` and dependencies are installed once:
   ```bash
   pip install -r requirements.txt
   ```
2. Start the server (single process, no `--reload`):
   - **Windows**: double-click `start.bat` (or run `start.bat` in PowerShell/CMD)
   - **macOS / Linux**: run `./start.sh`
3. Open `http://localhost:8000` on the host laptop.
4. Look at the **Same Wi-Fi QR code & link** on the home screen (from `/api/info`), or create a room and share the **Lobby Invite Link / QR code** (`http://<HOST-IP>:8000/?room=CODE`).
5. Other laptops on the same Wi-Fi (or a phone hotspot / home router) open that URL—no internet required.

### Windows Firewall Step (First Time on LAN)
If other laptops cannot reach `http://<HOST-IP>:8000`:
- Allow **Inbound TCP port `8000`** in **Windows Defender Firewall -> Advanced Settings -> Inbound Rules -> New Rule -> Port -> TCP `8000` -> Allow** (enable for Private/Public Wi-Fi as needed), **or** run once in an Administrator PowerShell:
  ```powershell
  New-NetFirewallRule -DisplayName "Gift Chase Port 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
  ```
- *(Note: some college/public Wi-Fi routers block device-to-device connections with "AP Isolation". A home router or phone Wi-Fi hotspot works immediately.)*

---

## Play Online (Single-Instance Hosting)

The client automatically chooses `ws://` or `wss://` based on `location.protocol`, and the container exposes `/healthz` and listens on `$PORT` (default `8000`). Rooms are stored in memory, so deploy as a **single instance** (`1` replica/worker).

### Render / Cloud Notes
- Root directory: `yadhu` (uses [Dockerfile](Dockerfile), `CMD` starts `uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}`).
- Health check path: `/healthz`.
- **Region**: pick **Singapore** (closest Render/cloud free-tier region to India; Mumbai is used where supported such as Fly.io `bom`).
- **Honest trade-offs of free online hosting**:
  - Free-tier instances sleep after ~15 minutes of inactivity, causing a **30–60 s cold start** on the first visit.
  - Internet latency + cloud CPU limits add noticeable jitter compared to local Wi-Fi (`2–15 ms` LAN vs `80–250+ ms` online).

---

## Credits & Offline Assets
- **Three.js r160** ([`static/vendor/three.module.js`](static/vendor/three.module.js)) — MIT License (vendored locally for offline play).
- **QR Code encoder** ([`static/vendor/qrcode.js`](static/vendor/qrcode.js)) — Custom offline ISO/IEC 18004 encoder.
- All 3D village models, Battle Karts, characters, Krampus/Frosty, shaders, and WebAudio sound effects are procedurally generated locally with zero external assets.
