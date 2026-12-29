# Word Bomb (bombparty)

**English** · [简体中文](../../../games/bombparty/README.md) · [Game Index](../../README.md)

2–10 players, AI supported. In the lobby, `set_options` switches between `mode=contains` (must contain the target character/fragment) and `chain` (word chain linking end to start). `lives` ranges from 1 to 5 (default 3 hearts). `strict` enforces the built-in dictionary, `four` enforces four-character/four-letter words, `blitz` speeds up the countdown, and `kit` gives each player one reroll and one time extension.

## Source & Assets

[bombparty.py](../../../../games/bombparty.py) handles actions, scoring, and per-seat `view(pid)` generation. [g_party.js](../../../../static/js/g_party.js) registers the UI under `GameRenderers.bombparty`. Styles live in [party.css](../../../../static/css/party.css). The dictionary and prompt candidate indexes live in the [shared word banks](../../../../core/wordbanks.py).

## Actions & State

Read `Hub.getState().game`. All timed actions carry `match_id` and `seq`. When it is `cur_pid`'s turn, submit `word` via `submit`: Chinese rooms require 2–8 Chinese characters, and English rooms require 2–12 ASCII letters. The four-character/letter challenge requires exactly four Chinese characters or four letters. Words cannot be repeated within the same match. In strict chain mode, if no valid follow-up word exists, the prompt automatically rerolls. Each valid word awards 1 point; `trail` keeps the last 6 words and `records` keeps the last 60.

The default turn timer is 12 seconds (7 seconds in Blitz), shortening by 0.35 seconds per accepted word down to a minimum of 6 seconds (3.5 seconds in Blitz). `reroll` changes the prompt and increments `seq` without changing the deadline. `extend` adds 3 seconds while preserving current input. Timing out costs one heart; the last surviving player who has submitted at least one accepted word earns an extra 10 points.

In open-play games, `challenge` can be sent only when `can_challenge` is `true`. Revoking an out-of-dictionary previous word requires at least two eligible human players and a strict majority of votes. When a challenge passes, the word's author loses one heart, a new prompt is drawn, and the current player still gets their turn to answer.

## Implementation Notes

The server determines expiration using `deadline`. On the client, `bpClock` drives the outer ring, fuse animation, and final two-second warning from `Hub.now()`; reconnecting must never reset the timer. Do not replace the Chinese input element when refreshing challenge vote counts or time extensions. Keep the word history drawer synchronized with additions and removals while open, and close it automatically when it becomes the player's turn. The server is authoritative for dictionary validation.

## Bilingual Interface

A room's `content_lang` is fixed at creation; switching the UI language does not swap the dictionary. English rooms accept 2–12 ASCII letters, or exactly four in the four-letter variant. The case-insensitive server dictionary and indexes live in [english_words.py](../../../../games/english_words.py). When AI seats are present, `dictionary_locked` is `true` and everyone—including AI seats—uses the built-in dictionary. AI players become susceptible to timing out as the pace accelerates once human players have answered at least two words correctly. The last surviving seat must have at least one accepted word to win: if only one player remains with zero accepted words, the game enters `last_chance`; if they lose their final heart without submitting a valid word, `no_contest` is `true` and no win/loss is recorded. Translations live in [party.js](../../../../static/js/i18n/party.js), and English layout overrides live in [en_party.css](../../../../static/css/en_party.css).

## Verification

1. In a 3-player open-play game, have one player coin a non-dictionary word while another opens the word history drawer. When two challenge votes pass, verify the revoked word disappears from history, its author loses a heart, and the current player is not skipped.
2. Play a 4-character word chain with dictionary mode, Blitz, and power-ups enabled. Mid-input, extend time and reroll, wait past the original deadline, then let the new timer expire. Confirm the countdown, input field, and power-ups remain visible in both portrait and landscape orientations.

Run the rule tests from the project root. In another terminal, start the local server following the [project README](../../../../README.md); browser tests require Chrome, Node.js, and `playwright-core`. The commands below assume the server was started with `python3 -B run.py 15929`.

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_fuse.py'
python3 -B -m unittest discover -s tests -p 'test_round_modes.py'
python3 -B -m unittest discover -s tests -p 'test_party_hub.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/bombparty
PYTHON=python3 node qa/bomb_play.cjs
node qa/social_resume.cjs bombparty
```

Bilingual multiplayer and language-switching regressions live in [party_locale.cjs](../../../../qa/party_locale.cjs); run `node qa/party_locale.cjs` against the local environment above.

[Back to Game Index](../../README.md)
