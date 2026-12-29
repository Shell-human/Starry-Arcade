# Draw & Guess (draw_guess)

**English** · [简体中文](../../../games/draw_guess/README.md) · [Game Index](../../README.md)

2–12 players, mid-game join supported, no AI. Players take turns as the artist. In the lobby, the host sends `set_options`: `rounds` sets 1–5 rounds per player (default 2), and `draw_time` defaults to 75 seconds (clamped server-side to 30–180 seconds). Enabling `blind` hides the word length and initial character. Custom words are separated by commas or line breaks; `custom_only` requires at least three distinct words.

## Source & Assets

[draw_guess.py](../../../../games/draw_guess.py) handles rules and per-seat views. [g_party.js](../../../../static/js/g_party.js) orchestrates rounds, while [ink.js](../../../../static/js/ink.js) handles the vector canvas, two-finger gestures, and image export. UI styles are in [ink.css](../../../../static/css/ink.css) and [party.css](../../../../static/css/party.css). Prompts live in the [shared word banks](../../../../core/wordbanks.py).

## Actions & State

Read `Hub.getState().game`, and include the current `turn` with every submission. During `choosing`, only the artist sees `word_choices` and submits `word` via `choose_word`; after 18 seconds, the first word is selected automatically. During `drawing`, submit `text` via `guess`—chat messages are also checked against the answer. Once everyone guesses correctly or the countdown expires, the phase transitions to `reveal` and rotates after roughly 4.5 seconds. The host can send `skip_turn`.

`Hub.sendRaw` sends `strokes`, with segments of the same stroke sharing a `gid`. Receivers merge `draw_strokes` by `rev` and send `draw_sync` on a revision gap. Each batch holds up to 40 segments, with up to 6,000 segments per page. `draw_undo`, `draw_redo`, and `draw_clear` send full-canvas updates. The endgame `album` lists indexes only; request original strokes per `turn` via `draw_album`. The server stores original drawings compressed and evicts from the oldest drawing first once total storage exceeds 4 MiB.

A correct guess awards 10 points plus `floor(remaining_seconds * 0.8)`, with +10 bonus points each for being first and for blind mode. For each player who guesses correctly, the artist earns 12 points (18 points in blind mode). When everyone finishes with zero points, `winner.ids` is empty; ties for first include all tied winners. Each winner also receives 10 room points.

## Implementation Notes

Before reveal, only the artist and players who have already guessed correctly may see `word`. The custom word list is returned only to the host in the lobby. Reconnecting only restores an unsubmitted guess within the same `turn` and must clear it once the artist rotates.

On two-finger touch start, buffer slight initial movement on the preview layer and broadcast to others only after confirming a single-finger draw. Hovering with a mouse displays the actual brush width; `[` and `]` adjust thickness, and `B/L/R/O/E/H/F` switch between brush, line, rectangle, oval, eraser, pan, and fill. Keyboard shortcuts must be ignored while focused in the chat input or dialogs.

## Bilingual Interface

A room's `content_lang` is fixed at creation; switching the UI language does not swap the prompt deck. English rooms use the `DRAW` deck in [english_words.py](../../../../games/english_words.py). Capitalization, spaces, and punctuation do not affect English guesses. In `custom_only` mode, English rooms deduplicate entries after ignoring capitalization, spaces, and punctuation, requiring at least three distinct prompts after normalization. A guess on an empty canvas (when the artist has left no valid strokes) gives the artist no points. When downloading the gallery, original prompts are output via `verbatimResult`. Translations live in [party.js](../../../../static/js/i18n/party.js), and English layout overrides live in [en_party.css](../../../../static/css/en_party.css).

## Verification

1. Have three players draw using a mouse, a phone in portrait mode, and a phone in landscape mode. Before pinch-zooming, move the first finger 5 pixels, then release and verify the canvas pixels remain unchanged. Draw shapes, clear, undo, then refresh a guesser client and compare the canvas.
2. In a custom-only blind game, have only one player guess first and confirm other players still cannot see the answer. Once two players guess correctly, confirm the artist earns 36 points. Also test a match with no correct guesses and a multi-way tie.

Run the rule tests from the project root. In another terminal, start the local server following the [project README](../../../../README.md); browser tests require Chrome, Node.js, and `playwright-core`. The commands below assume the server was started with `python3 -B run.py 15929`.

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_studio.py'
python3 -B -m unittest discover -s tests -p 'test_round_modes.py'
python3 -B -m unittest discover -s tests -p 'test_party_hub.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/draw_guess
node qa/ink_play.cjs draw_guess
node qa/social_resume.cjs draw_guess
```

Bilingual multiplayer and language-switching regressions live in [party_locale.cjs](../../../../qa/party_locale.cjs); run `node qa/party_locale.cjs` against the local environment above.

[Back to Game Index](../../README.md)
