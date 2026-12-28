# 真假答案（fibfinder）

3–12 人，无 AI。房主用 `set_options` 选择 `rounds` 为 2、4、6、8 题，默认 4 题。`deck` 可选综合 `mixed`、常识 `classic`、文字 `word`、推理 `puzzle`、玩家专场 `table`。`finale` 可将末题真相和骗票得分同时翻倍。

## 源码与资源

[partyplus.py](../../../games/partyplus.py) 的 `FibFinderGame` 继承 `TimedTable`。界面见 [g_partyplus.js](../../../static/js/g_partyplus.js) 与 [partyplus.css](../../../static/css/partyplus.css)。保留[开源署名与许可](../../../static/packs/partyplus/LICENSE.txt)。

## 动作与状态

读 `Hub.getState().game`。局内动作经 `Hub.sendAction` 携带当前 `serial`，切换阶段后旧序号会失效。

`quip` 阶段有 60 秒，`lie` 携带 `text` 或 `skip:true`。假答案最多 40 字，不能重复他人的答案或真相。若有效假答案少于两条，`_mix` 从备用答案中补齐再洗牌。

`fibvote` 阶段限时 30 秒。`choices[].own` 标记本人答案。点击或按对应的 A–M 键只选中候选，下方回显内容和字母，确认后才发送 `vote`，`choice` 为从 0 起的整数。禁止自投和重复投票。真相每猜中一次给猜中者 1000 分，假答案每骗一票给作者 500 分，再乘 `multiplier`。

非末题 `receipt` 保留 16 秒，房主可 `next`。末题按累计分结算，允许并列。题库见 `FACTS` 与 `TOPICS`，综合局每四题覆盖各主题，同房连续开局避开上一局的题。

## 改动时注意

`answer_key` 归一化全角字符、标点和常用数字形式。冲突提示不得标出真相。`sessionStorage` 仅暂存本标签页当前 `serial` 的未交文本，交卷即清。其他玩家提交时只更新人数，保留原输入框和中文输入法状态。作者、真假、各人投票和增分到揭晓才放入 `history`。

## Bluff Quiz · 双语界面

Find the English prompts, answers and fallback bluffs in [english_quiz.py](../../../games/english_quiz.py). Whole-number spellings such as “forty-two” and “42” count as one answer. A game with no votes is a no contest. A played game with no points ends in a tie.

房间 `content_lang` 在创建时确定，切换界面不更换题库。英文题目按常识、文字、推理和游戏四类组织，词语类使用英文拼写题。全局无人投票时不计胜负，有投票但无人得分时并列。 译文见 [party.js](../../../static/js/i18n/party.js)，英文布局见 [en_party.css](../../../static/css/en_party.css)。

## 复测

1. 三人局编相同假答案，核对笼统提示。测试跳过写作后备用项补齐。刷新前后草稿仅本人可见。
2. 十二人局使用手机长列表、桌面字母键和触控改选。滚到末项仍应看得到确认区。逐题重算真相得分、骗票分和末题倍率。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_radio_quiz.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/fibfinder
node qa/radio_quiz_play.cjs quiz
node qa/social_resume.cjs fibfinder
```

[返回游戏索引](../../README.md)
