# Werewolf (werewolf)

**English** · [简体中文](../../../games/werewolf/README.md) · [Game Index](../../README.md)

6–15 players, no AI; seats lock once the game starts. `ww_setup` assigns roles based on player count and displays `lineup` in the lobby. A 6-player game has two Werewolves, Seer, Witch, and two Villagers; 7 players add the Guard, and 8+ players add the Hunter. The host can use `set_options` to change `tie` from the default `skip` to `revote`.

## Source & Assets

The [room adapter](../../../../games/classic_party.py) connects to the [rules engine](../../../../games/_classic_engine.py), while [g_classic.js](../../../../static/js/g_classic.js) handles the lobby and shared audio. In-game UI lives in [g_mystery.js](../../../../static/js/g_mystery.js) and [mystery.css](../../../../static/css/mystery.css).

## Actions & State

Read `Hub.getState().game.classic`. In-game actions sent through `Hub.sendAction` carry the current `stamp` and `epoch`, marking the match and phase respectively.

`ww_action` handles gameplay actions. During `role`, players send `ready` and the host starts night via `begin_night`; surviving night roles act in order: Guard, Werewolves, Witch, Seer. Each night ability uses `night_act`. The Guard can protect themselves but cannot protect the same player on consecutive nights. Werewolves pick a non-wolf `target`, breaking ties randomly among top-voted targets. The Witch sets `choice` to `save`, `poison`, or `pass`; each potion can be used once, and self-saving is allowed only on Night 1. The Seer inspects using `target`.

Daytime reads `dawn`. During `day_vote`, send `vote` with `target` (empty to abstain); votes may be changed until all votes are in. When runoff voting is enabled, a tie for highest votes enters `runoff` listing the tied nominees for a single runoff vote; another tie or unanimous abstention exiles nobody. During `hunter`, `hunter_id` sends `hunter_shot` to pick a target or pass.

`ww_kill` evaluates win conditions before scheduling the Hunter's shot. The Village wins if all Werewolves are eliminated; the Pack wins if all special roles are eliminated, all Villagers are eliminated, or surviving Werewolves equal or outnumber the remaining players. At endgame, `winner_key` is `village` or `pack`.

## Implementation Notes

`wolf_votes` is visible only to Werewolves at night, `witch.tonight_target` is visible only while the Witch is acting, and the Seer's `checks` holds up to 12 entries. Public vote records publish totals only. Private roles, actions, and notes live under `.my-private` and collapse on window blur, reconnection, phase change, and after 30 seconds. Day and night backgrounds are determined strictly by the public phase.

## Bilingual Interface

Role cards and night instructions are localized per viewer according to the current interface language. Secret actions, pack choices, and Seer checks remain strictly restricted by the server. Switching languages never advances the night, alters action order, or reveals night results early. Translations live in [party.js](../../../../static/js/i18n/party.js), and English layout overrides live in [en_party.css](../../../../static/css/en_party.css).

## Verification

1. In a 6-player game across phones and desktops, verify role cards, Seer check history, Witch pass behavior, and night turn order. Disconnect with a private card open and verify it stays hidden on reconnect.
2. In an 8-player game, test Guard consecutive-night restrictions, the Hunter, runoff ties, and abstentions. Play through both Pack and Village victories, verifying deaths, anonymous vote tallies, and match recaps.

Run the rule tests from the project root. In another terminal, start the local server following the [project README](../../../../README.md); browser tests require Chrome, Node.js, and `playwright-core`. The commands below assume the server was started with `python3 -B run.py 15929`. `EXPIRE=1` verifies one 30-second auto-hide cycle.

```sh
python3 -B -m unittest discover -s tests -p 'test_mystery.py'
python3 -B -m unittest discover -s tests -p 'test_social_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/werewolf
EXPIRE=1 node qa/mystery_play.cjs ww ww8
node qa/social_resume.cjs werewolf
```

[Back to Game Index](../../README.md)
