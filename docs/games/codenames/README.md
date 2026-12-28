# 行动代号（codenames）

2–12 人，无 AI。两至三人合作对抗自动翻牌的蓝队，四人以上红蓝对抗。准备区可 `join_team`、`become_spy`，房主可 `randomize_teams`。`set_options` 的 `quick` 启用 4×4 快局，`double_agent` 增至两名杀手。默认 5×5、单杀手。

## 源码与资源

[codenames.py](../../../games/codenames.py) 处理动作、计分和按座位生成的 `view(pid)`。[g_party.js](../../../static/js/g_party.js) 在 `GameRenderers.codenames` 注册界面。样式见 [party.css](../../../static/css/party.css)。词表见[共用词库](../../../core/wordbanks.py)。

## 动作与状态

常规局两队各 9、8 名特工，快局各 6、5 名，先手多一名。读 `Hub.getState().game`。局内动作附当前 `match_id` 和 `step`。`subphase=clue` 时只有本队队长能 `give_clue`，提示 `word` 最多 16 字，不能直接使用未翻牌面词。`num` 取 1–9 时可猜次数为该数字加一，0 给九次。

`guess` 时队员发 `mark` 切换同队标记，`reveal` 确认翻牌，`idx` 从 0 起。己方牌消耗一次机会，路人或对方牌结束本轮。`end_turn` 可主动结束。先揭齐本队特工获胜，翻到杀手立即输。合作局每次换回合系统翻开一张蓝牌。

## 改动时注意

队长的本机备选词与队员标记分开。队长盖底色后、窗口失焦、刷新或重连时都要隐藏未翻角色。会话存储只记本局标识。普通成员的未翻牌 `role` 必须为 `hidden`，`marks` 仅同队可见。清理跨轮标记，并对迟到的第二次翻牌使用服务端步号校验。

## 复测

1. 以 2、4、6 人开局，分别核查队长与普通成员的未翻牌、标记和私下备选。盖住底色后断线，回座仍应保持遮挡。
2. 手机点牌后确认，电脑用方向键移动，测试同一步重复翻牌、踩杀手与主动结束。终局核对阵营及保存的战报。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。

```sh
python3 -B -m unittest discover -s tests -p 'test_codenames_quick.py'
python3 -B -m unittest discover -s tests -p 'test_round_modes.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/codenames
node qa/codenames_play.cjs
node qa/social_resume.cjs codenames
```

[返回游戏索引](../../README.md)
