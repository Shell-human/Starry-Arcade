# Undercover (undercover)

**English** · [简体中文](../../../games/undercover/README.md) · [Game Index](../../README.md)

4–15 players, no AI; seats lock once words are dealt. `set_options` selects `pack` from Everyday `classic`, Close calls `close`, Food & drink `food`, and Places `places`. Four to seven players have one spy; eight or more have two. `blank=on` turns one spy into a blank card. `tie=revote` enables a single runoff vote on ties; the default is `skip`.

## Source & Assets

The [room adapter](../../../../games/classic_party.py) connects to the [rules engine](../../../../games/_classic_engine.py), while [g_classic.js](../../../../static/js/g_classic.js) handles the lobby and shared sound effects. In-game UI lives in [g_mystery.js](../../../../static/js/g_mystery.js) and [mystery.css](../../../../static/css/mystery.css).

## Actions & State

Read `Hub.getState().game.classic`. In-game actions sent through `Hub.sendAction` carry the current `stamp` and `epoch`, tagging the match and phase respectively.

`uc_action` handles game actions. During `describe`, each player reads their own `word` from `players`, and `speaker` holds the current speaker's ID. `next_speaker` carries the live `speaker`, `round`, and `clue`. Only the active speaker can submit a clue—at most 48 characters, and after stripping whitespace it cannot contain their own word. The host may submit an empty turn on their behalf or send `to_vote` to advance to voting early.

Once in `vote`, surviving players send `vote` specifying another surviving seat in `target`; the host may call `force_vote`. During a runoff, votes are restricted to the tied leaders in `runoff`. A tie with no elimination still increments the round and clears `clues`. When a blank card is voted out, play transitions to `last_guess`, where that player can send `guess_word` with `word` to guess the civilians' word—guessing right in one shot wins immediately for the spies. Either the player or the host can send `waive_guess`.

Civilians win once all spies are eliminated. Spies win if surviving spies equal or outnumber surviving civilians. Restarting in the same room avoids repeating the previous word pair.

## Maintenance Notes

`speaking_order` avoids placing the blank card first in blank-card mode. Host actions must verify the current speaker and round. Until all votes are in, only voting progress and `my_vote` are exposed; resolution reveals only the vote tally distribution. Eliminated players' roles may be revealed, while everyone else's words remain hidden until the match ends. Personal word cards and notes auto-hide after 30 seconds, when switching to the background, after reconnecting, or on phase changes.

## Bilingual Interface

English word pairs live in `WORD_PACKS` in [english_friends.py](../../../../games/english_friends.py). Room `content_lang` is locked at creation, so switching the UI language does not swap the deck; all four themed packs draw from the room language. Other players never receive your word before the reveal. A blank card may make a final guess, and both English clue leak-prevention and blank-card spelling checks ignore case, spacing, and punctuation. Standalone words in a clue count as leaks while substrings inside another word do not—for example, if the secret word is `ice`, you may describe it using `nice`, but cannot write `I-C-E`. See [party.js](../../../../static/js/i18n/party.js) for translations and [en_party.css](../../../../static/css/en_party.css) for English layout rules.

## Verification

1. In a 4-player game, test saying the exact word directly, valid clues, changing votes, tied votes, and host early voting. Confirm opponent views never contain another player's word or individual ballot.
2. Run an 8-player blank-card match and verify first-speaker selection, runoff candidates, and both a successful and failed blank-card guess. Verify phone rotation, page refresh, and desktop rejoin never display the word card immediately.

Run the rule tests from the project root. Start the local server in another terminal per the [project README](../../../../README.md); browser cases require Chrome, Node.js, and `playwright-core`. The commands below assume the server is started with `python3 -B run.py 15929`. `EXPIRE=1` also verifies one 30-second auto-hide cycle.

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_mystery.py'
python3 -B -m unittest discover -s tests -p 'test_social_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/undercover
EXPIRE=1 node qa/mystery_play.cjs uc uc8
node qa/social_resume.cjs undercover
```

[Back to Game Index](../../README.md)
