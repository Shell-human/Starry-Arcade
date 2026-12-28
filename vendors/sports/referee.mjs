// Single, on-demand referee for the three Mark Clausing sports. No network,
// credentials or client messages. Python supplies sanitized options and masks.
import {createInterface} from 'node:readline';
import {engine,snapshot} from '../../static/packs/sports/sim.js';

const matches = new Map();
const engines = new Map();
for (const id of ['websoccer','webtennis','webracing']) engines.set(id,await engine(id));

function scoreSheet(id, s) {
  if (id==='webracing') return s.cars.map(()=>({ boosts:0, bumps:0, falls:0, peak:0, towed:0 }));
  if (id==='webtennis') return s.players.map(()=>({ hits:0, serves:0, faults:0, points:0, aces:0, lobs:0, longest:0 }));
  return s.teams.map(()=>({ kicks:0, shots:0, passes:0, received:0, tackles:0, slides:0, saves:0, pkSaves:0, control:0, goals:0 }));
}

function count(game, e) {
  const {stats, state:s, id}=game;
  const a=stats[e.team], b=stats[e.player], c=stats[e.seat];
  if (id==='webracing') {
    if (e.type==='boost') c.boosts++;
    if (e.type==='bump') { c.bumps++; stats[e.other].bumps++; }
    if (e.type==='fall') c.falls++;
  } else if (id==='webtennis') {
    if(e.type==='hit'){b.hits++;if(e.serve)b.serves++;if(e.lob)b.lobs++}
    if(e.type==='fault')b.faults++;
    if(e.type==='valid'){
      for(const p of stats)p.longest=Math.max(p.longest,e.count);
    }
    if(e.type==='point'){
      const winner=stats[e.winner];winner.points++;
      if(e.why==='发球直接得分')winner.aces++;
      for(const p of stats)p.longest=Math.max(p.longest,e.rally);
    }
  } else if (a) {
    if(e.type==='kick'&&!e.penalty){a.kicks++;if(e.shot)a.shots++;else a.passes++}
    if(e.type==='pass')a.received++;
    if(e.type==='tackle')a.tackles++;
    if(e.type==='pkSave')a.pkSaves++;
    if(e.type==='save')a.saves++;
    if(e.type==='slide')a.slides++;
    if(e.type==='goal')a.goals++;
  }
}

function result(game,timeout) {
  const {id,state:s,stats}=game;
  const summary={timeout,stats,last:snapshot(s)};
  if(id==='webracing'){
    const places=s.cars.map(c=>c.place);
    const noContest=!s.cars.some(c=>c.entered);
    const winner=timeout||noContest?-1:places.indexOf(1);
    return {...summary,scores:places,winner,noContest,best:s.cars.map(c=>c.best)};
  }
  // A rival's double faults, an own goal or the keeper's routine clearances
  // cannot earn an unattended human seat a win. Never rewrite the scoreboard.
  const entered=(s.teams||s.players).map((a,i)=>!a.human||(s.players?stats[i].hits>0:a.entered));
  const finish=(winner,data)=>{
    const noContest=!entered.some(Boolean)||(winner>=0&&!entered[winner]);
    return {...summary,...data,entered,noContest,winner:noContest?-1:winner};
  };
  if(id==='websoccer'&&s.shoot){
    const pk=[...s.shoot.made];
    const scores=s.config.mode==='penalties'?pk:s.score;
    return finish(pk[0]===pk[1]?-1:pk[0]>pk[1]?0:1,{pk,scores});
  }
  if(id==='webtennis'&&s.config.mode==='rally'){
    return finish(-1,{duet:true,scores:s.rally.valid,bestRun:s.rally.best,
      cleared:entered.every(Boolean)&&s.rally.best>=s.config.goal});
  }
  const scores=s.games || s.score;
  const diff=(scores[0]-scores[1]) || (s.points ? s.points[0]-s.points[1] : 0);
  return finish(diff===0?-1:diff>0?0:1,{scores});
}

function frame([key,mask,id,opts]) {
  let game=matches.get(key);
  if(!game) {
    const rules=engines.get(id);
    game={id,rules,state:rules.create(opts),frame:0};
    game.stats=scoreSheet(id,game.state);
    matches.set(key,game);
  }
  const {state:s,rules:r}=game;
  if(mask===-1) return [key,game.frame];
  r.advance(s,mask,2,e=>count(game,e));
  if(s.cars)for(const c of s.cars){
    if(c.finished)continue;
    const p=game.stats[c.index];
    p.peak=Math.max(p.peak,Math.round(Math.hypot(c.vx,c.vy)));
    if(c.slip>.25)p.towed++;
  }
  if(s.teams&&s.phase==='play'&&s.ball.owner)game.stats[s.ball.owner.team].control++;
  game.frame++;
  const finished=s.phase==='over'||s.phase==='fulltime';
  // Cap abandoned human-only heats that cannot reach their natural finish.
  // A winner who crossed just in time still earns the full grace period.
  const timeout=!finished && (game.id==='webracing'
    ? s.phase!=='finish' && s.tick>=60*60*6 : s.tick>=60*60*12);
  const check=game.frame%30===0;
  return [key,game.frame,check?r.hash(s):null,check?snapshot(s):null,
    finished||timeout?result(game,timeout):null];
}

const lines=createInterface({input:process.stdin,terminal:false,crlfDelay:Infinity});
for await(const line of lines){
  const batch=JSON.parse(line);
  const keep=new Set(batch.map(row=>row[0]));
  for(const id of matches.keys()) if(!keep.has(id)) matches.delete(id);
  const replies=batch.map(row=>{
    try{return frame(row);}
    catch(error){console.error('Sports rules error',row[2],error.message);return [row[0],-1];}
  });
  process.stdout.write(JSON.stringify(replies)+'\n');
}
