# Bubble Duel (icepop)

**English** · [简体中文](../../../games/icepop/README.md) · [Game Index](../../README.md)

1–20 players, bots optional. Solo clear supports pausing—hiding the page or disconnecting also pauses, and rejoining lets you tap "Resume". Multiplayer games give each player a separate board generated from the same initial random seed. `attack` (Battle) lets opponents send pressure to one another, `race` (Clear race) races to clear the board first, and `rescue` (Star rescue) races to rescue three stars first. Multiplayer settles when a single survivor remains. On timeout, standings compare survival, rescued stars, score, and remaining bubbles in order; identical totals end in a draw. Solo timeout ends the challenge.

## Settings & Entry Points

`IceGame` in [room logic](../../../../games/ice_room.py) inherits from [Match](../../../../games/arena_base.py) and is imported by the [arena registry](../../../../games/arena.py). The first entry in each `choices` list is the default. `rows` accepts 5, 3, or 7; `colors` accepts 4, 3, or 5; `duration` is 150, 90, or 240 seconds. `formation` supports Grid `full`, Arch `arch`, Twin peaks `peaks`, and random. CPU `level` supports `easy`, `club`, and `pro`.

[Interaction & canvas](../../../../static/js/g_ice.js) handles gestures, animations, match recaps, and short replays. [Trajectory & preview](../../../../static/js/ice_path.js) runs in both the browser and Node. [Dedicated styles](../../../../static/css/ice.css) handle portrait, landscape, and desktop layouts. Server-side color-grouping and top-row connectivity algorithms retain upstream attribution; when updating, check the [GPL license](../../../../static/packs/arena/ice-COPYING.txt) and [bundled source](../../../../static/packs/arena/sources.zip).

## Desktop & Mobile Controls and Hints

Drag to aim. In Quick mode, releasing fires immediately; in Aim (precision) mode, press "Shoot" separately to fire. Tap the spare bubble or press C to swap, E to toggle a prism orb, Space or Enter to shoot, left/right arrow keys to nudge aim, hold Shift to cut step size to one-fifth, and press P to pause in solo play. After toggling Aim mode with the mouse, you can nudge directly with arrow keys and fire with Space. When a button is focused with Tab, Space or Enter still activates that button. A second finger touching the board, touch interruption, screen rotation, or releasing outside the board cancels the current aim and never carries a stale input into the next shot.

White rings indicate expected same-color pops; gold dashed outlines and downward arrows mark bubbles that will drop once detached. `project()` searches remaining connections from the top row using only the local seat's known data to estimate rescued stars, points, and ceiling-drop risk. Opponents may send pressure before your shot resolves, so actual results are authoritative in `me.fx`. Connecting three standard bubbles pops them; each popped or dropped bubble charges 1 energy, and at 12 energy you can load a color-changing prism orb that pops on two matching bubbles and does not recharge energy on that shot.

## Data & Rules

- Read `g = Hub.getState().game` and `a = g.me`. Swap via `Hub.sendAction("swap",{rid:g.rid,shots:a.shots,swaps:a.swaps})`. Fire via `Hub.sendAction("bubble",{rid:g.rid,shots:a.shots,swaps:a.swaps,angle:0.5,crystal:false})`. Angle is zero straight up, positive to the right, and clamped to ±1.17 radians. Both counters reject stale and duplicate actions.
- `grid` is a list of `[row, col, color]` entries, `offset` controls row staggering, and `stars` marks starred cells. `me.fx` carries `serial`, trajectory `line`, landing cell `target`, hit bubble color, popped/dropped list `pops`, flight duration `ms`, and more. `ready` is the server timestamp for the next allowed shot—180 ms after the current shot finishes flying; compare using `Hub.now()`. Other seats expose only `peers` summaries.
- Each direct pop awards 10 points, each drop awards 25 points, each extra combo step adds 15 points on that shot, and each star awards 80 points. In `attack` mode, each shot first cancels your own pressure before sending any surplus to a living opponent with fewer bubbles. If at least 6 pressure remains after resolution, or after 5 consecutive shots without a pop, the ceiling drops one row and flips `offset` (at most one row per shot). Reaching 0-indexed row 13 eliminates the player.

## Participation Check

You must fire at least one bubble to be eligible for a win. Merely swapping bubbles, waiting for an opponent to top out, or letting the clock run out cannot earn a win. At timeout, seats are ranked by survival, rescued stars, score, and remaining bubbles before verifying the leader's `shots`. If neither side fired, stats are not written; a tie is never upgraded to a solo win simply because another player took no action.

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_ice_arena.py'
python3 -B qa/ice_paths.py
```

[Trajectory validation](../../../../qa/ice_paths.py) verifies bounces, prism color adaptation, pop sets, drops, star rescues, scoring, and ceiling-drop previews across 8,192 angle-and-board combinations. Browser verification requires Chrome and `playwright-core`. Start `python3 run.py 15929` in another terminal, then run the commands below from the project root. Screenshots default to `qa-results`; set `OUT` to store each group of evidence separately.

```sh
node qa/arcade_focus.cjs icepop
node qa/precision_play.cjs icepop
node qa/ice_play.cjs single rescue duel
node qa/ice_play.cjs team twenty calm
```

[Input tests](../../../../qa/precision_play.cjs) verify rotation, two-finger touch, disconnects, and refreshes. [Live-play tests](../../../../qa/ice_play.cjs) validate every shot's landing cell, score, drops, and rescued stars against the actual launch angle and confirm end-of-match consistency across clients. `twenty` runs two browser players alongside 18 bot seats.

[Back to Game Index](../../README.md)
