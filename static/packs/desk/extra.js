// Original room views for the MIT DeskPark ruleset. Rendering uses only the
// current seat's projection. Geometry is provided by the official engine.
import {HEX_CENTER, VERTICES, EDGES, HEX_VERTS, VERT_HEXES, edgeMid} from './geometry.js';

const H=window.Hub,esc=H.esc;
const titles={magic:'魔法出包',island:'卡旦岛',gems:'宝石商会'};
const summary={
  magic:'你能看清每位对手的魔法石，却看不见自己的。根据其他人的牌推算咒语，成功可以连击，猜错会受到反噬。',
  gems:'拿宝石，买下能永久打折的发展卡，争取贵族来访。达到目标声望后，打完最后一轮决胜。',
  island:'从两座村庄起步，掷骰收资源、修路拓地，和其他玩家谈交易。轮到自己时率先达到目标分就赢。'
};
const rules={
  magic:[
    '每人有 5 块面向对手的魔法石、6 点生命。1 号石只有一块，2 号两块，依此类推至 8 号。下方概率根据你能看见的石头推算，无法保证命中。',
    '每回合至少宣告一次。猜中可继续喊相同或更大的数字，最多连用五次。停止时补满手牌。猜错扣 1 点生命并结束回合，火龙猜错额外扣 1–3 点。',
    '击倒对手或牌堆见底后用完手牌可上 3 层。有人倒下时其他幸存者上 1 层，每块私藏宝石为幸存者额外加 1 层。先到第 8 层获胜。同时到达时比较本轮升层，仍相同则并列。',
    '点石盘可看未见数量、估计命中率和两次连击的试算。选咒语后，红色边框标出会受伤的玩家，绿色标出回复或取秘石的玩家。双人局的闪电只命中对手一次。键盘 1–8 选择，回车确认，Esc 取消。'
  ],
  gems:[
    '每回合选择一种行动。拿 3 颗异色宝石，或从库存至少 4 颗的同色中拿 2 颗。若可用颜色不足，可各拿一颗。拿完超过 10 颗要退回多出的宝石。',
    '发展卡左上是声望，右上是永久折扣，下方是费用。买下后每次支付均可抵扣对应颜色 1 颗。黄金可以补任何一种颜色。',
    '点发展卡查看购买或预留选项。「算价」查看持有与缺口，「配色」优先选择这张卡缺的宝石。配色只试选，不会自动拿取。库存够多时，同色连点可以取两颗，再点一次取消。',
    '算价页可关注一张卡，卡面会出现紫色标记。关注不占预留位，别人仍能买走。超出上限时，「保留所需」会试选可退回的宝石，仍由你确认。',
    '预留一张明牌或点击左侧牌库盲抽，可以顺带拿 1 颗黄金（如果还有）。最多预留 3 张，只能由本人购买。',
    '集齐贵族要求的永久折扣，每回合可获一次拜访和 3 声望。达到目标后每位玩家走完相同回合数，总声望高者胜。同分时买牌少者胜。'
  ],
  island:[
    '点地图里的白点可查看位置，再确认落子。点「放大」可在大图里拖动查看、切换候选。数字旁的点越多，掷到这个点数的组合就越多。强盗会挡住产出。',
    '开局按先后、再按倒序各放一座村庄及一条邻接道路。第二座村庄会立刻收获周围资源。道路连在己方路网，村庄彼此至少间隔两段路。',
    '掷骰后所有玩家同时收获对应数字地块的资源，每座相邻村庄得 1 张，城市得 2 张。森林产木、红谷产砖、草地产羊、麦田产麦、山峰产矿。',
    '点左上角的「产出」查看本局骰点分布，试算每个点数下谁能领取资源。选好建村或升级的位置后，也可以先看新旧选址的差别。记录只说明已经发生过的事，不会改变下一次掷骰的机会。',
    '掷出 7 时手牌超过 7 张的玩家弃掉一半（向下取整）。移动强盗再从相邻玩家随机抽一张，强盗占据的地块暂停生产。',
    '修路用木砖各 1，建村用木砖羊麦各 1，城市用 2 麦 3 矿，发展卡用羊麦矿各 1。银行通常 4 换 1。在港口两端建村或升级后，通港可 3 换 1，专用港对应资源可 2 换 1。每回合最多向玩家报价三次，每次 12 秒。',
    '新买的发展卡下回合起可以使用，每回合限一张。村庄 1 分，城市 2 分。连续道路达到 5 段且最长、骑士达到 3 张且最多分别加 2 分。轮到你时达到目标获胜。'
  ]
};
const credit='<a class="ds-credit" href="/static/packs/desk/LICENSE.txt" target="_blank" rel="noopener">规则引擎 · DeskPark © solitern · MIT</a>';
const btn=(cmd,title,style='sec',disabled=false)=>'<button class="sm '+style+'" data-desk="'+cmd+'"'+(disabled?' disabled':'')+'>'+title+'</button>';
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const sum=m=>Object.values(m).reduce((a,b)=>a+b,0);
const short=n=>TableKit.compactName(n);
const colors=['#ff9167','#6bd7ff','#ffdf71','#df9aff','#98ebc4'];
function modal(title,body,exit=null) {
  return RoomUI.open('ds-modal dx-sheet',title,'<h3>'+esc(title)+'</h3>'+body,exit);
}

const gems=['white','blue','green','red','black','gold'];
const mineral={white:'钻石',blue:'蓝宝石',green:'祖母绿',red:'红宝石',black:'黑曜石',gold:'黄金'};
const shades={white:'#d5efff',blue:'#499ffe',green:'#36dc97',red:'#fa5679',black:'#8575c7',gold:'#ffbf45'};
const res=['wood','brick','sheep','wheat','ore'];
const names={wood:'木',brick:'砖',sheep:'羊',wheat:'麦',ore:'矿',any:'通',desert:'沙'};
const build={settle:'村庄',road:'道路',city:'城市',dev:'发展卡'};
const costs={road:'木 1 砖 1',settle:'木砖羊麦各 1',city:'麦 2 矿 3',dev:'羊麦矿各 1'};
const dev={knight:'骑士',road:'筑路',plenty:'丰收',monopoly:'垄断',vp:'胜利点'};
const {spell,colors:spellTone,symbol}=window.SpellKit;
const effect=['','群攻 1–3','群攻 1 · 回 1','回复 1–3','取一枚秘石','左右各 −1','左家 −1','右家 −1','回复 1'];
const stone=n=>'<i class="dx-stone'+(!n?' dx-unknown':'')+'" style="--tone:'+(spellTone[n]||'#a7b8df')+'">'+(n||'?')+'</i>';
const cuts={
  white:'M7 3H21L27 11 14 27 1 11Z',
  blue:'M14 1 26 8V20L14 27 2 20V8Z',
  green:'M7 1H21L25 5V23L21 27H7L3 23V5Z',
  red:'M14 26 3 16Q-1 11 3 5Q8-1 14 5Q20-1 25 5Q29 11 25 16Z',
  black:'M14 1 27 24 19 27H9L1 24Z',
  gold:'M14 1A13 13 0 1 1 13.99 1Z'
};
const facets={
  white:'M1 11H27L14 27 20 11 14 3 8 11 14 27Z',
  blue:'M14 1 8 10 2 8 8 18 2 20 14 27 20 18 26 20 20 10 26 8Z',
  green:'M3 5 8 9H20L25 5V23L20 19H8L3 23 7 27H21L25 23Z',
  red:'M1 11 9 10 14 26 19 10 27 11 21 19 14 26 7 19Z',
  black:'M14 1 14 18 1 24 9 27H19L27 24Z'
};
function gem(k,n=''){
  const coin=k==='gold';
  const svg=`<svg viewBox="0 0 28 28" aria-hidden="true"><path fill="currentColor" d="${cuts[k]}"/>
    ${coin?'<circle cx="14" cy="14" r="9.4" fill="#ffdb6f" stroke="#9e5b1f" stroke-width="1.6"/><path d="M14 6L19 14L14 22L9 14Z" fill="#e69c26"/>'
     :`<path d="${facets[k]}" fill="#151431" fill-opacity=".42"/><path d="${cuts[k]}" fill="none" stroke="#fff8" stroke-width=".9"/>`}
    <path d="M6 9L12 4H15L8 11Z" fill="#fff" opacity=".69"/></svg>`;
  return `<i class="dx-gem" data-color="${k}" title="${mineral[k]}" style="--tone:${shades[k]}" role="img" aria-label="${mineral[k]} ${n}">${svg}${n}</i>`;
}
const gemList=m=>gems.map(k=>m?.[k]?gem(k,m[k]):'').join('');
const resourceText=m=>res.map(k=>m?.[k]?names[k]+m[k]:'').filter(Boolean).join(' ');
const stoneList=xs=>xs.map(t=>stone(t.spell)).join('');
function describe(a){
  if(!a)return '';
  switch(a.type){
    case 'take':return '拿取 '+a.gems.map(k=>mineral[k]).join('、');
    case 'reserve':return '预留'+(a.card!=null?'明牌':'第 '+a.level+' 级暗牌');
    case 'buy':return a.card!=null?'购买所选卡牌':'购买发展卡';
    case 'noble':return '接受贵族拜访';
    case 'cast':return '施放 '+a.spell+' 号 · '+spell[a.spell];
    case 'discard':return a.gems?'退回 '+gems.map(k=>a.gems[k]?mineral[k]+a.gems[k]:'').filter(Boolean).join(' '):'弃置 '+resourceText(a.cards);
    case 'dev':return '打出'+dev[a.kind]+' '+(a.res||[]).map(k=>names[k]).join(' ');
    case 'offer':return '给 '+resourceText(a.give)+' 换 '+resourceText(a.want);
    case 'bank':return '用 '+(names[a.give]||'…')+' 换 '+(names[a.get]||'…');
    default:return ({road:'修建道路',city:'升级城市',settle:'建造村庄',end:'结束回合',roll:'掷骰子',robber:'移动强盗',accept:'接受交易',reject:'拒绝交易',pass:'跳过',stop:'停止并补牌'})[a.type];
  }
}
function eventLabel(e,who){
  const prefix=e.seat==null?'':who(e.seat)+' ';
  if(e.type==='fail')return prefix+'猜错 '+e.spell+' 号，生命 −'+e.loss;
  if(e.type==='cast')return prefix+'施放'+spell[e.spell]+(e.roll?' · 掷出 '+e.roll:'')+
    (e.deltas?.length?'　'+e.deltas.map(d=>who(d.seat)+(d.delta>0?' +':' ')+d.delta).join('、'):e.secret?' · 得到一枚秘石':'');
  if(e.type==='roll')return prefix+'掷出 '+e.dice.join(' + ');
  if(e.type==='produce')return '收获 · '+(e.gains.map((m,i)=>sum(m)?who(i)+' '+resourceText(m):'').filter(Boolean).join('，')||'没有产出');
  if(e.type==='place')return prefix+'建成'+(e.what==='settlement'?'村庄':build[e.what]);
  if(e.type==='steal')return prefix+'从 '+who(e.victim)+' 抽取 '+(names[e.res]||'一张资源');
  if(e.type==='trade')return prefix+(e.partner==null?'未达成交易':'与 '+who(e.partner)+' 交易 · '+resourceText(e.give)+' 换 '+resourceText(e.want));
  if(e.type==='bank')return prefix+'交付 '+names[e.give]+e.count+'，换来 '+names[e.get]+'1';
  if(e.type==='buy'&&!e.card)return prefix+'购入'+(e.kind?dev[e.kind]:'发展卡');
  if(e.type==='robber')return prefix+'移动了强盗';
  if(e.type==='award')return prefix+(e.seat==null?'失去':'获得')+(e.what==='road'?'最长道路':'最大军队');
  if(e.type==='end')return prefix+'结束回合'+(e.drew?'，补 '+e.drew+' 块':'');
  if(e.type==='take')return prefix+'拿取 '+gems.map(k=>e.gems[k]?mineral[k]+e.gems[k]:'').filter(Boolean).join(' ');
  if(e.type==='noble')return prefix+'获贵族拜访 · +3 声望';
  if(e.type==='reserve')return prefix+'预留 '+e.level+' 级卡'+(e.gold?'，获得黄金':'');
  if(e.type==='buy'&&e.card)return prefix+'购入'+mineral[e.card.bonus]+'卡 · +'+e.card.points+' 声望';
  if(e.type==='final')return prefix+'已达到目标，进入最后一轮';
  return prefix+(describe(e)||'');
}

