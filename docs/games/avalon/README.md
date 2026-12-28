# 阿瓦隆（avalon）

5–10 人，无 AI，开局后锁定席位。梅林、刺客必带，默认还有派西维尔与莫甘娜。房主在准备区用 `av_settings` 传 `settings`，可切换 `percival`、`morgana`、`mordred`、`oberon`、`lady`。`av_validate` 校验角色数，五人局已有莫甘娜时不能再加莫德雷德。

## 源码与资源

[房间适配器](../../../games/classic_party.py) 对接 [规则引擎](../../../games/_classic_engine.py)，[g_classic.js](../../../static/js/g_classic.js) 负责准备区和公共音效。局内见 [g_mystery.js](../../../static/js/g_mystery.js) 和 [mystery.css](../../../static/css/mystery.css)。

## 动作与状态

读 `Hub.getState().game.classic`。局内动作经 `Hub.sendAction` 携带当前 `stamp` 和 `epoch`，分别标记本局和阶段。

`av_action` 处理操作，`classic.avalon` 里的 `pending`、`team_size`、`proposal` 描述当前任务。`reveal` 时全员 `ready` 后转 `propose`，房主也可 `force_propose`。队长发 `propose`，`team` 给出恰好所需数量且互异的真实座位 ID。全员 `vote` 传 `approve`，须赞成过半，平票轮换队长。连续否决五次邪恶获胜。

通过后队员发 `quest`，`success` 表示是否成功。正义只能投成功。七人以上第四次任务需要两张失败票才能破坏。若启用湖中仙女，第 2–4 次任务后尚未决胜时可 `lady` 查验并移交，`target` 不能是历任持有者。

三次任务失败则邪恶获胜。成功三次后刺客仍可 `assassinate` 指定 `target`，刺中梅林即翻盘。终局 `winner_key` 取 `good` 或 `evil`。

## 改动时注意

组队票全部收齐才将个人表决写入 `decisions`。任务票始终匿名，只公布 `quest_results` 里的失败张数。`knowledge`、`my_role_key`、`lady_results` 只属于本人。梅林看不到莫德雷德，奥伯伦与其他邪恶玩家互不相认。身份、笔记和私密选择在窗口失焦、连接恢复、切换阶段或 30 秒后收起。公共背景及音效不能暗示个人阵营。

## Avalon · 双语界面

Role names, private guidance, public votes and quest outcomes follow the interface language. A language change must preserve roles, private notes, the current leader and submitted votes.

界面翻译只处理按玩家权限拿到的内容，公开页面不增加私密角色、阵营、个人任务票或私人标记。 译文见 [party.js](../../../static/js/i18n/party.js)，英文布局见 [en_party.css](../../../static/css/en_party.css)。

## 复测

1. 五人局逐人开身份卡，断开连接再恢复，检查未自动亮牌、记号没有传给其他座位。测试五次否决和三次成功后的刺杀。
2. 七人局检查湖中仙女继任限制、第四次任务门槛、组队投票和刺杀。终局对照公开记录，确保无个人任务选择。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。`EXPIRE=1` 会验证一次 30 秒自动收起。

```sh
python3 -B -m unittest discover -s tests -p 'test_mystery.py'
python3 -B -m unittest discover -s tests -p 'test_social_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/avalon
EXPIRE=1 node qa/mystery_play.cjs av av7
node qa/social_resume.cjs avalon
```

[返回游戏索引](../../README.md)
