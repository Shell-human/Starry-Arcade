# Arcade Tennis (webtennis)

**English** · [简体中文](../../../games/webtennis/README.md) · [Game Index](../../README.md)

1–2 human players; solo play automatically adds an AI opponent. Choose among Bay Hard, Sunset Clay, and Shade Grass courts in the lobby—clay bounces higher and slower while grass stays lower and faster, visibly changing timing and feel.

| Mode | Rules |
| --- | --- |
| `match` (Versus) | Each game requires at least 4 points with a 2-point lead. Choose 1-game decider, first to 2, or first to 3 games (multi-game sets also require a 2-game lead, capped at target + 2). Solo mode includes selectable bot difficulty. |
| `rally` (Co-op Rally) | Hit 8, 16, or 24 consecutive returns together within 60 seconds. Drops reset the streak; the longest streak decides success, rewarding both players when cleared. |

## Playing Your First Rally

- **Desktop**: WASD or Arrow keys to move and aim, Space to swing, K to lob, C to toggle court position arrows.
- **Mobile**: Joystick or touch-hold on the court to move, right-side buttons to swing and lob. Watch your player's side—standing left aims right, standing bottom aims up (compact portrait screens may still lay out the court horizontally).
- Holding Serve auto-swings at standard power. For stronger serves, tap once to toss and tap a second time as the white dot enters the gold zone (with reduced motion enabled, time the second tap to the lit arc). Serves have a 12-second shot clock; faulting the first serve grants a second serve, while a double fault concedes the point.
- Serves must bounce once before return. Yellow rings mark predicted landing spots; your player and swing button light up when the ball enters strike range. Release between swings, then hold to charge and steer direction for placement.
- Solo pauses with P (refreshing a solo match prompts Resume on rejoin). Multiplayer matches continue ticking—verify seat ownership and hint settings after reconnecting.

## Maintenance Entry Points

`WebTennisGame` in [sports rooms](../../../../games/sports.py) manages `gamesToWin`, `difficulty`, `mode`, `court`, and `goal`. The [Node referee](../../../../vendors/sports/referee.mjs) and browser share [sim.js](../../../../static/packs/sports/sim.js). [Stroke physics](../../../../static/packs/sports/webtennis/src/game/sim.js), [ball flight](../../../../static/packs/sports/webtennis/src/game/flight.js), [scoring state](../../../../static/packs/sports/webtennis/src/game/state.js), and [constants](../../../../static/packs/sports/webtennis/src/constants.js) define all rulings. Serve apex is `TOSS_APEX` (second tap must preserve the preceding release event); the [serve lesson](../../../../static/js/learn/sports.js) matches the 33-frame apex (~0.55s at 60 fps).

In [g_sports.js](../../../../static/js/g_sports.js), `sport_input.mask` assigns `16` to Swing, `32` to Lob (setting both `16` and `32`), and `64` strictly to displaying suggested return spots (neutral input with hints enabled is `64`). Each `sport_frame` advances two 60 Hz ticks, with `sport_sync` checkpoints recovering dropped frames. In Match mode, `points` tracks current game score and `game.result.scores` tracks games won; in Rally mode, `scores` counts valid returns per player, `bestRun` holds the longest streak, and `cleared` grants goal rewards.

Rendering and styling modules: [renderer.js](../../../../static/packs/sports/webtennis/src/render/renderer.js), [court.js](../../../../static/packs/sports/webtennis/src/render/court.js), [sprites.js](../../../../static/packs/sports/webtennis/src/render/sprites.js), [sports.css](../../../../static/css/sports.css), [sports_review.js](../../../../static/js/sports_review.js), and [MIT License](../../../../static/packs/sports/webtennis/LICENSE).

## Hints & Participation Rules

White circles and arrows mark recommended return spots—move into the circle, press Swing to plant, and aim. Release between every return and point change; holding keys never auto-swings or auto-serves continuously. Solo rally partners alternate feeds across both sides. Disconnecting clears held buttons and bots never take over human seats.

The referee populates `game.result.entered` from real ball strikes. Opponent double faults still update the scoreboard, but a player who never touches the ball cannot claim a win (`noContest=true` records no win). Both players must strike the ball in Rally mode to share the clear reward. [active_sports.mjs](../../../../qa/active_sports.mjs) tests idle matches, held keys, and disconnects; [tennis_driver.mjs](../../../../qa/tennis_driver.mjs) is QA-only.

[English terminology](../../../../static/js/i18n/sports.js) and [replays](../../../../static/js/sports_review.js) share match vocabulary. Toggle languages during play or replay and verify player nicknames, timeline progress, and exported match cards.

## Verification

Run from the project root. Browser scripts use Playwright Core with local Chrome (`python3 run.py 15929` in another terminal).

```sh
node qa/active_sports.mjs
UI_LANG=en node qa/net_play.cjs first teach duo
python3 -m unittest discover -s tests -p 'test_sports.py'
node qa/arcade_focus.cjs webtennis
node qa/tennis_physics.mjs
node qa/net_play.cjs first timeout pair teach duo
node qa/sports_controls.cjs webtennis
node qa/sport_math.cjs webtennis
```

In [net_play.cjs](../../../../qa/net_play.cjs), `first` checks that timed manual serves outperform auto-serves, `timeout` tests double faults, `pair` checks portrait/landscape PvP, and `teach`/`duo` cover solo and two-player rallies. [tennis_physics.mjs](../../../../qa/tennis_physics.mjs) verifies side swaps, serves, deuce, bounces, and surface differences across all three courts.

[Back to Game Index](../../README.md)