// Stylised small landscapes. Hit areas follow the engine's precise vertex
// and edge indices, even on rotated or narrow screens.
const palette={wood:'#30937d',sheep:'#97be67',wheat:'#e7b956',brick:'#d78059',ore:'#8f9ac6',desert:'#c5a682'};
const terrain={
 wood:'<path fill="#113f47" d="M-25 6L-15-15L-6 6H-11V11H-19V6ZM3 8L14-18L26 8Z"/><path fill="#81d3a3" d="M-18 4L-3-23L12 4ZM7 2L14-15L19 0Z"/><path fill="#28664d" d="M-3-23V5H13Z"/>',
 brick:'<path fill="#763638" d="M-21 9V-8H-10V-16H10V-8H21V9Z"/><path fill="#efaa75" d="M-20 7V-5H-2V7ZM1 7V-5H19V7ZM-9-8V-18H9V-8Z"/>',
 ore:'<path fill="#3b416b" d="M-27 10L-6-21L4-6L14-17L27 10Z"/><path fill="#8c9abd" d="M-6-21L-5 10H12ZM14-17L14 10H27Z"/><path fill="#e3f6ff" d="M-15-8L-6-21L3-8L-5-12ZM6-5L14-17L20-6L13-10Z"/>',
 wheat:'<path fill="none" stroke="#8f582a" stroke-width="3" d="M0 13V-16M0 6L-14-11M0 6L14-11"/><path fill="#fff3a9" d="M0-7Q-11-15 0-24Q11-15 0-7M-3 5Q-18 6-18-8Q-4-9-3 5M3 5Q18 6 18-8Q4-9 3 5M-5-5L-16-13L-11-19ZM5-5L16-13L11-19Z"/>',
 sheep:'<path fill="#304441" d="M-14 1V13H-9V1ZM3 1V13H8V1Z"/><g fill="#fff7dc"><circle cx="-10" cy="-5" r="11"/><circle cy="-10" r="11"/><circle cx="5" cy="-3" r="10"/></g><path fill="#493c44" d="M9-12Q17-18 22-9L21 0L12 2L9-5L4-9Z"/><circle cx="16" cy="-8" r="1.6" fill="#fff"/>',
 desert:'<path fill="#f0d695" d="M-30 6Q-5-16 9 6Q19-4 31 5L16 11H-20Z"/><circle cx="13" cy="-12" r="7" fill="#ffef98"/>'
};
const pt=p=>[p.x*50,p.y*50];
const at=p=>pt(p).join(' ');
function islandMode(v,q){
  if(!v.active||v.trade)return null;
  if(v.phase==='setup')return v.setupVertex==null?'settle':'road';
  if(v.phase==='roadBuilding')return 'road';
  if(v.phase==='robber')return 'robber';
  return ['settle','road','city'].includes(q.mode)?q.mode:null;
}
function islandPick(v,q,number){
  const type=islandMode(v,q);if(!type)return;
  const allowed=v.spots[type];
  if(type==='robber'){
    const spot=allowed.find(p=>p.hex===number);if(!spot)return;
    const victim=q.choice?.hex===number?q.choice.victim:spot.victims[0];
    return {type,hex:number,...victim==null?{}:{victim}};
  }
  if(allowed.includes(number))return {type,at:number};
}
const production=n=>n&&n!==7?6-Math.abs(7-n):0;
const terrainLabel=(h)=>names[h.terrain]+(h.num||'');
function siteText(v,c,verbose=false){
  if(!c)return '';
  if(c.type==='robber'){
    const label=terrainLabel(v.hexes[c.hex]);
    return '封锁 '+label+' · '+(c.victim==null?'无可抽取对象':'可抽取一张资源');
  }
  const road=c.type==='road';
  const ends=road?EDGES[c.at]:[c.at];
  const adjacent=road?VERT_HEXES[ends[0]].filter(i=>VERT_HEXES[ends[1]].includes(i)):VERT_HEXES[c.at];
  const port=v.ports.find(p=>road?p.edge===c.at:EDGES[p.edge].includes(c.at));
  const labels=adjacent.map(i=>terrainLabel(v.hexes[i])+(i===v.robber&&v.hexes[i].num?'停产':'')).join('、');
  const area=port?' · '+(port.kind==='any'?'通港 3∶1':names[port.kind]+'港 2∶1'):'';
  const nums=new Set(adjacent.filter(i=>i!==v.robber).map(i=>v.hexes[i].num).filter(Boolean));
  const odds=[...nums].reduce((n,i)=>n+production(i),0);
  return (road?'路旁 ':'邻接 ')+labels+area+(road||!verbose?'':' · 可能产出的骰面组合 '+odds+'/36');
}
function map(v,q,view='field'){
  const {choice}=q,action=islandMode(v,q),options=action&&v.spots?.[action]||[];
  const neutral=action==='robber';
  const shape=i=>HEX_VERTS[i].map(k=>pt(VERTICES[k]).join(',')).join(' ');
  const outline=(k,w,c,d='')=>'<line x1="'+pt(VERTICES[EDGES[k][0]])[0]+'" y1="'+pt(VERTICES[EDGES[k][0]])[1]+'" x2="'+pt(VERTICES[EDGES[k][1]])[0]+'" y2="'+pt(VERTICES[EDGES[k][1]])[1]+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" '+d+'/>';
  const light='sky-'+view,wave='wave-'+view;
  const sea=`<defs>
     <linearGradient id="${light}" x1="0%" y1="0%" x2="22%" y2="100%"><stop stop-color="#fff" stop-opacity=".27"/><stop offset=".58" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#1c163d" stop-opacity=".22"/></linearGradient>
     <pattern id="${wave}" width="47" height="31" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)"><path d="M3 6Q7 12 12 6Q16 12 21 6M26 20Q30 26 35 20Q39 26 44 20" fill="none" stroke="#89e5e4" stroke-width="1.2" opacity=".23"/></pattern>
    </defs><path fill="url(#${wave})" d="M-250-233H250V233H-250Z"/>
    <g transform="translate(-213,-193)" opacity=".68"><circle r="21" stroke="#d6fffc" stroke-width="1" fill="none"/><path fill="#dcfffc" d="M0-28L6-6 26 0 6 6 0 26 -6 6 -26 0 -6-6Z"/><path fill="#468ba6" d="M0-28V0L6-6ZM26 0H0L6 6ZM0 26V0L-6 6ZM-26 0H0L-6-6Z"/></g>
    <g transform="translate(208 180) rotate(-6)"><path d="M-27 5H23L16 15H-17Z" fill="#7f4440"/><path d="M-12 1Q-14-11 0-30V1ZM4-20L23 0H4Z" fill="#fff2ce"/><path d="M1 4V-34M-28 7H24" stroke="#573832" stroke-width="2"/><path d="M1-34H18L1-28Z" fill="#fb9876"/><path d="M-30 16L-3 18M-6 22L21 21" stroke="#b1f6f7" stroke-width="2"/></g>`;
  const coast=`<g transform="translate(0 4)" stroke-linejoin="round">${v.hexes.map((_,i)=>`<polygon points="${shape(i)}" fill="#3e4459" stroke="#bfe7d1" stroke-width="5"/>`).join('')}</g>`;
  const hexes=v.hexes.map((h,i)=>{
    const can=neutral&&options.some(p=>p.hex===i);
    const chosen=choice?.hex===i;
    const lit=h.num&&(view==='forecast'?v.pips:v.dice&&v.dice[0]+v.dice[1])===h.num&&v.robber!==i;
    const hot=h.num===6||h.num===8,blocked=v.robber===i;
    const pips=production(h.num);
    const points=shape(i);
    const badge=blocked?`<g transform="translate(0,13)"><path fill="#311e3c" stroke="#ffcf9f" stroke-width="2" d="M-15-13L0-19L15-13V5L0 19 -15 5Z"/><text y="6" fill="white" style="font-size:17px">盗</text></g>`:
      `<circle cy="11" r="16" fill="#2b274e71"/><circle cy="9" r="15" stroke="#fff7d3" stroke-width="1.5" fill="${lit?'#ffee78':'#fff2cd'}"/>
        <text y="16" style="font-size:19px" fill="${hot?'#b73425':'#32344c'}">${h.num||'沙'}</text>`;
    const fade=view==='forecast'&&(!h.num||h.num!==v.pips);
    return `<g data-land="${i}" ${fade?'opacity=".31"':''} ${can?'role="button" tabindex="0" data-desk="hex:'+i+'" aria-pressed="'+!!chosen+'"':''} aria-label="${terrainLabel(h)}${blocked?'强盗停产':''}">
       <polygon points="${points}" stroke="#534946" stroke-width="2.5" fill="${palette[h.terrain]}"/>
       <polygon points="${points}" fill="url(#${light})" stroke="${chosen?'#fff58c':can?'#ffb575':lit?'#fff894':'#ffeeb831'}" stroke-width="${chosen?7:can||lit?4:2}" stroke-linejoin="round"/>
       <g transform="translate(${at(HEX_CENTER[i])})"><g transform="translate(0 -14) scale(.85)">${terrain[h.terrain]}</g>
         ${badge}
         <g transform="translate(${-(pips-1)*2.6},30)" fill="${hot?'#94231d':'#263448'}">${list(pips,j=>'<circle cx="'+j*5.2+'" r="2"/>')}</g>
       </g></g>`;
  }).join('');
  const ports=v.ports.map(({kind,edge})=>{
    const [x,y]=pt(edgeMid(edge)),a=24/Math.hypot(x,y)+1,portX=x*a,portY=y*a;
    const mine=EDGES[edge].some(t=>v.buildings[t]?.owner===v.seat);
    const dock=EDGES[edge].map(k=>{
      const [px,py]=pt(VERTICES[k]);
      return `<line x1="${px}" y1="${py}" x2="${portX}" y2="${portY}" stroke="#dce7c6" stroke-width="3" stroke-dasharray="3 3"/>`;
    }).join('');
    const ratio=kind==='any'?3:2;
    return dock+`<g class="dx-port" transform="translate(${portX} ${portY})">
      <title>${names[kind]}港 ${ratio}∶1</title>
      <rect x="-20" y="-12" width="40" height="24" rx="7" fill="${mine?'#6b4521':'#0b314a'}" stroke="${mine?'#ffda8a':'#6ca6aa'}" stroke-width="1.5"/>
      <text fill="${mine?'#fff1bd':'#c1f6fc'}" y="6" font-size="16" textLength="35" lengthAdjust="spacingAndGlyphs" style="font-size:16px">${names[kind]}${ratio}</text></g>`;
  }).join('');
  const roads=v.roads.map((owner,i)=>owner==null?'':`<g data-road="${i}">${outline(i,12,'#162138')+outline(i,8,colors[owner])+outline(i,1.7,'#fff9','stroke-dasharray="3 4"')}</g>`).join('');
  const towns=v.buildings.map((b,i)=>!b?'':`<g data-town="${i}" transform="translate(${at(VERTICES[i])})">
    <path d="${b.city?'M-16 10V-5L-6-16L4-5V-3H16V10Z':'M-11 9V-3L0-14L11-3V9Z'}" stroke="#18213a" stroke-linejoin="round" stroke-width="3" fill="${colors[b.owner]}"/>
    <path stroke="#18213a" stroke-width="5" d="${b.city?'M-6 9V1M9 7V1':'M0 9V1'}"/>
    <path stroke="#fff9" stroke-width="2.5" fill="none" d="${b.city?'M-13-3L-6-11L1-3':'M-8-2L0-9L8-2'}"/></g>`).join('');
  const spots=['settle','road','city'].includes(action)?options.map(i=>{
    const p=action==='road'?edgeMid(i):VERTICES[i],yes=choice?.at===i&&choice.type===action;
    const label=siteText(v,{type:action,at:i});
    return `<g data-desk="site:${action}:${i}" role="button" tabindex="0" aria-label="${build[action]} · ${label}" aria-pressed="${!!yes}" transform="translate(${at(p)})">
       <circle r="${action==='road'?19:23}" fill="transparent"/><circle class="dx-spot" r="${yes?14:8.5}" stroke="#143053" stroke-width="3" fill="${yes?'#ffd361':'#fffefa'}"/>
       ${yes?'<circle r="20" stroke="#fff194" stroke-width="3" fill="none"/><path d="M-7 0L-1 6L8-6" stroke="#3c2b35" fill="none" stroke-width="3.5"/>':''}
      </g>`;
  }).join(''):'';
  return `<svg class="dx-map" aria-label="岛屿地图" viewBox="-250 -233 500 466">${sea}${coast}${hexes}<g pointer-events="none">${ports}${roads}${towns}</g>${spots}</svg>`;
}

