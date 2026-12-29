# Deployment, Updates & Troubleshooting

**English** · [简体中文](../DEPLOY.md)

[Back to Quick Start](../../README.md) · [Game Index](README.md) · [Third-Party Licenses](THIRD_PARTY.md)

## Choosing a Startup Method

| Scenario | Startup Command | URL |
| --- | --- | --- |
| Local testing | `python run.py` | [127.0.0.1:15929](http://127.0.0.1:15929/) |
| Container | `docker compose up --build -d` | Default [127.0.0.1:8084](http://127.0.0.1:8084/) |
| Direct multiplayer server | `python server.py` | All interfaces, default port 8084 (override with `PORT`) |

Running directly from source requires Python 3.11+, Node.js 22+, and `pip install -r requirements.txt` (a dedicated virtual environment is recommended). Once started, the server needs no remote database, user accounts, font downloads, or external model API calls. Rooms are held in memory, while browsers store preferences—volume, favorites, and recent seats—locally. Virtual chips inside rooms are for scoring only.

### Post-Start Verification

1. Open `/health` to verify `ok` and `version`, then open `/api/v2/catalog` to inspect the game catalog.
2. Open two isolated browser sessions. Have the first player create a room and the second join via room code. Enter Gomoku, play one move each, then refresh both tabs and verify each player returns to their seat.
3. Switch to 3D Pool in the same room, start a match, and take a shot. This step also verifies Node worker subprocesses.
4. Rotate a phone between portrait and landscape. Browsers generally require an initial user gesture before playing sound effects.

You can run an automated multiplayer check in an isolated temporary instance. Locally, run `python qa/public.py --self-test`. Docker users can run the following command without installing Python or npm on the host:

```sh
docker compose run --rm --no-deps arcade python qa/public.py --self-test
```

This starts a temporary instance on a random loopback port inside the same image, creates both Chinese and English rooms, fills seats, switches games, starts matches, and tears the instance down when finished. To inspect pages and static files on a running service without creating any rooms:

```sh
docker compose exec -T -e HOST=http://127.0.0.1:8084 arcade python qa/public.py --static-only
```

### Behind a Domain or Existing Reverse Proxy

The app is served at the site root (`/`), and the browser automatically matches the WebSocket scheme to the page protocol. All static requests, API calls, and WebSocket connections must route to the same instance. If the container and proxy run on the same host, keep the default loopback binding. Place the following Nginx snippet inside your `server` block, adjusting the port as needed:

```nginx
location / {
    proxy_pass http://127.0.0.1:8084;
    proxy_set_header Host $host;
    proxy_http_version 1.1;
    proxy_read_timeout 90s;
}

location /ws/ {
    proxy_pass http://127.0.0.1:8084;
    proxy_set_header Host $host;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 90s;
}
```

Public deployments should terminate HTTPS at the front-end proxy. Do not cache room APIs or WebSocket endpoints. Invite links contain only room metadata, while seat tokens remain in the browser. Strip room codes, seat tokens, and real nicknames before sharing public bug reports or screenshots.

### Updating

1. Extract the new release into a separate directory, or check out the new version in a clean Git working tree while preserving your port configuration.
2. Run `docker compose build` and the temporary-instance self-test beforehand. For source installs, install dependencies in a fresh virtual environment and test first.
3. Wait for active players to finish their round before running `docker compose up -d` or restarting the Python server. Matches do not persist across restarts.
4. Recheck `/health`, two-player room join, and Node referees. To roll back, launch the previous code alongside its matching image—the frontend and server must come from the same release.

## Troubleshooting

| Symptom | Check First |
| --- | --- |
| Phone scans QR code but page fails to open | If your computer opened `127.0.0.1` or `localhost`, that address points back to the phone itself. Bind the server to a reachable network interface and generate the invite from your LAN address. |
| Lobby loads, but rooms keep reconnecting | Confirm the proxy preserves HTTP `Upgrade` headers on `/ws/` and that no load balancer splits one room across multiple processes. |
| Gomoku works, but 3D Pool or Split Kart fails to start | Run `node --version` as the same user running the service; verify `node` is in `PATH`, worker bundles are present, and spawning subprocesses is permitted. |
| Connection works, but there is no audio | Tap or click inside the game once, then check lobby volume, the mute toggle, browser tab audio, and device output. Some devices pause audio when backgrounded. |
| Verification reports mismatched file hashes | Ensure deployment and checks use the exact same release, check static caches, and check Windows auto-CRLF conversion (`.gitattributes` in the repo enforces LF). |
| Previous rooms disappear after a restart | Rooms live only in process memory; create a fresh room after restarting. |

## Modifying & Rebuilding

Routine edits usually touch only business logic under `games`, `core`, or `static/js`. All runtime bundles are already included—no build step is required to start the server. Root npm dependencies are used solely for QA checks.

- When modifying [tabletop rules](../../vendors/desk/README.md) or [Split Kart](../../vendors/partyplus/README.md), run `npm ci --ignore-scripts` and `npm run build` inside the corresponding `vendors` subdirectory.
- When modifying upstream code inside the [arena components archive](../../static/packs/arena/sources.zip), extract it to an empty directory outside the repository and run `npm ci --ignore-scripts` and `npm run build` there. Copy the built `vendors/drones.cjs`, `vendors/pool.cjs`, and `static/packs/arena/hex.js` back to the same paths in this repository. Then run `python notices.py --inputs <extracted-dir>` from the repository root to sync the updated sources into the downloadable component archive.
- When editing only this repository's arena adapter files, run `python notices.py` to sync the current code—the two `vendors/*-worker.ts` files at the repository root are the source of truth. Verify with `python notices.py --check`.
- Run `python qa/rebuild.py` from the repository root to install all three locked build dependency sets in a temporary directory and compare all 10 build outputs byte-for-byte. Add `--offline` on machines whose npm cache is already populated.
- Run `python -m unittest discover -s tests` and `python tests/test_all_games.py` (the latter briefly binds local port `18084`). See the [per-game guides](README.md) for browser cases, controls, and player counts.

### Desktop & Mobile Browser Regression

In one terminal, activate your virtual environment and run `python run.py`. In a second terminal in the same directory and virtual environment, run `npm ci --ignore-scripts`. Tests use your locally installed Chrome by default, with touch input and mobile viewports emulated by the browser:

```sh
npm test
npm run test:browser
npm run test:walk
```

For cross-engine verification, install optional browsers with `npx --no-install playwright-core install firefox webkit`. On macOS or Linux, run `BROWSER=webkit node qa/walk.cjs`; in PowerShell, run `$env:BROWSER = "webkit"` followed by `node qa/walk.cjs`. A handful of specialized scripts that depend on multi-touch protocols only support Chromium. Test screenshots are saved to `qa-results`.
