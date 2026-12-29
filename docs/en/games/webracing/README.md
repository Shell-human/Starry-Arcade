# Tabletop Racer (webracing)

**English** · [简体中文](../../../games/webracing/README.md) · [Game Index](../../README.md)

1–4 players race simultaneously with four cars on track. Unfilled starting slots are driven by bots; if a human disconnects mid-race, their car coasts to a stop rather than handing off to a bot. In the lobby, the host picks from six tracks, forward or reverse direction, and Easy / Standard / Pro bot difficulty. Rules lock once the race starts.

| Mode | Format | Driving Tips |
| --- | --- | --- |
| `classic` (Race) | 1, 3, or 5 laps. After the first car crosses the line, remaining cars have 4, 8, or 12 seconds to finish (ends early once all finish). | Draft closely behind lead cars and hit boost arrows. Lift off throttle entering corners and accelerate once pointed at the exit. |
| `survival` (Elimination) | Eliminates last place 22 seconds after start, then one car every 18 seconds. | Last-place warning turns red with 5 seconds left. Eliminated players can spectate. |
| `collect` (Star Hunt) | Collect the most stars within 60 seconds; ties break by track progress. | Closest car claims the star. Stars respawn after 8 seconds. |

## Controls & Spectating

The chase camera always faces ahead of the car. While driving forward, Left steers left and Right steers right; in reverse, the rear swings toward the steered direction. Throttle only accelerates—players must steer through every corner manually.

- **Desktop**: A/D or Left/Right to steer (tap for light adjustment, hold for full lock), W/Up/Space to accelerate, S/Down to brake (hold after stopping to reverse). Pressing both steering directions centers the wheel; holding throttle and brake together stops the car. Solo races pause with P.
- **Mobile**: Left thumb uses the horizontal steering bar (half-push for half-lock, full push for full lock); right thumb operates gas and brake pedals. Single-finger touch on the track also works (center goes straight, slide left/right to steer). Controls release automatically on orientation change, blur, or modal open.
- **C / Hints**: Toggles upcoming turn markers for the currently followed car without sending any steering inputs to the referee. Preference saves locally as `webracing.turnHints` (and cleans up legacy `tinycars.assist` on first entry).
- **R / Reset**: Stops the car centered on the current track segment aligned with track direction. Resetting does not advance track progress, pauses for 0.75s before re-launching, has a 3s cooldown, and invalidates fastest-lap credit for the current lap. If holding gas through a reset or fall, release and press again to launch.
- **Spectating**: Starts after elimination and follows the leader by default. Use Previous/Next or Left/Right to lock onto a specific car, or tap Leader / press R to resume auto-follow. Locked targets automatically switch back once eliminated. Camera, speed, engine audio, and turn hints follow the viewed car while keeping your own seat and placement unchanged.

## Participation & Match Records

- Humans qualify as active participants only after accumulating 6 simulation ticks (0.1s) of real steering while moving forward faster than 20 track units/sec along the nose direction. Steering in place, wall scraping, or holding throttle without steering do not qualify. `car.turnTicks` tracks valid ticks and `car.entered` marks qualification (bots qualify automatically). Eight seconds after launch, standings rank qualified racers first, then stars or track progress.
- After staying stationary for 2 seconds, `car.ghost` becomes true so other cars pass through instead of being blocked; collisions restore on re-launch. Stuck bots at low speed for 2 seconds trigger the same reset rules and cooldown.
- `game.result.scores` holds placements indexed by starting seat; `best` records each car's fastest clean lap in ticks. Lap timing starts on first crossing of the start line; resets, drops, and reverse loops cannot farm laps or reset timers. Classic mode checks `car.crossing` for finishes, while end-of-race finalization marks `finished` across remaining cars.
- `game.result.winner` is the 0-based winning seat index. If no human participates, `noContest=true` and `winner=-1` (no trophy or room points). If no car finishes Classic within 6 minutes of countdown start, `timeout=true` and `winner=-1`; once a car finishes, trailing cars retain their full finish window. Never award wins purely from initial grid order or `scores`.

## Maintenance Entry Points

`WebRacingGame` in [sports rooms](../../../../games/sports.py) validates `track`, `direction`, `laps`, `mode`, and `difficulty`, generating `game.round` and `game.params.seed`. The [local Node referee](../../../../vendors/sports/referee.mjs) and browser share [sim.js](../../../../static/packs/sports/sim.js). Qualification and standings live in [state.js](../../../../static/packs/sports/webracing/src/game/state.js), driving/collisions/laps/eliminations in [sim.js](../../../../static/packs/sports/webracing/src/game/sim.js), and track layouts in [tracks.js](../../../../static/packs/sports/webracing/src/game/tracks.js). [assist.js](../../../../static/packs/sports/webracing/src/assist.js) computes turn and wrong-way indicators only and never steers.

