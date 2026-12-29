# Languages & Assisted Rounds

**English** · [简体中文](../LANGUAGES.md)

[Main README](../../README.md) · [All 43 Games](README.md) · [Room Hub](../../core/hub.py) · [Round Settlement](../../core/rounds.py)

## Playing with Friends in Different Languages

1. Open the [Chinese lobby](http://127.0.0.1:15929/?lang=zh) or the [English lobby](http://127.0.0.1:15929/?lang=en), or click the globe button on the home screen. Inside a room, switch languages from the top bar button or the **More** menu (on portrait phones, the switcher moves into **More** first).
2. `?lang=en` and `?lang=zh` also work with invite links and direct game links. A first-time visitor can follow the host's language without overwriting a previously saved preference.
3. **Choose the deck language before creating the room.** Players in the same room can each use a different interface language. Switching your UI language, changing games, reconnecting, or transferring the host role all keep the room's original deck. To switch prompts or word banks to the other language, change language and create a new room.
4. Player nicknames, chat messages, sketch albums, custom prompts, manually entered rosters, and player-submitted clues stay verbatim in the language players typed. Hidden words, partner hints, and answers are sent only to the relevant seats. English Word Bomb plays by letter combinations, with all players sharing the same dictionary.
5. Each browser stores its interface preference in `starry.lang`. Clearing site data also erases local seat-recovery records, so use the in-page button whenever you only want to change language.

## When a Round Is Marked Assisted

- **Supported tabletop games (7):** Dou Dizhu, Guandan, Sichuan Mahjong, Chess, Spell Clash, Island Settlers, and Gem Market count eligible decisions per seat. Autoplay, disconnect takeover, and explicitly selecting a hint then submitting the exact move matching the referee's recommendation count as assisted. Forced actions (such as having no legal cards to play) are excluded. Independently choosing a move that happens to match the recommendation does not count as assisted.
- **Cooperative Minesweeper:** Counts valid reveals and final correct flags. One action that opens an entire blank area counts as a single decision. Only clues in cooperative mode mark hint adoption. Hint reporting relies on the standard client—this is a friendly-room rule, not an anti-cheat mechanism.
- **Threshold and scoring:** When strictly more than half of a seat's eligible decisions are assisted, the table result, team progress, teammate rewards, and penalties are preserved, but that seat earns no personal win and no positive room points; **My Matches** and the match keepsake ticket display an **Assisted** badge. Exactly half is not restricted.
- **Real-time and arcade games:** Each game checks for active play—for example, steering after each Snake respawn, moving into position in Arcade Tennis, or choosing your own shots in competitive 3D Pool. Tutorials and solo practice tools remain available with assistance. A no-contest round with zero active play cannot award a win badge. Normal team division of labor, opponent mistakes, and luck-driven wins in multiplayer matches can still occur.
- **Party word and quiz games:** Word Bomb, Code Intercept, and Bluff Quiz each enforce their own timeout settlement rules. Wavelength requires picking a dial position before locking in, and its cooperative target score is `rounds × 2`. See the [game guides](README.md) for full details.

## Maintenance & Testing

| File | What to Watch When Editing |
| --- | --- |
| [server.py](../../server.py), [core/hub.py](../../core/hub.py) | `POST /api/v2/create` accepts `lang`. Only `en` selects English. A missing or invalid value uses `zh`. Use `content_lang` from room info or state. Never accept a per-seat deck override. |
| [lang.js](../../static/js/i18n/lang.js), [assets.py](../../core/assets.py) | Keep protocol keys and button values stable. English bundles are loaded on demand. Translate the display layer. Use `data-i18n-skip` for player text and `ArcadeLang.source(node)` for comparisons in animation loops. |
| [common](../../static/js/i18n/common.js) · [tables](../../static/js/i18n/tables.js) · [party](../../static/js/i18n/party.js) · [arcade](../../static/js/i18n/arcade.js) · [sports](../../static/js/i18n/sports.js) | Match complete phrases before variable fragments. Check toast messages, screen reader labels, canvas measurements and exports. Tag system messages with the game that produced them. |
| [lobby](../../static/js/lobby.js) · [guides](../../static/js/i18n/playbook.js) · [lessons](../../static/js/i18n/lessons.js) | Add English titles and search aliases, rules and both practice variants. Test a cold profile, mixed seats and the narrow layout. |
| [words](../../games/english_words.py) · [quiz](../../games/english_quiz.py) · [friends](../../games/english_friends.py) | Select shared content on the server. Keep answers and role information private until revealed. Test case, punctuation, spelling and repeated guesses. |
| [arcade](../../games/participation.py) · [tables](../../games/desk.py) · [mines](../../games/minesweeper.py) | Check idle, forced, assisted and independent actions separately. A tied or disqualified leader must not promote another seat by accident. |
| [regression](../../qa/language.cjs) · [party](../../qa/party_locale.cjs) · [walk](../../qa/walk.cjs) | Use a disposable loopback instance. Recheck seat identity, connection count, chat drafts, invitations, history and exports. |

Run the Python tests with `python -m unittest discover -s tests`. For browser checks, start `python run.py 15929` and install the developer dependencies and Chrome as described in the [main README](../../README.md). Use a second terminal from the project root. These commands use POSIX shell syntax:

```sh
export HOST=http://127.0.0.1:15929
node qa/language.cjs
node qa/party_locale.cjs
UI_LANG=en STRICT_LANG=1 SWITCH_LANG=1 node qa/walk.cjs
UI_LANG=en node qa/learn.cjs
UI_LANG=en node qa/rounds.cjs
node qa/active_sports.mjs
```

Browser tests simulate touch. Before changing interaction timing, also check a physical phone where possible. Update the corresponding [game guide](README.md) and regenerate the component archive with `python notices.py` after editing its adapters in a full source checkout.
