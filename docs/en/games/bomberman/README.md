# Bubble Arena (bomberman)

**English** · [简体中文](../../../games/bomberman/README.md) · [Game Index](../../README.md)

2–6 players, with AI bots supported. The host chooses the mode, map, skill toggle, and ring-closing timer. Desktop uses WASD or Arrow keys to move, Space to drop a bomb, and E to trigger a skill. Mobile supports a virtual joystick or direct map swipes on the left, with skill and bomb buttons on the right.

The [bomb placement exercise](../../../../static/js/learn/arcade.js) asks the player to pick an escape path first and detonates only after reaching the star marker. Clicking **Hint** finds an adjacent tile that can route around to the star from the current spot. Walking into a dead end leaves the bomb blocking the exit—tap **Retry** to try again. Live match fuses count down normally.

## Three Modes

| `mode` | Victory Condition |
| --- | --- |
| `classic` (Survival) | Last player standing wins. If all remaining players are eliminated simultaneously, the match is a draw. |
| `relay` (Team Rescue) | 4 or 6 players split into two teams. Being hit traps a player in a bubble for 5 seconds: teammates rescue on contact, while opponents eliminate trapped players on contact. The last team with active members wins. |
| `stars` (Star Rush) | Collecting a star awards 1 point, knocking out an opponent awards 2 points, and eliminated players respawn after 2.2 seconds. First to 8 points or the leader after 75 seconds wins (ties allowed). |

Survival and Team Rescue begin spiral ring contraction after `close` (45, 70, or 100 seconds). Star Rush does not shrink the arena. Each winner receives 10 room points.

`arena` supports `random`, `grove`, `ice`, `dune`, `port`, `night`, `petal`, `honey`, `koi`, and `orbit`. Random mode shuffles all nine maps and deals them without repeats until exhausted. Stone pillars stay fixed while crates randomize each round. Map thumbnails read `game.terrains`. When editing `ARENAS` in the [map table and referee](../../../../games/bomberman.py), also update `bmThemes` and `waterWall` in the [theme and renderer](../../../../static/js/g_bubble.js).

## Skills & Power-Ups

`skills` is enabled by default. Players pick a skill in the lobby via `Hub.sendAction("pick_skill",{value:"pitch"})`. Breaking crates, collecting power-ups, and picking up stars grant 1 XP each; knockouts and rescues grant 2 XP. Reaching 2 and 6 XP levels up the skill, cutting cooldown by 2 seconds per level (including active cooldowns immediately).

| Skill | Effect | Base Cooldown |
| --- | --- | --- |
| `guard` (Shield) | Blocks blast streams for 1s (+0.25s per level). Cannot walk through bombs or block the shrinking ring. | 13s |
| `rush` (Sprint) | Boosts speed to 1.52× for 1.6s (+0.35s per level). | 8s |
| `remote` (Detonate) | Detonates your earliest placed bomb. Not consumed if you have no active bomb. | 11s |
| `pulse` (Overcharge) | Adds +2 tiles of blast range to your next bomb. Cooldown starts on placement. | 14s |
| `pitch` (Toss) | Press skill to aim at open ground ahead; press again to cancel. Throw distance scales 3 / 4 / 5 tiles by level; cooldown starts only after a successful throw. | 12s |

The first broken crate always drops a power-up; subsequent crates drop randomly. Power-ups become collectible once the water blast clears and increase bomb capacity, blast range, or speed. Power-ups remain active even when skills are disabled.

## Source & Edge Cases

- [BombermanGame](../../../../games/bomberman.py) simulates the 13×11 arena at 30 Hz. Start and rejoin read `game.snap`, followed by `bm_tick.state` frames. Clients send `Hub.sendRaw({type:"bm_input",round:g.round,dx:1,dy:0,bomb:true,skill:false})` with the active `game.round`. Releasing controls sends a zero vector; disconnects clear input, and dropped release packets time out movement after ~0.8 seconds.
- Each bomb occupies a full tile. `_box_blocked` enforces character collision at radius 0.28 tiles and is used by both stepped movement and corner assist in `_walk`. Only players standing inside the tile where a bomb was placed hold `pass_bombs`; once their center leaves the tile they lose pass-through rights, and players merely touching its edge can only step away. Frames report `[row, col]` in `blocked` when stopped by a bomb.
- `_landing` drives throw previews, bot targeting, and actual throws. Walls, crates, bombs, and players shorten throw distance. `target` is `[row, col]` or `null`; throws are disallowed when the adjacent tile is occupied. Landings take effect immediately while splashes are purely visual.
- `_fuses` pre-computes chain-detonation timing. `_step` resolves the entire chain before applying damage; crates destroyed in the same tick still block other blasts in that chain.
- The [UI and effects](../../../../static/js/g_bubble.js) pair with [layout styles](../../../../static/css/bubble.css) and [shared arcade input/replay](../../../../static/js/g_arcade.js). Post-match supports local replay of the last ~8 seconds and saving a match card; refreshing restarts recording from the rejoin point.

## Participation Rules

Moving, placing a bomb, or using a skill counts as participating. Standing idle in a safe zone waiting for the ring cannot award a win. Relay matches still decide the winning team normally, but only participating members receive room rewards. [Settlement](../../../../games/participation.py) never transfers an idle player's placement to opponents. Run `node qa/water_play.cjs relay` to test a match where one teammate never acts.

## Verification

Run from the project root. Browser tests drive local Chrome via Playwright Core; run `python3 run.py 15929` in another terminal first.

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_bubble_rounds.py'
python3 -m unittest discover -s tests -p 'test_water_modes.py'
python3 qa/bubble_trials.py classic,relay,stars 1
node qa/arcade_focus.cjs bomberman hints
node qa/water_play.cjs all
```

The [live play script](../../../../qa/water_play.cjs) also accepts individual scenarios (`classic`, `block`, `pitch`, `relay`, `stars`). `block` traps a player at an exit and verifies `rush` cannot pass through; `pitch` tests aiming, canceling, rejoining, throwing, and restarting across mobile and desktop.

[Back to Game Index](../../README.md)
