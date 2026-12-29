# Truth or Dare (truth)

**English** · [简体中文](../../../games/truth/README.md) · [Game Index](../../README.md)

2–20 players, no AI, late joins allowed. In the lobby, the host uses `set_options` to pick `mode=classic` (Classic draw) or `sync` (In sync). Classic mode's `deck` includes `mix` (Friends), `warm` (Icebreakers), and `voice` (Voice only). After at least one round completes, the host can end the match; final results show the round count or match rate.

## Source & Assets

The [room adapter](../../../../games/classic_party.py) connects to the [rules engine](../../../../games/_classic_engine.py), while [g_classic.js](../../../../static/js/g_classic.js) handles the lobby and shared sound effects. In-game UI lives in [g_friends.js](../../../../static/js/g_friends.js) and [friends.css](../../../../static/css/friends.css).

## Actions & State

Read `Hub.getState().game.classic`. In-game actions sent through `Hub.sendAction` carry the current `stamp` and `epoch`, tagging the match and phase respectively.

`other_action` takes the current `round` (initially 0). When the host sends `spin`, the server picks a featured player from those not yet drawn in the current cycle and updates `current`, `drawn`, and the round number. Starting a new cycle avoids picking the previous featured player. The wheel aligns to real seat numbers, and the seat modal updates live when someone joins mid-game.

In Classic mode, the featured player or host sends `draw` with `kind=truth` or `dare`. `redraw` swaps the prompt or switches category. Swapping within the same round updates only that round's latest entry; `memories` retains the last 24 rounds.

In Sync mode, drawing a player locks the roster of voters for that round. The featured player picks one of two options while friends guess their pick by sending `answer` with integer `choice` (`0` or `1`), changeable until reveal. Once everyone answers, `sync_reveal` triggers automatically. After the featured player and at least one friend have answered, the host may call `reveal_sync` to reveal early. Rounds skipped before reveal do not count toward the sync rate. `finish_truth` ends the match.

## Maintenance Notes

`sync.mine` contains only the current player's own choice, and `sync.result.counts` tallies friends only. Public records expose only the featured player's answer and aggregate counts—never raw per-player picks across the table. `synced/answered` tracks the cumulative match rate. After reveal, tap "My result" to privately review the round. The private modal auto-closes after roughly 6.5 seconds, and also closes on blur, rejoin, or round change.

## Bilingual Interface

English prompts and paired choices live in [english_friends.py](../../../../games/english_friends.py), where `TRUTHS`, `DARES`, and `SYNC_CARDS` share the room language. Room `content_lang` is locked at creation, so switching the UI language does not swap decks. Each player's own pick is returned only to themselves, and reveals show only the featured player's pick and aggregate counts. See [party.js](../../../../static/js/i18n/party.js) for translations and [en_party.css](../../../../static/css/en_party.css) for English layout rules.

## Verification

1. In Classic mode, draw through a complete cycle while taking turns drawing prompts, swapping prompts, and switching categories. Verify pointer alignment, seat numbers, repeat-draw restrictions, and history length.
2. In Sync mode, open the seat list and have a player join mid-game. Confirm the seat list updates immediately and the newcomer starts participating on the next round. Test changing picks, early reveal, and personal result review, confirming the denominator excludes non-responders. Confirm the host can spin for the next player directly while viewing results on a 568×320 landscape screen.

Run the rule tests from the project root. Start the local server in another terminal per the [project README](../../../../README.md); browser cases require Chrome, Node.js, and `playwright-core`. The commands below assume the server is started with `python3 -B run.py 15929`.

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_friend_table.py'
python3 -B -m unittest discover -s tests -p 'test_social_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/truth
node qa/friends_play.cjs truth
node qa/social_resume.cjs truth
```

[Back to Game Index](../../README.md)
