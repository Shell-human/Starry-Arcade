# Battleship (battleship)

**English** · [简体中文](../../../games/battleship/README.md) · [Game Index](../../README.md)

The [room creation endpoint](../../../../server.py) takes `{"game":"board","subgame":"battleship"}`, and the room's `game_id` is `board`. Matches are fixed at 2 players and can add 1 AI bot. Each side deploys five ships of lengths 5, 4, 3, 3, and 2 on a 10×10 sea grid. Every ship must form an unbroken horizontal or vertical line with no overlap and stay within bounds. Fleets are randomly generated at the start of a match, and AI confirms automatically. Once both sides are ready, a randomly chosen player fires first.

## Where to Edit

[BoardHallGame on the server](../../../../games/boards.py) handles rules and scoring. [Rendering and interaction](../../../../static/js/g_boards.js) are dispatched by `GameRenderers.board`, paired with the [board stylesheet](../../../../static/css/boards.css). Ships, radar squares, and hit states are built with buttons and CSS. When modifying touch deployment, check ship selection, rotation, and hover previews. [Room state dispatch](../../../../core/hub.py) must call `view(pid)` separately for each player.

## Actions & Responses

The examples below use `g = Hub.getState().game`. While `phase==="setup"`, send `randomize` to shuffle, or send `place_ships` with a `ships` array of five objects whose `cells` hold `[row, col]` coordinate pairs. Send `ready` to lock in your fleet. On their turn, the active player sends `Hub.sendAction("fire",{r:4,c:0,match_id:g.match_id,ply:g.move_count,branch:g.branch})` and checks `my_shots["4,0"]` for `hit`, `miss`, or `sunk`. A hit or sink grants another shot; a miss passes the turn.

Include the current position fields `match_id:g.match_id`, `ply:g.move_count`, and `branch:g.branch` when firing. Unsubmitted selections made while offline are not re-sent later. On reconnect, the server snapshot is authoritative, and sound effects missed while offline are not replayed.

## Deployment Feel & Replay

During setup, tap a ship name or its hull on the map, then tap a starting square to move it. You can drag to preview and switch orientation with the rotate button or the `R` key. Out-of-bounds or overlapping placements show a warning. On a keyboard, arrow keys move across the sea grid, and `Home` and `End` jump to the first and last usable squares. In portrait mode on phones, the confirm button sits below the enemy radar, and tapping "Expand fleet" opens your own sea chart.

During `setup`, `randomize`, `place_ships`, and `ready` must all carry your current `match_id` and `layout`. Each successful deployment change increments only your own `layout`, preventing stale layouts from overwriting or locking a newly adjusted fleet. During play, you can enable shot confirmation (`Enter` to confirm, `Esc` to cancel). The Hard-level bot uses [sonar](../../../../games/board_bots.py) to pick targets from ship lengths and its own hit history.

At game end, [BoardKit](../../../../static/js/board_kit.js) reconstructs fleet losses in actual hit order, and clicking "Key moves" jumps to sinking events. Image export displays both sides' board states at that point and hides nicknames by default.

## Pitfalls & Privacy

Shots are recorded per shooter. Once a ship is sunk, all of its hit cells must be marked `sunk` and `opp_remaining` decremented by one. `last_move` is ordered as shooter side index, row, and column. While a game is in progress, only return the player's own `my_ships`, known shot results, and remaining ship counts; target-hunting AI must also inspect only its own shot record. Enemy ship coordinates (`opp_ships`) and the full replay are exposed only after the match ends.

## Verification from Project Root

```sh
python3 -m unittest discover -s tests -p 'test_board_extras.py'
python3 -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
```

[test_cards_boards.py](../../../../tests/test_cards_boards.py) and [test_table_rounds.py](../../../../tests/test_table_rounds.py) should all pass. Deployment tests verify disconnected ships, locking, and consecutive hits. Privacy tests hit all 17 target cells one by one and confirm that the enemy fleet is never revealed before game over.

1. Start a match in two browsers. After one side confirms deployment, send a shuffle action and verify it is rejected. Inspect the other client's payload to confirm `opp_ships` is absent.
2. In a test room, place one player's 2-cell ship at `(4,0)` and `(4,1)`, and have the opponent hit both cells in a row. The shooter should keep the turn, with four enemy ships remaining. Firing again at either cell must be rejected and must not decrement the ship count again.

Browser testing requires Chrome and `playwright-core`. Start `python3 run.py 15929` in a separate terminal, then run the commands below from the project root. The [recovery test](../../../../qa/board_recovery.cjs) defaults to Chromium, and once installed you can also set `BROWSER` to `webkit` or `firefox`. Tests connect only to localhost, and screenshots are saved under `qa-results` by default.

```sh
node qa/fleet.cjs
node qa/board_play.cjs battleship
node qa/board_recovery.cjs battleship
```

[Back to Game Index](../../README.md)
