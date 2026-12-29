# Drone Front (drones)

**English** · [简体中文](../../../games/drones/README.md) · [Game Index](../../README.md)

1–4 players (solo plays against AI). Matches with 3+ seats automatically use the 4-way `compass-rose` snowfield and fill vacant slots with bots. Two-seat maps include River Valley, Sand Sea, Ash Waste, Frost, and Proving Ground; `random` selects from those five, while `wild` generates a fresh symmetrical 108-tile map.

## Match Setup & Victory

- `mode=relay` (default) is capture-point control: each uncontested relay scores 1 pt/sec (paused while contested). Infantry capture fastest; harvesters cannot capture. First to 75 points or destroying all enemy HQs wins. `classic` is direct base assault with no relays or supply drops.
- `sight=open / fog` toggles full map visibility vs. fog of war (forest snipers stay concealed even in open mode). `tempo=rapid / standard` adjusts production speed without altering the match clock.
- `opener` offers `blitz`, `airwing`, and `industry`; bot `level` supports `easy`, `normal`, and `hard`; `limit` is 120, 300, or 600 seconds. On timeout, tie-breakers compare survival, relay score, actual HQ durability, and kills (still tied = draw). Winners earn +1 lobby point.

## Source & Protocol

[drones_room.py](../../../../games/drones_room.py) inherits from [Match](../../../../games/arena_base.py). Each match spawns an isolated [Node worker](../../../../vendors/drones.cjs) (capped at 12 concurrent matches per server). The [TypeScript entry](../../../../vendors/drones-worker.ts) bridges the Apache-2.0 rules engine; [full source and build steps](../../../../static/packs/arena/sources.zip) ship with the app. Simulations tick at 10 Hz (first frame sends only the map without advancing time); both `game.info.limit` and `tick` use 0.1-second units.

The [UI layer](../../../../static/js/g_drones.js) builds menus from `game.field` and listens for `battle` packets matching `rid`. [Scene renderer](../../../../static/js/drone_map.js) caches terrain/unit sprites shared across live play, replays, and scorecards; [drones.css](../../../../static/css/drones.css) adapts to viewport dimensions. Starting a match clears local replay history, and reconnecting resumes only your seat's latest vision.

- All commands include `rid`. `order / cancel` take `key` from `field.units / bases` (buildings include `x,y` for placement). `cmd / stop` take `group=all / land / air / pick` (custom selections also pass `ids`); `cmd` takes coordinates and optional enemy `target`. `rally` sets rally points; `support` takes `key` (`emp / barrage / droppod / hammer`) plus coordinates. All resources, cooldowns, and vision checks are server-validated.
- Each seat has a private `views[i]` pushed via `Room.push_frame(only=pid)`, and reconnects only receive that seat's view. `side[i]` packs HQ %, relay score, kills, ore, captures, supplies, units built, losses, total ore mined, and HQ HP. Under fog of war, only enemy HQs and scores are public before match end. `vis` encodes 2 bits per tile (LSB first): `0` unexplored, `1` explored, `2` visible.
- Each row in `ents` packs entity ID, seat, type, world `x/y`, HP %, building footprint, angle, air flag, stun flag, and optional rank. Fog matches filter hidden units, structures, effects, and depleted nodes before sending; HQs, relays, drop warnings, and supply crates remain public. Never replace per-seat delivery with room-wide broadcasts.
- Solo play supports manual pause and auto-pauses on disconnect (manual resume on rejoin). Matches end if all players stay offline over 90 seconds. Leaving, switching games, or restarting must always terminate the previous worker.

## Participation Rules

The [battlefield referee](../../../../vendors/drones-worker.ts) records active participation after validating real commands: attacking, attack-moving, producing units, constructing buildings, or calling support all qualify. Panning the camera, setting rally points, rejected commands, and automated base defense do not count. If the leading side never issued a valid command, the referee returns `reason: "idle"` and [drones_room.py](../../../../games/drones_room.py) keeps match stats without awarding a win.

## Controls & Verification

Tap/click map to move or focus-fire, drag to pan, pinch or scroll to zoom, and tap relay letters, player names, or the minimap to jump camera. Box-select squads or tap queues to refund. Keyboard shortcuts: `1 / 2 / 3` select All / Land / Air, Shift-drag adds to selection, `H` centers HQ, `F` fits full map, `R` sets rally, `X` stops, `V` recalls. Solo pauses/resumes with Space (even after clicking unit tabs; when a button has Tab focus, Space activates that button). Landscape phones provide quick-command buttons along the bottom map edge and a `?` toggle beside the map name.

Tapping the minimap jumps the viewport. Long-pressing (~315 ms) on the main map opens a magnifier—drag the crosshair to preview focus-fire, move, select, or placement, release to confirm, or drag off-map to cancel (immediate dragging still pans). The magnifier reads only the seat's already-rendered canvas and uses `intent()` for preview hints while the server decides final validity.

**Squads** stores current selections into three slots (tap once to select, tap again to center; desktop uses Shift+4/5/6 to assign and 4/5/6 to recall). `dr-squads-v1` in `sessionStorage` stores only match ID, seat, and unit IDs, pruning destroyed or foreign units on every update and never carrying squads or interrupted orders across matches.

Run from the project root. Live scripts require `python3 run.py 15929`, Chrome, and `playwright-core`.

```sh
python3 -m unittest discover -s tests -p 'test_frontline.py'
node qa/arcade_focus.cjs drones
node qa/precision_play.cjs drones
node qa/drone_trials.cjs
node qa/drone_play.cjs clock reach rush solo ffa night assault
```

[Control regression](../../../../qa/precision_play.cjs) verifies parity between touch and keyboard across four viewports, cancel gestures, offline rejoin, refresh, and rematches. [Live play script](../../../../qa/drone_play.cjs) accepts subsets such as `clock reach solo rush` (outputs to `qa-results` or custom `OUT`). Also spot-check all four corners in open-map mode, supply timers, paused clocks, collapsed minimap, mobile rotation, and both players' final scores (human timeout runs ~120s; do not shorten production timers).

[Back to Game Index](../../README.md)
