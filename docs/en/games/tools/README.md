# Party Tools (tools)

**English** · [简体中文](../../../games/tools/README.md) · [Game Index](../../README.md)

A local-only toolkit listed in the lobby for 1–20 people, designed for sharing a single phone or computer—no AI, room code, host, or cross-device sync. Lobby player counts are for filtering only. Rosters, options, results, and countdowns stay on the current page.

## Source & Assets

The [registry](../../../../games/__init__.py) sets `client_only=true`. The [lobby entry](../../../../static/js/hub.js) directly calls `GameRenderers.openTools()` in [g_tools.js](../../../../static/js/g_tools.js). UI styles live under `.pt-` rules in [classic.css](../../../../static/css/classic.css). Both the [room creation endpoint](../../../../server.py) and [room switcher](../../../../core/hub.py) reject creating a room for this local-only tool.

## Actions & State

- Dice are handled by `roll` with 1–8 dice. Tap a die to hold it; rolling is disabled when all dice are held. `history` retains only the last five totals. `coin` tracks heads/tails counts and lists the last twelve flips.
- `spin` supports both flicking/dragging and button activation, with one option per line (2–48 items). The wheel chooses the winning index first, then stops with that sector's center aligned to the top pointer. With more than twelve items, the wheel displays numbers while the list and result show full text. No-repeat mode distinguishes entries by line number.
- `resetBag` appends original indices to duplicate names. In no-repeat mode, `pick` refills the bag automatically once empty. `group` shuffles names and deals them round-robin across teams, with up to ten teams and never more teams than people. Groups can be copied, and the player list can be sent to the prize wheel.
- `clock` supports preset durations or custom whole-second values from 1 to 5999. `present` opens full-screen timer mode, where Space or buttons pause, resume, and restart. Closing full-screen mode keeps the timer running, with remaining time synced in the top timer tab.

## Maintenance Notes

`tick` calculates elapsed time from wall-clock timestamps rather than decrementing per timer callback, immediately resyncing when returning to the foreground. Leaving the tools calls `cleanup` to cancel animation frames, timers, and page-visibility listeners. Options lock while spinning, and changing the roster or repeat mode resets the draw bag. Navigating to a tool section must not auto-focus text inputs so mobile keyboards do not obscure controls.

## Bilingual Interface

These tools run entirely in the current tab. Switching the interface language updates only built-in wheel presets while keeping custom entries, drawn tickets, held dice, team membership, and any running clock intact. Exiting the page removes the `starry-language` listener. See [party.js](../../../../static/js/i18n/party.js) for translations and [en_party.css](../../../../static/css/en_party.css) for English layout rules.

## Verification

1. Complete a full pass on mobile, desktop, and compact screens. Test holding dice, resetting coin tallies, 13-item and 48-item wheels, drawing with duplicate names, and splitting teams when the headcount does not divide evenly. Confirm the sector under the pointer matches the announced result.
2. Test full-screen timer mode in landscape, portrait, and tablet layouts, checking remaining time after switching sections. Try `0`, `6000`, and decimals to confirm invalid values are rejected. Pause, resume, let the timer expire, and leave back to the lobby to confirm timing stops.

Start the local server per the [project README](../../../../README.md), then run the browser test from the project root in another terminal (requires Chrome, Node.js, and `playwright-core`). The commands below assume `python3 -B run.py 15929`. Add `SCREEN_ONLY=1` to check only the timer panel.

```sh
export HOST=http://127.0.0.1:15929 OUT=qa-results/tools
node qa/tools_play.cjs
```

For cross-language multiplayer and language-switch regression checks, see [party_locale.cjs](../../../../qa/party_locale.cjs) and run `node qa/party_locale.cjs` against the local environment above.

[Back to Game Index](../../README.md)