// Gem Guild. Derive the cost from *my* discounts, then use the server's
// legal-buy list for enabling purchases. Gold is spent only on shortages.
const hues=gems.slice(0,5);
const gemCode={white:'白',blue:'蓝',green:'绿',red:'红',black:'黑',gold:'金'};
const gemText=m=>gems.filter(k=>m[k]>0).map(k=>gemCode[k]+m[k]).join(' ');
const {bill,purchasePlan,protect,visitors}=window.GemPlan;
function getCard(v,id){
  return [...v.market.flat(),...v.players[v.seat].reserved].find(k=>k&&k.id===id);
}
function gemsInfo(v,card,pinned){
  const m=v.players[v.seat],{missing,pay,short,discounts}=bill(m,card);
  const lords=visitors(m,v.nobles,card);
  const useful=lords.filter(n=>n.after<n.left||!n.after);
  const guests=lords.filter(n=>!n.after);
  const score=m.points+card.points+(guests.length?3:0);
  const held=m.reserved.some(c=>c?.id===card.id);
  return `<div class="dx-front dx-gem-${card.bonus}">
    ${scenery(card)}<div><b>${sceneryName[card.bonus]}</b><span>${held?'我的预留':'第 '+card.level+' 级'} · ${card.points} ★</span></div>${gem(card.bonus)}
    </div>
    <div class="dx-bookmark">
      <div><b>${short?'还差 '+short+' 颗':'宝石已备齐'}</b>
        <small>${short?'黄金可抵 '+pay.gold+' 颗':'实付 '+(gemText(pay)||'0 颗')}</small>
      </div>
      <button class="sm sec" data-pin="${card.id}" aria-pressed="${pinned}">${pinned?'取消关注':'关注这张'}</button>
    </div>
    <div class="dx-prices"><span>宝石</span><span>原价</span><span>折扣</span><span>持有</span><span>缺口</span>
    ${hues.filter(k=>card.cost[k]).map(k=>`<span>${gem(k)}${gemCode[k]}</span><span>${card.cost[k]}</span><span>${m.bonuses[k]?'−'+Math.min(card.cost[k],m.bonuses[k]):'—'}</span>
     <span>${m.tokens[k]}</span><b>${missing[k]||'✓'}</b>`).join('')}</div>
    ${discounts?`<p>折后仍超过 10 颗的持有上限，需要再攒至少 ${discounts} 点对应颜色的折扣。</p>`:''}
    <p class="dx-next">买下后，${mineral[card.bonus]}永久少付 1 颗。${guests.length?'含本回合一位贵族来访，':''}${score>m.points?'声望可到 <b>'+score+' ★</b>。':'本次不增加声望。'}${score>=v.options.target?'达到本局目标。':''}</p>
    ${useful.length?`<div class="dx-noble-progress">${useful.map(({n,left,after})=>`<div><span>${esc(n.name)}</span><span>${after?'差 '+left+' 张 → 差 '+after+' 张':(left?'买下即可':'已经满足')+' · +3 ★'}</span></div>`).join('')}</div>`:''}
    <p class="dx-explain">缺口按使用黄金前计算。关注只在本机标出一张卡，不会预留。可以用「配色」试选宝石，确认后才拿取。</p>`;
}
function nobleInfo(v,key){
  const n=v.nobles.find(n=>n.id===key),m=v.players[v.seat];
  if(!n)return '<p>这位贵族已完成拜访。</p>';
  const report=hues.filter(x=>n.need[x]).map(x=>`<div>${gem(x)} ${mineral[x]} <b>${m.bonuses[x]} / ${n.need[x]}</b></div>`).join('');
  const {left}=visitors(m,[n])[0];
  return `<p>${left?'还缺 '+left+' 张对应颜色的发展卡。':'已满足条件。'}每回合最多一位贵族来访，可获 3 点声望。</p>
    <div class="dx-lord-detail">${report}</div><p>已购发展卡提供永久折扣。持有的宝石、黄金和预留卡不计入。</p>`;
}
function gemHint(v,q){
  const m=v.players[v.seat],a=q.choice,card=getCard(v,q.card);
  if(v.phase==='discard')return '超出上限，退回 '+(a?.gems?sum(a.gems):0)+' / '+v.discard+' 颗';
  if(v.phase==='noble')return a?'邀请 '+esc(v.nobles.find(n=>n.id===a.id)?.name||'贵族')+' · +3 声望':'请选择一位贵族';
  if(a?.type==='take'){
    const n=a.gems.length,excess=Math.max(0,n+sum(m.tokens)-10);
    const extra=valid('gems',v,a)?(excess?' · 需退回 '+excess+' 颗':''):n===1&&v.bank[a.gems[0]]>=4?' · 可再点同色':' · 再选其他颜色';
    return '拿 '+a.gems.map(k=>gemCode[k]).join('、')+extra;
  }
  if(a?.type==='reserve'&&a.level)return '盲抽第 '+a.level+' 级卡'+(v.bank.gold?' · 获 1 金':' · 黄金已空');
  if(a?.type==='pass')return '没有可用操作，跳过此回合';
  if(card){
    const {short,missing,pay}=bill(m,card);
    const hint=short?'缺 '+gemText(missing)+(pay.gold?'，金抵 '+pay.gold:''):'支付 '+(gemText(pay)||'0 颗');
    return a?.type==='reserve'?hint+(v.bank.gold?' · 预留得 1 金':' · 无黄金'):hint;
  }
  return '选宝石或发展卡，点左侧牌堆可盲抽';
}
// The same five hand-drawn panoramas appear on the tiny market cards
// and the enlarged cost sheet. Geometry stays sharp with browser zoom.
const landscapes={
  white:`<path fill="#8294c6" d="M0 47L24 21L44 38L81 7L109 32L124 24L160 56H0"/>
    <path d="M21 50L74 8L101 35L113 23L152 61H0Z"/>
    <path fill="#edfaff" d="M51 26L74 8L92 26L79 19L80 27L71 21L63 31L65 21Z"/>
    <path fill="#8bc6f4" d="M83 33L93 36L113 23L133 43L110 33L99 44Z"/>
    <path d="M5 59L13 39L18 47L24 25L31 49L38 33L46 58M127 57L137 30L142 41L149 24L157 56"/>`,
  blue:`<path d="M5 45V32H15V36H21V25L26 20L31 25V36H43V29H49V45M130 45V22L137 12L143 22V37H160V45"/>
    <path fill="#ffd475" d="M23 25H28V28H23M134 24H139V29H134"/>
    <path d="M0 43Q30 41 80 44L160 41V60H0Z" fill="#3475a8"/>
    <path d="M57 43Q80 46 104 42L95 48H68ZM80 43V8L82 7V43"/>
    <path fill="#fff2c3" d="M79 11Q72 28 58 39L76 38ZM84 15Q90 27 101 37L84 39Z"/>
    <path fill="#ffae77" d="M81 8L95 10L81 13ZM85 22L90 33L85 35Z"/>
    <path stroke="#9ae6ff" stroke-width="1.2" d="M44 48H64M78 51H113M14 46H33M125 45H144"/>`,
  green:`<path d="M4 40Q14 21 28 19Q32 11 41 11Q59 10 59 26Q70 34 65 42ZM96 37Q91 26 105 22Q108 11 119 14Q123 6 135 9Q151 13 148 29L160 38V53H94Z" fill="#2f7375"/>
    <path d="M0 39L42 30Q81 14 115 30L160 33V57H103Q90 12 57 34Q49 39 49 57H0Z"/>
    <path fill="#fce796" d="M31 30Q77 9 121 31Q80 16 31 32M35 15H36V26H35ZM107 19H108V27H107Z"/>
    <path fill="#faffac" d="M33 12H38V17H33ZM105 15H110V20H105Z"/>
    <path fill="#2fbaab" d="M46 48L91 39L76 47L101 51L94 55H41ZM110 42L118 44L113 47Z"/>`,
  red:`<path d="M0 46L25 42L38 26L49 33L73 33L89 22L117 29L133 23L160 43V60H0Z" fill="#8d384e"/>
    <path d="M17 42L33 28L42 42H57V22H54V17H58V13L66 4L74 13V17H78V22H75V42H85V31L93 22L101 31V40H111V34L117 29L123 34V43L160 53V60H0Z"/>
    <path fill="#ffbb6e" d="M61 13H71V17H61ZM62 25H68V33H62ZM89 33H92V37H89ZM95 33H98V37H95ZM114 36H119V39H114Z"/>
    <path fill="#fff2ae" d="M57 16L15 22L5 29L57 18Z" opacity=".65"/>`,
  black:`<path d="M8 48Q26 29 46 35V28H52V19H55V35H67V28H98V40H109V27H113V23H117V36H133V28L145 26V43L160 47V56H4Z" fill="#533576"/>
    <path d="M6 45H45V33H61V25H66Q68 18 74 17Q75 12 83 8Q90 12 92 17Q98 18 100 26H105V34H114V41L160 46V59H0"/>
    <path fill="#ffc96f" d="M67 28H99V30H67ZM72 32H75V39H72ZM79 32H82V39H79ZM86 32H89V39H86ZM93 32H96V39H93Z"/>
    <path stroke="#ece5ff" stroke-width=".8" d="M58 8V14M55 11H61M104 7V13M101 10H107M125 15V21M122 18H128"/>`
};
function scenery(k){
  const cx=38+(k.id*43)%84;
  return `<svg aria-hidden="true" class="dx-panorama" viewBox="0 0 160 56" preserveAspectRatio="none">
    <circle cx="${cx}" cy="19" r="16" fill="#fff2bd" opacity=".15"/>
    <circle cx="${cx}" cy="19" r="10" fill="#ffedb5"/>
    <path fill="#ffffff" opacity=".32" d="M0 19Q33 12 45 20L106 21L121 18L160 20V22H0ZM0 46L16 26L59 40L119 26L144 31L160 27V58H0Z"/>
    <g fill="#151e3a">${landscapes[k.bonus]}</g>
    <path fill="#10172c" d="M0 40Q37 50 74 53Q132 54 160 42V58H0Z"/></svg>`;
}
const sceneryName={white:'雪峰驿站',blue:'潮汐商港',green:'翡翠花园',red:'赤湾灯塔',black:'月下星台'};
function market(v,q,watched){
  const c=q.choice,selected=q.card??c?.card,m=v.players[v.seat];
  const needs=watched&&bill(m,watched);
  function item(k){
    if(!k)return '<span class="dx-vacant"></span>';
    const yes=v.buys?.includes(k.id),focus=selected===k.id,watch=watched?.id===k.id;
    return `<button type="button" class="sm dx-offer${yes?' available':''}${focus?' chosen':''}" data-desk="gc:${k.id}"
      aria-pressed="${focus}" aria-label="${watch?'已关注，':''}${mineral[k.bonus]}卡、${k.points} 声望，原价 ${gemText(k.cost)}${yes?'，可以购买':''}" ${watch?'data-watched':''} style="--sky:${shades[k.bonus]}">
      <span class="dx-sky dx-gem-${k.bonus}">${scenery(k)}<b>${k.points}★</b>${gem(k.bonus)}</span><span class="dx-amount">${gemList(k.cost)}</span></button>`;
  }
  const nobles=v.nobles.map(n=>btn('noble:'+n.id,'<span>♛</span>'+gemList(n.need),
    'dx-noble'+(c?.id===n.id?' chosen':''),v.phase==='noble'&&!v.nobleChoices.includes(n.id))).join('');
  const levels=[3,2,1].map(l=>'<div class="dx-line">'+btn('reserve:'+l,
    '<b>'+['','Ⅰ','Ⅱ','Ⅲ'][l]+'</b><span>余 '+v.deckCounts[l-1]+'</span>','dx-deck'+(c?.level===l?' chosen':''),!v.active||v.phase!=='play'||!v.deckCounts[l-1]||m.reserved.length>=3)+
    v.market[l-1].map(item).join('')+'</div>').join('');
  const disc=v.phase==='discard'&&v.active,chosen=disc?c?.gems||{}:null;
  const tokens=gems.map(k=>{
    const n=disc?chosen[k]||0:c?.type==='take'?c.gems.filter(t=>t===k).length:0;
    const count=disc?m.tokens[k]:v.bank[k];
    const selected=n?(disc?'−':'+')+n:'';
    const wanted=needs?.short&&needs.missing[k]&&!disc;
    return `<button class="sm dx-token${n?' chosen':''}" data-desk="token:${k}" aria-pressed="${!!n}"
      aria-label="${mineral[k]} ${count} 颗 ${selected}${wanted?'，关注的卡需要这种宝石':''}" ${wanted?'data-wanted':''} ${!v.active||!count||!disc&&(k==='gold'||v.phase!=='play')?'disabled':''}>
      ${gem(k)}<span>${count}</span>${selected?'<em>'+selected+'</em>':''}</button>`;
  }).join('');
  return `<div class="dx-market"><div class="dx-lords">${nobles}</div>${levels}</div>
    <div class="dx-wallet">
     <div class="dx-bank"><b>${disc?'退回':'库存'}</b>${tokens}</div>
     <div class="dx-bank dx-owned"><b>持有<br>折扣</b>${gems.map(k=>`<div class="dx-token">${gem(k)}<span>${m.tokens[k]}<br><i>${k==='gold'?'✦':'+'+m.bonuses[k]}</i></span></div>`).join('')}</div>
     ${m.reserved.length?'<div class="dx-line dx-hold"><b>预留</b>'+m.reserved.map(item).join('')+'</div>':''}
    </div>`;
}

