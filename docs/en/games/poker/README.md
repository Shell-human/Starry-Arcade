# Texas Hold'em (poker)

**English** · [简体中文](../../../games/poker/README.md) · [Game Index](../../README.md)

2–9 players, AI fill supported, played exclusively with virtual chips. In the lobby, the host can send `Hub.sendAction('poker_settings',{start_chips:1000,sb:5,bb:10,rise:5})`. Starting chips range from 100 to 100000; the small blind must be at least 1 and strictly less than the big blind; the big blind cannot exceed one-fifth of starting chips. `rise` accepts `0`, `5`, or `10`, representing fixed blinds, blind increases every 5 hands, or blind increases every 10 hands.

## Where to Modify

The [room adapter & AI scheduler](../../../../games/classic_party.py) connects seats to the [rules engine](../../../../games/_classic_engine.py). See `pk_new_hand` for dealing, `pk_action` and `pk_can_raise` for betting actions and short-stack raises, and `pk_showdown` for side pots and split pots. AI decisions invoke the [DeskPark worker](../../../../vendors/desk/engine.cjs), passing only the acting player's hole cards and public table state.

[Rendering, gestures, and chip animations](../../../../static/js/g_poker_plus.js) and [desktop & narrow-screen styles](../../../../static/css/poker_plus.css) are maintained separately. Card faces use large-index SVGs from [TableKit.paper](../../../../static/js/table_kit.js), while card backs keep the table's star emblem. Because cached pixel coordinates become invalid after screen rotation, flying chips are placed in a dedicated `.hp-flights` layer that is cleared on viewport resize.

## Actions & Privacy

Let `s = Hub.getState().game.classic` and `pk = s.poker`. Check `pk.turn === s.me_id`, `hand_active`, and `paused` to determine whether the player can act. Supported actions are `fold`, `check`, `call`, and `allin`. For `raise`, `amount` represents the total bet for the current street, including chips already committed. Use `pk.result` to detect showdown; the host uses `next_hand` to advance to the next hand. Before showdown, other players' `hole` cards must be omitted from messages. Spectators who join mid-hand wait until the next hand.

Going all-in, calling with all remaining chips, and folding when checking is free all prompt an in-table confirmation. Press `Enter` to submit the bet amount and `Esc` to return to the previous step. Host pause, network disconnection, or backgrounding the tab dismisses open amount drawers and confirmation dialogs. Players can enable auto-cover for hole cards in the hand-rankings sheet so their hand rank and best five cards stay hidden until the hole cards are flipped open. Cards already revealed at showdown remain visible to the whole table.

## Step-by-Step Replay

[PokerReview](../../../../games/poker_review.py) keeps public records of only the last 6 hands for the current table in memory. Before a legal action executes, the room adapter stages the acting seat, street, and bet amount, then appends the entry once the rules engine confirms it. Each deal freezes that hand's seat list. Only players who were dealt cards in the hand can see its index in `pk.reviews` after settlement. The client requests a hand via `Hub.sendRaw({type:'poker_review',tag})`, and the server replies only to that seat. Uncalled bet portions are listed separately as returned chips. No hole cards, deck order, account identifiers, or chat messages are stored. Extreme hands exceeding 512 actions settle normally but skip replay recording.

The [replay UI](../../../../static/js/poker_replay.js) reveals 0, 3, 4, and 5 community cards in dealing order. Navigate with arrow keys, the timeline scrubber, street buttons, or the play button. If it becomes your turn while watching a previous hand, the view automatically returns to the live table. The narrow-landscape [layout](../../../../static/css/poker_replay.css) lets keyboard users `Tab` into the ledger and scroll it independently. Replay history clears when switching games or returning to the lobby.

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_card_upgrades.py'
python3 -m unittest discover -s tests -p 'test_classic_polish.py'
python3 -m unittest discover -s tests -p 'test_poker_review.py'
FULL=1 node qa/poker_play.cjs
node qa/poker_controls.cjs
```

[Full tables, blind increases, and side pots](../../../../tests/test_card_upgrades.py) and [auto-showdown & short-stack raises](../../../../tests/test_classic_polish.py) jointly cover settlement. Fill a room to 9 players mixing mobile and desktop clients, rotate the screen during a call, and verify the table has no horizontal scrolling. Also test pause, resume, unequal-stack all-ins, and split pots, verifying total table chips before and after each hand with rebuys accounted for separately.

[Back to Game Index](../../README.md)
