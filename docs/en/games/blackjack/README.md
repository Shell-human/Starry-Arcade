# Blackjack (blackjack)

**English** · [简体中文](../../../games/blackjack/README.md) · [Game Index](../../README.md)

1–7 players compete together against the dealer. Each player starts with 1000 virtual chips, and solo play is supported. Players may join mid-session before cards are dealt; once dealing has started, new seats wait for the next round.

## Where to Modify

- [BlackjackGame](../../../../games/blackjack.py) handles the four-deck shoe, betting, dealing, turn order, and independent per-hand settlement. `hand_value` handles Ace switching between 1 and 11. `_advance_to_active` skips hands that require no further action.
- [Blackjack rendering](../../../../static/js/g_cards.js) manages the dealer, chips, and local player controls. `animate` compares adjacent snapshots within the same round so only newly dealt cards fly in and the dealer's hole card flips only once. While a player is pressing a chip button, another player finishing a bet refreshes only the other seats. Duplicate taps at the same position within 230 ms after splitting are ignored.
- [Score simulator & last-ten history](../../../../static/js/blackjack_math.js) uses only data already received by the local seat. Tap the total above your hand and pick a hypothetical card to inspect the card-by-card sum and Ace reduction. Simulations never send game actions, and viewing point totals cannot infer the next card in the shoe. Any simulator panel opened while waiting closes automatically when your turn begins.
- [TableKit](../../../../static/js/table_kit.js) supplies inline vector card faces. The [dedicated stylesheet](../../../../static/css/blackjack.css) handles the table, portrait/landscape layouts, and detail modals. In the [asset manifest](../../../../core/assets.py), `blackjack_math` must load before `g_cards`.

## Round Flow

1. A round begins in `betting`; send `Hub.sendAction('bet',{amount:50,round_id:g.round_id,step:g.step})`. Bets must be at least 10 and no greater than the player's balance. When a player's balance is below 100 and they have not yet placed a bet, they may send `rebuy` to top up to 1000.
2. Cards are dealt once all players have bet. On `g = Hub.getState().game`, `cur_pid` and `box_idx` specify the active player and hand. Every action carries `round_id` and `step`. Use `hit` to draw and `stand` to stop. With two cards and sufficient balance, `double` doubles the wager and draws exactly one card. The dealer's second card is masked with a question mark, and `dealer_value` reflects only the upcard.
3. Equal-value starting hands can `split` once. Each split hand receives one additional card and acts independently. Split Aces receive one card each and then stand automatically. A 21 formed after splitting settles as a normal 21. The dealer stands on 17 or higher. A winning natural Blackjack pays a net reward of 1.5× the initial bet, rounded down.
4. After settlement, `history` keeps only the local player's last ten rounds. Each entry contains the dealer's final revealed cards (`up`), the player's `hands`, and the `initial` wager. Cards are encoded as `suit_index * 13 + rank_index`, with suits ordered spades, hearts, clubs, diamonds and ranks from A to K. After doubling down in the previous round, repeat-bet still reuses the original `last_bet`.

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_split.py'
python3 -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
node qa/blackjack_play.cjs
node qa/blackjack_lab.cjs
```

[Split, settlement, and hole-card tests](../../../../tests/test_split.py) cover multiple Aces, split Aces, mixed win/loss split hands, insufficient balance, joining before vs. after betting, and 350 fixed-seed rounds. The browser tests cover a full 7-player table and a long 2-player session; the latter presses and holds a button before the other player bets and releases after sync to verify no click is lost. Tests also verify Ace reductions across all 28,561 four-card combinations, disconnect recovery, and rapid touch taps.

[Back to Game Index](../../README.md)
