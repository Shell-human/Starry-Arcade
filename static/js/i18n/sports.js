/* Mark Clausing sports, including live play, replay captions and scorecards.
 * Keep translations in the presentation layer. The same replay must produce
 * identical physics, masks and hashes in both languages.
 */
(() => {
  'use strict';
  const lang = window.ArcadeLang;
  const t = value => lang.t(value, 'arcade');
  const count = (n,unit) => n+' '+unit+(Number(n)===1?'':'s');
  const tennis = (word,otherwise) => () => lang.key==='webtennis'?word:otherwise;
  const onField = (word,otherwise) => () => /^web(tennis|soccer)$/.test(lang.key)?word:otherwise;
  lang.add('arcade', {
    '街机网球':'Arcade Tennis','像素足球':'Pixel Soccer','桌面飞车':'Tabletop Racer',
    '街机网球赛场':'Arcade Tennis court','像素足球赛场':'Pixel Soccer pitch','桌面飞车赛场':'Tabletop Racer track',
    '原作 Mark Clausing · MIT 许可':'By Mark Clausing · MIT license',
    '赛场加载失败':'Could not load the arena',
    '准备赛场…':'Getting ready…','正在入场':'Joining…','正在同步…':'Syncing…',
    '等待选手入场…':'Waiting for players…','重新加载':'Reload',
    '已暂停 · 点此继续':'Paused · Tap to resume',
    '按键':'Pad','显示或隐藏触控区':'Show or hide touch controls',
    '移动摇杆，也可用方向键':'Move with the stick or arrow keys',
    '运动场已满，请稍后再开局':'All courts are busy. Try again shortly.',
    '裁判连接中断，请再开一局':'Referee disconnected. Start another match.',
    '裁判暂时离线，请再开一局':'Referee unavailable. Start another match.',
    '请回到准备区再修改规则':'Return to the lobby to change the rules.',
    '当前人数不符合开局条件':'Check the number of players before starting.',
    '所有玩家已离线，本局结束':'Everyone disconnected. Match ended.',
    '玩家已离开':'Player left',
    '车手已离开，赛车将滑行至停下':'Driver left. Their car will coast to a stop.',
    '玩家已离开，电脑不会接管':'Player left. No CPU takeover.',
    '仅单人局可暂停':'Pause is available in solo play only.',
    '暂停状态无效':'Invalid pause state',
    '达到时间上限':'Time limit reached',
    '本场结束':'Match over','终场':'Final','未参赛':'DNS','双方战平':'Draw',
    '我方':onField('You','Allies'),'对方':onField('Rival','Enemy'),

    // Tabletop Racer
    '红车':'Red','蓝车':'Blue','绿车':'Green','黄车':'Yellow',
    '四车同场，空位由电脑补齐。油门只管加速，转弯要自己打方向。入弯前松油，出弯再加速。':
      'Four cars race. CPUs fill empty seats. You steer through every turn. Ease off before a bend and accelerate on the way out.',
    '左手推方向，右手按油门。轻推微调，推到底急转。刹停后继续按可倒车。行驶时打方向才能参与排名。回正停在本段路中，本圈不计最快圈。':
      'Steer with your left thumb and accelerate with your right. Push farther for sharper turns. Hold Brake after stopping to reverse. Steer while moving to qualify. Reset stops you in the middle of the track and voids this lap for best time.',
    'A / D 或 ← / → 转向 W 或空格加速 S 刹车、倒车 R 回正 C 弯道提示':
      'A / D or ← → steer   ·   W or Space accelerate   ·   S brake / reverse   ·   R reset   ·   C turn hints',
    '竞速':'Race','末位淘汰':'Elimination','集星赛':'Star Hunt','赛道':'Track','方向':'Direction',
    '正向':'Forward','逆向':'Reverse','圈数':'Laps','赛道预览':'Track preview',
    '早餐桌':'Breakfast','花园小径':'Garden Path','书桌':'Desk','台球桌':'Pool Table',
    '霓虹电路':'Neon Circuit','彩绘工坊':'Paint Studio',
    '出发 22 秒后淘汰最后一名，再每 18 秒淘汰一辆。留到最后就获胜。':
      'Last place drops out at 22 seconds, then every 18 seconds. Last car standing wins.',
    '60 秒内收集星星，数量相同时领先的车获胜。每颗星经过 8 秒重新出现。':
      'Collect stars for 60 seconds. Stars return after 8 seconds. Track position breaks ties.',
    '木纹高架，牛奶渍会打滑。留意没有护栏的外沿。':
      'A wooden track with open edges. Watch for spilled milk.',
    '草地会减速，湿滑弯道旁有花盆。':
      'Grass slows you down. Watch for flowerpots by the slippery turns.',
    '书桌上的连续发夹弯，可以靠外侧护栏稳定车身。':
      'Tight hairpins. Use the outer rail to steady the car.',
    '宽阔台呢带护栏，小心六个袋口。':
      'Wide felt and cushioned rails. Avoid all six pockets.',
    '最快的电路板赛道。护栏内有三座发光线圈。':
      'Our fastest track. Look for three glowing coils inside the rails.',
    '水彩缎带上有湿颜料，折返弯需提前收油。':
      'Wet paint on the ribbon. Ease off early before each hairpin.',
    '电流走廊与发光导轨，外侧有防护。':'Glowing rails and a protected outer edge.',
    '沿着水彩缎带穿过调色盘，小心湿颜料。':'Weave through the palette and avoid wet paint.',
    '左右转向，也可用方向键':'Steer left or right with the stick or arrow keys',
    '刹车，刹停后继续按住可倒车':'Brake. Keep holding to reverse.',
    '向左或向右推，轻推微调，松开回中':'Push left or right to steer. Release to center.',
    '回到当前路段中央并停车（R）':'Stop in the center of this section (R)',
    '提示':'Hints','回正':'Reset','弯道提示':'Turn hints',
    '关闭弯道提示（C）':'Hide turn hints (C)','开启弯道提示（C）':'Show turn hints (C)',
    '显示弯道提示，方向由你掌握':'Turn hints on · You steer','已关闭弯道提示':'Turn hints off',
    '领跑':'Lead','跟随领跑者':'Follow leader','上一辆':'Prev','下一辆':'Next',
    '上一辆赛车':'Previous car','下一辆赛车':'Next car',
    '← / → 切换车辆 R 跟随领跑者':'← / → switch cars   ·   R follow leader',
    '淘汰':'Out','待转向':'Steer','左弯':'Left','右弯':'Right','直道':'Straight',
    '准备发车':'Get ready','观战':'Watching','锁定':'Locked','已冲线':'Finished',
    '已停车 · 松开踏板后再起步':'Stopped · Release pedals to restart',
    '回到赛道中…':'Back on track…','暂居末位':'Last place',
    '左手转向 · 右手按油门':'Left thumb steers · Right thumb for gas',
    '按住 W 起步 · A / D 转向':'Hold W for gas · A / D steer',
    '逆行中 · 调头或点回正':'Wrong way · Turn around or Reset',
    '行驶中打方向，才能参与排名':'Steer while moving to qualify',
    '倒车中 · 松开刹车减速':'Reversing · Release Brake to slow',
    '跟车尾流':'Drafting','湿滑路面':'Slippery','靠近星星收集':'Drive through stars',
    '末位将被淘汰':'Last place drops out','入弯松油，出弯加速':'Lift into turns, gas out',
    '制动':'Brake','湿滑':'Slick','减速带':'Rough','车速':'Speed','尾流':'Draft',
    '松开踏板':'Release pedals','逆行':'Wrong way','出发':'Go!',
    '↶ 左弯':'↶ Left','↷ 右弯':'↷ Right','↶ 左急弯':'↶ Hard left','↷ 右急弯':'↷ Hard right',
    '无人完赛':'No finishers','无人参赛':'No starters',
    '无人参赛 · 试试自己转向':'No starters · Steer to qualify',
    '夺冠冲线':'Winning finish','我的冲线':'My finish','集星':'Stars',
    '逆向竞速':'Reverse race','逆向集星':'Reverse star hunt','逆向淘汰':'Reverse elimination',
    '单圈':'Best lap','碰撞':'Hits','累计收集星星':'Stars collected',
    '加速次数':'Boosts','救援次数':'Recoveries',
    '率先完赛':'First across','取得第一名':'won the race',

    // Arcade Tennis
    '单人或双人。我方在左就向右打，在下就向上打。白箭头提示接球方向，跑位由自己控制。':
      'Play solo or with a friend. Hit right from the left side or up from the bottom. Follow the white arrow and move into position yourself.',
    '长按发球，或点两次在球到顶时出手。先跑到白圈附近，再按住击球蓄力，拖动方向瞄准。每拍都要重新按键。':
      'Hold to serve, or tap once to toss and again at the peak. Run to the white ring, then hold Hit and aim with the stick. Press again for every return.',
    'WASD / 方向键移动与瞄准 空格击球 K 挑高 C 跑位提示':
      'WASD / arrows move and aim   ·   Space hit   ·   K lob   ·   C show guide',
    '对抗赛':'Match','连拍挑战':'Rally challenge','场地':tennis('Court','Map'),
    '海湾硬地':'Bay Hardcourt','落日红土':'Sunset Clay','林荫草地':'Grove Grass',
    '赛制':'Format','一局定胜':'One game','先赢 2 局':'First to 2','先赢 3 局':'First to 3',
    '球场预览':'Court preview',
    '60 秒内合作连续对拉，合法回球才计数。中断后重新累计，达标双方各得 10 分。单人由电脑发球。':
      'Keep a rally going for 60 seconds. Only legal shots count. A miss resets the streak. Hit the target for 10 points each. In solo play, the CPU serves.',
    '一局先得 4 分且领先 2 分。每次发球限时 12 秒，二发再失误则失分。':
      'First to 4 points, win by 2. Serve within 12 seconds. A double fault costs the point.',
    '速度均衡，起跳适中，适合练习落点。':'Medium pace and bounce. Good for practicing placement.',
    '球速减得多、反弹高，留给回防的时间更长。':'Slower with a higher bounce. More time to recover.',
    '落地后低平前冲，提前站位，抢上升期。':'Fast and low after the bounce. Get there early and hit on the rise.',
    '挑高':'Lob','击球':tennis('Hit','Shoot'),'发球':'Serve','再按':'Tap',
    '跑位':'Guide','白箭头提示跑位，点击关闭':'Hide the position arrow',
    '点击显示跑位箭头':'Show the position arrow','白箭头提示接球方向':'Follow the white arrow',
    '我方在左 →':'Play right →','我方在下 ↑':'Play up ↑',
    '手动跑位 · 可按住场地':'Hold the court to move',
    '发球失误':'Fault','发球超时':'Serve timeout','发球直接得分':'Ace','发球直得':'Aces',
    '我方得分':'Your point','对方得分':'Rival’s point','占先':'Ad','平分':tennis('Deuce','Tie'),
    '继续挑战':'Keep going','到顶点时再按一次':'Tap again at the peak',
    '白点到金色区再按一次':'Tap when the dot reaches gold',
    '按住至顶点自动发出':'Keep holding to serve at the peak',
    '松开按键后重新发球':'Release, then serve again',
    '长按发球，或轻点两次':'Hold to serve or tap twice',
    '完美发球':'Perfect serve','击球区内 · 按击球或挑高':'In reach · Hit or lob',
    '挑高蓄力':'Charging lob','击球蓄力':'Charging shot','方向瞄准':'Aim with the stick',
    '松开按键后重新击球':'Release, then press to return',
    '跑向白圈 · 站稳后按住击球':'Run to the ring, then hold Hit',
    '黄色虚圈为落点 · 先跑位再蓄力':'Yellow marks the bounce · Move first',
    '第二次发球':'Second serve','准备二发':'Second serve','挑战成功':'Challenge cleared',
    '出界':'Out','下网':'Into the net','制胜分':'Winner','双误':'Double fault',
    '达标':'Target hit','回合':'Rally','硬地':'Hard','草地':'Grass','红土':'Clay',
    '连续对拉':'Rally','比赛':'Match','网球赛':'Tennis match','有效回球':'Returns',
    '击球次数':'Shots','挑高次数':'Lobs','发球次数':'Serves','发球失误数':'Faults',
    '最佳连拍':'Best streak','最长回合':'Best rally','协作达标':'Team goal met',
    '挑战结束':'Challenge over',

    // Pixel Soccer
    '每人带一队，单人可对战电脑。我方在左就向右攻，在下就向上攻。中场换边时镜头跟着本队转。':
      'Control a team against a friend or the CPU. Attack right from the left or up from the bottom. The camera turns with your team at halftime.',
    '带球时轻点短传，按住蓄力，靠近球门时可瞄准射门。直塞把球传到队友身前。防守时可换人、滑铲。':
      'Tap for a short pass or hold for power. Aim near goal to shoot. A through ball leads a teammate. On defense, switch players or slide to tackle.',
    'WASD 移动 空格传射或滑铲 K 直塞或换人 V 视角':
      'WASD move   ·   Space pass, shoot or slide   ·   K through ball or switch   ·   V camera',
    'A / D 瞄准 空格低射 K 高射':'A / D aim   ·   Space shoot low   ·   K shoot high',
    'A / D 移动 空格低扑 K 高扑':'A / D move   ·   Space dive low   ·   K dive high',
    '常规赛':'Match','金球赛':'Golden goal','点球决胜':'Shootout','球场':'Stadium',
    '青柠午后':'Lime Park','蓝调夜场':'Blue Night','海滨落霞':'Sunset Bay',
    '菱形中场':'Diamond','半场':'Half','1 分钟':'1 min','越位':'Offside','判罚':'On',
    '不判越位':'Off','双方阵型预览':'Team formations',
    '先进球即胜，到时未分胜负转入点球。计时只算比赛进行的时间。':
      'First goal wins. If time runs out, play a shootout. The clock runs only while the ball is live.',
    '点球先各踢 3 轮，平分后再逐轮决胜，最多 8 轮。左右瞄准，按住低射或高射，力度到绿色区松手。守门时选方向后按低扑或高扑。':
      'Three kicks each, then sudden death up to round 8. Aim left or right. Hold Low or High, then release in the green zone. In goal, choose a side and dive low or high.',
    '切换全场或跟随视角':'Switch between pitch view and follow view',
    '切换到跟随视角':'Follow the ball','切换到全场视角':'Show the full pitch',
    '全场':'Wide','全场视角':'Pitch view','跟随视角':'Follow view',
    '换人':'Switch','传射':'Kick','射门':'Shoot','滑铲':'Slide','直塞':'Through',
    '向右 →':'Right →','向上 ↑':'Up ↑','松开射门':'Release to shoot',
    '松开传球':'Release to pass','按住蓄力':'Hold for power',
    '轻点传球 · 按住射门':'Tap to pass · Hold to shoot',
    '移动追球 · 靠近后滑铲':'Chase the ball · Slide up close',
    '我方开球':'Your kickoff','对方开球':'Their kickoff','乌龙球':'Own goal',
    '中场交换场地':'Halftime · Switch ends','门将持球':'Keeper has it',
    '中场休息':'Halftime','交换场地':'Switch ends','全场结束':'Full time',
    '界外球':'Throw-in','角球':'Corner','球门球':'Goal kick','点球结束':'Shootout over',
    '低射':'Low','高射':'High','低扑':'Low','高扑':'High','主罚':'Kick','守门':'Save',
    '准备主罚':'Get ready to shoot','准备守门':'Get ready to save',
    '进球':'Goal','进球！':'Goal!','扑救成功':'Saved!','射偏':'Wide','偏出球门':'Wide',
    '主罚超时':'Out of time','松开按键后重新按下':'Release, then press again',
    '扑救中':'Diving','正在起身':'Getting up','左右移动 · 看准时机选高扑或低扑':'Move sideways · Dive high or low',
    '已出脚':'Shot taken','力度过大 · 高出横梁':'Too strong · Over the bar',
    '靠近球柱 · 可能射偏':'Near the post · May go wide',
    '现在松手 · 准度最佳':'Release now for best accuracy',
    '力度过大 · 散布变宽':'Too strong · Less accurate',
    '轻点瞄准 · 力度到绿色区松手':'Tap to aim · Release in green',
    '左右瞄准 · 力度到绿色区松手':'Aim left or right · Release in green',
    '我方进球':'You scored','对方进球':'They scored','我方扑救':'Your save',
    '对方扑救':'Their save','罚进点球':'Penalty scored','对手罚进':'They scored',
    '扑出点球':'Penalty saved','对手扑救':'They saved','点球偏出':'Penalty wide',
    '点球超时':'Penalty timed out','点球加赛':'Sudden death','罚进':'Scored',
    '扑救':'Saves','控球':'Possession','传球成功':'Passes','铲断':'Tackles',
    '主罚次数':'Attempts','射门次数':'Shots','滑铲次数':'Slides',

    // Match summary, replay and export
    '比赛回放':'Match replay','比赛进度':'Replay position','半速回放':'Half speed',
    '重连后':'Since rejoin','整场':'Full match','最后 8 秒':'Last 8s',
    '载入整场回放':'Load full replay','正在载入…':'Loading…',
    '重新载入整场回放':'Reload full replay','保存战报':'Save report'
  }, [

    [/^按圈数竞速，首车冲线后还有 (\d+) 秒完赛。$/, 'Finish all laps. You have $1 seconds to finish after the leader crosses the line.'],
    [/^一局先得 4 分且领先 2 分。每次发球限时 12 秒，二发再失误则失分。达到目标局数后需净胜两局，最多加赛至一方先赢 (\d+) 局。$/,
      'First to 4 points, win by 2. Serve within 12 seconds. A double fault costs the point. Win by 2 games, or be first to $1.'],
    [/^(蓝方|红方) (菱形中场|[\d-]+)$/,(_,team,shape)=>t(team)+' · '+t(shape)],
    [/^(蓝|红) (\d+)$/,(_,team,n)=>(team==='蓝'?'Blue ':'Red ')+n],
    [/^第 (\d+) \/ (\d+) 圈$/,'Lap $1/$2'],
    [/^第 (\d+) 圈$/,'Lap $1'],
    [/^(\d+) 圈$/,(_,n)=>count(n,'lap')],
    [/^第 (\d+)(?: 名)?$/,'#$1'],
    [/^(\d+) (?:颗星|星)$/,(_,n)=>count(n,'star')],
    [/^(\d+) 次$/,'$1'],
    [/^(\d+(?:\.\d+)?) 秒$/,'$1s'],
    [/^(集星|淘汰|冲线|收官|末位) (\d+(?::\d+|s)?)$/,(_,title,clock)=>
      ({集星:'Stars',淘汰:'Cut',冲线:'Finish',收官:'Final',末位:'Last'})[title]+' '+clock],
    [/^(← 左弯|右弯 →|↑ 直道) (?:· )?(.+)$/,(_,arrow,hint)=>t(arrow)+' · '+t(hint)],
    [/^(早餐桌|花园小径|书桌|台球桌|霓虹电路|彩绘工坊|逆向) (?:· )?(.+)$/,(_,track,rest)=>t(track)+' · '+t(rest)],
    [/^剩余 (\d+) 辆$/,'$1 left'],[/^还剩 (\d+) 辆赛车$/,'$1 cars left'],
    [/^最佳 (\d+(?:\.\d+)?) 秒$/,'Best $1s'],[/^最佳 (\d+)$/,'Best $1'],
    [/^锁定(红车|蓝车|绿车|黄车)$/,(_,color)=>'Watching '+t(color)],
    [/^(\d+) 秒内超过前车$/,'Pass in $1s'],
    [/^(我方|对方)(二发|发球) (\d+s)$/,(_,who,serve,time)=>
      (who==='我方'?'Your':'Their')+(serve==='二发'?' 2nd':' serve')+' '+time],
    [/^(我方在左 →|我方在下 ↑) (?:· )?(.+)$/,(_,side,hint)=>t(side)+' · '+t(hint)],
    [/^发球 (\d+s)$/,'Serve $1'],
    [/^连拍 (\d+)(?: 拍)?$/,'Rally $1'],[/^连拍 (\d+) \/ (\d+)$/,'Rally $1/$2'],
    [/^回合 (\d+)$/,'Rally $1'],[/^(\d+) 拍$/,(_,n)=>count(n,'shot')],
    [/^(\d+) 局$/,(_,n)=>count(n,'game')],
    [/^局分 ([\d :]+)$/,'Games $1'],
    [/^(最佳连拍|最佳|目标|最长) (\d+) 拍$/,(_,label,n)=>(label==='目标'?'Target ':'Best ')+n],
    [/^(出界|下网|制胜分|双误|发球直接得分|发球超时) · (.+)$/,(_,what,score)=>t(what)+' · '+t(score)],
    [/^第 (\d+) 轮( \d+s)?$/,'Round $1$2'],[/^加踢 (\d+)( \d+s)?$/,'Extra $1$2'],
    [/^(金球|上半场|下半场) ([\d:]+)$/,(_,half,time)=>({金球:'Golden',上半场:'1st',下半场:'2nd'})[half]+' '+time],
    [/^(向右 →|向上 ↑) (?:· )?(.+)$/,(_,dir,tip)=>t(dir)+' · '+t(tip)],
    [/^传给 (\d+) 号$/,'Pass to #$1'],
    [/^(\d+(?:\.\d+)?) 秒后自动开球$/,'Auto-kick in $1s'],
    [/^(\d+) 球$/,(_,n)=>count(n,'goal')],
    [/^半场 (\d+) 秒$/,'$1s halves'],
    [/^(\d+)（点 (\d+)）$/,'$1 (PK $2)'],
    [/^点球 (\d+)$/,'PK $1'],
    [/^(我方进球|对方进球|乌龙球|终场|点球) (\d+) (?:比|:) (\d+)$/,(_,kind,a,b)=>
      (kind==='点球'?'PK':t(kind))+' '+a+' : '+b],
    [/^(\d+:\d+) (.+)$/,(_,time,event)=>time+' '+t(event)],
    [/^(蓝车|红车|绿车|黄车|蓝方|红方|电脑) (?:获胜|取得第一名)$/,(_,team)=>t(team)+' wins']
  ]);
})();
