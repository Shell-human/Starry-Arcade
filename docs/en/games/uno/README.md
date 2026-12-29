# UNO (uno)

**English** · [简体中文](../../../games/uno/README.md) · [Game Index](../../README.md)

2 to 10 players. The host can add AI players, and solo entry automatically adds one bot. The table never exposes other players' hands, challenge verdict evidence, or the next card in the deck. The server validates legality using physical card `id` values; two cards of the same color and rank cannot share an ID.

## Rules Entry Point

- [UnoGame](../../../../games/uno.py) handles turns, the deck, challenges, draw penalties, UNO calls, and point-target matches. The host manages lobby settings: `goal` in `set_options` accepts `0`, `250`, or `500`, while `challenge`, `stack`, and `bot` each accept `0` or `1`. Defaults are single-round, direct draw penalties, and casual AI.
- `stack=1` allows stacking another +2 onto a pending +2. A player who does not stack draws the accumulated total and loses their turn; a +4 cannot be used to stack on top of +2. If the final card triggers a draw penalty, the penalty cards must be dealt to the next player before scoring.
- When `challenge=1`, the next player may challenge a +4. If the challenge succeeds, the previous player draws 4 cards and the challenger still plays their turn. If the challenge fails, the challenger draws 6 cards and loses their turn. Checking whether the previous player held a card matching the active color happens strictly on the server.
- `bot=1` selects competitive AI. `choose_move` uses only its own hand and public table state. It weighs turn-stealing, chained plays, the next player's remaining card count, and recently skipped or declared colors, and catches missed UNO calls on its turn. Casual mode chooses randomly among regular legal cards.

## Browser Interaction

[Asset registration](../../../../core/assets.py) maps the [renderer](../../../../static/js/g_uno_plus.js) and [stylesheet](../../../../static/css/uno_plus.css) into `uno.js` and `uno.css`, respectively. Inspect `cur_pid`, `hand`, and `playable_ids` on `Hub.getState().game`. `play` sends `card_id`, plus `color` (`R`, `Y`, `G`, `B`) when declaring a wild color. Every action includes the current `round_id` and `step`; actions from stale rounds are rejected. After drawing, only playing `drawn_card_id` or sending `pass` is allowed. With two cards remaining, a player can send `call_uno`; `catch_uno` requires the player ID in `target`.

Tap to play a card; long-press and slide left or right to inspect enlarged cards—releasing does not play a card. Two-step confirmation can be toggled in the play settings panel. When holding more than 8 cards and only some are playable, clicking the hint bar temporarily filters to playable cards only. After drawing a new card or facing stacked draw penalties, the corresponding action is prioritized in the UI. Left/Right arrow keys, `Home`, and `End` move focus across playable cards. `fanPlan` lays out rows based on the actual hand container width and height, preserving vertical scrolling for oversized hands. Dealing animations run in an independent layer so flying card backs never alter scroll height or hit targets.

A single-round winner earns 10 points. In point-target matches, the winner scores the point values of everyone else's remaining cards, and cumulative scores carry across subsequent rounds until the goal is reached. Post-game settlement supports saving an anonymous match card. "My Matches" in the room menu only records completed single rounds for the local seat.

## Verification from Project Root

After preparing browser dependencies, start the local server listening on `127.0.0.1:15929`. Rule tests do not require a running server.

```sh
python -m unittest discover -s tests -p 'test_uno_bot.py'
python -m unittest discover -s tests -p 'test_card_upgrades.py'
python -m unittest discover -s tests -p 'test_cards_boards.py'
python qa/uno_trials.py --rounds 80
node qa/uno_hand.cjs
node qa/uno_play.cjs
node qa/uno_bot.cjs
```

The [hand-layout suite](../../../../qa/uno_hand.cjs) checks touch, mouse, keyboard, and screen rotation point-by-point across fixed hands of 7 to 42 cards; set `PROBE=1` to probe every card. It does not replace [live two-seat playtests](../../../../qa/uno_play.cjs), which add a full-table check when `FULL=1` is set. [Bot playtests](../../../../qa/uno_bot.cjs) test live matches with page reloads across three screen sizes. Also see the [accelerated rule trials](../../../../qa/uno_trials.py) and [AI unit tests](../../../../tests/test_uno_bot.py).

[Back to Game Index](../../README.md)
