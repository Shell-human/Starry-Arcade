# Guandan (guandan)

**English** · [简体中文](../../../games/guandan/README.md) · [Game Index](../../README.md)

Room key: `guandan`. `GuandanGame` is fixed at 4 players and can fill empty seats with AI bots. Seats 0 and 2 form one team; seats 1 and 3 form the other. Two decks are dealt so each player gets 27 cards. In the lobby, `startLevel` can be set to `2`, `8`, or `12` (Q), defaulting to `2`. `tribute` (tribute and return) is enabled by default.

## Entry Points & Architecture

[Room registry](../../../../games/__init__.py) → [Server table](../../../../games/desk.py) → [DeskPark rules & AI](../../../../vendors/desk/engine.cjs). The room process holds the full hand state and spawns a shared Node.js process on demand to run rules. Action dispatch lives in the [room message handler](../../../../core/hub.py), preserving the [MIT license](../../../../static/packs/desk/LICENSE.txt).

The [table UI](../../../../static/js/g_desk.js) and [layout styles](../../../../static/css/desk.css) are shared with Sichuan Mahjong; Guandan uses `table(false)` and `.ds-gd`. SVG playing cards, keyboard range selection, hint matching, and the live play log are provided by the [table toolkit](../../../../static/js/table_kit.js) and [shared styles](../../../../static/css/toolkit.css). `resolveGd` in the [browser hand-pattern module](../../../../static/packs/desk/patterns.js) previews card combinations, and the server re-validates on submission.

## Actions & Responses

In the [browser hub client](../../../../static/js/hub.js), `g = Hub.getState().game`, and `v = g.desk` is the current seat's visible state. Every submitted decision must include the latest `g.key`. Players toggle autoplay with `desk_auto`, and the host fills empty seats with `desk_fill`.

When `v.phase === "playing"`, `v.active` is true, and `v.lastPlay` is empty, lead a single card with `Hub.sendAction("play",{cards:[v.hand[0].id],key:g.key})`. Following plays must beat `v.lastPlay.pattern`, or send `pass`. `v.moves` supplies up to 80 hint candidates; manually selecting cards can still form other legal combinations.

The engine submits tribute automatically. During the `tribute` return phase, send `return` with a single `card` ID, preferring non-jokers of rank 10 or lower. If the tribute-paying side holds both Big Jokers between them, tribute is blocked. When the 1st-place player's partner finishes 2nd, 3rd, or 4th, the team levels up by 3, 2, or 1 ranks respectively. When playing their own A level, finishing 1st while your partner avoids 4th wins the match.

## Interaction & Privacy

- Low Joker and High Joker have `rank` values `16` and `17`. Pattern strength `main === 15` represents the current level rank; for straights and consecutive runs, `main` is the highest natural rank. In low straights, A counts as 1. Level-rank Hearts act as wild cards and can substitute for any non-joker card.
- Suit sorting, swipe-selection, and drag-back shrinking all work by entity ID. Because two decks contain identical card faces, `matchMoves` replaces a duplicate only when both rank and suit match, preserving the exact card the player tapped. Never substitute by rank alone, or you could break a straight flush or swap in the wrong wild card.
- Players can preselect combinations while waiting. Long-pressing zooms a card, and dragging across rows shrinks the selection when pulled back. On a keyboard, arrow keys, `Home`, and `End` move focus, and holding `Shift` extends the selection. Keep `#ds-hand` intact when the hand has not changed so other players' actions do not interrupt drag-selection. Closing the log modal must not clear preselected cards.
- When someone is down to one or two cards, their remaining count is highlighted in cyan for teammates and orange for opponents. Once a player goes out, only the play log remains below. Opponent visibility comes from `handCounts`, played cards, and public tribute cards. The last 16 plays in `g.plays` record only public plays and passes; `revealed` is populated only at hand end.

## Personal Credit & Language Switching

The [table arbiter](../../../../games/desk.py) tracks accepted valid decisions per hand for each human player. If autoplay, offline bot takeover, and verbatim adoption of the first full recommendation together exceed half of a player's decisions, that seat is marked as assisted. The client sends `adopted: true` only on direct adoption, and the server verifies it against that turn's recommendation; making the same choice manually is not flagged. Assisted seats keep their table scores and normal deductions, but receive no personal win credit or room point bonus. The room inspects `winner.ids` and `winner.assisted`. Selecting hand cards before requesting a hint or cycling to another legal play counts as manual play. Forced passes when no play can beat the table and freely leading your very last card are excluded from decision counts. Teams still level up normally, and partners are evaluated individually. When scrolled to older entries in the play log, live updates must finish English formatting before preserving scroll position.

Use `?lang=en` to view Guandan; you can switch back to Chinese mid-game. Keep protocol fields unchanged when editing [English strings](../../../../static/js/i18n/tables.js) or [English layout styles](../../../../static/css/en_tables.css), and re-run the [personal credit tests](../../../../tests/test_desk_credit.py).

## Verification from Project Root

The full-match script runs 4 independent browser sessions across 3 consecutive hands, checking total card counts, hand patterns, duplicate-card hints, play history, scoring, and leveling up. Tribute, blocked tribute, and bombs depend on the deal and can be re-run if not triggered. The recovery script additionally tests duplicate copies, keeping drag-selection intact when opponents pass, focus handling, WebSocket reconnection, and full page refreshes.

Prepare Python and Node.js as described in the [project README](../../../../README.md). Browser tests in the source package require Chrome and `playwright-core`. Start `python3 -B run.py 15929` in a separate terminal, then run the commands below from the project root.

```sh
python3 -B -m unittest discover -s tests -p 'test_extended.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/guandan
node qa/guandan_play.cjs
node qa/desk_resume.cjs guandan
```

Once the corresponding Playwright browser is installed, you can prefix the last command with `BROWSER=webkit` or `BROWSER=firefox`. The touch-drag script in the full-match suite uses the Chrome DevTools Protocol.

[Back to Game Index](../../README.md)
