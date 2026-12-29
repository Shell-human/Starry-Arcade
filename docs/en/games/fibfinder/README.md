# Bluff Quiz (fibfinder)

**English** · [简体中文](../../../games/fibfinder/README.md) · [Game Index](../../README.md)

3–12 players, no AI. The host uses `set_options` to pick `rounds` from 2, 4, 6, or 8 questions (default 4). `deck` selects Mixed (`mixed`), General (`classic`), Wordplay (`word`), Puzzles (`puzzle`), or Games (`table`). `finale` doubles both truth and bluff-fooling points on the final question.

## Source & Assets

`FibFinderGame` in [partyplus.py](../../../../games/partyplus.py) inherits from `TimedTable`. The UI lives in [g_partyplus.js](../../../../static/js/g_partyplus.js) and [partyplus.css](../../../../static/css/partyplus.css). Retain the [open-source credits and license](../../../../static/packs/partyplus/LICENSE.txt).

## Actions & State

Read `Hub.getState().game`. In-game actions sent through `Hub.sendAction` carry the current `serial`; stale serials become invalid once the stage advances.

The `quip` stage lasts 60 seconds; send `lie` with `text` or `skip:true`. Bluffs are capped at 40 characters and cannot duplicate another player's answer or the truth. If fewer than two valid bluffs are submitted, `_mix` pads the pool with fallback decoys before shuffling.

The `fibvote` stage lasts 30 seconds. `choices[].own` flags the player's own bluff. Clicking an option or pressing its `A`–`M` shortcut only selects the candidate and echoes its text and letter below; `vote` (with 0-based integer `choice`) is sent only on confirmation. Self-voting and duplicate votes are rejected. Picking the truth awards 1,000 points to the voter, and each vote fooled by a bluff awards 500 points to its author, multiplied by `multiplier`.

Non-final `receipt` screens stay open for 16 seconds (the host can advance via `next`). After the final question, players are ranked by cumulative score, allowing ties. Prompt banks live in `FACTS` and `TOPICS`; mixed games cover every category across every four questions, and consecutive matches in the same room avoid prompts from the previous match.

## Implementation Notes

`answer_key` normalizes full-width characters, punctuation, and common numeric forms. Conflict warnings must never disclose whether the match was the true answer. `sessionStorage` caches only unsent text for the current tab's `serial` and clears on submission. When other players submit, update only the count while keeping the input field and Chinese IME state intact. Authors, truth flags, individual votes, and score deltas are added to `history` only at reveal.

## Bilingual Interface

A room's `content_lang` is fixed at creation; switching the UI language does not swap the prompt deck. Find the English prompts, answers, and fallback bluffs in [english_quiz.py](../../../../games/english_quiz.py), organized into four categories (General, Wordplay, Puzzles, and Games, with English spelling prompts in Wordplay). Whole-number spellings such as "forty-two" and "42" count as the same answer. A game with no votes is a no contest; a played game with votes where nobody scores ends in a tie. Translations live in [party.js](../../../../static/js/i18n/party.js), and English layout overrides live in [en_party.css](../../../../static/css/en_party.css).

## Verification

1. In a 3-player game, enter identical bluffs and confirm the duplicate warning stays generic. Test skipping bluff entry so fallback decoys fill in. Verify drafts remain private to their author before and after refresh.
2. In a 12-player game, test long option lists on mobile, letter shortcuts on desktop, and changing selection via touch. Confirm the confirmation bar stays visible when scrolled to the bottom. Recalculate truth points, bluff-fooling points, and the final-round multiplier on each question.

Run the rule tests from the project root. In another terminal, start the local server following the [project README](../../../../README.md); browser tests require Chrome, Node.js, and `playwright-core`. The commands below assume the server was started with `python3 -B run.py 15929`.

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_radio_quiz.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/fibfinder
node qa/radio_quiz_play.cjs quiz
node qa/social_resume.cjs fibfinder
```

[Back to Game Index](../../README.md)
