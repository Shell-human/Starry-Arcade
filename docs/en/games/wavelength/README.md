# Wavelength (wavelength)

**English** · [简体中文](../../../games/wavelength/README.md) · [Game Index](../../README.md)

2–12 players, no AI. Cooperative mode (`mode=coop`) offers 4, 7, or 10 rounds (default 7); enabling `risk` allows the team to double down once per game. Versus mode (`mode=versus`) requires at least two players each on Red and Blue; players switch teams via `join_team`, and the host can set `target_score` to 6, 10, or 14 points and enable `intercept` for left/right bonus guesses.

## Source & Assets

[wavelength.py](../../../../games/wavelength.py) handles actions, scoring, and per-seat `view(pid)` generation. [g_party.js](../../../../static/js/g_party.js) registers the UI under `GameRenderers.wavelength`. Styles live in [party.css](../../../../static/css/party.css). Endpoint pairs live in the [shared word banks](../../../../core/wordbanks.py).

## Actions & State

Read `Hub.getState().game`; in-game actions carry `match_id` and `round`. During `clue`, the clue giver sees `left_label`, `right_label`, and the secret target, then sends `give_clue` with a `clue` of up to 32 characters. During `guess`, teammates with `can_guess` can send `move_dial` with an integer `value` from 0 to 100. Confirm with `lock_guess`, passing `expected` against the last synced `dial`; if a teammate just moved the dial, the team must confirm again.

The initial 50 each round is only a starting resting position: while `tuner` is empty, the server rejects locking and doubling down. Teammates can tap/click the semicircle, drag the slider, press the plus/minus nudge buttons, or use arrow keys. To explicitly pick dead center, tap the 50 tick or focus the slider and press Enter or Space. Reconnecting preserves the current round's picked position, while a new round clears the selection.

Absolute error ≤ 5, ≤ 11, or ≤ 17 scores 4, 3, or 2 points respectively; anything wider scores 0. With `double:true`, points double only when the error is at most 11, otherwise the round scores 0. Cooperative games target an average of 2 points per round (`coop_goal` of 8, 14, or 20 points); falling short marks the match completed without hitting the goal. Left/right interception gives the opposing team 12 seconds to send `intercept` with `side` set to `left`, `right`, or `skip`—a correct side guess awards 1 point, unless the active team hit the 4-point zone. After reveal, the host or clue giver advances with `next_round`. In versus mode, a team wins only when it reaches the target score while leading.

## Implementation Notes

`target` is sampled randomly from 12–88 and sent only to the clue giver before reveal. `shadeDial` redraws the hidden state when concealing the target, losing window focus, reconnecting, or refreshing. Brief disconnects preserve an unsent clue for the current round. Ensure dragging the dial, moving the range input, and pressing the nudge buttons all share the same server position.

## Bilingual Interface

A room's `content_lang` is fixed at creation; switching the UI language does not swap the prompt deck. The `SPECTRA` deck in [english_words.py](../../../../games/english_words.py) supplies both ends of the dial. Everyone sees the same pair and player-written clue, while only the clue giver gets the target before reveal. Switching the UI language preserves the left/right labels, clue, dial position, and any locked guess. Tap the dial or use the slider to pick before locking, or press Enter on the slider to explicitly choose its current position. Average at least 2 points per round to earn the cooperative badge. Translations live in [party.js](../../../../static/js/i18n/party.js), and English layout overrides live in [en_party.css](../../../../static/css/en_party.css).

## Verification

1. Run 2-player and 3-player cooperative games, drag to the boundaries, and test both successful and missed double-downs. Confirm `target` is empty/absent in every snapshot received by non-clue-givers.
2. Split 5 players across two teams and test simultaneous dial nudging, opponent left/right interception, and a real 12-second timeout. Inspect scores and history entries to verify late actions never score twice.

Run the rule tests from the project root. In another terminal, start the local server following the [project README](../../../../README.md); browser tests require Chrome, Node.js, and `playwright-core`. The commands below assume the server was started with `python3 -B run.py 15929`.

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_wave.py'
python3 -B -m unittest discover -s tests -p 'test_round_modes.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/wavelength
node qa/wave_play.cjs
node qa/social_resume.cjs wavelength
```

Run `node qa/party_locale.cjs` to retest bilingual multiplayer sessions, mobile midpoint tapping, keyboard confirmation, and disconnect/reconnect recovery.

[Back to Game Index](../../README.md)
