# Arcade Sound Effects Maintenance

**English** · [简体中文](../SOUND.md)

All 43 entries share a single event-driven sound-effects system. Inside any room or party tool, click the speaker button in the top-right corner to toggle audio on or off. Browsers require a genuine click, tap, or keypress first. Unmuting plays a brief confirmation chime. Backgrounding the tab or muting cuts off both currently playing and scheduled sounds. The mute state is saved per browser in `party_muted`, synchronized across same-origin tabs, and kept independent for every other player.

## Where to Edit

1. [Sound bank](../../static/js/sound_bank.js): `render(id)` synthesizes mono 32 kHz PCM on demand. When adding a new sound, update both `recipes` and the peak caps in `effects`. Avoid long tails, sustained tones, or external assets.
2. [Playback controller](../../static/js/sound.js): creates the `AudioContext` on an authentic user gesture and caches each `AudioBuffer` by sound ID. The player enforces per-sound rate limits, a concurrency cap, and a master bus compressor. Each cue uses a fresh `BufferSource` and normally lets it finish naturally. To stop playback early, only call `stop()` on sources where `start()` succeeded. Never use timers to replay missed historical events when the user returns to the tab.
3. [Lobby hub](../../static/js/hub.js): exposes `Hub.sfx(id)` and `Hub.soundButton()`. Initial room-join snapshots and reconnect resync snapshots stay silent. Typically the hub triggers match start and win/loss cues: the final move plays first, and the settlement cue is delayed by 160 ms. Card-dealing games control their own start timing inside their renderers. After making changes, bump the script version in [index.html](../../static/index.html) accordingly. The tabletop module also uses [dynamic imports](../../static/js/g_desk.js).
4. Individual game renderers diff consecutive public states—watch for same-game rematches, game switches, and initial room entry. Selection and aiming feedback must play only for the acting player. Private votes, hidden roles, and other players' concealed cards must never leak through distinct sound effects. Frame-driven games should rate-limit continuous collisions, rapid fire, and duplicate packets.

## Examples

- [Gomoku](games/gomoku/README.md) plays once per confirmed move count and stone color. Clicking an occupied intersection, undoing, and dragging the replay scrubber stay silent; auto-replay plays step by step. Black and white stones share the wooden board's low-frequency thud, while white stones have a slightly brighter contact transient.
- [Card tables](../../static/js/g_poker_plus.js) distinguish chips, checks, folds, and community card reveals. [Party tools](../../static/js/g_classic.js) preserve player lists and draw bags when toggling sound.
- [Arcade games](../../static/js/g_arcade.js) and [sports games](../../static/js/g_sports.js) trigger sound only on discrete events rather than on every render-loop frame. Audio runs purely on the existing protocol—the server never transmits audio.

## Local Regression Tests

The source distribution includes dedicated QA scripts. With Chrome, Playwright Core, and project dependencies installed, start `python3 run.py 15929` in one terminal, then run the following from the repository root in a second terminal:

```sh
export HOST=http://127.0.0.1:15929
node qa/sfx_bank.cjs
node qa/sfx_boards.cjs
node qa/sfx_tables.cjs
node qa/sfx_arcade.cjs
node qa/sfx_social.cjs
node qa/entrances.cjs
```

The Gomoku check samples after the browser's master bus compressor to verify that normal stone placement produces audio output and that muted mode yields zero peak amplitude. Multiplayer scenarios run in isolated Chrome sessions, and certain rare hands are verified using client-side state copies. Browser touch emulation covers pointer events and viewport sizes; on physical devices, also check recovery from incoming-call interruptions, system mute switches, and Bluetooth headset switching.
