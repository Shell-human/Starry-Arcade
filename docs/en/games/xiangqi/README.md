# Xiangqi (xiangqi)

**English** · [简体中文](../../../games/xiangqi/README.md) · [Game Index](../../README.md)

The [room creation API](../../../../server.py) uses `{"game":"board","subgame":"xiangqi"}`, and the room's `game_id` is `board`. Fixed at 2 players, with up to 1 AI fill. Sides are assigned randomly each game, with Red moving first and Black second. Both checkmate and stalemate count as a loss for the side with no legal moves. If the exact same position with the same side to move occurs a third time, a side giving perpetual check loses; otherwise it is a draw. 120 consecutive plies without a capture also results in a draw.

## Where to Modify

[Server-side BoardHallGame](../../../../games/boards.py) handles rules and scoring. [Rendering and interaction](../../../../static/js/g_boards.js) are dispatched by `GameRenderers.board`, paired with [board styles](../../../../static/css/boards.css). For rule changes, check `xq_legal_moves()`, `xq_in_check()`, and `xq_repetition()` first. On the frontend, `drawXiangqi()` draws the board and Chinese-character pieces on Canvas, and `xqScorebook()` manages the scorebook. The [message entry point](../../../../static/js/hub.js) shares the room protocol.

## Actions & Payloads

The examples below use `g = Hub.getState().game`. The internal board is 10 rows by 9 columns, with Black at the top and Red at the bottom; uppercase letters denote Red, lowercase denote Black, and `.` denotes an empty intersection. Red's opening move `Hub.sendAction("move",{r1:7,c1:7,r2:7,c2:4,match_id:g.match_id,ply:g.move_count,branch:g.branch})` corresponds to Cannon 2 to File 5 (`炮二平五`). Legal moves come from `legal_moves`, each containing four coordinates. `last_detail` stores `notation`, `capture`, and related fields, while `in_check` indicates whether the side to move next is in check.

Include current board state fields (`match_id:g.match_id`, `ply:g.move_count`, `branch:g.branch`) with every move or undo action. Even when two branches have the same move count, each undo increments `branch`, invalidating stale moves. Unsubmitted selections made while offline are never re-sent. Upon reconnecting, the client syncs to the server snapshot without replaying sound effects missed while offline.

## Cross-Device Controls & Review

The English board uses `K A E H R C P` for General/King, Advisor, Elephant, Horse, Chariot/Rook, Cannon, and Soldier/Pawn. Piece labels and move notation are translated in the [table dictionary](../../../../static/js/i18n/tables.js), while the server continues sending Chinese notation. Switching languages emits `starry-language`, triggering `refreshNotation()` to redraw the current view. When testing, pause midway through a replay and switch languages twice to check that ply index, board orientation, and selection stay consistent.

Click an origin intersection then a destination, or drag one of your pieces. Green dots mark legal moves; red rings mark captures. On keyboard, arrow keys move the cursor, `Enter` selects and places pieces, and `Esc` cancels. With confirmation enabled, press `Enter` again to submit. Drag previews and the confirm button show the move's notation (for example, `马二进三` in Chinese mode). Preview labels `legal_labels[i]` correspond one-to-one with `legal_moves[i]` and share server-side `xq_notation` with the recorded scorebook, avoiding mismatches across Black's flipped perspective, multiple soldiers on the same file, or front/rear chariots.

Easy, Standard, and Challenge AI tiers share the legal-move generator. Human-vs-human matches can toggle consent-based undo. After the game ends, expand the scorebook and click any move to review that position. Click "Key Moves" to jump to captures, checks, or the final move. The scorebook and match cards are generated locally in the browser, and match cards hide nicknames by default.

## Pitfalls & Privacy

Black's screen is rotated 180°, so coordinates must be converted back to server coordinates before sending. Notation must be generated before moving the piece—especially for front/rear chariots and multiple soldiers on the same file. The board and notation are public, while `legal_moves` is empty for the non-active player. The AI searches on a board copy in a worker thread and re-checks turn ownership and board state on return. Undo must roll back history and notation together, or repetition detection will drift by one ply. In human-vs-AI games after the bot has replied, both plies must be undone together rather than reverting only the AI's move.

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_board_extras.py'
python3 -m unittest discover -s tests -p 'test_xq_update.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
```

[test_xq_update.py](../../../../tests/test_xq_update.py) and [test_table_rounds.py](../../../../tests/test_table_rounds.py) should all pass. Focus on `test_perpetual_check_loses`, `test_no_capture_limit`, and cases verifying captured pieces in replay records.

1. Have two players alternate moves `(9,7)→(7,6)` and `(0,1)→(2,2)`, then move both back to their starting squares in the same order. Play continues after the first cycle; repeating once more should declare a draw.
2. Inspect the end-of-game scorebook: the first move is `马二进三` and the last move is `马3退2`. Step back and forth through the replay to confirm both perspectives and pre-capture positions restore accurately.

Browser verification requires Chrome and `playwright-core`. Start `python3 run.py 15929` in a separate terminal, then run the commands below from the project root. The [seat-recovery test](../../../../qa/board_recovery.cjs) defaults to Chromium; after installing the matching browser, you can also set the `BROWSER` environment variable to `webkit` or `firefox`. Tests connect only to localhost, and screenshots are written to `qa-results` by default.

```sh
node qa/xiangqi_play.cjs
node qa/board_play.cjs xiangqi
node qa/board_recovery.cjs xiangqi
```

[Back to Game Index](../../README.md)
