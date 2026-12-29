# Connect Four (connect4)

**English** · [简体中文](../../../games/connect4/README.md) · [Game Index](../../README.md)

The [room creation API](../../../../server.py) uses `{"game":"board","subgame":"connect4"}`, and the room's `game_id` is `board`. Fixed at 2 players, with up to 1 AI fill. Red and Yellow are assigned randomly, with Red moving first. The board has 7 columns and 6 rows; on each turn a player picks a column and their disc drops to the lowest empty slot in that column. Connecting at least four discs horizontally, vertically, or along either diagonal wins. If the entire top row fills with no winning line, the game is a draw.

## Where to Modify

[Server-side BoardHallGame](../../../../games/boards.py) handles rules and scoring. [Rendering and interaction](../../../../static/js/g_boards.js) are dispatched by `GameRenderers.board`, paired with [board styles](../../../../static/css/boards.css). `renderConnect4()` generates seven clickable columns with six slots each. `.c4-slot` clips each circular hole, while inner `.c4-disc` elements share `--from`, `--to`, and `--time` to describe a disc's drop path from the top to its target row. The [shared message layer](../../../../static/js/hub.js) sends only the column index; the landing row is calculated on the server.

## Actions & Payloads

The examples below use `g = Hub.getState().game`. On your turn, send `Hub.sendAction("move",{c:3,match_id:g.match_id,ply:g.move_count,branch:g.branch})` to drop into the fourth column from the left. The opening drop should return `last_move:[5,3]`, and a second drop in that same column lands on row 4. `board` is stored by row, with `-1` for empty, `0` for Red, and `1` for Yellow. `cur_pid` identifies the active player and `my_side` gives the local color. Sending `switch_subgame` as host switches to another board game and restarts the match.

Include current board state fields (`match_id:g.match_id`, `ply:g.move_count`, `branch:g.branch`) with every move or undo action. Even when two branches have the same move count, each undo increments `branch`, invalidating stale moves. Unsubmitted selections made while offline are never re-sent. Upon reconnecting, the client syncs to the server snapshot without replaying sound effects missed while offline.

## Controls & Post-Game Review

Each entire column is a touch target. Pressing and sliding horizontally previews the actual landing slot. Full columns are disabled and skipped by arrow-key navigation. On keyboard, Left/Right select a column, `Enter` drops (or press `Enter` a second time when confirmation is enabled), and `Esc` cancels. Screen rotation or opponent refreshes must never write a preview onto the board.

Bot difficulty can be selected in the lobby: Easy picks randomly among available columns, Standard prioritizes immediate wins and blocks, and Challenge uses a [node-bounded search](../../../../games/board_bots.py). Two-player matches can enable consent-based undo. Post-game "Key Moves" analysis is computed by [BoardKit](../../../../static/js/board_kit.js), which treats only the currently reachable landing slot in each column as a winning point. Replays and anonymous match cards are generated locally.

## Pitfalls & Privacy

The UI draws by column while the server indexes `board[r][c]`; transposing the two causes drop previews to diverge from actual placements. Column buttons are enabled based on whether the top slot is empty—do not optimistically deduct a slot before receiving the server response. The AI tests for an immediate win first, then blocks the opponent's next move, restoring cells after each trial drop. All moves are public: in-progress updates send the current board, a summary of the last six moves, and last-move details, while post-game replay builds from `replay.opening` and `moves`; simulated trial drops must never be written into the move log.

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_board_extras.py'
python3 -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
```

[test_cards_boards.py](../../../../tests/test_cards_boards.py) and [test_table_rounds.py](../../../../tests/test_table_rounds.py) should all pass. Check the seven-move win and restart in `test_undo_editing_and_restart`, as well as AI-reply rollback in `test_rewind_bot_reply`.

1. Have two players alternate drops into columns `0, 0, 1, 1, 2, 2, 3`. On move 7, Red should connect four along the bottom row, `winner.id` matches the first mover, and the winner gains 1 point.
2. Restart and drop six discs into the same column: that column button should disable. Force-sending a seventh drop to that column should return an error without changing the move count. Then try `undo`: the top slot should revert to empty and the drop preview should reappear.

Browser verification requires Chrome and `playwright-core`. Start `python3 run.py 15929` in a separate terminal, then run the commands below from the project root. The [seat-recovery test](../../../../qa/board_recovery.cjs) defaults to Chromium; after installing the matching browser, you can also set the `BROWSER` environment variable to `webkit` or `firefox`. Tests connect only to localhost, and screenshots are written to `qa-results` by default.

```sh
node qa/board_play.cjs connect4
node qa/board_recovery.cjs connect4
```

[Back to Game Index](../../README.md)
