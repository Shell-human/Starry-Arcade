# Island Settlers (island)

**English** · [简体中文](../../../games/island/README.md) · [Game Index](../../README.md)

Room key: `island`. Supports 2–4 players and can fill seats with AI bots. In the lobby, the host sets `target` to `8`, `10`, or `12` points (default `10`). `friendly` is off by default; when enabled, the robber avoids opponents with only 2 points whenever another legal hex is available. Setup places a village and an adjacent road in forward seat order, then again in reverse order; the second village immediately collects surrounding resources.

## Where to Edit

[Room registry](../../../../games/__init__.py) → [IslandGame](../../../../games/desk.py) → [DeskPark rules & AI](../../../../vendors/desk/engine.cjs). Actions are dispatched through the [room message handler](../../../../core/hub.py); Python owns the full game state and spawns a shared Node process on demand on the first start. The [MIT license](../../../../static/packs/desk/LICENSE.txt) is preserved.

[On-demand loader](../../../../static/js/g_market.js) → [UI & graphics](../../../../static/packs/desk/extra.js) and [table stylesheet](../../../../static/css/desk.css). [Hex geometry](../../../../static/packs/desk/geometry.js) provides vertices, edges, and tile centers. `map()` renders terrain, ports, and roads with inline SVG whose click targets bind directly to engine indices.

## Actions & Responses

Below, `g = Hub.getState().game` and `v = g.desk` is the current seat's view. Turn actions sent via the [browser hub client](../../../../static/js/hub.js) must include the seat's current `g.key`. During `setup`, pick a legal vertex from `v.spots.settle` and send `Hub.sendAction("settle",{at:v.spots.settle[0],key:g.key})`. Once the updated state arrives, follow with `road` using an edge index from `spots.road`. Regular turns begin with `roll`; during `main`, players can build, buy cards, trade, and finish with `end`. Rolling a 7 resolves `discard` for oversized hands first, then `robber` specifying `hex` and, when needed, `victim`.

## Pitfalls & Privacy

Never mix edge, hex, and vertex indices. A trade `offer` passes resource-count maps in `give` and `want`; other players respond with `accept` or `reject`. The server starts a 12-second auto-cancel timer when the offer is created. Multiple responders may act concurrently and keep their own decision keys. Other players may only see total resource count `cards` and development card count `devCount`; never expose their `hand`, `devs`, or hidden victory points.

## Yield Calculator & Roll History

The [yield calculator](../../../../static/js/island_harvest.js) uses the public map, bank stock, and `HEX_VERTS` to compute resource payouts across all 11 dice totals. The [panel stylesheet](../../../../static/css/market.css) places the bar chart and payout breakdown side by side in landscape. Open "Yield" and click bars or use arrow keys to switch totals. Selecting a legal build spot first lets you preview yields after placing a village or upgrading to a city; this modifies only the preview building while leaving bank stock unchanged and committing nothing.

When a single roll hits multiple tiles, payout chance counts that roll only once, while expected card totals sum every building's yield. The robber's tile produces nothing. If bank stock runs short, a single needy player receives whatever stock remains; if multiple players need that resource, nobody receives it. Rolling 7 only involves discarding and moving the robber.

Engine `events` keep only the last 24 entries. `IslandGame._update()` deduplicates by event sequence number, storing just 11 counts and a cursor for the entire match. `v.rolls[0]` maps to roll 2 and `v.rolls[10]` maps to roll 12. Reconnecting reads the same statistics, and only a new match resets them. The bar chart shows match history, while probabilities are computed solely from two fair six-sided dice.

## Personal Credit & Language Switching

The [table arbiter](../../../../games/desk.py) tracks accepted valid decisions per hand for each human player. If autoplay, offline bot takeover, and verbatim adoption of the first full recommendation together exceed half of a player's decisions, that seat is marked as assisted. The client sends `adopted: true` only on direct adoption, and the server verifies it against that turn's recommendation; making the same choice manually is not flagged. Assisted seats keep their table results and normal deductions, but receive no personal win credit or room point bonus. The room inspects `winner.ids` and `winner.assisted`. Rolling dice and ending your turn are not counted as decisions, so repeatedly clicking those two buttons cannot dilute AI-chosen placements, builds, or trades. End-game keeps `v.winner` and every player's `vpTotal` so players can inspect the final map and victory points.

Use `?lang=en` to view Island Settlers; you can switch back to Chinese mid-game. Keep protocol fields unchanged when editing [English strings](../../../../static/js/i18n/tables.js) or [English layout styles](../../../../static/css/en_tables.css), and re-run the [personal credit tests](../../../../tests/test_desk_credit.py).

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_extended.py'
python3 -m unittest discover -s tests -p 'test_island_rolls.py'
python3 -m unittest discover -s tests -p 'test_trade_timer.py'
node qa/island_harvest.cjs
# Start the local test server on port 15929 per the project README before running
node qa/market_live.cjs island
node qa/island_play.cjs
```

[test_extended.py](../../../../tests/test_extended.py) should all pass; `test_full_switch` checks room switching, player counts and AI registration, game start, and per-seat state serialization. [Resource distribution edge cases](../../../../qa/island_harvest.cjs), [roll history](../../../../tests/test_island_rolls.py), the [live yield panel](../../../../qa/market_live.cjs), and [full multiplayer matches](../../../../qa/island_play.cjs) cover bank shortages, stat resets, screen rotation, site placement, and roll-by-roll comparison of actual payouts against expected yields. You can also verify manually:

1. Complete two setup rounds with two human seats and confirm the second round runs in reverse order. Clicking non-adjacent white dots or duplicate positions must not add roads.
2. Send a trade offer and let the opponent wait 12 seconds; confirm `trade` clears and the initiator can continue. A manual win should award 10 room points. Start another match on full autoplay until the target is reached; if the assisted seat wins, no room points should be awarded, and the final map should expand in both games.

[Back to Game Index](../../README.md)
