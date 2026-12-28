/* Translations for the standalone credits page. Licenses and links stay intact. */
(() => {
  const words = {
    '版本 4.4.0':'v4.4.0',
    '开源项目':'Open source',
    '与许可':'& licenses',
    '这里列出大厅使用的项目、原作者的许可和我们所做的改动。感谢每一位贡献者。':'Explore the projects behind the arcade, their licenses and our changes. Thank you to all the contributors.',
    '竞技游戏组件源码':'Arena source code',
    '包含 3D 台球、六贯棋、冰泡对决和无人机前线的源码、改动与构建说明。':'Source, modifications and build instructions for 3D Pool, Hex, Bubble Duel and Drone Front.',
    '下载源码 ZIP':'Get source ZIP',
    '按用途浏览':'Browse by category',
    '棋牌与聚会':'Tabletop & party',
    '动作与体育':'Arcade & sports',
    '通用组件':'Shared libraries',
    '桌游规则与电脑对手':'Tabletop rules and AI',
    '采用 DeskPark 的规则和电脑对手，重做斗地主、四川麻将、掼蛋、国际象棋、魔法出包、宝石商会和卡旦岛的界面与联机，并接入德州扑克电脑玩家。':'DeskPark provides the rules and AI for seven games. We rebuilt their interfaces and multiplayer support, and adapted the AI for Texas Hold’em.',
    '暗号截听':'Code Intercept',
    '移植两队传递暗号与截听的规则，另写中文词库和电台界面。':'We adapted the two-team decoding rules, created new word lists and built a radio-themed interface.',
    '真假答案、分屏卡丁车':'Bluff Quiz & Split Kart',
    '重新编写中文题库。卡丁车沿用原赛道和道具，改进物理、手动转向、追车视角、场景光照与多人同步。':'New quiz decks. The kart game keeps the original tracks and items, with revised physics, manual steering, a chase camera, new lighting and multiplayer sync.',
    '六贯棋':'Hex',
    '用棋盘和路径组件标示连通的最短胜路，加入在线对局与逐手复盘。':'We used the board and path components to highlight the shortest winning connection, then added multiplayer and a move-by-move replay.',
    '桌面飞车':'Tabletop Racer',
    '改进赛车物理，重绘透视赛道与立体车身，加入手动转向、弯道提示、房间同步、淘汰和集星赛。':'Reworked driving physics, tracks and cars. Added manual steering, bend indicators, online play, elimination and star collection.',
    '街机网球':'Arcade Tennis',
    '沿用球场运动模拟，加入训练、击球时机提示和双人联机。':'Adapted the court simulation for training, shot timing feedback and online play.',
    '像素足球':'Pixel Soccer',
    '沿用球员和足球运动模拟，加入传球指示、点球大战和双人联机。':'We added passing indicators, penalty shootouts and multiplayer to the soccer simulation.',
    '无人机前线':'Drone Front',
    '采用战斗模拟、地图生成器和电脑指挥官，加入小队编组、定时赛和触控指挥。':'The battle simulation, map generator and AI commanders now support squad selection, timed games and touch controls.',
    '3D 台球':'3D Pool',
    '使用击杆、摩擦和碰撞模型，重新设计球桌、视角、旋转控制与练习模式。':'Retained the cue, friction and collision models, with a new table, camera, spin controls and practice mode.',
    '冰泡对决':'Bubble Duel',
    '移植连通消除和悬空判断，另做瞄准、计分、对战和救援玩法。':'Adapted group removal and floating bubble detection. Added aiming, scoring, versus and rescue modes.',
    '三维图形与向量运算':'3D graphics & vectors',
    '用于分屏卡丁车的场景渲染与 3D 台球的向量运算。':'Scene rendering in Split Kart and vector math in 3D Pool.',
    '房间邀请二维码':'Room QR codes',
    '用本机浏览器将邀请链接转成二维码，无需向第三方发送房间号。':'The browser generates invite codes locally. Room codes stay on your device during QR creation.',
    '← 回到游戏厅':'← Back to arcade',
    '回到顶部 ↑':'Back to top ↑',
  };
  ArcadeLang.add('common', words, [
    [/^(.+)的 (.+) 许可$/,(_,label,id)=>ArcadeLang.t(label)+' · '+id+' license'],
    [/^([\w.-]+) 许可$/, '$1 license'],
  ]);
  document.querySelector('header').insertAdjacentHTML('beforeend',ArcadeLang.control());
  ArcadeLang.start();
})();
