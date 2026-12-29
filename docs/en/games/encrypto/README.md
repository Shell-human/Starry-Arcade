# Code Intercept (encrypto)

**English** · [简体中文](../../../games/encrypto/README.md) · [Game Index](../../README.md)

4–8 players, no AI. Dawn and Tide each have 2–4 players; in the lobby, players can switch teams via `swap` and the host can reassign teams via `shuffle`. Each team gets four secret keywords, teams alternate transmitting, and senders rotate within each team. `fast` shortens sending and guessing limits from 90s / 60s to 45s / 35s. `fresh` forbids reusing past clues within the same team.

## Source & Assets

`EncryptoGame` in [partyplus.py](../../../../games/partyplus.py) inherits from `TimedTable`. The UI lives in [g_partyplus.js](../../../../static/js/g_partyplus.js) and [partyplus.css](../../../../static/css/partyplus.css). Retain the [open-source credits and license](../../../../static/packs/partyplus/LICENSE.txt).

## Actions & State

Read `Hub.getState().game`. In-game actions sent through `Hub.sendAction` carry the current `serial`; stale serials become invalid once the stage advances.

During `encode`, only the active sender receives the round's `answer`, `partial`, and `issues`. Write three distinct clues in code order, each up to 16 characters, without containing any of your team's keywords. `clue_draft` saves progress, and `signal` transmits the final `clues`. On timeout, saved drafts are submitted and blank slots are filled with dashes.

During `listen`, teammates other than the sender decode the message; starting from turn 3, opponents may intercept. In `draft`, `digits:[0,0,3]` indicates that only slot C has been filled. Players can select any slot first, swap numbers, adopt a teammate's draft, press `1`–`4` to assign digits, and press Backspace to undo. `guess` accepts only three distinct integers from 1 to 4, and the team's first submission takes effect. On timeout, only the team's latest existing complete draft is adopted.

`receipt` stays open for 14 seconds (the host can advance early via `next`). Two intercepts win; two missed decodes lose. If both teams reach a terminal condition simultaneously or 16 turns end without a winner, teams are compared by `intercepts - missed_decodes`, allowing a tie.

## Implementation Notes

Drafts are isolated per team; `words` includes only the viewer's own team keywords, and `all_words` is provided only at endgame. Unfilled slots must preserve `0` placeholders so array compaction never shifts slot C into slot A. Hiding the team's keywords must also hide the transmission code; switching windows, leaving the page, reconnecting, and the 20-second timer expiry must all re-hide them. Disable decode keyboard shortcuts while the room settings modal is open.

## Bilingual Interface

A room's `content_lang` is fixed at creation; switching the UI language does not swap the word deck. The `CODES` deck in [english_words.py](../../../../games/english_words.py) supplies four private words per team. A team with no complete transmission or guess cannot win by waiting for its opponents to time out: if the winning side never sent a complete clue set and never submitted a complete guess, `no_contest` is `true`, and matches where both teams sit idle record no result. Valid complete drafts adopted on timeout count as normal submissions. English clues check for keyword leaks on whole-word boundaries so punctuation and capitalization cannot bypass validation. Translations live in [party.js](../../../../static/js/i18n/party.js), and English layout overrides live in [en_party.css](../../../../static/css/en_party.css).

## Verification

1. In a 4-player game, after sending clues, fill only slot C and refresh; confirm the other team cannot read the draft. Pressing number keys inside the settings panel must have no effect. Check interception eligibility across the first three turns, and verify the countdown stays visible on small screens after expanding the rules panel.
2. In a 6-player game, test teammates adopting partial drafts, undoing, and enforcing non-repeating clues. In an 8-player game, play all 16 turns and verify missed decodes, ties, and that timeouts only adopt complete drafts.

Run the rule tests from the project root. In another terminal, start the local server following the [project README](../../../../README.md); browser tests require Chrome, Node.js, and `playwright-core`. The commands below assume the server was started with `python3 -B run.py 15929`. `EXPIRE=1` waits through one real guess timeout.

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_radio_quiz.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/encrypto
EXPIRE=1 node qa/radio_quiz_play.cjs radio
node qa/social_resume.cjs encrypto
```

[Back to Game Index](../../README.md)
