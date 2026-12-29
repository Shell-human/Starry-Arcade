# Third-Party Projects & Component Sources

**English** · [简体中文](../../THIRD_PARTY.md)

After starting the lobby, open [Open-Source Projects & Licenses](../../static/sources.html) from the footer to view each modification and the full license texts. You can also browse them directly in the repository using the table below.

Original code in this repository is licensed under the root [MIT License](../../LICENSE). The third-party open-source components and adapted portions listed below are **not** relicensed under MIT; they retain their original authors' copyright notices and licenses (including MIT, Apache-2.0, GPL-2.0, GPL-3.0, and AGPL-3.0).

| Where Used in the Lobby | Upstream Project | License Text | Source or Adapter Entry |
| --- | --- | --- | --- |
| Tabletop game rules and AI bots | [DeskPark](https://github.com/solitern/DeskPark) | [MIT](../../static/packs/desk/LICENSE.txt) | [TypeScript adapter](../../vendors/desk/bridge.ts) |
| Code Intercept | [decrypto-the-game](https://github.com/ZinkLu/decrypto-the-game) | [MIT](../../static/packs/partyplus/LICENSE.txt) | [Two-team rules](../../games/partyplus.py) |
| Bluff Quiz, Split Kart | [doot-games](https://github.com/virgilvox/doot-games) | [MIT](../../static/packs/partyplus/LICENSE.txt) | [Changes and build](../../vendors/partyplus/README.md) |
| Tabletop Racer | [webracing](https://github.com/markclausing/webracing) | [MIT](../../static/packs/sports/webracing/LICENSE) | [Race simulation](../../static/packs/sports/webracing/src/game/sim.js) |
| Arcade Tennis | [webtennis](https://github.com/markclausing/webtennis) | [MIT](../../static/packs/sports/webtennis/LICENSE) | [Shots and movement](../../static/packs/sports/webtennis/src/game/sim.js) |
| Pixel Soccer | [websoccer](https://github.com/markclausing/websoccer) | [MIT](../../static/packs/sports/websoccer/LICENSE) | [Passing and shooting](../../static/packs/sports/websoccer/src/game/sim.js) |
| Hex | [playhex](https://github.com/playhex/playhex) | [AGPL-3.0](../../static/packs/arena/hex-LICENSE.txt) | `vendors/hex` in [component sources](../../static/packs/arena/sources.zip) |
| Drone Front | [battledrones](https://github.com/simonw/battledrones) | [Apache-2.0](../../static/packs/arena/drones-LICENSE.txt) | `vendors/drones` in [component sources](../../static/packs/arena/sources.zip) |
| 3D Pool | [billiards](https://github.com/tailuge/billiards) | [GPL-3.0](../../static/packs/arena/pool-LICENSE.txt) | `vendors/pool` in [component sources](../../static/packs/arena/sources.zip) |
| Bubble Duel | [frozen-bubble-sdl3](https://github.com/dchau360/frozen-bubble-sdl3) | [GPL-2.0](../../static/packs/arena/ice-COPYING.txt) | [Match-clearing logic](../../games/ice_room.py) and `vendors/bubble` in component sources |
| 3D rendering and vector math | [Three.js](https://github.com/mrdoob/three.js) | [MIT](../../static/packs/arena/three-LICENSE.txt) | Respective dependency lockfiles for Split Kart and arena components |
| Invite QR codes | [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | [MIT](../../static/packs/qr/LICENSE.txt) | [Browser implementation](../../static/packs/qr/qrcode.js) |

## Finding Corresponding Versions

- [Tabletop notes](../../vendors/desk/README.md) record the engine commit and local changes, preserving the engine source code, adapter entry, and lockfiles required for rebuilding.
- [Party & kart notes](../../vendors/partyplus/README.md) record both upstream commits, Chinese word banks, and multiplayer changes.
- [Arena component sources](../../static/packs/arena/sources.zip) are served directly by the web app. Its bundled `README.txt` lists all four upstream commits, adapter scope, and build commands as part of the current release. After editing, update it per the [deployment & maintenance guide](DEPLOY.md) and verify consistency with `python notices.py --check`.
- Simulation and rendering code for the sports games lives directly in `static/packs/sports`. The server's [referee.mjs](../../vendors/sports/referee.mjs) shares simulation logic with the browser.

The Python server uses `aiohttp` at runtime. Deployment scripts use the official Python and Node.js base images. Development test tools and build tools are listed in `package.json` at the repository root and in each component directory; dev dependencies do not need to be shipped with a running instance.
