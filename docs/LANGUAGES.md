# 中英切换与辅助局 · Languages and assisted rounds

[项目说明](../README.md) · [43 个入口](README.md) · [房间](../core/hub.py) · [结算](../core/rounds.py)

## 和说不同语言的朋友玩

1. 打开 [中文大厅](http://127.0.0.1:15929/?lang=zh) 或 [English lobby](http://127.0.0.1:15929/?lang=en)。也可以点首页的地球按钮。房间里用顶栏按钮或「更多」切换，手机竖屏优先收进「更多」。
2. 建房前选好题库语言。同房的人可以用不同的界面。换游戏、交接房主和回座都沿用原题库。要换成另一种文字出题，请切换语言后另建一间房。
3. 用户的昵称、聊天、画册、自定义题目、手输名单及玩家给出的线索按原文保留。游戏内藏词、搭档提示和答案只发给相应座位。英文词语拆弹按字母玩，双方使用同一套词典。
4. 界面偏好保存在浏览器的 `starry.lang`。清空网站数据也会丢失本机回座记录。只切换语言请使用页面按钮。

## 哪些局会标成辅助局

- 斗地主、掼蛋、四川麻将、国际象棋、魔法出包、卡旦岛和宝石商会按座位统计有效决策。托管、断线代打、明确选择提示后原样提交且与裁判建议一致的操作算作辅助。无牌可出等被迫操作不计入。自主选牌即使恰好和建议相同，也不会因此算辅助。
- 合作扫雷统计有效挖掘与最终正确旗标。一次操作打开整片空白只算一次。只有合作模式的线索会标记采纳。提示使用情况由正常客户端报告，适合朋友之间对局，不能作为防作弊依据。
- 辅助决策超过一半时，牌桌结果、队伍进度、队友奖励和扣分规则保留。该座位不记个人胜利和正向房间加分，「我的对局」与纪念票显示「辅助局」。正好一半不受此限制。
- 动作游戏各自识别实际操作。比如贪吃蛇每次重生后需要转向，网球需要跑位，台球对战需自行选择球路。教学和单人练习可继续用辅助。零操作的无效对局不发胜利徽章。多人队伍正常分工、对手失误和运气带来的胜利仍然可能发生。
- 词语拆弹、暗号截听和真假答案有各自的超时结算规则。波长需要先选位置再锁定，合作目标为轮数乘以二。详细判定见[各游戏说明](README.md)。

## English quick guide

Use the globe on the home screen or open **More** in a room. Each browser remembers its own language. `?lang=en` and `?lang=zh` also work with invitations and game links. A first-time visitor can follow the host’s language without overwriting a saved preference.

The host chooses the shared deck by choosing a language **before creating the room**. Switching the interface, changing games, reconnecting or transferring the host role keeps that deck. To change the deck language, create a new room. Names, custom entries, chat and player clues stay in the language people used.

An **Assisted** badge marks seats where more than half of the eligible choices came from autoplay or explicitly accepted recommendations in the seven supported tabletop games or cooperative Minesweeper. Other players keep their results. The assisted seat keeps its table result and penalties without earning a personal win or positive room points. Hint reporting relies on the regular client. This is a friendly-room rule. Practice tools are still available. Arcade games check for real play, for example steering after each Snake respawn. A no-contest round cannot award a win.

## 维护与测试 · Maintenance

| 文件 | 修改时注意 |
| --- | --- |
| [server.py](../server.py)、[core/hub.py](../core/hub.py) | `POST /api/v2/create` accepts `lang`. Only `en` selects English. A missing or invalid value uses `zh`. Use `content_lang` from room info or state. Never accept a per-seat deck override. |
| [lang.js](../static/js/i18n/lang.js)、[assets.py](../core/assets.py) | Keep protocol keys and button values stable. English bundles are loaded on demand. Translate the display layer. Use `data-i18n-skip` for player text and `ArcadeLang.source(node)` for comparisons in animation loops. |
| [common](../static/js/i18n/common.js) · [tables](../static/js/i18n/tables.js) · [party](../static/js/i18n/party.js) · [arcade](../static/js/i18n/arcade.js) · [sports](../static/js/i18n/sports.js) | Match complete phrases before variable fragments. Check toast messages, screen reader labels, canvas measurements and exports. Tag system messages with the game that produced them. |
| [lobby](../static/js/lobby.js) · [guides](../static/js/i18n/playbook.js) · [lessons](../static/js/i18n/lessons.js) | Add English titles and search aliases, rules and both practice variants. Test a cold profile, mixed seats and the narrow layout. |
| [words](../games/english_words.py) · [quiz](../games/english_quiz.py) · [friends](../games/english_friends.py) | Select shared content on the server. Keep answers and role information private until revealed. Test case, punctuation, spelling and repeated guesses. |
| [arcade](../games/participation.py) · [tables](../games/desk.py) · [mines](../games/minesweeper.py) | Check idle, forced, assisted and independent actions separately. A tied or disqualified leader must not promote another seat by accident. |
| [regression](../qa/language.cjs) · [party](../qa/party_locale.cjs) · [walk](../qa/walk.cjs) | Use a disposable loopback instance. Recheck seat identity, connection count, chat drafts, invitations, history and exports. |

Run the Python tests with `python -m unittest discover -s tests`. For browser checks, start `python run.py 15929` and install the developer dependencies and Chrome as described in the project README. Use a second terminal from the project root. These commands use POSIX shell syntax.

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
