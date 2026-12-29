# Gem Market (gems)

**English** · [简体中文](../../../games/gems/README.md) · [Game Index](../../README.md)

Room key: `gems`. Supports 2–4 players and AI bots. In the lobby, `target` supports `15`, `18`, or `21` prestige (default `15`). Development cards grant permanent discounts, and gold substitutes for any color. Meeting noble requirements earns at most one visit per turn (+3 prestige). Once a player reaches the target, finish the current round; ties break by fewest purchased cards, and remain shared if still tied.

## Where to Edit

[Room registry](../../../../games/__init__.py) → [GemsGame](../../../../games/desk.py) → [DeskPark rules & AI](../../../../vendors/desk/engine.cjs). Actions are dispatched through the [room message handler](../../../../core/hub.py); Python owns the full game state and spawns a shared Node process on demand on the first start. The [MIT license](../../../../static/packs/desk/LICENSE.txt) is preserved.

[On-demand loader](../../../../static/js/g_market.js) → [UI & graphics](../../../../static/packs/desk/extra.js), [table stylesheet](../../../../static/css/desk.css), and [market extension stylesheet](../../../../static/css/market.css). The [cost & gem-matching calculator](../../../../static/js/gem_plan.js) is preloaded inside the market bundle. `market()` renders the three card tiers, while `gem()` and `shades` draw gem facets and counts. When modifying cards, inspect the reserved row, nobles area, gem supply, and discount columns together.

## Actions & Responses

Below, `g = Hub.getState().game` and `v = g.desk` is the current seat's view. Turn actions sent via the [browser hub client](../../../../static/js/hub.js) must include the seat's current `g.key`. During `v.phase==="play"` on your turn with sufficient supply, send `Hub.sendAction("take",{gems:["white","blue","red"],key:g.key})`, or take two gems of the same color when at least four remain in stock. Holding more than 10 gems enters `discard`, where `gems` becomes a per-color count object whose values must sum to `v.discard`. When multiple nobles qualify, send `noble` with an ID from `nobleChoices`.

## Pitfalls & Privacy

Buying or reserving a face-up card passes its entity `card` ID, whereas blind-reserving from a deck passes only `level` (`1`–`3`). `v.market[0]` corresponds to tier 1, while the UI draws from tier 3 down to tier 1—never submit visual row indices directly. Each player may reserve at most three cards. For blind reservations, the card face must remain hidden in opponents' `reserved` entries and event logs. Permanent `bonuses` and consumable `tokens` are counted separately, and button purchasability comes from `v.buys`.

The five landscape illustrations in the cost breakdown share `scenery()` with the card thumbnails. Each browser tab may track one card, storing the deal ID, seat, and entity card ID in `sessionStorage` (falling back to in-memory storage when `sessionStorage` is disabled). Cost calculation reads only the public market and your own reservations, sending no messages. Reserving that tracked face-up card keeps the marker; if another player takes or buys it, or a new match begins, the marker clears. ID `0` is a valid card.

`GemPlan.purchasePlan` enumerates available distinct-color triples and same-color pairs, sorting first by remaining shortfall after returns and then by the number of gems to return. `protect` prioritizes keeping target colors and gold. When over 10 gems, "Keep needed" only preselects gems to return and still requires confirmation. Noble progress is computed from permanent discounts only; even if a purchase qualifies for multiple nobles, at most one visits per turn.

## Personal Credit & Language Switching

The [table arbiter](../../../../games/desk.py) tracks accepted valid decisions per hand for each human player. If autoplay, offline bot takeover, and verbatim adoption of the first full recommendation together exceed half of a player's decisions, that seat is marked as assisted. The client sends `adopted: true` only on direct adoption, and the server verifies it against that turn's recommendation; making the same choice manually is not flagged. Assisted seats keep their table results and normal deductions, but receive no personal win credit or room point bonus. The room inspects `winner.ids` and `winner.assisted`. Confirming when only one noble is available and skipping when no legal actions exist do not count as decisions. Tracking, cost previews, and matching gems for a card you chose remain regular planning tools. Final `v.ranking` and `v.winners` are still computed from prestige and purchased card counts.

Use `?lang=en` to view Gem Market; you can switch back to Chinese mid-game. Keep protocol fields unchanged when editing [English strings](../../../../static/js/i18n/tables.js) or [English layout styles](../../../../static/css/en_tables.css), and re-run the [personal credit tests](../../../../tests/test_desk_credit.py).

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_extended.py'
node qa/gem_plan.cjs
# Start the local test server on port 15929 per the project README before running
node qa/market_live.cjs gems
node qa/gem_layout.cjs
node qa/gems_play.cjs
```

[test_extended.py](../../../../tests/test_extended.py) should all pass; `test_full_switch` checks room switching, player counts and AI registration, game start, and per-seat state serialization. The [cost planner test](../../../../qa/gem_plan.cjs) exhaustively tests draws and returns; the [multi-seat live test](../../../../qa/market_live.cjs) checks tracking, invalidation, and reconnection; the [layout test](../../../../qa/gem_layout.cjs) repeats selections across nine screen sizes and checks confirm-button placement; and the [full match test](../../../../qa/gems_play.cjs) plays complete 2-, 4-, and 3-player games. You can also test manually:

1. Open two human sessions and blind-reserve a tier-1 card first. The reserving player should see the card face while the opponent sees only a hidden card back. If gold is in stock, one gold gem should be granted as well.
2. Take gems past the 10-gem limit, return the required excess, then pass the turn. Enable autoplay and verify every player gets the same number of turns after `lastRound`. In a 4-player room on a 320px-wide screen, the rightmost card must remain visible.

[Back to Game Index](../../README.md)
