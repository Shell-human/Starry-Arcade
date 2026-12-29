# Tank Battle (tank)

**English** · [简体中文](../../../games/tank/README.md) · [Game Index](../../README.md)

2–6 players, with AI bots supported. Matches have a 3-minute limit and end immediately when a player reaches the goal. On timeout, highest score or kill count wins (ties allowed; 10 room points for a sole winner). The host selects `arena` (`random`, `grove`, `mesa`, `port`, or `frost`) and bot `level` (`club` or `pro`).

| `mode` | Victory Condition |
| --- | --- |
| `classic` | First to reach `target_kills` (lobby presets: 3, 7, or 12; default 7). |
| `control` | Holding the center ring (radius 85) uncontested earns 6 pts/sec; each kill awards 10 pts. Multiple tanks inside pause capture scoring. First to 60 points wins. |
| `core` | Pick up the energy core and deliver it to any lit receiver station for 20 points (station alternates next round). Dropped if the carrier is destroyed. Kills grant 4 points; first to 60 points wins. |

## Vehicles & Controls

- Each player selects a hull in the lobby: `scout` has the highest speed, `rover` has the fastest reload, and `anvil` pierces one wooden crate and ricochets twice. Ground pickups grant shield, triple-shot, and speed boost. Orange aim lines show bounce paths, with two side lines added for triple-shot.
- A red dashed line, warning ring, and **Watch ricochet** alert warn players to move away from their own muzzle line. `TankPath.preview` uses only public terrain and turret angle—assuming shells are not blocked by other vehicles, the shooter stays stationary, and no shield is active—computing each shell independently without predicting crates broken by earlier shots. Hits are strictly server-authoritative and previews never read opponent positions.
- **Desktop**: WASD or Arrow keys to drive, mouse to aim, Left Click or Space to fire continuously, and R to re-lock the turret to hull heading.
- **Mobile**: Left joystick moves, right joystick aims and fires, or tap a target directly to shoot. Top toggle switches between **Follow** (turret tracks hull) and **Manual** (independent aim); aiming enters Manual automatically and tapping the toggle restores Follow.
- Portrait phones can switch between horizontal and vertical map views. Narrow landscape places dual joysticks on either side of the arena with color-coded 6-seat scores at bottom-left (sole leader highlighted with a gold top edge).

## Source & Synchronization

1. `TankGame` in the [referee](../../../../games/tank.py) simulates a 20×14 tile arena (40 units/tile) at 30 Hz. `in_bush` grants stealth, briefly revealed after firing. `_visible` filters concealed enemy coordinates, angles, motion, and related events per recipient, including reconnect snapshots, delivered per player via `push_frame` in the [hub](../../../../core/hub.py).
2. `mount` in [controls and rendering](../../../../static/js/g_tank.js) maps input to the 800×560 world. Vertical mode rotates the canvas 90° clockwise, applying the inverse transform to steering, touch coordinates, and joysticks. `hull` and `angle` track body and turret headings. Example input: `Hub.sendRaw({type:"tk_input",round:Hub.getState().game.round,dx:1,dy:0,aim:1.57,fire:true,held:false})` drives right and fires one shot downward (`held` enables sustained fire). Rejoin and respawn clear stale inputs.
3. Initial state reads `game.snap`; subsequent ticks use `tk_tick.state`. `zone` and `core` exist only in their respective modes. [Aim preview](../../../../static/js/tank_path.js) must match server boundary wrapping, ricochet, and crate-piercing logic. [Styles](../../../../static/css/tank.css) handle garage selection, canvas, scoreboard, and controls.

## Participation Rules

A player counts as participating only after moving their tank or firing a shot. Rotating the camera, turning the turret, passive zone captures, or letting the clock expire cannot win alone. [Settlement](../../../../games/participation.py) compares match results first and then verifies leader participation; a 0-point draw with zero participants records no win.

## Verification

Run from the project root. Browser tests use Playwright Core with local Chrome; run `python3 run.py 15929` in another terminal.

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_tank_run.py'
python3 qa/tank_paths.py
python3 qa/tank_return.py
python3 qa/tank_trials.py classic,control,core grove,mesa,port,frost 1
node qa/tank_play.cjs sight,hud,bank,zone,core,team
```

[Trajectory parity](../../../../qa/tank_paths.py) covers all four maps and three hulls; [bot trials](../../../../qa/tank_trials.py) validate scoring. In the [browser suite](../../../../qa/tank_play.cjs), `hud` checks 6-seat scores and turret toggle across seven viewport sizes, `bank` verifies ricochet kills, `zone` verifies contested pauses, `core` checks bush rejoin, carry, and delivery, and `team` tests 6-player free-for-all, multitouch, and post-match replay.

[Back to Game Index](../../README.md)