// The arithmetic uses only a player's visible projection. There is no
// reference to the order or contents of the hidden rack.
function castSummary(v,n,nicks){
  const {players,seat}=v,other=players.length-1;
  const left=short(nicks[(seat+1)%players.length]);
  const right=short(nicks[(seat+other)%players.length]);
  const full=players[seat].life===6;
  return ['','全体对手各失去 1–3 点，猜错反噬 2–4 点',
    '全体对手各失去 1 点'+(full?'，我方满血':'，自己回复 1 点'),
    full?'满血不会再回复，可继续连击':'回复 1–3 点生命',
    v.secretCount?'抽取 1 枚秘石，存活结算时额外上 1 层':'秘石已取完，猜中可继续连击',
    (other===1?left+' 失去 1 点生命':left+'、'+right+' 各失去 1 点生命'),
    left+' 失去 1 点生命',right+' 失去 1 点生命',full?'已满血，命中可继续施法':'回复 1 点生命'][n];
}
function chance(o){
  const rounded=Math.round(o.chance*100);
  return o.chance>0&&rounded===0?'＜1%':o.chance<1&&rounded===100?'＞99%':rounded+'%';
}
function spells(v,q,showOdds){
  const list=v.odds.map(o=>{
    const n=o.spell,chosen=q.choice?.spell===n;
    const excluded=v.excluded?.includes(n);
    const available=!(n<v.chainMin||!o.unknown||excluded||v.castThisTurn>=5);
    const note=excluded?'已排除':n<v.chainMin?'低于连击':!o.unknown?'已见全':showOdds?chance(o):'未见 '+o.unknown;
    const txt=n===5&&v.players.length===2?'对手 −1':n===4&&!v.secretCount?'秘石已空':effect[n];
    return `<button class="dx-rune ${chosen?'chosen':''}" aria-pressed="${chosen}" data-desk="cast:${n}"
      style="--tone:${spellTone[n]};--weight:${!available?0:showOdds?o.chance*100:o.unknown*100/o.total}%"
      ${!available||!v.active?'disabled':''} ${available?'':'data-muted'}
      aria-label="${n} 号 ${spell[n]}，${txt}，${note}">
       <span class="dx-rune-num">${n}</span><i class="dx-orb">${symbol(n)}</i><strong>${spell[n]}</strong><small>${txt}</small>
       <span class="dx-odds">${note}</span></button>`;
  }).join('');
  const secret=v.players[v.seat].secretCount;
  return `<div class="dx-spells">${list}</div>
    <button type="button" class="dx-stack" data-desk="stones">
      <b>石盘</b><span>已用 ${v.board.length}</span><span>移出 ${v.removed.length}</span>
      <span>私藏 ${secret}</span><span>余秘石 ${v.secretCount}</span><i>›</i>
    </button>`;
}
function stoneSheet(v,show){
  const me=v.players[v.seat];
  const line=(label,stones)=>'<article><b>'+label+' · '+stones.length+'</b><div class="dx-stones">'+(stoneList(stones)||'暂无')+'</div></article>';
  return `<label class="motion-choice"><input type="checkbox" data-odds ${show?'checked':''}> 在牌面显示估计命中率</label>
    <p>从总数里扣除对手牌架、已用、移出和你的私藏，得到「未见」。猜错且尚未补石的编号会排除，再估算自己 ${me.rackCount} 块里至少有一枚的概率。对手的猜测不计入。</p>
    ${v.excluded?.length?'<p>补石前已排除 '+v.excluded.map(n=>n+' 号').join('、')+'</p>':''}
    <div class="dx-chain"></div>
    <div class="dx-estimates"><span>咒语</span><span>已见</span><span>未见</span><span>估计</span>
      ${v.odds.map(o=>`<b>${stone(o.spell)} ${spell[o.spell]}</b><span>${o.seen}</span><span>${o.unknown}</span><span>${chance(o)}</span>`).join('')}</div>
    ${line('我的私藏',me.secrets)}${line('本轮已用',v.board)}${v.removed.length?line('已移出',v.removed):''}`;
}
function chainPreview(node,v,trail){
  const local=v.active?v:{...v,castThisTurn:0,chainMin:null};
  const me=v.players[v.seat];
  if(me.rackCount<2||local.castThisTurn>=4){
    node.textContent='这一回合最多还能喊一次，无法连用两枚石头。';
    return;
  }
  const choices=local.odds.filter(o=>o.chance>0&&o.spell>=(local.chainMin||1)).map(o=>o.spell);
  if(!choices.length){node.textContent='没有可接的编号，可以停手补石。';return;}
  const select=(options,selected)=>options.map(n=>`<option value="${n}" ${selected===n?'selected':''}>${n} · ${spell[n]}</option>`).join('');
  node.innerHTML=`<b>连击试算</b>
    <div><select data-first aria-label="先喊哪一枚">${select(choices,trail.first)}</select>
    <span aria-hidden="true">→</span><select data-second aria-label="再喊哪一枚"></select></div>
    <output aria-live="polite"></output>
    <small>只估计当前手里有没有这两枚。首发击倒对手时，本轮立即结束。</small>`;
  const first=node.querySelector('[data-first]'),second=node.querySelector('[data-second]');
  const show=()=>{
    trail.second=+second.value;
    const odds=SpellKit.pair(local,trail.first,trail.second);
    node.querySelector('output').innerHTML=odds?
      `<span>两枚都有 <b>${chance(odds)}</b></span><span>若首发命中，再中 <b>${chance({chance:odds.next})}</b></span>`:'无法连用';
  };
  first.onchange=()=>{
    trail.first=+first.value;
    const possible=choices.filter(n=>n>=trail.first);
    const same=local.odds.find(o=>o.spell===trail.first);
    const suggest=possible[1]&&same.unknown===1?possible[1]:possible[0];
    second.innerHTML=select(possible,possible.includes(trail.second)?trail.second:suggest);
    show();
  }
  second.onchange=show;
  first.onchange();
}
function life(p){
  return `<span class="dx-life" aria-label="生命 ${p.life}，上限 6"><i style="width:${Math.max(0,p.life)*100/6}%"></i></span>`;
}

