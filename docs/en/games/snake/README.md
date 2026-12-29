# Snake (snake)

**English** · [简体中文](../../../games/snake/README.md) · [Game Index](../../README.md)

2–8 players, with AI bots supported. The host selects `duration` (30, 60, 90, or 180 seconds), `pace` (80% or 100%), and `cpu` (0 or 1). Each player can choose from four skins in the lobby. Highest score at timeout wins (10 room points for a sole winner; ties allowed).

## Gameplay

Each unit of food grants 10 points up to a maximum snake length of 90 segments. Cutting off an opponent with your body awards 80 points. Head-on collisions eliminate both snakes with no mutual kill bonus. Eliminated players respawn after ~2.2 seconds at 16 segments with a 2.4-second shield, during which they bounce off boundary walls.

| `mode` | Objective |
| --- | --- |
| `classic` | Eat pellets and intercept rivals. Being eliminated retains 70% of your score (floored). |
| `comet` | Spawns a moving star core. The closest snake to touch it gains 100 points and 3 seconds of free boost; respawns after 4 seconds. Elimination still deducts 30% of score. |
| `bank` | Eating pellets also loads pearls (up to 10). Entering any moving shell station scores +10 per pearl; a full delivery awards +50 bonus points and 3 seconds of free boost. Elimination drops carried pearls while keeping banked score. |

## Controls & Camera

Desktop steers with mouse, Arrow keys, or WASD, holds Left Click, Space, or Shift to boost, and presses V to toggle follow vs. overview camera. Mobile supports a joystick plus boost button, or tapping/dragging directly on the arena to steer. Normal boost consumes length and requires eating food once down to 12 segments. Free boost still requires holding the boost button but consumes no length. The [delivery exercise](../../../../static/js/learn/arcade.js) starts with 9 pearls—collect the 10th and deliver to a station.

Portrait mobile defaults to follow camera; enabling reduced motion defaults to full overview. In follow view, edge beacons point to off-screen star cores or the nearest shell station while carrying pearls, and the minimap rectangle shows the current viewport. Steering converts screen input using live camera coordinates and sends immediately on pointer down so short taps are not lost between frames. Active joystick input overrides screen taps.

## Source & Synchronization

- The [referee](../../../../games/snake.py) runs a 1100×700 world at 30 Hz. Initial load and reconnect read `game.snap`, followed by per-frame `sn_tick.state` broadcasts from the [hub](../../../../core/hub.py). Every frame decodes independently: pellet coordinates, values, and colors pack into integers, and snake bodies encode head coordinates plus segment deltas. `unpack` in the [canvas and controller](../../../../static/js/g_snake.js) restores state; eliminated snakes have empty `segs`, so always check `alive` before drawing.
- Example input: `Hub.sendRaw({type:"sn_input",round:Hub.getState().game.round,angle:1.57,boost:true})` boosts downward (angles in radians). Releasing boost can send only `boost:false` to preserve heading. The server ignores stale rounds; boost flags expire after 19 ticks and clear immediately on disconnect.
- [Layout styles](../../../../static/css/snake.css) manage portrait/landscape touch controls, while [shared arcade utilities](../../../../static/js/g_arcade.js) provide the joystick, particles, and post-match replay.

## Steer After Every Respawn

Snakes glide forward automatically upon spawning. Food pickups, star cores, pearl deliveries, and kills only score after your first intentional turn. Holding boost alone, shield wall-bounces, and server heading corrections do not count. Unsteered snakes still collide normally. After respawning you must steer again, while points earned in prior lives follow normal death rules. [Room settlement](../../../../games/participation.py) tracks match-level participation separately from each life's `steered` flag.

## Verification

Run from the project root. Browser tests use Playwright Core with local Chrome; run `python3 run.py 15929` in another terminal.

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_snake_run.py'
python3 qa/snake_trials.py classic,comet,bank 1 30
node qa/learn.cjs snake
node qa/snake_play.cjs beacon,tap,compact
node qa/snake_play.cjs full
```

[Bot trials](../../../../qa/snake_trials.py) test all three modes. In the [browser test](../../../../qa/snake_play.cjs), `beacon` verifies off-screen star-core indicators, `tap` tests two short taps per direction and refreshing mid-boost, `compact` checks 8-seat scoreboards on four narrow viewports, and `full` covers multitouch, keyboard/mouse, orientation changes, wall respawns, 8-player comet matches, 2-player pearl deliveries, replays, and exported scorecards.

[Back to Game Index](../../README.md)
