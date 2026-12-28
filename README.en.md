# Starry Arcade 4.4.0

[简体中文](README.md) · [Language and scoring guide](docs/LANGUAGES.md) · [Game index](docs/README.md) · [Third-party components](THIRD_PARTY.md)

Play with friends from phones and computers. The lobby contains 42 online games and a local toolkit with dice, a coin, a wheel, teams and a timer. Open the book on a game card to try a short exercise before making a room.

<p align="center">
  <img src="docs/preview/desktop-en.jpg" width="78%" alt="Desktop lobby showing categories, search and room controls">
  <img src="docs/preview/phone-en.jpg" width="20%" alt="Mobile lobby showing a two-column game library">
</p>

## Start with Docker Compose

Run these commands in the directory containing `compose.yaml`. The first build downloads the base images and Python packages.

```sh
docker compose up --build -d
docker compose ps
```

Once the service is healthy, open the [English lobby](http://127.0.0.1:8084/?lang=en). Enter a nickname and choose a game. To test two seats, open a private browser window and paste the room code. To run a temporary test instance inside the image, use the command below.

```sh
docker compose run --rm --no-deps arcade python qa/public.py --self-test
```

`docker compose down` stops the service and ends the rooms. For details about updates and troubleshooting, see the [deployment guide in Chinese](docs/DEPLOY.md).

## Start with Python and Node.js

Use Python 3.11 or newer and Node.js 22 or newer. The browser code and the game workers are already built. You only need the Python dependencies to run the server. No external account, database or API key is required.

**macOS and Linux**

```sh
node --version
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python run.py 15929
```

**Windows PowerShell**

```powershell
node --version
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run.py 15929
```

Open [Starry Arcade in English](http://127.0.0.1:15929/?lang=en) or [the Chinese lobby](http://127.0.0.1:15929/?lang=zh). In a room, you can use the globe or **More** to switch language at any time. A room keeps the clue and question language chosen when it was created. Player names, chat, drawings and custom answers stay as entered.

## Connect a phone or another computer

Both `run.py` and the default Compose mapping are local to the host machine. For direct LAN play, use `python server.py` with the virtual environment active. It listens on all network interfaces, on port 8084 by default. Set `PORT` to choose another port.

For Compose, create a local `.env` alongside `compose.yaml`. Set `BIND_ADDRESS` to the host's LAN address, or use the following to listen on all interfaces. Apply changes with `docker compose up -d`.

```dotenv
BIND_ADDRESS=0.0.0.0
HOST_PORT=8084
```

On the phone, visit the computer’s LAN address with the chosen port. Open that same address before sharing invitations. A loopback link points each guest back to their own device.

The server speaks HTTP and WebSocket. With an existing reverse proxy, serve the site from the root, forward WebSocket upgrades under `/ws/` and route all assets, API calls and room connections to the same instance. Run one application process. A restart clears rooms, matches and scores held in memory.

## Verify or modify the project

From the project root with the Python environment active, run the following commands. The first starts and closes a temporary instance. It checks the site files, builds each room type and starts all 42 online entries once per language. The third test uses loopback port 18084.

```sh
python qa/public.py --self-test
python -m unittest discover -s tests
python tests/test_all_games.py
python notices.py --check
```

For optional developer checks, install Chrome and run `npm ci --ignore-scripts`. Run `npm test` for the rule and physics suite and `npm run test:racing` for steering and camera checks. For browser testing keep `python run.py 15929` running in another terminal.

```sh
npm run test:language
npm run test:browser
npm run test:walk
```

`npm run test:language` covers mixed-language seats, shared decks, reconnects, private chat drafts, accessible room labels and image exports. For a cold start and live language change in all 43 entries, use `UI_LANG=en STRICT_LANG=1 SWITCH_LANG=1 node qa/walk.cjs` in a POSIX shell. Touchscreen checks use browser emulation. See [the guide](docs/LANGUAGES.md) for more commands and scoring rules.

Game notes under [docs/games](docs/README.md) describe rules, messages, source files and tests in Chinese. To rebuild and compare generated workers and scripts, use `python qa/rebuild.py`. Update the component archive with `python notices.py` after editing included adapters. Retain the bundled author credits, notices and component licenses. The project has no single license covering all code and artwork.
