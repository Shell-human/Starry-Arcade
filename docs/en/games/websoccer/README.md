# Pixel Soccer (websoccer)

**English** · [简体中文](../../../games/websoccer/README.md) · [Game Index](../../README.md)

1–2 human players, one team each; solo play pairs with a CPU automatically. The host can choose Lime Park, Blue Night, or Sunset Bay. On-field matches let you configure each team's formation independently—supporting 4-3-3, 4-4-2, 3-5-2, 5-3-2, and Diamond—and toggle offside calls on or off.

| Mode | End Condition |
| --- | --- |
| `classic` Match | Two halves of 30, 60, or 120 seconds each. Tied matches can end in a draw or go to a penalty shootout. |
| `golden` Golden goal | First team to score wins. If nobody scores within 45, 60, or 90 seconds, the match goes to a penalty shootout. |
| `penalties` Shootout | Each team takes three kicks first, ending early as soon as the outcome is clinched. If tied, teams alternate one kick per round for up to eight rounds; if still level, the shootout ends in a draw. |

## Movement, Passing, Shooting & Penalties

- On desktop, move with WASD or arrow keys, tap Space for a short pass or hold to charge (slide tackle when off the ball), press K for a through ball or to switch players, and press V to toggle camera views. On mobile, use the virtual stick or press and hold on the pitch to move, and tap the right-hand action buttons. Attack right when starting on the left, or attack up when starting at the bottom—follow the on-pitch arrows; the camera adjusts automatically when switching ends at halftime.
- Watch the receiving teammate's jersey number and pass direction, and look for shooting cues near goal. The top-right minimap fades out whenever the ball, controlled player, target teammate number, or aim point moves near it. When the goalkeeper holds the ball, a countdown shows the time left before an automatic kick. Press P to pause in solo play.
- During penalties, either side can tap the goal to set horizontal position, or adjust by dragging, pushing the stick, or pressing A/D. The kicker uses Space for a low shot and K for a high shot, releasing once power enters the green zone. Overcharging widens shot spread, and high shots may sail over the crossbar. The goalkeeper uses Space to dive low and K to dive high, can react while the ball is in flight, and cannot dive again until back up. Mobile buttons switch automatically between kicking and keeping.
- Each kick has a 6-second timer; failing to shoot counts as a timeout. The aiming reticle and power bar render only on the kicker's screen. Watch the opponent's run-up and ball trajectory to time your save.

## Maintenance Entry Points

`WebSoccerGame` in [room validation](../../../../games/sports.py) controls `mode`, `halfSeconds`, `offside`, `difficulty`, `blue`, `red`, `stadium`, `limit`, and `tie`. The [local referee](../../../../vendors/sports/referee.mjs) shares the [simulation entry](../../../../static/packs/sports/sim.js) with the browser. See [sim.js](../../../../static/packs/sports/websoccer/src/game/sim.js) for the match loop, [kick.js](../../../../static/packs/sports/websoccer/src/game/kick.js) and [plan.js](../../../../static/packs/sports/websoccer/src/game/plan.js) for passing and shooting, and [offside.js](../../../../static/packs/sports/websoccer/src/game/offside.js) for officiating.

The [input layer](../../../../static/js/g_sports.js) sends `sport_input`, packing directions in the low four bits, primary action in `16`, and secondary action in `32`. Each `sport_frame` advances two 60 Hz simulation steps. Tap-to-aim maps coordinates via the [goal layout](../../../../static/packs/sports/websoccer/src/render/spot.js), estimates release timing with `AIM_STEP` and `HAND_STEP` from [penalty logic](../../../../static/packs/sports/websoccer/src/game/penalty.js), and fine-tunes after confirmation. Screen rotation, kicker swaps, and directional input all interrupt auto-positioning. `strikeWindow` shares power, flight time, and spread bounds; the optimal power window spans 18–32 simulation steps, and the preview omits random error direction.

`game.result.pk` holds the shootout score. In standalone shootout mode `scores` also records the shootout score; when an on-field match goes to penalties, `scores` retains the regular-play score. Read the outcome from `winner`; `-1` with `noContest` false indicates a draw.

See also [on-pitch cues & camera](../../../../static/packs/sports/websoccer/src/render/renderer.js), [pitch](../../../../static/packs/sports/websoccer/src/render/pitch.js), [players](../../../../static/packs/sports/websoccer/src/render/sprites.js), [layout styles](../../../../static/css/sports.css), [replay](../../../../static/js/sports_review.js), and the [upstream license](../../../../static/packs/sports/websoccer/LICENSE).

## Ball Control & Participation Check

The controlled player does not auto-chase the ball after releasing the stick. Teammates still make runs and the goalkeeper still clears. Inputs must be pressed again after switching ends, kickoffs, and before the next penalty round; held inputs are cleared on disconnect, and the CPU never takes over for a human player.

Directional inputs, passes/shots, slide tackles, and penalty dives are all recorded by the referee in `game.result.entered`. An idle team that leads solely from keeper clearances or opponent own goals cannot win. On-field scores are preserved, and match stats are skipped when `noContest` is true. Re-verify with the [simulation regression suite](../../../../qa/active_sports.mjs).

The [English glossary](../../../../static/js/i18n/sports.js) and [replay](../../../../static/js/sports_review.js) share match terminology. You can switch between Chinese and English during live play or replay; when re-testing, verify player nicknames, replay progress, and exported images.

## Verification

Run from the project root. Browser scripts require Playwright Core and local Chrome. Start `python3 run.py 15929` in another terminal.

```sh
node qa/active_sports.mjs
UI_LANG=en node qa/foot_play.cjs tap field
python3 -m unittest discover -s tests -p 'test_sports.py'
node qa/arcade_focus.cjs websoccer
node qa/soccer_rules.mjs
node qa/shootout.mjs 20
node qa/foot_play.cjs field solo extra tap spot
SPORT_INPUT_DELAY=110 node qa/foot_play.cjs tap
node qa/sports_controls.cjs websoccer
node qa/sport_math.cjs websoccer
```

In the [live-play script](../../../../qa/foot_play.cjs), `field` tests two-client passing/shooting, slide tackles, and halftime end swaps; `solo` tests pause and rejoin; `extra` tests golden goal into shootout; `tap` tests mobile and desktop tap-to-aim; and `spot` refreshes mid-kick. `SPORT_INPUT_DELAY` simulates millisecond packet delay only for `tap`. The [shootout test](../../../../qa/shootout.mjs) checks all 44 power levels for low and high shots, both lateral error boundaries, and early-clinch win conditions.

[Back to Game Index](../../README.md)
