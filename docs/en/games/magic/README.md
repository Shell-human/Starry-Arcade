# Spell Clash (magic)

**English** · [简体中文](../../../games/magic/README.md) · [Game Index](../../README.md)

Room key: `magic`. Supports 2–5 players and AI bots. The host can only adjust seats, with no extra rule toggles. Each player starts with 6 health and 5 spell stones facing outward so opponents can see them while you cannot see your own. Spells 1 through 8 have 1 through 8 stones respectively. In 2-player games 12 stones are publicly removed; in 3-player games 6 stones are removed.

## Where to Edit

[Room registry](../../../../games/__init__.py) → [MagicGame](../../../../games/desk.py) → [DeskPark rules & AI](../../../../vendors/desk/engine.cjs). Actions are dispatched through the [room message handler](../../../../core/hub.py); Python owns the full game state and spawns a shared Node process on demand on the first start. The [MIT license](../../../../static/packs/desk/LICENSE.txt) is preserved.

[On-demand loader](../../../../static/js/g_market.js) → [shared view for the three tabletop games](../../../../static/packs/desk/extra.js), [spell graphics & odds](../../../../static/js/spell_kit.js), [shared table stylesheet](../../../../static/css/desk.css), and [spell card & overlay stylesheet](../../../../static/css/market.css). `spells()` draws the eight spell buttons, and `SpellKit.symbol` draws standalone vector symbols. `impact` previews only the seats affected on a hit. In 2-player games, Lightning damages the opponent only once. Do not highlight no-op targets when a player is at full health or no secret stones remain. Check 5-player seat wrapping, and avoid table-wide selectors when locating spell numbers.

## Actions & Responses

Below, `g = Hub.getState().game` and `v = g.desk` is the current seat's view. Turn actions sent via the [browser hub client](../../../../static/js/hub.js) must include the seat's current `g.key`. On your turn, select a spell in the UI and confirm—for example, `Hub.sendAction("cast",{spell:8,key:g.key})`. After a hit, you may keep calling spells no lower than `v.chainMin`, up to five casts per turn. You must hit at least once before sending `stop` to end your turn and refill stones. A wrong guess costs health and ends the turn. Inspect `cast`, `fail`, and `end` in `v.events` to distinguish hits, backfires, and refills.

## Pitfalls & Privacy

Your own seat's `rack` is `null` during play; read `rackCount` to draw placeholder stones. Opponents' `secrets` must also never be sent. `odds` estimates probabilities strictly from visible stones and unseen counts—never adjust them using hidden hand data. "Combo odds" in the spell panel estimates without replacement from visible `odds[].unknown`, `excluded` spells missed since your last refill, and your own `rackCount`. Same-number combos require at least two copies, and the second cast cannot be lower than the first. "Both stones" shows the probability of holding both at once, while "Second hit if first lands" is conditional on the first stone being present. Neither accounts for a knockout ending the round early, nor uses other players' guesses.

Number keys `1`–`8` preselect a spell, `Enter` confirms, and `Esc` clears. Closing the spell panel only changes a local setting. Live panels close when your turn arrives, the round changes, or you disconnect; reconnecting never auto-submits.

Settlement `result.points` already includes `secretPoints`. If multiple players reach floor 8 together, ties break by floors climbed in the current round; if still tied, players share the win.

## Personal Credit & Language Switching

The [table arbiter](../../../../games/desk.py) tracks accepted valid decisions per hand for each human player. If autoplay, offline bot takeover, and verbatim adoption of the first full recommendation together exceed half of a player's decisions, that seat is marked as assisted. The client sends `adopted: true` only on direct adoption, and the server verifies it against that turn's recommendation; making the same choice manually is not flagged. Assisted seats keep their table results and normal deductions, but receive no personal win credit or room point bonus. The room inspects `winner.ids` and `winner.assisted`. Picking and confirming a spell yourself counts as manual play. Opening the spell panel to check odds or picking numbers by keyboard does not count as assistance. A forced stop after five casts does not affect the ratio. Final floor totals and secret-stone bonuses still follow table rules.

Use `?lang=en` to view Spell Clash; you can switch back to Chinese mid-game. Keep protocol fields unchanged when editing [English strings](../../../../static/js/i18n/tables.js) or [English layout styles](../../../../static/css/en_tables.css), and re-run the [personal credit tests](../../../../tests/test_desk_credit.py).

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_extended.py'
node qa/spell_pairs.cjs
# Start the local test server on port 15929 first, as described in the project README
node qa/market_live.cjs magic
node qa/magic_play.cjs
```

[test_extended.py](../../../../tests/test_extended.py) should all pass; `test_full_switch` checks room switching, player counts and AI registration, game start, and per-seat state serialization. [Combo enumeration](../../../../qa/spell_pairs.cjs) covers same-number pairs, distinct pairs, exclusions, and damage previews. The [live panel test](../../../../qa/market_live.cjs) checks disconnects and turn rotation. The [multiplayer match test](../../../../qa/magic_play.cjs) covers 2-, 5-, and 3-player tables. You can also verify manually:

1. Open two separate sessions and inspect each rack. A player should see only question marks on their own rack, while the opponent sees the numbers. After hitting with #8, lower numbers should be disabled.
2. Refresh and reconnect mid-combo, checking health, `castThisTurn`, and the minimum castable number. Let autoplay finish the round, then start the next round from the original seats and confirm floors carry over while health and hands reset.

[Back to Game Index](../../README.md)
