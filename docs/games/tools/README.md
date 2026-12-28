# 聚会小工具（tools）

大厅按 1–20 人展示的本机工具。适合同看一台手机或电脑，无 AI、房间号、房主或跨设备同步。大厅人数仅供筛选。名单、选项、结果和倒计时留在当前页面。

## 源码与资源

[注册表](../../../games/__init__.py) 标记 `client_only=true`。[大厅入口](../../../static/js/hub.js) 直接调用 [g_tools.js](../../../static/js/g_tools.js) 的 `GameRenderers.openTools()`。界面见 [classic.css](../../../static/css/classic.css) 中的 `.pt-` 规则。[建房接口](../../../server.py)和[房间切换](../../../core/hub.py)均拒绝创建本机工具房。

## 动作与状态

- 骰子由 `roll` 处理，1–8 颗。点击单颗锁定，全部锁定时禁止再掷。`history` 只保留最近五次总点数。`coin` 统计正反次数，并列出最近十二次。
- `spin` 支持拖动和按钮启动。每行一个选项，2–48 项。转盘先选中索引，再让相应扇区中心停在顶部。超过十二项时盘面显示编号，列表和结果给出全文。转盘不重复时以行号区分。
- `resetBag` 给重名者附原始序号。`pick` 不重复模式抽完自动重装。`group` 先打乱再轮流分入各组，组数最多十组且不能多于人数。可以复制分组，也可以将名单导入转盘。
- `clock` 支持预设时长或自定义 1–5999 整数秒。`present` 打开大字模式，按空格或按钮暂停、继续、重新开始。关闭大字模式后计时继续，顶部计时入口同步显示余时。

## 改动时注意

`tick` 根据已用时长和当前时间差计算，不按定时器执行次数递减。切回前台立即校时。离开工具时调用 `cleanup` 取消动画帧、计时器和页面可见性监听。转动期间锁住选项，名单或重复模式变化时重置抽签袋。导航到分区时不要自动聚焦输入框，以免手机键盘挡住操作。

## Party Tools · 双语界面

These tools run entirely in the current tab. Built-in wheel choices follow the interface language. Custom entries, drawn tickets, dice holds, team membership and the running clock survive a language switch.

切换语言只替换内置转盘预设，保留已抽选项、手写内容、锁定骰子和倒计时。退出页面时移除 `starry-language` 监听。 译文见 [party.js](../../../static/js/i18n/party.js)，英文布局见 [en_party.css](../../../static/css/en_party.css)。

## 复测

1. 在手机、桌面和小屏各走完一遍。测试锁骰、硬币清零、13 项和 48 项转盘、重复姓名抽签、人数无法整除的分组。核对指针下的扇区及公布结果。
2. 横屏、竖屏和平板测试大字模式，切区后观察余时。尝试 0、6000 和小数，核对拒绝非法值。暂停、继续、等待到期后再退出，返回大厅应停止计时。

按[项目说明](../../../README.md)启动本机服务。在项目根另开终端运行浏览器用例，需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。如只检查计时面板，可加 `SCREEN_ONLY=1`。

```sh
export HOST=http://127.0.0.1:15929 OUT=qa-results/tools
node qa/tools_play.cjs
```

中英联机和切换回归见 [party_locale.cjs](../../../qa/party_locale.cjs)，按上面的本机环境运行 `node qa/party_locale.cjs`。

[返回游戏索引](../../README.md)