function dice(n){
  const side=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n];
  return `<svg class="dx-die" viewBox="0 0 28 28" role="img" aria-label="${n}点">
    <rect x="1" y="1" width="26" height="26" rx="6" fill="#ffedc2"/>
    ${side.map(j=>`<circle cx="${7+7*(j%3)}" cy="${7+7*Math.floor(j/3)}" r="2.4" fill="${n===1||n===4?'#cc3731':'#1e2d46'}"/>`).join('')}</svg>`;
}
const devDesc={plenty:'选择两份银行仍有的资源，可以同种',monopoly:'选择一种资源，收走其余玩家持有的该资源',road:'获得两次免费修路机会',knight:'移动强盗并计入骑士数',vp:'自动计入胜点'};
function islandGuide(v,q,who){
  const c=q.choice;
  if(v.trade)return v.trade.from===v.seat?'等待对方回应':v.active?'来自 '+who(v.trade.from)+' 的报价':'等待本次交易结束';
  if(c){
    if(['settle','city','road','robber'].includes(c.type))return siteText(v,c);
    if(c.type==='discard')return '已选 '+sum(c.cards)+' / '+v.discard[v.seat]+' 张 · 再点可调整';
    if(c.type==='offer')return '给 '+(resourceText(c.give)||'…')+'，换 '+(resourceText(c.want)||'…')+' · 余 '+(3-v.offersThisTurn)+' 次';
    if(c.type==='bank')return (c.give?names[c.give]+v.rates[c.give]:'选择付出')+' 换 '+(c.get?names[c.get]+'1':'…');
    if(c.type==='dev')return dev[c.kind]+' · '+devDesc[c.kind];
    return describe(c);
  }
  if(v.phase==='setup')return v.setupVertex==null?'点白点选村庄，预览资源':'点白点连接一条道路';
  if(v.phase==='discard')return '需弃 '+v.discard[v.seat]+' 张牌';
  if(v.phase==='robber')return '点击地块移动强盗';
  if(v.phase==='roll')return '轮到你掷骰子';
  if(v.phase==='roadBuilding')return '还可免费修 '+v.freeRoads+' 条路';
  return build[q.mode]?'点击白点建造'+build[q.mode]:'建造、交易或结束回合';
}
function islands(v,q){
  const p=v.players[v.seat],controls=[],c=q.choice,trade=v.trade;
  const strip='<button class="dx-res" data-desk="stock" aria-label="查看物资与兑换比例">'+res.map(k=>`<span style="--tone:${palette[k]}"><i>${names[k]}</i>${p.hand[k]}</span>`).join('')+'</button>';
  const picker=(key,label,counts)=>`<div class="dx-take"><b>${label}</b>${res.map(k=>{
    const count=counts?.[k]||0;
    const valid=key==='give'||key==='drop'?p.hand[k]>0:key==='resource'&&c?.kind==='plenty'?v.bank[k]>0:true;
    return btn(key+':'+k,names[k]+(count||''),count?'gold':'sec',!valid);
  }).join('')}</div>`;
  const mode=(k,label,disabled=false)=>btn('mode:'+k,label,q.mode===k?'teal':'sec',disabled);
  const busy=q.mode==='offer'||q.mode==='bank'||c?.type==='dev';
  if(trade){
    const mine=trade.from===v.seat;
    const give=mine?trade.give:trade.want,get=mine?trade.want:trade.give;
    controls.push(`<div class="dx-swap">
      <div><b>${mine?'我给':'对方想要'}</b> ${resourceText(give)}</div>
      <div><b>${mine?'我想要':'对方给'}</b> ${resourceText(get)}</div>
      <small class="dx-timer">剩余 <strong></strong> 秒</small>
      <progress max="12000" value="${v.tradeMs}"></progress></div>`);
    if(v.active)controls.push(btn('act:accept','接受','teal',res.some(k=>trade.want[k]>p.hand[k])),btn('act:reject','拒绝'));
  }else if(v.active){
    if(v.phase==='roll'&&!busy)controls.push(btn('act:roll','掷骰子','teal'));
    if(v.phase==='main'&&!busy){
      for(const t of ['road','settle','city'])controls.push(mode(t,build[t]+'<small>'+costs[t]+'</small>',!v.spots[t].length));
      controls.push(btn('act:buy','购卡<small>'+costs.dev+'</small>','sec',!v.spots.buy),
        mode('bank','银行',!res.some(k=>p.hand[k]>=v.rates[k]&&res.some(h=>h!==k&&v.bank[h]>0))),
        mode('offer','交易',v.offersThisTurn>=3||!p.cards),btn('act:end','结束回合','teal'));
    }
    if(v.phase==='roadBuilding')controls.push(btn('act:end','停止筑路'));
    if(v.phase==='discard')controls.push(picker('drop','弃牌',c?.cards));
    if(q.mode==='bank'&&c)controls.push(
      '<div class="dx-take"><b>给</b>'+res.map(k=>btn('pay:'+k,names[k]+v.rates[k],k===c.give?'gold':'sec',p.hand[k]<v.rates[k])).join('')+'</div>',
      '<div class="dx-take"><b>换</b>'+res.map(k=>btn('get:'+k,names[k],k===c.get?'gold':'sec',!v.bank[k]||k===c.give)).join('')+'</div>');
    if(q.mode==='offer')controls.push(picker('give','给',c?.give),picker('want','换',c?.want));
    if(c?.type==='robber'){
      const spot=v.spots.robber.find(t=>t.hex===c.hex);
      if(spot?.victims.length>1)controls.push('<p>选择抽牌对象</p>',...spot.victims.map(i=>btn('victim:'+i,short(q.names[i]),c.victim===i?'gold':'sec')));
    }
  }
  if(p.devs.length&&!trade&&!busy&&['roll','main'].includes(v.phase)){
    const groups=Object.keys(dev).filter(k=>p.devs.some(d=>d.kind===k));
    controls.push('<div class="dx-devs"><b>卡牌</b>'+groups.map(kind=>{
      const items=p.devs.filter(d=>d.kind===kind),i=p.devs.findIndex(d=>d.kind===kind&&d.bought<v.turnNo);
      const locked=!v.active||kind==='vp'||!['roll','main'].includes(v.phase)||v.devPlayed||i<0;
      return btn('use:'+i,dev[kind]+(items.length>1?'×'+items.length:''),'sec',locked);
    }).join('')+'</div>');
  }
  if(c?.type==='dev'&&['plenty','monopoly'].includes(c.kind))
    controls.push(picker('resource',c.kind==='plenty'?'选二':'选一',Object.fromEntries(res.map(k=>[k,c.res.filter(r=>r===k).length]))));
  const intro=v.phase==='setup';
  const info=`<div class="dx-info"><strong>${intro?'选址与拓路':'岛屿物资'}</strong><p>${intro?
    '数字旁的点越多，掷到的机会越多。第二座村庄落成时即可收获相邻资源。':
    '银行库存 · '+resourceText(v.bank)+'<br>发展卡余 '+v.devLeft+' 张 · 我的最长路 '+p.roadLength}</p></div>`;
  return `<div class="dx-isle"><div class="dx-field">${map(v,q)}
    <button type="button" class="sm dx-expand" data-desk="expand" aria-label="放大地图">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg><span>放大</span>
    </button>${v.dice?'<div class="dx-dice">'+v.dice.map(dice).join('')+'</div>':''}</div>
    <div class="dx-build">${info}${strip}<div class="dx-builds">${controls.join('')}</div></div></div>`;
}
function harvest(v,q,state,who){
  const proposal=['city','settle'].includes(q.choice?.type)&&v.active?q.choice:null;
  const base=IslandHarvest.project(v,HEX_VERTS);
  const planned=proposal?IslandHarvest.project(v,HEX_VERTS,proposal):base;
  const preview=!!proposal&&state.preview;
  const model=preview?planned:base;
  if(state.pips==null){
    const best=model.dice.filter(d=>d.mine).sort((a,b)=>b.mine*b.weight-a.mine*a.weight)[0];
    state.pips=best?.num||(v.dice&&sum(v.dice))||6;
  }
  const roll=model.dice[state.pips-2];
  const max=Math.max(1,...model.dice.map(d=>d.seen));
  const bars=model.dice.map(d=>`<button type="button" data-roll="${d.num}"
    aria-pressed="${d===roll}" aria-label="${d.num} 点，出现 ${d.seen} 次，${d.num===7?'移动强盗':'我能收 '+d.mine+' 张'}">
    <b>${d.seen}</b><i style="--height:${100*d.seen/max}%"></i>
    <strong>${d.num}</strong><small>${d.num===7?'盗':d.mine?'+'+d.mine:'·'}</small>
   </button>`).join('');
  const summary=proposal?`<label class="dx-planning">
    <input type="checkbox" data-preview ${preview?'checked':''}>
    <span>试算这里${proposal.type==='settle'?'建村':'升级城市'}后的产出
    <small>${siteText(v,proposal)}。只改建筑，银行存量保持不变。</small></span>
    </label>`:'';
  const metrics=(n,m,format=x=>x)=>proposal?format(n)+' → '+format(m):format(n);
  const can=metrics(base.coverage,planned.coverage,x=>x+'/36');
  const typical=metrics(base.gross,planned.gross,x=>(x/36).toFixed(2));
  const threshold=roll.num===7;
  const seats=`<div class="dx-yields">
     ${v.players.map((p,i)=>{
       const yieldText=threshold?(p.cards>7?'弃 '+Math.floor(p.cards/2)+' 张':'无需弃牌'):resourceText(roll.gains[i])||'无产出';
       return `<div style="--seat:${colors[i]}"><span>${who(i)}</span><b>${yieldText}</b></div>`;
     }).join('')}
    </div>`;
  const warn=[];
  if(threshold)warn.push('超过 7 张的玩家先弃一半，向下取整。随后移动强盗。');
  if(roll.robber)warn.push(names[roll.robber]+' '+roll.num+' 被强盗占据，停止产出。');
  if(roll.blocked.length)warn.push(roll.blocked.map(k=>names[k]).join('、')+'库存不足，多人都要时本次不发。');
  if(roll.scarce.length)warn.push(roll.scarce.map(k=>names[k]).join('、')+'库存不足，仅一人需要，最多发完库存。');
  const field={...v,pips:roll.num,buildings:model.buildings,active:false};
  return `<div class="dx-harvest">
    ${summary}
    <div class="dx-meter"><span>我有收获的组合<b>${can}</b></span><span>每次平均收获<b>${typical} 张</b></span></div>
    <div class="dx-chart-cap"><b>本局掷骰 · ${model.count} 次</b><span>选点数看分配</span></div>
    <div class="dx-pips" role="group" aria-label="选择骰子点数">${bars}</div>
    <div class="dx-plot-key"><span>上方为实际次数</span><span>下方为我可收的张数</span></div>
    <div class="dx-prediction">
      <div class="dx-mini" aria-hidden="true">${map(field,{},'forecast')}</div>
      <div aria-live="polite">
        <div class="dx-prob"><strong>${roll.num} 点</strong> <span>${roll.weight}/36 组合</span></div>
        ${seats}
      </div>
    </div>
    ${warn.length?'<p class="dx-shortage">'+warn.join('')+'</p>':''}
    <p>按两颗公平六面骰的 36 种组合计算。产出按当前地图和银行试算，历史次数不影响下一次掷骰。</p>
   </div>`;
}
function inventory(v){
  const p=v.players[v.seat];
  return `<p>银行存量和当前港口兑换比例。支付左侧的资源，可换取银行仍有的另一种资源 1 份。</p>
    <div class="dx-supply"><span>资源</span><span>持有</span><span>银行</span><span>兑换</span>
    ${res.map(k=>`<b><i style="--tone:${palette[k]}"></i>${names[k]}</b><span>${p.hand[k]}</span>
      <span>${v.bank[k]}</span><span>${v.rates[k]} 换 1</span>`).join('')}</div>
    <p>发展卡余 ${v.devLeft} 张。最长路 ${p.roadLength} 段，已出骑士 ${p.knights} 张。${v.options.friendly?'本局优先避开只有 2 分的玩家放置强盗。':''}</p>
    ${p.devs.map(d=>`<p><b>${dev[d.kind]}</b>　${devDesc[d.kind]}${d.bought===v.turnNo&&d.kind!=='vp'?'（下回合生效）':''}</p>`).join('')}`;
}
function valid(id,v,c){
  if(!c)return false;
  if(id==='gems'){
    if(c.type==='take'){
      const a=c.gems;
      return a.length===2&&a[0]===a[1]?v.bank[a[0]]>=4:
        new Set(a).size===a.length&&a.length===Math.min(3,gems.slice(0,5).filter(k=>v.bank[k]).length);
    }
    if(c.type==='discard')return sum(c.gems)===v.discard;
  }
  if(id==='island'){
    if(c.type==='discard')return sum(c.cards)===v.discard[v.seat];
    if(c.type==='offer')return sum(c.give)&&sum(c.want);
    if(c.type==='bank')return c.give&&c.get&&c.give!==c.get;
    if(c.type==='dev'&&c.kind==='plenty')return c.res?.length===2&&res.every(k=>c.res.filter(x=>x===k).length<=v.bank[k]);
    if(c.type==='dev'&&c.kind==='monopoly')return c.res?.length===1;
    if(c.type==='robber')return c.victim!=null||!v.spots.robber.find(t=>t.hex===c.hex)?.victims.length;
  }
  return true;
}

function pulse(el,hit){
  if(!el)return;
  const frames=hit?[{translate:'0px 0px'},{translate:'-5px 2px'},{translate:'5px -1px'},{translate:'-3px 0px'},{translate:'0 0'}]:
    [{scale:1},{scale:1.07,filter:'brightness(1.3)'},{scale:1}];
  el.animate(frames,{duration:hit?340:400,easing:'ease-out'});
}
function animateAction(el,id,v,seq){
  const fresh=v.events.filter(e=>e.seq>seq);
  if(!fresh.length)return;
  const news=el.querySelector('.dx-news');
  const seats=i=>el.querySelector('[data-seat="'+i+'"]');
  news?.animate([{opacity:.55,translate:'0 3px'},{opacity:1,translate:'0 0'}],{duration:220});
  if(id==='magic'){
    const e=fresh.find(e=>e.type==='cast'||e.type==='fail');
    if(!e)return;
    const bad=e.type==='fail',origin=el.querySelector('[data-desk="cast:'+e.spell+'"]');
    pulse(origin,bad);
    const changes=bad?[{seat:e.seat,delta:-e.loss}]:e.deltas||[];
    if(origin&&!bad)TableKit.burst(origin,false);
    if(!changes.length)pulse(seats(e.seat),false);
    for(const d of changes){
      const seat=seats(d.seat);if(!seat)continue;
      const hit=d.delta<0;
      const from=origin?.getBoundingClientRect(),to=seat.getBoundingClientRect();
      const note=document.createElement('i');
      note.className='dx-elixir';note.style.setProperty('--tint',hit?'#ff956e':'#8effce');
      note.textContent=(hit?'':'+')+d.delta+' ♥';
      seat.append(note);
      note.animate([{opacity:0,scale:.6},{opacity:1,scale:1.14,offset:.2},{opacity:1,scale:1,offset:.75},{opacity:0,translate:'0 -14px'}],
        {duration:950,delay:240,fill:'both'}).onfinish=()=>note.remove();
      if(!from)continue;
      const dx=from.left+from.width/2-to.left-to.width/2,dy=from.top+from.height/2-to.top-to.height/2;
      const gem=document.createElement('i');
      gem.className='dx-glint';gem.style.color=spellTone[e.spell];seat.append(gem);
      gem.animate([{opacity:0,transform:`translate(${dx}px,${dy}px) scale(.4)`},
        {opacity:1,transform:`translate(${.63*dx}px,${.62*dy-28}px) scale(1.4)`},
        {opacity:1,transform:'translate(0,0) scale(1)'}],{duration:295,easing:'ease-out'}).onfinish=()=>{
        gem.remove();if(seat.isConnected)pulse(seat,hit);
      };
    }
  }else if(id==='gems'){
    const e=fresh.find(x=>['take','reserve','buy','noble','discard'].includes(x.type));
    if(!e)return;
    const who=seats(e.seat);
    if(!who)return;
    const movement=e.type==='buy'?e.paid:e.gems||((e.type==='reserve'&&e.gold)?{gold:1}:{});
    const back=e.type==='discard'||e.type==='buy';
    for(const [i,k] of gems.entries()){
      if(!movement[k])continue;
      const token=el.querySelector('[data-desk="token:'+k+'"]');if(!token)continue;
      const from=back?who:token,to=back?token:who;
      const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
      const dx=a.left+a.width/2-b.left-b.width/2,dy=a.top+a.height/2-b.top-b.height/2;
      const glow=document.createElement('span');
      glow.className='dx-flying';glow.innerHTML=gem(k,movement[k]);to.append(glow);
      glow.animate([{opacity:.4,transform:`translate(${dx}px,${dy}px) scale(.7)`},
        {opacity:1,transform:`translate(${.5*dx}px,${.5*dy-36}px) scale(1.2)`},
        {opacity:.3,transform:'translate(0,0) scale(.65)'}],{duration:425,delay:24*i,easing:'ease-in-out',fill:'both'}).onfinish=()=>glow.remove();
    }
    if(fresh.some(x=>x.type==='noble'))TableKit.burst(who,true);
    else pulse(who);
  }else{
    const e=fresh.findLast(x=>x.seat!=null&&x.type!=='end');
    if(e)pulse(seats(e.seat));
    const roll=fresh.find(e=>e.type==='roll');
    if(roll){
      el.querySelectorAll('.dx-die').forEach((die,i)=>die.animate([
        {rotate:(i?260:-250)+'deg',translate:'13px -21px',scale:.45,opacity:.2},
        {rotate:(i?-32:38)+'deg',scale:1.18,opacity:1,translate:'-1px 3px',offset:.59},
        {rotate:'0deg',scale:1,translate:'0 0'}],{duration:480,delay:80*i,easing:'ease-out'}));
      v.hexes.forEach((h,i)=>{
        if(i===v.robber||h.num!==roll.dice[0]+roll.dice[1])return;
        el.querySelector('[data-land="'+i+'"]')?.animate([{filter:'brightness(1)'},{filter:'brightness(1.52)'},{filter:'brightness(1)'}],{duration:620,delay:230});
      });
    }
    const place=fresh.find(e=>e.type==='place');
    if(place){
      const layer=el.querySelector((place.what==='road'?'[data-road="':'[data-town="')+place.at+'"]');
      if(layer)layer.animate([{opacity:0,filter:'brightness(2.3)',translate:'0 -16px'},
        {opacity:1,translate:'0 2px',offset:.71},{opacity:1,filter:'brightness(1)',translate:'0 0'}],{duration:335});
    }
    const supply=fresh.find(e=>e.type==='produce')?.gains[v.seat];
    if(supply)res.forEach((k,i)=>{if(supply[k])pulse(el.querySelectorAll('.dx-res>span')[i])});
  }
}

