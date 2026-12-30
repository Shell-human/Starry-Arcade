# Chess (chess)

**English** · [简体中文](../../../games/chess/README.md) · [Game Index](../../README.md)

Standalone room key: `chess`. Fixed at 2 players, with AI support. In the lobby, `side` selects seat 1's color (`random`, `w`, or `b`; default random). Bot strength `level` can be `1`, `2`, or `3` (default `2`). White moves first. Checkmate wins; stalemate, threefold repetition, the 50-move rule, insufficient material, or reaching 600 half-moves results in a draw.

## Where to Edit

[Room registry](../../../../games/__init__.py) → [ChessGame](../../../../games/desk.py) → [DeskPark rules & AI](../../../../vendors/desk/engine.cjs). Actions are dispatched through the [room message handler](../../../../core/hub.py); Python owns the full game state and spawns a shared Node process on demand on the first start. The [MIT license](../../../../static/packs/desk/LICENSE.txt) is preserved.

[Frontend](../../../../static/js/g_chess.js) and [stylesheet](../../../../static/css/chess.css). SVG silhouettes for the six piece types live in `crowns` and are drawn together with a shared base by `drawing()`. Move replay is reconstructed client-side by `startBoard()` and `replay()`.

## Actions & Responses

Below, `g = Hub.getState().game` and `v = g.desk` is the current seat's view. Turn actions sent via the [browser hub client](../../../../static/js/hub.js) must include the seat's current `g.key`. The engine indexes squares `0`–`63` starting from `a1`, so White's opening pawn move e2 to e4 is `Hub.sendAction("move",{from:12,to:28,key:g.key})`. Promotions also require `promo` set to one of `q`/`r`/`b`/`n`. Use `v.colors[v.seat]` to determine board perspective, while `v.side` indicates whose turn it is. Both players see `v.legal`, but only the seat with `v.active` can submit.

## Dual-Device Controls & Reconnect Recovery

Move pieces by clicking origin and destination squares or dragging; on a keyboard, move with arrow keys and select squares with `Enter`. When move confirmation is enabled, the preview highlights both the castling rook and the pawn to be removed on en passant before submitting. The promotion picker supports `Tab`, Left/Right arrows, `Q`/`R`/`B`/`N` shortcuts, and `Esc` to cancel. Disconnecting discards unconfirmed moves; reconnecting redraws from the server move list without auto-playing.

Right-drag or enable "Mark" to draw arrows, and click once to draw a circle. On a keyboard, press `Enter` twice to set both endpoints. Drawing the same mark again deletes it, and a one-click button clears all marks. Up to the 16 most recent marks are kept locally for the current position; they follow square coordinates when flipping the board, clear on the next position, and remain invisible to other players. At game end, step through the replay with Left/Right arrows, copy FEN, or export PGN and board images. Check whether nicknames are explicitly opted in before sharing.

## Pitfalls & Privacy

Flipping the board for Black changes only display coordinates—never invert wire square indices again. `v.check` holds the square index of the checked king, where `0` is a valid square. Replay must update both the castling rook and the captured en passant square. Board state and notation are public; never include room login tokens, server RNG state, or another player's action key in replays. Undo is enabled against AI according to `canUndo` and is never available in two-human matches.

## Personal Credit & Language Switching

The [table arbiter](../../../../games/desk.py) tracks accepted valid decisions per hand for each human player. If AI plays more than half of a player's decisions, that seat is marked as assisted. Assisted seats keep their table results and normal deductions, but receive no personal win credit or room point bonus. The room inspects `winner.ids` and `winner.assisted`. The board offers no one-click move hint; showing legal destinations, previews, marks, undo, and replay do not count as assistance. When a player disconnects while another human remains online, the arbiter applies the shared 30-second table grace period. Notation, positions, and checkmate or draw outcomes are preserved per standard table rules.

Use `?lang=en` to view Chess; you can switch back to Chinese mid-game. Keep protocol fields unchanged when editing [English strings](../../../../static/js/i18n/tables.js) or [English layout styles](../../../../static/css/en_tables.css), and re-run the [personal credit tests](../../../../tests/test_desk_credit.py).

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_extended.py'
```

[test_extended.py](../../../../tests/test_extended.py) should all pass; `test_full_switch` checks room switching, player counts and AI registration, game start, and per-seat state serialization. Verify the following cases as well:

1. Have seat 1 choose Black and add an AI bot; the bot should move first. Play one move, wait for the bot's reply, then click Undo—the move list should contain only the bot's opening move.
2. Have two human players play `f3`, `e5`, `g4`, `Qh4`. White should be checkmated and Black should gain 10 room points. Scrub the replay back to the start and return to the final position, confirming piece placement, notation, and winner all stay consistent.

Browser testing requires Chrome, `playwright-core`, and `chess.js@1.4.0` to independently validate the move list. Start `python3 run.py 15929` in a separate terminal, then run the commands below from the project root. The [recovery test](../../../../qa/board_recovery.cjs) defaults to Chromium, and once installed you can also set `BROWSER` to `webkit` or `firefox`. Tests connect only to localhost, and screenshots are saved under `qa-results` by default.

```sh
node qa/chess_play.cjs
node qa/board_recovery.cjs chess
```

[Back to Game Index](../../README.md)
