# Dou Dizhu (doudizhu)

**English** · [简体中文](../../../games/doudizhu/README.md) · [Game Index](../../README.md)

Room key `doudizhu`. `LandlordGame` is fixed at 3 players with AI support. Lobby options allow `baseScore` of `1`, `5`, or `10`, and `rounds` of **1, 3, 6, or 10** (defaults: base score 1, 3 rounds).

## Entry Points & Architecture

[Game registry](../../../../games/__init__.py) → [server table](../../../../games/desk.py) → [DeskPark rules & AI](../../../../vendors/desk/engine.cjs). The room process retains full match state and starts a shared Node.js worker on demand to run rules. Action dispatch lives in [room message handling](../../../../core/hub.py); the [MIT license](../../../../static/packs/desk/LICENSE.txt) is preserved.

The [table renderer](../../../../static/js/g_tables.js) and [layout stylesheet](../../../../static/css/tables.css) manage opponent seats, bottom cards, the card counter, and the player's hand. The [combo module](../../../../static/packs/desk/landlord.js) previews card combinations and compares ranks. SVG playing cards, hint matching, keyboard range selection, match cards, and live play logs are provided by [TableKit](../../../../static/js/table_kit.js) and [shared styles](../../../../static/css/toolkit.css).

## Actions & Payloads

In the [browser controller](../../../../static/js/hub.js), `g = Hub.getState().game`, and `v = g.desk` holds the visible state for the current seat. Every submitted decision must include the latest `g.key`. Players toggle auto-play with `desk_auto`, and the host fills empty seats with `desk_fill`.

Each player receives 17 cards. When `v.phase === "bidding"` and `v.active` is true, send `Hub.sendAction("bid",{score:3,key:g.key})`. `0` passes on bidding; any non-zero bid must exceed `currentBid`. Bidding `3` immediately assigns the Landlord; if all players pass, cards are redealt and `redeals` increments. `v.bottom` stays hidden until bidding ends, after which the 3 bottom cards are revealed and the Landlord holds 20 cards. `v.landlord` is the seat index, while `g.landlord` is the player ID.

Playing cards sends `play` with an array of physical card IDs in `cards`. When following a play, send `pass` to pass. Bombs, rockets, Spring, and Reverse Spring double the multiplier. Check `result.multiplier` for the final multiplier; `result.deltas` sums to zero, with the Landlord bearing two shares. When `g.continuing` is true, seats are kept into the next round.

## Interaction & Privacy

- On mobile, swipe horizontally across rows to select cards, swipe back to shrink the selection, and long-press to inspect an enlarged card. On keyboard, arrow keys, `Home`, and `End` move focus; `Shift` extends or shrinks the selection; `Esc` clears it. Sorting and in-round refreshes preserve selection by physical card ID. When an opponent plays and the local hand is unchanged, the `.ld-hand` node is preserved so mid-drag pointer capture is not lost.
- Using "Hint" after selecting cards preserves already selected physical cards. Same-rank cards may be substituted, and only actual card IDs are submitted. Selected cards are highlighted in cyan on the card counter, and ranks played on the previous turn are marked with a gold line.
- Click the card counter numbers to expand live details. Each standard rank starts at 4 cards and each Joker at 1, subtracting the local `hand` and publicly `played` cards. During bidding, the unseen pool includes the bottom cards—do not subtract `bottom` a second time. `g.plays` contains only the last 16 public plays and passes. Other players' remaining cards are disclosed via `revealed` at settlement.

## Personal Credit & Language Switching

The [table arbiter](../../../../games/desk.py) counts accepted valid decisions per human player in each match. If auto-play, disconnect substitution, and verbatim adoption of the first full recommendation together exceed half of a player's decisions, that seat is flagged as assisted. The client sends `adopted: true` only when directly adopting a hint, and the server re-verifies that recommendation. Independently choosing the same play is never flagged. Assisted seats keep their table score and still incur deductions normally, but receive no personal win credit or room score bonus. Check `winner.ids` and `winner.assisted` at the room level. Bidding, voluntarily passing, and composing plays manually all count as normal decisions. Manually selecting cards before checking valid combos, or choosing an alternate suggestion from multiple hints, counts as manual play. Passing when no legal play can beat the lead, or leading the final card freely, is excluded from the decision count. If only one Peasant used auto-play throughout the match, their partner is still credited normally based on actual results.

Use `?lang=en` to view Dou Dizhu in English; you can switch back to Chinese mid-game. When editing [English strings](../../../../static/js/i18n/tables.js) or [English layout styles](../../../../static/css/en_tables.css), keep protocol fields unchanged and re-run [personal credit tests](../../../../tests/test_desk_credit.py).

## Verification from Project Root

The full-match script plays 3 rounds across 3 independent browser sessions, verifying the card counter and public log play-by-play as well as round continuation and match cards. The disconnect-recovery script additionally tests card-counter details, two-row focus in portrait and landscape, drag-selection persistence when an opponent passes, WebSocket seat recovery, and full page reloads. Rule tests cover airplanes, four-with-two, bidding, and data isolation.

Prepare Python and Node.js per the [project README](../../../../README.md). Browser tests in the source tree require Chrome and `playwright-core`. Start `python3 -B run.py 15929` in a separate terminal, then run the following commands from the project root.

```sh
python3 -B -m unittest discover -s tests -p 'test_extended.py'
python3 -B -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -B -m unittest discover -s tests -p 'test_table_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/doudizhu
node qa/landlord_play.cjs
node qa/desk_resume.cjs doudizhu
```

After installing the corresponding Playwright browser, you can prefix the last command with `BROWSER=webkit` or `BROWSER=firefox`. The full-match touch-drag script uses the Chrome DevTools Protocol.

[Back to Game Index](../../README.md)
