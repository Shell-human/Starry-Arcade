# Sichuan Mahjong (mahjong)

**English** · [简体中文](../../../games/mahjong/README.md) · [Game Index](../../README.md)

Room key: `mahjong`. `MahjongGame` is fixed at 4 players and can fill empty seats with AI bots. The host can set `rounds` to `1`, `4`, or `8` (default `4`). `exchange` is on by default, and `jingoudiao` is off by default. The deck has 108 tiles across Characters, Bamboo, and Dots, with no chows. Winning players leave the current hand while the rest keep playing until three players win or the wall runs out.

## Entry Points & Architecture

[Room registry](../../../../games/__init__.py) → [Server table](../../../../games/desk.py) → [DeskPark rules & AI](../../../../vendors/desk/engine.cjs). The room process holds the full hand state and spawns a shared Node.js process on demand to run rules. Action dispatch lives in the [room message handler](../../../../core/hub.py), preserving the [MIT license](../../../../static/packs/desk/LICENSE.txt).

The [table UI](../../../../static/js/g_desk.js) and [layout styles](../../../../static/css/desk.css) are shared with Guandan; Sichuan Mahjong uses `table(true)` and `.ds-mj`. `face` renders SVGs for all 27 tile faces. `tile` outputs simple tile numbers, long-press previews, matching-tile highlights, and the unseen-tile panel. The [table toolkit](../../../../static/js/table_kit.js) and [shared styles](../../../../static/css/toolkit.css) handle keyboard controls, live modals, and recaps.

## Actions & Responses

In the [browser hub client](../../../../static/js/hub.js), `g = Hub.getState().game`, and `v = g.desk` is the current seat's visible state. Every submitted decision must include the latest `g.key`. Players toggle autoplay with `desk_auto`, and the host fills empty seats with `desk_fill`.

`v.phase` progresses through `exchange`, `dingque`, and `play`. When tile exchange is disabled, the first step is skipped. For `exchange`, send a `tiles` array containing three entity IDs of the same suit. For void-suit selection, send `Hub.sendAction("que",{suit:"wan",key:g.key})`. For discards, pick an ID from `v.legal.discard` and submit it in the `tile` field of `discard`. Win, kong, pung, and pass actions follow `legal`, and multiple players can win on the same discard.

Three-tile exchange, void-suit selection, and tile claims can involve simultaneous decisions by multiple seats. Other seats' actions increment `g.serial`, while your own `g.key` may remain valid. At hand settlement, `v.result.deltas` must sum to zero, and `v.ledger` can be audited entry by entry. Continuing to the next hand carries over cumulative scores and updates `g.deal`.

## Interaction & Privacy

- Inside Rules, players can toggle simple tile numbers and tap-again-to-discard. Touch devices default to tapping a tile and then pressing "Discard". Long-pressing or side-swiping previews only. Keyboard navigation supports arrow keys, `Home`, and `End`. The selected tile lifts in gold before discard, and matching tiles highlight in cyan.
- Tapping a hand tile on another player's turn highlights matching tiles and displays the unseen count; tap again to clear. This inspection mark is independent of `chosen` and clears automatically on your turn. The discard river can expand to show remaining counts across all 27 tile types and stays open while other players act.
- The tile type index is `Math.floor(tile.id / 4)`. `4 - v.visible[k]` gives the unseen count, which includes tiles in opponents' hands. A discarded tile claimed for a pung may appear in both the discard river and exposed melds, so never sum counts directly from the DOM. `v.waits[k]` lists the waiting tiles after discarding type `k`, and `v.waits.now` lists current waits. Clicking a wait row only pre-selects the tile; discarding still requires confirmation.
- `v.window` is sent only to seats that need to respond. Other players' void suits stay hidden until everyone finishes choosing, and non-winners' concealed hands are revealed only at hand end. Reading the wall to infer draw order is forbidden.

## Personal Credit & Language Switching

The [table arbiter](../../../../games/desk.py) tracks accepted valid decisions per hand for each human player. If autoplay, offline bot takeover, and verbatim adoption of the first full recommendation together exceed half of a player's decisions, that seat is marked as assisted. The client sends `adopted: true` only on direct adoption, and the server verifies it against that turn's recommendation; making the same choice manually is not flagged. Assisted seats keep their table scores and normal deductions, but receive no personal win credit or room point bonus. The room inspects `winner.ids` and `winner.assisted`. Tracked decisions include 3-tile exchange, discretionary discards, and claim responses. Mandatory wins on the last four tiles and turns with no pung, kong, or win choice and only one playable tile type are skipped. Raw hand payouts still come from `v.ledger` and `v.result.deltas`. English corner badges `C`, `B`, and `D` stand for Characters, Bamboo, and Dots.

Use `?lang=en` to view Sichuan Mahjong; you can switch back to Chinese mid-game. Keep protocol fields unchanged when editing [English strings](../../../../static/js/i18n/tables.js) or [English layout styles](../../../../static/css/en_tables.css), and re-run the [personal credit tests](../../../../tests/test_desk_credit.py).

## Verification from Project Root

The full-match script runs 4 independent browser sessions across 4 consecutive hands, verifying tile exchange, void suits, wait diagrams and unseen counts, pungs/kongs/wins, table tiles, and ledger entries. The recovery script additionally tests two players submitting tiles sequentially, matching-tile highlights, live discard-river updates, WebSocket reconnection, and full page refreshes.

Prepare Python and Node.js as described in the [project README](../../../../README.md). Browser tests in the source package require Chrome and `playwright-core`. Start `python3 -B run.py 15929` in a separate terminal, then run the commands below from the project root.

```sh
python3 -B -m unittest discover -s tests -p 'test_extended.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/mahjong
node qa/mahjong_play.cjs
node qa/desk_resume.cjs mahjong
```

Once the corresponding Playwright browser is installed, you can prefix the last command with `BROWSER=webkit` or `BROWSER=firefox`. The touch-drag script in the full-match suite uses the Chrome DevTools Protocol.

[Back to Game Index](../../README.md)
