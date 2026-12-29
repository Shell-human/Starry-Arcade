# Gomoku (gomoku)

**English** · [简体中文](../../../games/gomoku/README.md) · [Game Index](../../README.md)

The [room creation API](../../../../server.py) uses `{"game":"board","subgame":"gomoku"}`, and the room's `game_id` is `board`. Fixed at 2 players, with up to 1 AI fill. Turn order is assigned randomly at game start, with Black moving first and White second. The board is 15×15; any contiguous line of at least five stones horizontally, vertically, or along either diagonal wins. Overlines are valid wins, with no forbidden-move options. A full board with no winning line is a draw. Either player actively sending `resign` immediately awards the win to the opponent.

## Where to Modify

[Server-side BoardHallGame](../../../../games/boards.py) handles rules and scoring. [Rendering and interaction](../../../../static/js/g_boards.js) are dispatched by `GameRenderers.board`, paired with [board styles](../../../../static/css/boards.css). Wood grain, coordinates, star points, stones, and the winning line are drawn on Canvas by `drawGomoku()`. When resizing, also check pixel scaling in `sharpBoard()` and pointer-to-intersection mapping. The [shared action hub](../../../../static/js/hub.js) dispatches messages.

## Actions & Payloads

The examples below use `g = Hub.getState().game`. Submit only when `cur_pid` equals your own player ID—for example, `Hub.sendAction("move",{r:7,c:7,match_id:g.match_id,ply:g.move_count,branch:g.branch})`. After placing a stone at the center, `last_move` should be `[7,7]` and `board[7][7]` equals the first-mover index `0`. Empty intersections are `-1` and White stones are `1`. The top-left of the visual board is `A15`, corresponding to row 0, column 0 in the coordinate array. The host can send `switch_subgame` with `subgame` to switch board games; switching mid-match restarts the game.

## Move Sound Effects

[Shared audio](../../SOUND.md) triggers via `moveSound` when the ply count increases by exactly one. It reads `last_detail.side`: Black stones use `stoneDark` and White stones use `stoneLight`. Local moves, opponent moves, and AI moves all use this single path; do not duplicate playback on click or keyboard submission.

Include current board state fields (`match_id:g.match_id`, `ply:g.move_count`, `branch:g.branch`) with every move or undo action. Even when two branches have the same move count, each undo increments `branch`, invalidating stale moves. Unsubmitted selections made while offline are never re-sent. Upon reconnecting, the client syncs to the server snapshot without replaying sound effects missed while offline.

## Controls & Post-Game Review

Press and hold on the board before placing a stone to drag-aim. Mobile displays a magnifier and coordinates; releasing outside valid bounds cancels placement. On keyboard, navigation starts at the center or the last aimed intersection—use arrow keys to adjust, `Enter` to select, and `Esc` to cancel. Board settings include Kaya Wood, Celadon, and Night Sea themes, with independent toggles for move numbers and the magnifier. When move numbers are shown, the last move is marked with a contrasting digit color.

AI bots offer Easy, Standard, and Challenge tiers. [Challenge logic](../../../../games/board_bots.py) evaluates broken fours, open threes, and multiple threats. Human-vs-human matches can toggle consent-based undo in the lobby; when unchecked, a player can undo one move directly. Placing a stone while waiting for the opponent's reply cancels the pending undo request.

[BoardKit](../../../../static/js/board_kit.js) analyzes immediate winning points and blocks after each move only at game end. Click "Key Moves" to step through them in sequence. Conclusions describe only the local shape at that moment and do not claim a forced whole-game win. Saved match cards hide nicknames by default and are generated locally in the browser.

## Pitfalls & Privacy

Each move saves an independent board snapshot before appending to `moves`. In human-vs-AI matches, `undo` rewinds both the player's move and the bot's reply together; undo is disallowed when the AI moves first alone. Rewinding clears pending delayed tasks so a stale bot move cannot land on the updated board. The board state is public, and server-side history snapshots are not transmitted. Only completed games with recorded moves include `replay`, which contains the initial board and move list.

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_board_extras.py'
python3 -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
```

[test_cards_boards.py](../../../../tests/test_cards_boards.py) and [test_table_rounds.py](../../../../tests/test_table_rounds.py) should all pass. Check the two-step undo in `test_rewind_bot_reply` and the restart assertions in `test_undo_editing_and_restart`.

1. Have two human players alternate moves: Black plays row 7, columns 0 through 4; White plays row 8, columns 0 through 3. On move 9, a five-cell `win_line` should appear and Black gains 1 point.
2. Scrub the replay back to move 8: the winning line should disappear. Start the next game and confirm records reset. Then play against the AI, undo after its reply, and verify turn ownership, the last-move dot, and move count all roll back together.

Browser verification requires Chrome and `playwright-core`. Start `python3 run.py 15929` in a separate terminal, then run the commands below from the project root. The [seat-recovery test](../../../../qa/board_recovery.cjs) defaults to Chromium; after installing the matching browser, you can also set the `BROWSER` environment variable to `webkit` or `firefox`. Tests connect only to localhost, and screenshots are written to `qa-results` by default.

```sh
node qa/board_play.cjs gomoku
node qa/sfx_boards.cjs
node qa/board_recovery.cjs gomoku
```

[Back to Game Index](../../README.md)
