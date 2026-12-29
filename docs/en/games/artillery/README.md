# Wind Artillery (artillery)

**English** · [简体中文](../../../games/artillery/README.md) · [Game Index](../../README.md)

2–6 players, with AI bots supported. Each cannon starts with 100 HP and 70 movement stamina per turn. In solo mode, the last survivor wins. Team mode runs 2v2 or 3v3 with alternating starting positions and friendly fire/self-damage enabled. After 16 rounds, tie-breakers compare remaining team HP sum followed by total damage dealt to opponents. Players can tap their name in the lobby to switch teams, and the host can adjust bots.

## Battlefields & Aiming

| `mode` | Terrain & Environment |
| --- | --- |
| `classic` (Dusk Valley) | Gravity 260; wind re-rolls on every turn change. |
| `lunar` (Lunar Crater) | Gravity 150; zero wind. |
| `aurora` (Aurora Ridge) | Reversed high-altitude wind above the dashed line at 1.25× surface wind strength. |
| `tide` (Tidal Harbor) | Water rises by 17 units after every full round up to world `y=156`. Submerged tanks take 16 HP damage. |

The host configures `match` (`solo` or `team`), turn timer `seconds` (25s, 45s, or 0 unlimited), and bot difficulty `level` (`easy`, `club`, `pro`).

- **Desktop**: Drag directly on the battlefield to aim, A/D to move, W/S to adjust angle, 1–4 to switch ammo, hold Space to charge and release to fire, Esc to cancel.
- **Mobile**: Drag on canvas or use sliders, tap +/- for fine adjustments (hold to repeat), or tap Fire directly to shoot at the current power.
- `guide=full` shows impact point and blast radius, with diagonal stripes on HP bars indicating estimated damage (including terrain fall damage, excluding separate rising-tide damage); friendly-fire warnings take priority. `guide=short` shows only the initial arc with no damage forecast.
- **Ammo**: Standard shell (32 damage, unlimited); Triple scatter (3 uses, splits into −7°, 0°, +7° shells at 20 damage each); Nuke (1 use, 55 damage); Drill shell (2 uses, 30 damage, explodes after tunneling through 31 world units of terrain). Splash damage falls off with distance from the blast center.

## Source & Synchronization

1. [Room and scoring](../../../../games/artillery.py) manages turn order, timeouts, terrain craters, and rising water. Only the active player can call `Hub.sendAction("move",{round:g.round,turn:g.turn,dx:16})` or `Hub.sendAction("fire",{round:g.round,turn:g.turn,angle:48,power:60,ammo:"triple"})`, where `g` is `Hub.getState().game`. Server accepts angles 0–180° and power 10–100 (UI controls cover 5–175° and 15–100).
2. [Server ballistics](../../../../games/salvo.py) and [browser aim preview](../../../../static/js/art_path.js) simulate an 800×440 world at 50 Hz. Triple shots pre-compute all three arcs against the pre-shot terrain and then resolve impacts in arrival order. `forecast` clones only the ground column heights under each cannon to project sequential damage and falls.
3. [Interaction and replay](../../../../static/js/g_artillery.js) matches `round` and `shot_seq`. `game.flight` includes the `before` snapshot, trajectory, hits, and duration so projectile flight animates before results display. Clients keep only the last five shots for local replay and never persist private ammo counts; refreshing still replays the latest shot retained by the server.
4. [Scene compositor](../../../../static/js/art_scene.js) combines [procedural terrain](../../../../static/js/art_terrain.js), [HD cannons and badges](../../../../static/js/art_units.js), and WebP backdrops such as [Aurora](../../../../static/art/salvo/aurora.webp) and [Harbor](../../../../static/art/salvo/tide.webp). Ammo icons use [SVG](../../../../static/art/salvo/triple.svg). [Layout styles](../../../../static/css/artillery.css) handle portrait and landscape mobile views—preserve world-to-canvas coordinate scaling if changing resolution.

## Initial Aim & Participation

Cannons begin angled 45° forward at 44% power (30% on Lunar Crater); starting aim never tracks opponents, so players must compensate for elevation, wind, and trajectory manually. Switching ammo or timing out does not count as participation—moving or firing is required. If rising water eliminates everyone else, [settlement](../../../../games/participation.py) still checks whether survivors participated, and team wins only reward participating teammates.

## Verification

Run from the project root. Browser tests use Playwright Core with local Chrome; run `python3 run.py 15929` in another terminal first.

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_salvo.py'
python3 qa/salvo_paths.py 20
node qa/salvo_play.cjs aurora tide lunar classic timing
```

[Physics parity](../../../../qa/salvo_paths.py) verifies trajectories, direct hits, terrain collapse, and damage. The [live play script](../../../../qa/salvo_play.cjs) tests Aurora rejoin, Tide power charging, Lunar short-guide teams, Classic bot teams, and timeout cancellation—verifying that victory banners never appear before projectiles land.

[Back to Game Index](../../README.md)
