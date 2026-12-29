# Avalon (avalon)

**English** · [简体中文](../../../games/avalon/README.md) · [Game Index](../../README.md)

5–10 players, no AI; seats lock once the game starts. Merlin and Assassin are mandatory, and Percival and Morgana are enabled by default. In the lobby, the host uses `av_settings` with `settings` to toggle `percival`, `morgana`, `mordred`, `oberon`, and `lady`. `av_validate` validates role counts—in a 5-player game, Mordred cannot be added when Morgana is already enabled.

## Source & Assets

The [room adapter](../../../../games/classic_party.py) connects to the [rules engine](../../../../games/_classic_engine.py), while [g_classic.js](../../../../static/js/g_classic.js) handles the lobby and shared audio. In-game UI lives in [g_mystery.js](../../../../static/js/g_mystery.js) and [mystery.css](../../../../static/css/mystery.css).

## Actions & State

Read `Hub.getState().game.classic`. In-game actions sent through `Hub.sendAction` carry the current `stamp` and `epoch`, marking the match and phase respectively.

`av_action` handles gameplay actions, while `pending`, `team_size`, and `proposal` inside `classic.avalon` describe the current quest. During `reveal`, the game moves to `propose` once everyone sends `ready` (or the host sends `force_propose`). The leader sends `propose` with `team` containing the exact required number of distinct valid seat IDs. Every player sends `vote` with `approve`; passing requires a strict majority, and ties rotate the leader. Five consecutive rejections award victory to Evil.

Once approved, team members send `quest` with `success`; Good players can only vote success. With 7 or more players, Quest 4 requires two fail votes to sabotage. When Lady of the Lake is enabled and the match has not yet been decided after Quests 2–4, the holder can inspect and transfer the token via `lady`, where `target` cannot be any previous holder.

Three failed quests win for Evil. After three successful quests, the Assassin may still call `assassinate` with `target`—eliminating Merlin turns the victory over to Evil. At endgame, `winner_key` is `good` or `evil`.

## Implementation Notes

Individual team ballots are written to `decisions` only after all votes have been collected. Quest votes remain permanently anonymous, publishing only the fail count in `quest_results`. `knowledge`, `my_role_key`, and `lady_results` belong strictly to the viewer. Merlin cannot see Mordred, and Oberon and the other Evil players cannot see each other. Role cards, private notes, and secret choices collapse on window blur, reconnection, phase change, or after 30 seconds. Public backgrounds and audio must never hint at personal alignment.

## Bilingual Interface

Role names, private guidance, public votes, and quest outcomes follow the interface language. A language change must preserve roles, private notes, the current leader, and submitted votes. Localization operates solely on data already authorized for each player—public views never expose private roles, alignments, individual quest ballots, or private notes. Translations live in [party.js](../../../../static/js/i18n/party.js), and English layout overrides live in [en_party.css](../../../../static/css/en_party.css).

## Verification

1. In a 5-player game, open each player's role card, disconnect, and reconnect; verify cards do not auto-reveal and private notes are never shared with other seats. Test both five consecutive rejections and assassination after three successful quests.
2. In a 7-player game, check Lady of the Lake succession rules, the Quest 4 two-fail threshold, team voting, and assassination. Inspect public records at endgame to confirm no individual quest choices appear.

Run the rule tests from the project root. In another terminal, start the local server following the [project README](../../../../README.md); browser tests require Chrome, Node.js, and `playwright-core`. The commands below assume the server was started with `python3 -B run.py 15929`. `EXPIRE=1` verifies one 30-second auto-hide cycle.

```sh
python3 -B -m unittest discover -s tests -p 'test_mystery.py'
python3 -B -m unittest discover -s tests -p 'test_social_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/avalon
EXPIRE=1 node qa/mystery_play.cjs av av7
node qa/social_resume.cjs avalon
```

[Back to Game Index](../../README.md)
