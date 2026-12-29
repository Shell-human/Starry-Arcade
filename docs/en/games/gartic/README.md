# Sketch Relay (gartic)

**English** · [简体中文](../../../games/gartic/README.md) · [Game Index](../../README.md)

2–12 players, no AI; seat order locks once the game starts. The host uses `set_options` to set `steps` to 3, 5, or the default `0`, where auto mode matches the player count clamped to 3–6 steps. Writing and guessing each take 40 seconds; `step_time` controls drawing time (default 60 seconds, range 40–120 seconds). The game ends after all books have been played back, with no rankings.

## Source & Assets

[gartic.py](../../../../games/gartic.py) handles rules and per-seat views. [g_party.js](../../../../static/js/g_party.js) orchestrates rounds, while [ink.js](../../../../static/js/ink.js) handles the vector canvas, two-finger gestures, and image export. UI styles are in [ink.css](../../../../static/css/ink.css) and [party.css](../../../../static/css/party.css). Prompts live in the [shared word banks](../../../../core/wordbanks.py).

## Actions & State

Each player starts one book. Play begins with `write`, then alternates between `draw` and `guess`. On the server, `_chain_idx_for` computes `(seat_index - step) mod player_count`. Internal step numbers are 0-based, whereas client `game.step` is 1-based. Submit via `Hub.sendAction("submit",{book:g.book,step:g.step,content})`, where `g` is the current `game`. Sentences are capped at 80 characters; drawings are JPEG or PNG data URLs up to 600,000 characters including the prefix.

`prompt_item` is sent only to players who have not yet submitted for the current relay step and includes only the immediately preceding step. The game advances once all players submit or the timer expires. During `showcase`, the host synchronizes page turns with `next_reveal` and `prev_reveal`, sending `book` and the current `page:[book_index,page_index]` (both 0-based). Advancing past the final page transitions to `ended`.

During playback, `show_items` contains only the revealed prefix; `all_chains` is provided only at endgame. Drawing pages set `has_image` and leave `content` empty. `storyPhotos` requests images on demand via `Hub.sendRaw({type:"gartic_picture",book,chain,page})`, returning only images currently visible to the requester. Once fetched, drawings can be enlarged and exported as a long strip image.

## Implementation Notes

`sessionStorage.hall_paper` caches the current tab's text or vector draft, isolated by book, seat, and step, and expires at the server deadline. Clear it after submission. When auto-submit is enabled and strokes are present, the client attempts to submit with roughly 1.85 seconds left. Both caching and missing-image retries must check `book`; never stuff full-book image data back into periodic room snapshots.

## Bilingual Interface

A room's `content_lang` is fixed at creation; switching the UI language does not swap the prompt deck. Shared prompt suggestions, timeout fallback phrases, and placeholder hints follow the room language—edit the `STARTERS` deck in [english_words.py](../../../../games/english_words.py). A submitted phrase is passed on verbatim, even when it happens to match a translated button label; switching the UI language never rewrites original sentences and must not clear typed input or canvas drafts. Exported long-strip images wrap English text on word boundaries, and player text is preserved verbatim via `HallPrints.verbatim`. Translations live in [party.js](../../../../static/js/i18n/party.js), and English layout overrides live in [en_party.css](../../../../static/css/en_party.css).

## Verification

1. Run 3-step and 5-step relays with three players. Refresh once while writing and once while drawing; confirm pinch-zooming leaves no stray strokes and already-submitted steps no longer receive the previous prompt.
2. Turn pages forward and backward during showcase, drop one image response, and retry. Verify drawing pixels, long-strip image export, and that out-of-bounds page requests are rejected.

Run the rule tests from the project root. In another terminal, start the local server following the [project README](../../../../README.md); browser tests require Chrome, Node.js, and `playwright-core`. The commands below assume the server was started with `python3 -B run.py 15929`. By default, this waits through one real countdown.

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_studio.py'
python3 -B -m unittest discover -s tests -p 'test_round_modes.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/gartic
node qa/ink_play.cjs gartic
node qa/social_resume.cjs gartic
```

Bilingual multiplayer and language-switching regressions live in [party_locale.cjs](../../../../qa/party_locale.cjs); run `node qa/party_locale.cjs` against the local environment above.

[Back to Game Index](../../README.md)
