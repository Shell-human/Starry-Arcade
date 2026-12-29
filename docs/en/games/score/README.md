# Scoreboard (score)

**English** · [简体中文](../../../games/score/README.md) · [Game Index](../../README.md)

2–20 players, no AI, late joins allowed. The host records scores while the whole table views updates in real time. Under `set_options`, `order=high` ranks highest first and `low` ranks lowest first; `balance=free` supports single-player adjustments, two-player transfers, and batch scoring, whereas `even` requires the sum of all changes in a submission to equal zero. Negative scores and ties are allowed.

## Source & Assets

The [room adapter](../../../../games/classic_party.py) connects to the [rules engine](../../../../games/_classic_engine.py), while [g_classic.js](../../../../static/js/g_classic.js) handles the lobby and shared sound effects. In-game UI lives in [g_friends.js](../../../../static/js/g_friends.js) and [friends.css](../../../../static/css/friends.css).

## Actions & State

Read `Hub.getState().game.classic`. In-game actions sent through `Hub.sendAction` carry the current `stamp` and `epoch`, tagging the match and phase respectively.

`other_action` handles host actions. `add` carries `target` and a non-zero integer `delta` with an absolute value of at most 10,000. Multi-player edits and two-player transfers use `batch`, mapping real seat IDs to integer `deltas` (absolute value at most 10,000 per player). Batch edits, advancing rounds, undo, and resets include `version` to reject stale forms.

`players[].score` is the cumulative total and `delta` is the current-round change. `next_round` records each player's round change before resetting the baseline. Up to 120 completed rounds are retained—the most recent eight in `rounds`, earlier ones in `archive`. `reset_scores` zeroes totals and returns to round 1; `undo_score` supports up to 50 steps. `finish_scores` settles standings according to `order`.

## Maintenance Notes

`_sync_scores` keeps the room roster and scoreboard synchronized. During rapid consecutive taps, buttons remain anchored to their original seats so post-score re-sorting does not hit another player by mistake. `ledger` and `graph` update already-open modals when scores change or new players join. Click a nickname to highlight their curve, drag the chart or slider to review history, and move to the far right to follow live scores.

`exportTable` exports a UTF-8 CSV with a BOM. Seats are anonymized by default; nicknames are exported only when explicitly checked. Preserve nickname escaping and spreadsheet formula-prefix handling. Totals include any baseline accumulated prior to the retained history window, so keep the "Earlier total" column whenever details exceed the window.

## Bilingual Interface

Switching the UI language preserves the ledger, totals, undo history, score validation, and history versions. CSV headers and default player labels follow the exporting viewer's interface language, while nicknames remain opt-in with spreadsheet formula prefixes escaped. See [party.js](../../../../static/js/i18n/party.js) for translations and [en_party.css](../../../../static/css/en_party.css) for English layout rules.

## Verification

1. Tap the same coordinates seven times in a row on a phone while a second computer keeps the details ledger open and a third keeps the trend graph open. Verify scores, export options, highlighted players, and historical round numbers. Join a player mid-game and disconnect/rejoin to check for any missed score updates.
2. Run both "Highest wins + Free scoring" and "Lowest wins + Zero sum (Balanced)". Confirm the latter rejects submissions whose changes do not sum to zero. Also test transfers, undoing a round advance, resetting then undoing, negative scores, ties, and both CSV export modes.

Run the rule tests from the project root. Start the local server in another terminal per the [project README](../../../../README.md); browser cases require Chrome, Node.js, and `playwright-core`. The commands below assume the server is started with `python3 -B run.py 15929`.

```sh
python3 -B -m unittest discover -s tests -p 'test_friend_table.py'
python3 -B -m unittest discover -s tests -p 'test_social_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/score
node qa/friends_play.cjs score
node qa/social_resume.cjs score
```

For cross-language multiplayer and language-switch regression checks, see [party_locale.cjs](../../../../qa/party_locale.cjs) and run `node qa/party_locale.cjs` against the local environment above.

[Back to Game Index](../../README.md)
