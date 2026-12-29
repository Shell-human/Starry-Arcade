# Falling Blocks (tetris)

**English** · [简体中文](../../../games/tetris/README.md) · [Game Index](../../README.md)

1–8 players, with AI bots supported. The host can set `queue=shuffle` for random pieces or `today` for a fixed sequence seeded by the current date in Beijing time. Bot difficulty `level` supports `easy`, `club`, and `pro`. Every player receives the same 7-bag sequence. Multiplayer matches have a 5-minute time limit; solo play can be paused. Solo records are saved per mode, goal, and queue setting in the current browser.

## Three Modes

| `mode` | Victory & Garbage Attacks |
| --- | --- |
| `classic` | Solo plays for the highest score. Multiplayer is last-player-standing; tap a mini-board to target an opponent, or tap again to return to random targeting. Doubles, triples, and Tetrises send base attacks of 1, 2, and 4 lines, with extra bonuses for T-spins, combos, and perfect clears. |
| `sprint` | `lines` can be 10, 20, or 40; first player to clear the target line count wins. |
| `dig` | `layers` can be 6, 10, or 14; first player to clear the specified bottom rock layers wins. |

Only multiplayer `classic` mode sends attacks between players. Outgoing attacks first cancel pending incoming garbage, with any remainder sent to the targeted or a random surviving opponent. Up to 12 garbage lines can queue per player, and at most 8 lines rise when a piece locks without clearing a line. On timeout in multiplayer, tie-breakers compare survival, fewer remaining rock layers, more lines cleared, and higher score in that order. A solo multiplayer victory awards 10 room points.

## Controls

- **Desktop**: Left/Right or A/D to shift, Down or S for soft drop, Up/W/X to rotate clockwise, Z to rotate counter-clockwise, Space for hard drop, C or Shift to hold, and P to pause/resume in solo play.
- **Mobile**: Tap the board to rotate, drag to shift and soft drop, and tap the dedicated button for hard drop. Landscape layout places movement controls on one side and rotation/drop buttons on the other. Holding opposing directions prioritizes the most recently pressed key and restores the held key on release. Each drag gesture controls only the active piece.
- Solo disconnects are automatically paused by the server and resume on rejoin. Eliminated multiplayer players can click any mini-board to spectate. Combo prompts only appear when there is space between the active piece and its ghost preview.

## Source & Synchronization

1. `TetrisGame` in the [room module](../../../../games/tetris.py) drives the 30 Hz tick loop, disconnect handling, attack routing, and standings. `Stack` in the [rules engine](../../../../games/block_rules.py) adjudicates movement, collisions, locking, and scoring for both humans and bots; `plan` generates bot inputs.
2. [Browser prediction](../../../../static/js/block_input.js) previews inputs before server acknowledgments arrive. The [renderer and controller](../../../../static/js/g_tetris.js) sends `Hub.sendRaw({type:"block_keys",round:g.round,seq:next,ops:["CW","L","P"]})`, where `g` is `Hub.getState().game`. Operations are sequentially numbered (`next` must immediately follow the previous sequence number, with 1–48 ops per packet): `L R D CW CC H P` map to left, right, down, clockwise, counter-clockwise, hold, and hard drop. Solo pause sends `block_pause` and classic targeting sends `block_target`, both carrying `round`.
3. `tetris_frame.state.players` includes each seat's `stats.seq`, active piece, preview queue, and `grid`. Full snapshots encode `grid` as an array of 200 integers; live frames pack it as a 200-digit string. Processed inputs are dropped up to the server's acknowledged `seq` and remaining local inputs are replayed. Reconnecting clears stale frames and queued keys, resyncing from the first snapshot. [Layout styles](../../../../static/css/blocks.css) cover play, spectating, and replays.

## Participation Rules

Gravity drops and continuous soft drops only alter drop timing. A player counts as actively participating only after completing a valid shift, rotation, hold, or hard drop. A player who only lets pieces fall or soft-drops cannot win simply because another board tops out first. When no player participates, [round settlement](../../../../games/participation.py) marks the round `cancelled`, and the client skips recording local personal bests.

## Verification

Run from the project root. Browser tests use Playwright Core with local Chrome; run `python3 run.py 15929` in another terminal.

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_block_rounds.py'
python3 qa/block_logic.py
python3 qa/block_trials.py 1
node qa/block_play.cjs hands gestures small phone side desktop
node qa/block_play.cjs delayed duel spectate eight
```

[Rule parity](../../../../qa/block_logic.py) verifies client prediction against the server referee. [Bot trials](../../../../qa/block_trials.py) run accelerated matches across all three modes and difficulties. [Browser play tests](../../../../qa/block_play.cjs) cover landscape two-hand controls, mixed keyboard/touch input, pause/rejoin, sprint, dig, 240 ms latency, multi-seat attacks, and elimination spectating.

[Back to Game Index](../../README.md)