export function deskRenderer(id){
  const island=id==='island',magic=id==='magic',marketGame=id==='gems';
  let quietSnapshot=false,el,S,g,v,host,q,tick,tradeUntil=0,expanded;
  let showOdds=TableKit.load('magic-odds',true);
  let pin=null,pinDeal=null;
  function setPin(id){
    pin=id;
    try{
      if(pin===null)sessionStorage.removeItem('hall.gems.pin');
      else sessionStorage.setItem('hall.gems.pin',JSON.stringify([pinDeal,pin]));
    }catch{/* In memory only if browser storage is disabled. */}
  }
  function updatePin(){
    if(!marketGame)return;
    if(!v||g.phase!=='playing'){
      if(pinDeal&&pin!==null)setPin(null);
      pinDeal=null;
      return;
    }
    const active=g.deal+':'+v.seat;
    if(active!==pinDeal){
      pinDeal=active;pin=null;
      try{
        const [deal,id]=JSON.parse(sessionStorage.getItem('hall.gems.pin')||'[]');
        if(deal===active&&Number.isSafeInteger(id))pin=id;
      }catch{/* Discard a broken entry. */}
    }
    if(pin!==null&&!getCard(v,pin)){
      const bought=v.players[v.seat].cards.some(k=>k.id===pin);
      setPin(null);
      if(!bought&&!sheet?.box?.isConnected)H.toast('关注的卡已离开市场');
    }
  }
  let sheet;
  const who=i=>i===v.seat?'我':short(g.names[i]);
  function closeSheet(){
    if(sheet?.box.isConnected)H.closeModal();
    sheet=null;
  }
  function live(title,content,wire=null){
    const box=modal(title,'<div class="dx-stream"></div>',()=>{sheet=null});
    const panel=box.querySelector('.dx-stream');
    function paint(){
      const y=box.scrollTop;
      const old=box.querySelector(':focus');
      const selector=old&&['data-first','data-second','data-odds','data-pin','data-preview'].find(attr=>old.hasAttribute(attr));
      const pips=old?.dataset.roll;
      const expanded=[...panel.querySelectorAll('details')].map(el=>el.open);
      const summary=old?[...panel.querySelectorAll('summary')].indexOf(old):-1;
      panel.innerHTML=content();
      wire?.(box);
      panel.querySelectorAll('details').forEach((el,i)=>{if(expanded[i]!==undefined)el.open=expanded[i]});
      if(selector)box.querySelector('['+selector+']')?.focus({preventScroll:true});
      if(pips)box.querySelector('[data-roll="'+pips+'"]')?.focus({preventScroll:true});
      if(summary>=0)panel.querySelectorAll('summary')[summary]?.focus({preventScroll:true});
      box.scrollTop=y;
    }
    sheet={box,paint,deal:g.deal,phase:g.phase,mine:v.active&&!g.auto};
    paint();
    return box;
  }
  function syncSheet(){
    if(!sheet?.box.isConnected)return;
    const mine=v?.active&&!g.auto;
    if(!v||sheet.deal!==g.deal||sheet.phase!==g.phase||mine&&!sheet.mine){
      closeSheet();
      if(mine)H.toast('轮到你了');
      return;
    }
    sheet.mine=mine;
    sheet.paint();
  }
  function recent(){
    const actions=v.events.slice().reverse().map(e=>'<p>'+eventLabel(e,who)+'</p>').join('')||'<p>尚无行动</p>';
    if(!magic||!v.history?.length)return actions;
    const results=v.history.slice().reverse().map(r=>{
      const reason=({knockout:'击倒对手',self:'反噬出局',empty:'清空手牌'})[r.reason];
      return `<p><b>第 ${r.round} 轮</b> · ${reason}<br>${r.points.map((n,i)=>who(i)+' +'+n).join('　')}</p>`;
    }).join('');
    return tower()+'<details class="dx-path"><summary>各轮升层 · '+v.history.length+'</summary>'+results+'</details>'+actions;
  }
  function cleanup(){
    closeSheet();
    if(el){el.onclick=el.onkeydown=null}
    clearInterval(tick);
    if(expanded?.isConnected)H.closeModal();
    expanded=null;tradeUntil=0;
    document.removeEventListener('keydown',press);
    el=S=g=v=q=null;
  }
  function press(e){
    if(!v||el?.inert||g.phase!=='playing'||e.defaultPrevented||!e.target?.isConnected||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||document.querySelector('.modal-bg')||e.target.closest('input,select,textarea,[contenteditable]'))return;
    if((marketGame||magic)&&e.key.startsWith('Arrow')&&el.contains(e.target)&&e.target.matches('button[data-desk]')){
      const vertical=e.key==='ArrowUp'||e.key==='ArrowDown',direction=['ArrowDown','ArrowRight'].includes(e.key)?1:-1;
      const center=node=>{
        const rect=node.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2;
        return vertical?[y,x]:[x,y];
      };
      const [pos,across]=center(e.target);
      let best=Infinity,focus;
      for(const node of el.querySelectorAll('button[data-desk]:enabled')){
        if(node===e.target||!node.offsetWidth)continue;
        const [p,o]=center(node),along=direction*(p-pos),offset=Math.abs(o-across);
        const score=along+offset*1.8;
        if(along>8&&offset<along*2&&score<best){focus=node;best=score}
      }
      if(focus){e.preventDefault();focus.focus({preventScroll:true});focus.scrollIntoView({block:'nearest',inline:'nearest'})}
      return;
    }
    if(!v.active||g.auto||e.repeat)return;
    if(e.key==='Escape'&&(q.choice||q.mode||q.card!=null)){e.preventDefault();return command('clear')}
    if(magic&&/^[1-8]$/.test(e.key)){
      e.preventDefault();return el.querySelector('[data-desk="cast:'+e.key+'"]:not(:disabled)')?.click();
    }
    if(e.key==='Enter'&&!e.target.closest('button,a,[role="button"]')&&valid(id,v,q.choice)){
      e.preventDefault();command('confirm');
    }
  }
  function lobby(){
    function choice(name,key,values){
      return '<div class="ds-choice"><b>'+name+'</b><div>'+values.map(x=>btn('opt:'+key+':'+x,typeof x==='boolean'?x?'开启':'关闭':x,g.options[key]===x?'teal':'sec',!host)).join('')+'</div></div>';
    }
    const settings=marketGame?choice('目标声望','target',[15,18,21]):island?
      choice('获胜分数','target',[8,10,12])+choice('友好强盗','friendly',[true,false]):'';
    return H.renderLobbyPanel(titles[id],summary[id],settings+'<div class="ds-tools">'+btn('help','玩法说明')+
      (host&&S.players.length<S.max_players?btn('fill','补满 AI'):'')+'</div>'+credit,host,S);
  }
  function score(i){
    const p=v.players[i];
    return magic?p.score+' 层':island?(p.vpTotal??p.vp)+' 分':p.points+' ★';
  }
  function players(){
    return '<div class="dx-players" data-count="'+v.players.length+'">'+v.players.map((p,i)=>{
      const info=magic?life(p)+'<div class="dx-stones">'+(p.rack?stoneList(p.rack):list(p.rackCount,()=>stone(0)))+'</div>':
        island?'<small>资 '+p.cards+' · 卡 '+p.devCount+(v.longestRoad===i?' · 长路':'')+(v.largestArmy===i?' · 军队':'')+'</small>':
        '<small><span>持</span>'+sum(p.tokens)+' · <span>购</span>'+p.cards.length+'</small>';
      const effect=magic&&SpellKit.impact(v,q.choice,i);
      const mark=effect?' data-impact="'+effect.kind+'" title="'+effect.label+'"':'';
      return '<button class="dx-person'+(i===v.turn?' current':'')+'" data-seat="'+i+'" data-desk="people"'+mark+' style="--tone:'+colors[i]+'"><b>'+who(i)+'</b><span>'+score(i)+'</span>'+
        (magic?'<em>♥ '+p.life+'</em>':'')+info+'</button>';
    }).join('')+'</div>';
  }
  function people(){
    return v.players.map((p,i)=>'<article><b>'+esc(g.names[i])+' · '+score(i)+'</b><p>'+
      (island?'路长 '+p.roadLength+'　骑士 '+p.knights+'　村庄 '+p.settlements+'　城市 '+p.cities+(p.hand?'<br>'+resourceText(p.hand):''):
       magic?'剩余生命 '+p.life+'　秘石 '+p.secretCount+'　手牌 '+p.rackCount:
       '持有 '+gemList(p.tokens)+'<br>折扣 '+gemList(p.bonuses)+'<br>预留 '+p.reserved.map(c=>c?mineral[c.bonus]+' '+c.points+'★':'暗牌').join('、'))+'</p></article>').join('');
  }
  function tower(){
    return `<div class="dx-tower">
     ${v.players.map((p,i)=>{
       const gained=v.result?.points?.[i]||0;
       const score=p.score;
       const bars=list(8,j=>`<i class="${j<score-gained?'was':j<score?'new':''}"></i>`);
       return `<div style="--tone:${colors[i]}"><b>${who(i)}</b><span aria-hidden="true">${bars}</span><strong>${score} 层</strong></div>`;
     }).join('')}
    </div>`;
  }
  function end(){
    if(!v)return H.renderEndedBanner(g.winner,host);
    const lead='<div class="ds-tools">'+btn('print','保存战报')+btn('log','记录')+(island?btn('harvest','骰点与产出'):'')+(host?btn('next',g.continuing?'下一轮':'再来一局','gold')+btn('back','准备区'):'请等待房主开局')+'</div>';
    const rank=v.ranking||v.players.map((p,i)=>i).sort((a,b)=>v.players[b].score-v.players[a].score);
    const text=magic?({self:'反噬出局',knockout:'击倒对手',empty:'率先清空手牌'})[v.result.reason]:titles[id]+' · 结算';
    return '<section class="ds-result"><div class="ds-winner"><span>'+text+'</span><h2>'+esc(g.winner.name)+'</h2>'+lead+'</div>'+TableKit.helpResult(g)+(magic?tower():'')+
      rank.map(i=>'<article class="'+(i===v.seat?'mine':'')+'"><header><strong>'+esc(g.names[i])+TableKit.markerFor(g,i)+'</strong><span>'+
        (magic?'本轮 +'+v.result.points[i]+'（含秘石 '+v.result.secretPoints[i]+'）':island?'村庄 '+v.players[i].settlements+' · 城市 '+v.players[i].cities:'购卡 '+v.players[i].cards.length+' · 贵族 '+v.players[i].nobles.length)+
        '</span><b>'+score(i)+'</b></header>'+(magic?'<div class="dx-stones">'+stoneList(v.players[i].rack)+'</div>':'')+'</article>').join('')+
        (island?'<details><summary>查看终局地图</summary>'+map(v,q)+'</details>':'')+credit+'</section>';
  }
  function print(){
    if(!v||g.phase!=='ended')return;
    const rows=v.players.map((p,i)=>({name:g.names[i],win:g.winner.ids.includes(g.seats[i]),color:colors[i],
      cells:magic?[p.life,v.result.secretPoints[i],'+'+v.result.points[i],p.score]:
        island?[p.settlements,p.cities,p.roadLength,p.vpTotal??p.vp]:
          [p.cards.length,p.nobles.length,sum(p.tokens),p.points]}));
    const label=magic?'第 '+v.round+' 轮':island?'目标 '+v.options.target+' 分':'目标 '+v.options.target+' 点声望';
    const frame=magic?'登塔试炼':island?'拓荒记':'宝石商会';
    const detail=magic?({self:'反噬出局',knockout:'击倒对手',empty:'率先清空手牌'})[v.result.reason]+' · 本轮升层包含私藏秘石奖励':
      island?'道路 '+v.roads.filter(x=>x!=null).length+' 条　·　'+(v.options.friendly?'友好强盗':'标准强盗'):
        '共购入 '+v.players.reduce((n,p)=>n+p.cards.length,0)+' 张卡　·　'+v.players.reduce((n,p)=>n+p.nobles.length,0)+' 位贵族到访';
    // A tied result can name all seats in the public log. Keep those names
    // out of the default share image when nobody earned a personal win.
    const noWinner=g.winner.name==='辅助席获胜，不记个人胜利'?'辅助席获胜，不记个人胜利':'本局平分';
    const title=names=>g.winner.ids.length?names.filter((n,i)=>rows[i].win).join('、')+(magic?(g.continuing?' 本轮领先':' 登顶成功'):' 获胜'):noWinner;
    TableKit.record({key:id,rows,label,frame,detail,title,accent:magic?'#e7bbff':island?'#7edfe5':'#f4d582',
      columns:magic?['生命','秘石','升层','总层数']:island?['村庄','城市','路长','总分']:['购卡','贵族','持有','声望']});
  }
  function guidance(){
    if(g.auto)return 'AI 托管中，可随时接管';
    if(!v.active)return v.trade?'正在等待交易回应':v.phase==='discard'?'等待其他人弃牌':'等待 '+who(v.turn)+' 行动';
    if(marketGame)return gemHint(v,q);
    if(island)return islandGuide(v,q,who);
    if(magic&&q.choice?.spell)return castSummary(v,q.choice.spell,g.names);
    if(q.choice)return describe(q.choice);
    if(magic&&v.castThisTurn>=5)return '本轮已连击五次，请停止并补牌';
    if(magic)return v.chainMin?'已连中 '+v.castThisTurn+' 次，可选 '+v.chainMin+' 号及以上或停手':'选一个你可能拥有的咒语';
    return '';
  }
  function draw(){
    if(!v)return;
    const watched=marketGame&&pin!=null?getCard(v,pin):null;
    const title=magic?'第 '+v.round+' 轮　余 '+v.poolCount+' 枚':marketGame?'目标 '+v.options.target+' ★'+(v.lastRound?' · 最后一轮':''):
      `<button class="dx-harvest-btn" data-desk="harvest" aria-label="骰点与产出 · ${v.phase==='setup'?'第 '+v.setupRound+' 次选址':'目标 '+v.options.target+' 分'}">
        <span>${v.phase==='setup'?'选址 '+v.setupRound:'目标 '+v.options.target+' 分'}</span>
        <span class="dx-total">${v.dice?v.dice.join('+'):''}</span>
        <b><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path stroke="currentColor" d="M3 13V8M8 13V3M13 13V6" stroke-linecap="round" stroke-width="2.5"/></svg>产出</b>
      </button>`;
    const last=v.events.filter(e=>e.type!=='end').at(-1);
    let acts='';
    if(g.auto)acts=btn('auto','接管手牌','gold');
    else if(v.active&&island&&v.trade)acts='';
    else if(v.active){
      acts=marketGame&&q.card!=null?'':btn('advise','提示');
      if(magic&&v.castThisTurn&&q.choice?.type!=='stop')acts+=btn('act:stop','停手补石');
      if((q.choice||q.card!=null||q.mode)&&(!magic||!v.castThisTurn))acts+=btn('clear','重选');
      if(marketGame&&q.card!=null){
        const own=v.players[v.seat];
        const held=own.reserved.some(c=>c?.id===q.card);
        const picked=getCard(v,q.card);
        acts+=btn('price:'+q.card,'算价');
        if(picked&&purchasePlan(v,picked))acts+=btn('match:'+q.card,'配色');
        if(!held&&own.reserved.length<3&&q.choice?.type!=='reserve')acts+=btn('keep','改预留');
        if(v.buys?.includes(q.card)&&q.choice?.type!=='buy')acts+=btn('purchase','改购买');
      }
      if(marketGame&&v.canPass)acts+=btn('act:pass','跳过');
      if(watched&&v.phase==='discard')acts+=btn('protect','保留所需');
      const c=q.choice;
      const verb=island?({settle:'确认建村',city:'确认升级',road:'确认修路',robber:'移动强盗',offer:'发出报价',bank:'确认兑换',dev:'使用卡牌',buy:'确认购卡',end:'确认结束',roll:'掷骰子',discard:'确认弃牌'})[c?.type]||'确认':
        c?.type==='cast'?'施放'+spell[c.spell]:c?.type==='stop'?'停手':marketGame?
        ({take:'确认拿取',buy:'确认购买',reserve:c?.level?'确认盲抽':'确认预留',discard:'确认退回',noble:'接受拜访'})[c?.type]||'确认':'确认';
      if((!marketGame||q.card==null||c)&&(!island||c||!['roll','main'].includes(v.phase)))acts+=btn('confirm',verb,'teal',!valid(id,v,q.choice));
    }else acts=btn('people','查看玩家');
    const sub=magic?spells(v,q,showOdds):island?islands(v,q):market(v,q,watched);
    let feed='<button class="dx-news" data-desk="log">'+(last?eventLabel(last,who):summary[id].split('。')[0])+'</button>';
    if(watched){
      const price=bill(v.players[v.seat],watched);
      const gap=price.discounts?'缺折扣 '+price.discounts:price.short?'差 '+price.short+' 颗':'已备齐';
      feed=`<div class="dx-feed"><button class="dx-watch" data-desk="watch" aria-label="已关注，查看${mineral[watched.bonus]}卡的费用。${gap}">${gem(watched.bonus)}${gap}</button>${feed}</div>`;
    }
    // Keep the CSS container mounted. Replacing the entire section for every
    // selection made Firefox briefly lay out the desktop rows on a small phone.
    let surface=el.querySelector(':scope > .dx-game.dx-'+id);
    const active=surface?.contains(document.activeElement)&&document.activeElement.matches(':focus-visible')
      ?document.activeElement.dataset.desk:null;
    if(!surface){
      surface=document.createElement('section');
      surface.className='dx-game dx-'+id;
      el.replaceChildren(surface);
    }
    surface.innerHTML='<header><span>'+title+'</span><div>'+
      btn('help','规则')+btn('log','记录')+btn('auto',g.auto?'接管':'托管',g.auto?'gold':'sec')+'</div></header>'+
      players()+feed+sub+
      '<div class="dx-decision"><div class="dx-prompt" aria-live="polite">'+guidance()+'</div>'+(acts?'<div id="ds-actions">'+acts+'</div>':'')+'</div>';
    if(active)surface.querySelector('[data-desk="'+CSS.escape(active)+'"]:not(:disabled)')?.focus({preventScroll:true});
    if(island){
      clearInterval(tick);
      if(v.trade){
        const timer=el.querySelector('.dx-timer strong'),bar=el.querySelector('.dx-swap progress');
        const update=()=>{
          const ms=Math.max(0,tradeUntil-performance.now());
          timer.textContent=Math.ceil(ms/1000);bar.value=ms;
          if(!ms){
            clearInterval(tick);
            el.querySelectorAll('.dx-builds button').forEach(b=>b.disabled=true);
          }
        };
        tick=setInterval(update,120);update();
      }
    }
  }
  function zoomIsland(){
    const current=g.serial,key=g.key,deal=g.deal,type=islandMode(v,q);
    const options=type?v.spots[type].map(x=>type==='robber'?x.hex:x):[];
    const draft={...q},hasChoices=!g.auto&&options.length;
    let zoom=1,drag=null,discardClick=false;
    const pts=new Map();
    const panel=RoomUI.open('dx-fullmap','岛屿地图',`<header>
      <strong>岛屿地图</strong>
      <button type="button" class="sm sec" data-zoom="out" aria-label="缩小">−</button>
      <button type="button" class="sm sec" data-zoom="home" aria-label="还原比例">100%</button>
      <button type="button" class="sm sec" data-zoom="in" aria-label="放大">＋</button>
      </header>
      <div class="dx-viewport"><div class="dx-atlas"></div></div>
      <div class="dx-explain" aria-live="polite"></div>
      ${hasChoices?'<footer><button class="sm sec" data-zoom="prev">上一个</button><button class="sm sec" data-zoom="next">下一个</button><button class="sm teal" data-zoom="set">选好位置</button></footer>':''}`,
      ()=>{observer?.disconnect();expanded=null});
    expanded=panel;
    const view=panel.querySelector('.dx-viewport'),atlas=view.querySelector('.dx-atlas');
    const explain=panel.querySelector('.dx-explain'),set=panel.querySelector('[data-zoom=set]');
    const focus=()=>type==='robber'?draft.choice?.hex:draft.choice?.type===type?draft.choice.at:null;
    const fresh=()=>g?.deal===deal&&g?.serial===current&&g?.key===key;
    function size(value,point){
      const r=view.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const x=point?point.x-r.left:r.width/2,y=point?point.y-r.top:r.height/2;
      const center=atlas.getBoundingClientRect();
      const cx=center.width?(x+r.left-center.left)/center.width:.5,cy=center.height?(y+r.top-center.top)/center.height:.5;
      zoom=Math.max(1,Math.min(3,value));
      const w=Math.min(r.width,r.height*500/466)*zoom;
      atlas.style.width=w+'px';atlas.style.height=w*466/500+'px';
      view.scrollLeft=w*cx-x;view.scrollTop=w*466/500*cy-y;
      panel.querySelector('[data-zoom=home]').textContent=Math.round(zoom*100)+'%';
      panel.querySelector('[data-zoom=in]').disabled=zoom>=3;
      panel.querySelector('[data-zoom=out]').disabled=zoom<=1;
    }
    function preview(index,seek=false){
      if(!fresh())return H.closeModal();
      if(index!=null&&hasChoices)draft.choice=islandPick(v,draft,index);
      const current=focus();
      const chosen=hasChoices&&options.includes(current);
      atlas.innerHTML=map(v,draft,'zoom');
      for(const n of atlas.querySelectorAll('[tabindex]'))n.setAttribute('tabindex','-1');
      explain.textContent=chosen?siteText(v,draft.choice,true):
        hasChoices?'点选位置，双指缩放或拖动查看。回到桌面后再确认。':'双指缩放或拖动查看。港口连线指向可获优惠的村庄。';
      if(set)set.disabled=!chosen;
      if(chosen&&seek){
        const k=type==='robber'?HEX_CENTER[current]:type==='road'?edgeMid(current):VERTICES[current];
        view.scrollLeft=atlas.clientWidth*(.5+k.x/10)-view.clientWidth/2;
        view.scrollTop=atlas.clientHeight*(.5+k.y*50/466)-view.clientHeight/2;
      }
    }
    const observer=new ResizeObserver(()=>size(zoom));
    observer.observe(view);
    const operate=op=>{
      if(!fresh())return H.closeModal();
      if(op==='home')return size(1);
      if(op==='in'||op==='out')return size(zoom+(op==='in' ? .5 : -.5));
      if(!hasChoices)return;
      if(op==='set'){
        if(!options.includes(focus()))return;
        q.choice=draft.choice;H.closeModal();draw();H.sfx('select');return;
      }
      const i=options.indexOf(focus());
      preview(options[i<0?op==='prev'?options.length-1:0:(i+(op==='prev'?-1:1)+options.length)%options.length],true);
    };
    panel.onclick=e=>{
      const b=e.target.closest('[data-zoom]');if(b&&!b.disabled)return operate(b.dataset.zoom);
      if(!hasChoices||discardClick)return;
      const n=e.target.closest('svg [data-desk]');
      if(n){preview(+n.dataset.desk.split(':').at(-1));H.sfx('select')}
    };
    panel.onkeydown=e=>{
      const op={ArrowLeft:'prev',ArrowRight:'next','+':'in','=':'in','-':'out','0':'home'}[e.key];
      if(op){e.preventDefault();operate(op)}
    };
    const point=e=>({x:e.clientX,y:e.clientY});
    const dist=()=>{const [a,b]=[...pts.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
    view.onpointerdown=e=>{
      if(e.button!==0||pts.size>1)return;
      if(!pts.size){discardClick=false;drag={...point(e),x0:view.scrollLeft,y0:view.scrollTop}}
      pts.set(e.pointerId,point(e));
      if(pts.size===2){discardClick=true;drag={pinch:Math.max(1,dist()),zoom}}
    };
    view.onpointermove=e=>{
      if(!pts.has(e.pointerId)||!drag)return;
      pts.set(e.pointerId,point(e));
      if(pts.size===2){
        const [a,b]=[...pts.values()];
        size(drag.zoom*dist()/drag.pinch,{x:(a.x+b.x)/2,y:(a.y+b.y)/2});return;
      }
      if(drag.pinch)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)>5)discardClick=true;
      if(discardClick){
        if(!view.hasPointerCapture(e.pointerId))view.setPointerCapture(e.pointerId);
        view.scrollLeft=drag.x0-dx;view.scrollTop=drag.y0-dy;
      }
    };
    view.onpointerup=view.onpointercancel=view.onlostpointercapture=e=>{
      // While panning, moving a touch's capture from a map tile to its
      // viewport bubbles a loss from the tile. The finger is still down.
      if(e.type==='lostpointercapture'&&e.target!==view)return;
      if(pts.delete(e.pointerId)&&!pts.size)drag=null;
    };
    view.onwheel=e=>{
      if(!e.ctrlKey&&!e.metaKey)return;
      e.preventDefault();size(zoom*Math.exp(-e.deltaY*.005),point(e));
    };
    preview();size(1);
  }
  function reset(){ q={names:g.names,choice:null,card:null,mode:null}; }
  function send(a){
    const {type,...data}=a;
    H.sendAction(type,{...data,key:g.key,adopted:q.hint===a});
  }
  function command(cmd) {
    if(!el||el.inert)return;
    const [op,k,t]=cmd.split(':');
    if(op==='help')return modal(titles[id],rules[id].map(text=>'<p>'+text+'</p>').join('')+'<p>'+TableKit.helpRule+'</p>'+credit);
    if(op==='opt')return H.sendAction('set_options',{[k]:JSON.parse(t)});
    if(op==='fill')return H.sendAction('desk_fill');
    if(op==='next')return H.sendAction('start_game');
    if(op==='back')return H.sendAction('back_to_lobby');
    if(op==='print')return print();
    if(op==='log'&&v)return live('近期行动',recent);
    if(op==='harvest'&&island&&v){
      const state={preview:true,pips:null};
      return live('骰点与产出',()=>harvest(v,q,state,who),box=>{
        const pick=n=>{
          state.pips=n;
          sheet.paint();
          box.querySelector('[data-roll="'+n+'"]')?.focus({preventScroll:true});
        };
        for(const b of box.querySelectorAll('[data-roll]')){
          b.onclick=()=>pick(+b.dataset.roll);
          b.onkeydown=e=>{
            const n=+b.dataset.roll;
            if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){
              e.preventDefault();
              pick(e.key==='Home'?2:e.key==='End'?12:Math.min(12,Math.max(2,n+(e.key==='ArrowRight'?1:-1))));
            }
          };
        }
        const preview=box.querySelector('[data-preview]');
        if(preview)preview.onchange=()=>{
          state.preview=preview.checked;sheet.paint();
        };
      });
    }
    if(!v||g.phase!=='playing')return;
    if(op==='expand'&&island)return zoomIsland();
    if(op==='stock'&&island)return live('岛屿物资',()=>inventory(v));
    if(op==='people')return live('玩家资料',people);
    if(op==='stones'){
      const trail={first:q.choice?.spell};
      return live('石盘与概率',()=>stoneSheet(v,showOdds),box=>{
        chainPreview(box.querySelector('.dx-chain'),v,trail);
        box.querySelector('[data-odds]').onchange=e=>{
          showOdds=e.target.checked;TableKit.save('magic-odds',showOdds);
          draw();
        };
      });
    }
    if(op==='auto')return TableKit.delegate(g);
    if(op==='noble'&&(v.phase!=='noble'||!v.active||g.auto)){
      const n=v.nobles.find(n=>n.id===+k);
      if(n)return live(n.name+' · 贵族来访',()=>nobleInfo(v,+k));
      return;
    }
    if(marketGame&&(op==='price'||op==='watch'||(op==='gc'&&(v.phase!=='play'||g.auto||!v.active)))){
      const key=op==='watch'?pin:+k;
      if(key==null||!getCard(v,key))return;
      return live('发展卡 · 费用明细',()=>{
        const card=getCard(v,key);
        return card?gemsInfo(v,card,pin===key):'<p>这张卡已离开市场。可以重新挑选了。</p>';
      },box=>{
        const button=box.querySelector('[data-pin]');
        if(button)button.onclick=()=>{
          if(!getCard(v,key)||!sheet?.box.isConnected)return;
          setPin(pin===key?null:key);
          sheet.paint();draw();H.sfx('select');
        };
      });
    }
    if(!v.active||g.auto)return;
    const c=q.choice,p=v.players[v.seat];
    if(op==='confirm'&&valid(id,v,c))return send(c);
    if(op==='act')return send({type:k});
    q.hint=null;
    if(op==='clear')reset();
    else if(op==='advise'){
      reset();
      q.choice=JSON.parse(JSON.stringify(v.advice));
      q.hint=q.choice;
      TableKit.assistNotice(g);
      if(marketGame)q.card=q.choice.card;
      if(island)q.mode=q.choice.type;
    }else if(magic&&op==='cast'){
      q.choice={type:'cast',spell:+k};
    }else if(marketGame){
      if(op==='protect'&&v.phase==='discard'){
        const card=getCard(v,pin);
        const give=card&&protect(p,card,v.discard);
        if(!give)return;
        reset();q.choice={type:'discard',gems:give};
      }
      if(op==='match'){
        const card=getCard(v,+k);
        const plan=card&&purchasePlan(v,card);
        if(!plan||v.phase!=='play')return H.toast('没有合适的配色方案');
        reset();q.choice={type:'take',gems:plan};draw();return H.sfx('select');
      }
      if(v.phase==='discard'&&op==='token'){
        const m=c?.gems||{};
        const n=m[k]||0;
        m[k]=n===p.tokens[k]||sum(m)>=v.discard?0:n+1;
        q.choice={type:'discard',gems:m};
      }else if(v.phase==='noble'&&op==='noble')q.choice={type:'noble',id:+k};
      else if(v.phase==='play'){
        if(op==='token'){
          const a=c?.type==='take'?c.gems:[];
          if(a.length===1&&a[0]===k&&v.bank[k]>=4)a.push(k);
          else if(a.includes(k))a.splice(a.indexOf(k),a[0]===a[1]?2:1);
          else if(a.length===3||a.length===2&&a[0]===a[1])a.splice(0,a.length,k);
          else a.push(k);
          reset();
          if(a.length)q.choice={type:'take',gems:a};
        }
        if(op==='gc'){
          q.card=+k;
          const held=p.reserved.some(x=>x?.id===q.card);
          q.choice=v.buys.includes(q.card)?{type:'buy',card:q.card}:
            held||p.reserved.length>=3?null:{type:'reserve',card:q.card};
        }else if(op==='reserve'){
          reset(); q.choice={type:'reserve',level:+k};
        }else if(op==='purchase'||op==='keep')q.choice={type:op==='keep'?'reserve':'buy',card:q.card};
      }
    }else if(island){
      if(op==='mode'){
        reset();
        q.mode=k;
        if(k==='bank')q.choice={type:k};
        if(k==='offer')q.choice={type:k,give:{},want:{}};
      }
      if(op==='site'||op==='hex')q.choice=islandPick(v,q,op==='site'?+t:+k);
      if(op==='victim')c.victim=+k;
      if(op==='pay'){c.give=k;if(c.get===k)delete c.get}
      if(op==='get')c.get=k;
      if(op==='drop'||op==='give'||op==='want'){
        if(!c)q.choice={type:'discard',cards:{}};
        const m=q.choice[op==='drop'?'cards':op];
        const n=m[k]||0;
        m[k]=n===(op==='want'?19:p.hand[k])||op==='drop'&&sum(m)>=v.discard[v.seat]?0:n+1;
        if(op!=='drop')q.choice[op==='give'?'want':'give'][k]=0;
      }
      if(op==='use'){
        reset();
        q.choice={type:'dev',kind:p.devs[+k].kind,res:[]};
      }
      if(op==='resource'){
        if(c.res.length===(c.kind==='plenty'?2:1))c.res=[];
        if(c.kind==='plenty'&&v.bank[k]<=c.res.filter(x=>x===k).length)return H.toast('银行没有那么多'+names[k]);
        c.res.push(k);
      }
    }
    H.sfx('select');
    draw();
  }
  function eventSound(next){
    if(!v||!next.desk||next.phase!=='playing'||g.deal!==next.deal||next.serial<=g.serial)return;
    // A roll also produces resources, a cast can end a turn, and buying a
    // card can attract a noble. Play a single cue for the newest action.
    const events=next.desk.events, seq=v.events.at(-1)?.seq??0;
    let fallback;
    for(let i=events.length-1;i>=0&&events[i].seq>seq;i--){
      const e=events[i];
      switch(e.type){
        case 'end': fallback=magic&&e.drew?'draw':'check';break;
        case 'award': case 'final': case 'produce': break;
        case 'cast': return H.sfx('magic');
        case 'fail': return H.sfx('bad');
        case 'roll': return H.sfx('dice');
        case 'place': case 'robber': return H.sfx('wood');
        case 'steal': return H.sfx('capture');
        case 'trade': return H.sfx(e.partner==null?'fold':'chips');
        case 'offer': return H.sfx('turn');
        case 'bank': return H.sfx('chips');
        case 'dev': return H.sfx('card');
        case 'take': return H.sfx('gem');
        case 'buy': return H.sfx(island?'draw':'card');
        case 'reserve': return H.sfx('draw');
        case 'noble': return H.sfx('clear');
        case 'discard': return H.sfx(marketGame?'gem':'fold');
        case 'pass': return H.sfx('check');
      }
    }
    if(fallback)H.sfx(fallback);
  }
  function render(root,st,isHost) {
    const next=st.game;
    const skip=!quietSnapshot&&el===root&&g&&g.phase==='playing'&&next.phase==='playing'&&next.deal===g.deal&&
      next.serial===g.serial&&next.auto===g.auto&&root.querySelector('.dx-game');
    const renewed=!g||g.deal!==next.deal||next.key!==g.key||next.auto!==g.auto||next.phase!==g.phase||next.desk?.active!==v?.active;
    const motion=!quietSnapshot&&el===root&&!skip&&v&&g?.deal===next.deal&&next.serial>g.serial&&g.phase==='playing'&&!RoomUI.reduced();
    const seq=v?.events?.at(-1)?.seq??0;
    if(!quietSnapshot&&el===root&&!skip)eventSound(next);
    quietSnapshot=false;
    if(el!==root)document.addEventListener('keydown',press);
    if(island)tradeUntil=next.desk?.trade?performance.now()+Math.max(0,next.desk.tradeMs??12000):0;
    el=root;S=st;host=isHost;g=next;v=g.desk;
    if(renewed)reset();
    if(skip)return;
    updatePin();
    syncSheet();
    if(expanded?.isConnected)H.closeModal();
    if(island)clearInterval(tick);
    el.onkeydown=e=>{
      const node=e.target.closest('svg [role="button"]');
      if(node&&['Enter',' '].includes(e.key)&&!e.repeat){e.preventDefault();e.stopPropagation();command(node.dataset.desk)}
    };
    el.onclick=e=>{
      const b=e.target.closest('[data-desk]');
      if(b&&!b.disabled)command(b.dataset.desk);
    };
    if(g.phase==='lobby')el.innerHTML=lobby();
    else if(g.phase==='ended')el.innerHTML=end();
    else if(!v)el.innerHTML='<div class="ds-empty">正在布置桌面…</div>';
    else draw();
    if(motion){
      if(g.phase==='ended')TableKit.burst(el.querySelector('.ds-winner h2'),true);
      else if(v)animateAction(el,id,v,seq);
    }
  }
  return {render,cleanup,onOffline(){closeSheet();if(expanded?.isConnected)H.closeModal();},onReconnect(){quietSnapshot=true;}};
}
