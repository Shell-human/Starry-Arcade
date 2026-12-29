# Codenames (codenames)

**English** · [简体中文](../../../games/codenames/README.md) · [Game Index](../../README.md)

2–12 players, no AI. With 2–3 players, the group plays cooperatively against an automated Blue team that flips its own cards; with 4 or more players, Red and Blue compete head-to-head. In the lobby, players can call `join_team` and `become_spy`, and the host can call `randomize_teams`. In `set_options`, `quick` enables a 4×4 quick board and `double_agent` increases the count to two assassins. Defaults are 5×5 with one assassin.

## Source & Assets

[codenames.py](../../../../games/codenames.py) handles actions, scoring, and per-seat `view(pid)` generation. [g_party.js](../../../../static/js/g_party.js) registers the UI under `GameRenderers.codenames`. Styles live in [party.css](../../../../static/css/party.css). Word lists live in the [shared word banks](../../../../core/wordbanks.py).

## Actions & State

Standard games deal 9 and 8 agents to the two teams, while quick games deal 6 and 5; the starting team has one extra agent. Read `Hub.getState().game`. In-game actions carry the current `match_id` and `step`. When `subphase=clue`, only the active team's spymaster can send `give_clue`; the clue `word` is up to 16 characters and cannot directly use an unrevealed board word. When `num` is 1–9, the team gets `num + 1` guesses; `0` grants up to 9 guesses.

During `guess`, operatives send `mark` to toggle team markers and `reveal` to confirm flipping a card (`idx` is 0-based). Flipping your own team's card consumes one guess; flipping a civilian or opponent card ends the turn. `end_turn` ends the turn early. The first team to uncover all of its agents wins; uncovering an assassin loses immediately. In co-op games, the system automatically flips one Blue card at each turn change.

## Implementation Notes

Keep the spymaster's local planned-card selection separate from operatives' team markers. Unrevealed card roles must stay hidden whenever the spymaster hides colors, loses window focus, refreshes, or reconnects. Session storage records only the current match identifier. For non-spymasters, every unrevealed card's `role` must be `hidden`, and `marks` must be visible only to teammates. Clear markers across turns and validate late duplicate flips with the server step number.

## Bilingual Interface

A room's `content_lang` is fixed at creation; switching the UI language does not swap the word deck. English rooms deal from `AGENTS` in [english_words.py](../../../../games/english_words.py), and English card labels adapt to card width. Both teams see the same words, while only spymasters see unrevealed colors. A clue cannot reproduce a covered card by changing capitalization, spaces, or punctuation, nor directly include an unrevealed English board word inside a clue phrase. In mixed-language sessions, original card words are preserved, while card colors and team markers remain isolated by role and team. Translations live in [party.js](../../../../static/js/i18n/party.js), and English layout overrides live in [en_party.css](../../../../static/css/en_party.css).

## Verification

1. Start games with 2, 4, and 6 players, checking unrevealed cards, team marks, and private spymaster planning for both spymasters and operatives. Hide colors, disconnect, and reconnect to verify colors stay hidden.
2. On mobile, tap a card then confirm; on desktop, navigate with arrow keys. Test duplicate reveals on the same step, hitting an assassin, and ending a turn voluntarily. At endgame, verify team assignments and the saved match recap.

Run the rule tests from the project root. In another terminal, start the local server following the [project README](../../../../README.md); browser tests require Chrome, Node.js, and `playwright-core`. The commands below assume the server was started with `python3 -B run.py 15929`.

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_codenames_quick.py'
python3 -B -m unittest discover -s tests -p 'test_round_modes.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/codenames
node qa/codenames_play.cjs
node qa/social_resume.cjs codenames
```

[Back to Game Index](../../README.md)
