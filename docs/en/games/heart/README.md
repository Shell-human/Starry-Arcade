# Forbidden Actions (heart)

**English** · [简体中文](../../../games/heart/README.md) · [Game Index](../../README.md)

3–15 players, no AI. In the lobby, `set_options` sets `mode=classic` for open play (allows late joins) or `three` for three strikes with a locked roster (settles as soon as anyone takes three hits). The `pack` deck option supports `all` (mixed), `voice` (voice only), and `motion` (gestures only). `redraw=once` gives each player one blind swap. Players judge triggers themselves; the page never captures audio or video.

## Source & Assets

The [room adapter](../../../../games/classic_party.py) connects to the [rules engine](../../../../games/_classic_engine.py), while [g_classic.js](../../../../static/js/g_classic.js) handles the lobby and shared sound effects. In-game UI lives in [g_friends.js](../../../../static/js/g_friends.js) and [friends.css](../../../../static/css/friends.css).

## Actions & State

Read `Hub.getState().game.classic`. In-game actions sent through `Hub.sendAction` carry the current `stamp` and `epoch`, tagging the match and phase respectively.

`heart_deal` avoids cards currently in play at the table and prefers avoiding the last 12 dealt cards. `heart_action` handles in-game actions. During `playing`, each player can see only friends' cards. Tapping a friend's card sends `remind` with `target` and their `revision`; each player can nudge a given card at most once. The nudged player can ignore it with `dismiss` or self-report a hit via `hit` carrying their own `revision` and current `score`.

After a hit, the old card enters `last_hit` and `hits`, the player's hit count increases by one, and if the game is still running a new card is dealt. A blind `swap` does not reveal the old card and does not count as a hit. Replacing a card clears all reminders on that card. In open play, the host sends `finish_scores` to end the game; fewest hits wins, with ties allowed.

## Maintenance Notes

A player's own view must never expose their own `card` before game end. `reminders` are sent only to the nudged player. Leaving the window, reconnecting, or refreshing covers other players' cards until manually flipped open again. If a friend swaps cards mid-game, dismiss any stale nudge confirmation dialog. While the hit history modal is open, append new events live while keeping only the most recent 36 revealed entries.

## Bilingual Interface

English action and speech cards live in `HEART_PACKS` in [english_friends.py](../../../../games/english_friends.py), organized into dedicated English verbal and action decks. Room `content_lang` is locked at creation, so switching the UI language does not swap the deck, change cards, or flip hidden cards. You see other players' cards while your own stays secret until revealed, and private nudges remain visible only to their recipient. See [party.js](../../../../static/js/i18n/party.js) for translations and [en_party.css](../../../../static/css/en_party.css) for English layout rules.

## Verification

1. Add a player mid-game in open play and verify every view shows only other players' cards. Keep hit history open while a friend takes a hit and confirm the new record appears right away.
2. In a three-strikes game, perform a blind swap while another player has the nudge dialog open and verify the stale dialog closes. Separately verify private nudges, dismiss, hiding cards, page refresh, and final standings after the third hit.

Run the rule tests from the project root. Start the local server in another terminal per the [project README](../../../../README.md); browser cases require Chrome, Node.js, and `playwright-core`. The commands below assume the server is started with `python3 -B run.py 15929`.

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_friend_table.py'
python3 -B -m unittest discover -s tests -p 'test_social_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/heart
node qa/friends_play.cjs heart
node qa/social_resume.cjs heart
```

[Back to Game Index](../../README.md)
