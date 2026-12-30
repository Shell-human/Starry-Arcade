# 3D Pool (billiards)

**English** · [简体中文](../../../games/billiards/README.md) · [Game Index](../../README.md)

1–2 players. Starting a competitive match solo adds an AI opponent, and every competitive match randomly decides who breaks first; practice mode is solo-only and switches back to 3-Ball (First to 2) if another player joins the lobby. Bot `level` supports `easy`, `club`, and `pro`. Aiming `guide` offers `full`, `short`, and `off`. Shot `clock` supports 0, 30, or 60 seconds (two consecutive timeouts forfeit; matches cap at 120 shots and settle by score).

## Modes

- `short` (default): 3-Ball First to 2; balls pocketed on a foul score for the opponent.
- `eight`: First legal pot assigns solids or stripes. Clear your group and legally pocket the 8-ball to win; pocketing the 8-ball early or fouling while potting it loses immediately.
- `nine`: Must contact the lowest-numbered ball first; legally potting the 9-ball wins (9-ball spots back if pocketed on a foul).
- `snooker`: 6-Red Snooker alternating reds (1 pt each) and colors. After the last red and color, clear Yellow, Green, Brown, Blue, Pink, and Black in order; fouls award the opponent at least 4 points. Potting the final black, fouling, or timing out settles by points (ties re-spot the black for a playoff).
- `practice`: Free repetition across four drills (`rack`, `straight`, `line`, and `rail`) with one undo per shot. Click **Show line** and **Next line** to compare up to three geometric recommendations (practice-only; temporarily enables full guide until you adjust aim manually). Solid rings mark geometrically predicted pockets; shallow cuts that kiss a cushion first show dashed pocket rings. Actual outcomes still depend on power, friction, and spin.

Outside Snooker and Practice, non-potting shots must hit a cushion after first legal contact. `fouls=auto` automatically resets a scratched cue ball, while `place` also grants ball-in-hand placement after opponent fouls.

## Desktop & Mobile Controls

Tap or drag the table in overhead view to aim, or drag horizontally in Cue view. Swipe the fine-aim ruler or tap +/- buttons for precision, tap the cue-ball dial to apply top/bottom/side English (zooms while dragging; tap center to reset), drag the power slider, and press **Shoot**. For ball-in-hand, tap an open spot clear of balls and pockets and press **Place**.

Desktop shortcuts: Left/Right fine aim, Up/Down power, V toggle view, Space shoot, T cycle practice lines, W/S top/bottom spin, A/D side spin, X center cue ball. During placement, Arrow keys move in screen space, Space confirms, Esc cancels; hold Shift for fine control. After adjusting power or view by mouse, Left/Right immediately resumes aiming and Space shoots (when the power slider has Tab focus, Left/Right adjusts power). Portrait overhead rotates the table—verify both touch coordinate transforms and keyboard directions when editing UI. Canceled gestures or rotations must never keep partial spin or placement states.

## Source & Data Flow

`PoolGame` in [pool_room.py](../../../../games/pool_room.py) inherits from [Match](../../../../games/arena_base.py). [pool_plan.py](../../../../games/pool_plan.py) computes ball geometry, recommended lines, and bot shots. Every shot runs through the [local physics engine](../../../../vendors/pool.cjs) (capped at 4 concurrent physics shots per process)—keep the [source archive](../../../../static/packs/arena/sources.zip) and [license](../../../../static/packs/arena/pool-LICENSE.txt) synced when updating the engine. [UI and input](../../../../static/js/g_pool.js), [projection and animation](../../../../static/js/pool_table.js), and [styles](../../../../static/css/pool.css) are decoupled.

From `g = Hub.getState().game`, `turn` indexes `seats`, `allowed` lists legal first-contact ball IDs, and `balls` lists `[id, x, y]` (cue ball is `0`). Example shot: `Hub.sendAction("strike",{rid:g.rid,serial:g.serial,angle:0,power:0.75,sx:0,sy:0})` (angle in radians, power `0.01–1`, spin vector magnitude ≤ `0.45`). `pool_place` sends `x, y`; `pool_undo` reverts one practice shot. All actions carry `rid` and `serial`, which must be re-read after placing, switching turns, or undoing.

The server locks `moving` first, then writes start timestamp and sparse keyframes into `motion`. `PoolTable.expand()` reconstructs trajectories, `sample()` interpolates frames, and `resolve()` finalizes scores and turn ownership. Reconnects align playback via `motion.at` and `Hub.now()` without resending. The last five full shot replays stay in page memory (cleared on reload), while the server retains the last ten `log` entries.

## Break Aim & Timers

[Initial aim](../../../../games/pool_plan.py) points from the cue ball toward table center (Snooker breaks offset by 0.07 rad to clear colors). Competitive matches never auto-aim at target balls or pockets; practice mode lets you opt into suggested lines. Timeouts increment turn counts while actual shots track separately in `stats[seat].shots`. Two consecutive timeouts when the opponent has also taken zero shots ends the match unscored; if the opponent has taken a shot, they win normally.

## Verification

Run from the project root:

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_pool_arena.py'
node qa/pool_guide.cjs
```

Browser checks require Chrome, `playwright-core`, and the project Python environment (`python3 run.py 15929` in another terminal; set `OUT` for separate screenshot folders and `PYTHON` if using a virtualenv):

```sh
node qa/arcade_focus.cjs billiards
node qa/precision_play.cjs billiards
node qa/pool_play.cjs short eight nine snooker
node qa/pool_play.cjs entry line rail guest clock
```

[Control regression](../../../../qa/precision_play.cjs) compares mobile and desktop practice lines, target pockets, steering, ball placement, spin, disconnects, refreshes, and undos. [Full match script](../../../../qa/pool_play.cjs) plays via mouse, keyboard, and touch—verifying button locks mid-shot, seamless animation, post-foul ball-in-hand, end-of-match scores on both seats, and replays.

[Back to Game Index](../../README.md)