The [lobby adapter](../../../../static/js/g_sports.js) sends `sport_input`. With `game.params.manual=2`, bitmask values are Left `4`, Right `8`, Gas `16`, Brake `32`, and half-steer `64` (only paired with one steering direction); standalone value `3` triggers Reset, and legacy assist bits `1` and `2` are ignored. Each driver uses 6 bits, bits 24–27 mark seat slots, and bits 28–31 carry per-seat half-steer flags. Seat 4 uses the sign bit, so replays and sync must preserve unsigned 32-bit integers.

Each `sport_frame` advances two 60 Hz ticks. Input changes transmit immediately, repeat roughly every 200 ms, and release after 650 ms without updates. Reconnects recover via `sport_sync` checkpoints plus subsequent commands, rebuilding the track mesh locally from identical parameters. Check confirmed `outAt` for eliminations since client prediction can lead the server. Refresh open tabs after shipping simulation or protocol changes so loaded modules stay in sync.

| Render Layer | Files |
| --- | --- |
| Chase camera & projection | [renderer.js](../../../../static/packs/sports/webracing/src/render/renderer.js), [camera.js](../../../../static/packs/sports/webracing/src/render/camera.js) |
| Cars, primitives, gauges & minimap | [cars.js](../../../../static/packs/sports/webracing/src/render/cars.js), [paint.js](../../../../static/packs/sports/webracing/src/render/paint.js), [craft.js](../../../../static/packs/sports/webracing/src/render/craft.js) |
| Tabletop textures, shadows, markings & scenery | [table.js](../../../../static/packs/sports/webracing/src/render/table.js), [ground.js](../../../../static/packs/sports/webracing/src/render/ground.js), [markings.js](../../../../static/packs/sports/webracing/src/render/markings.js), [scenery.js](../../../../static/packs/sports/webracing/src/render/scenery.js) |
| Responsive layout & match cards | [sports.css](../../../../static/css/sports.css), [sports_review.js](../../../../static/js/sports_review.js) |

Originally created by Mark Clausing under the [MIT License](../../../../static/packs/sports/webracing/LICENSE).

## Bilingual Replays

[English terminology](../../../../static/js/i18n/sports.js) and [replays](../../../../static/js/sports_review.js) share race vocabulary. Players can toggle languages during matches or replays; verify driver nicknames, replay progress, and exported cards when testing.

## Verification

Run from the project root with the Python environment configured and ES-module-capable Node.js. These suites do not require a running server:

```sh
python3 -m unittest discover -s tests -p 'test_sports*.py'
node qa/racing_invariants.mjs
node qa/racing_trials.mjs 4
node qa/chase_camera.mjs
```

Browser tests use Playwright Core with local Chrome. Start `python3 run.py 15929` in another terminal, then run (set `OUT` to save screenshots; `BROWSER=webkit` or `BROWSER=firefox` works with `sport_math.cjs` when installed):

```sh
export HOST=http://127.0.0.1:15929
UI_LANG=en node qa/tiny_play.cjs reverse star drop
node qa/racing_manual.cjs steer throttle laps reverse
node qa/racing_manual.cjs idle coast
node qa/tiny_play.cjs solo reverse desk star drop pool
node qa/sports_controls.cjs webracing webtennis websoccer
node qa/sport_math.cjs
HOST=http://127.0.0.1:15929 node qa/chase_view.cjs
```

- [Manual driving checks](../../../../qa/racing_manual.cjs) verify steering, half-steer, key release, reversing, resets, throttle-only coasting, disconnect rejoin, 3-lap forward/reverse runs, and 4-human idle/throttle-only settlements using real keyboard or dual-touch controls ([qa/racing_driver.mjs](../../../../qa/racing_driver.mjs) is QA-only and never loaded by the app or referee).
- In [live play checks](../../../../qa/tiny_play.cjs), `solo` covers pause, orientation change, multitouch, and refresh rejoin, while `drop` tests 4-seat elimination banners and spectator switching. [Control checks](../../../../qa/sports_controls.cjs) verify input release, reconnects, and six viewports; [determinism checks](../../../../qa/sport_math.cjs) compare referee and browser state plus snapshot recovery every second.

[Back to Game Index](../../README.md)
