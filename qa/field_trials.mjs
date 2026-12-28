import {engine,snapshot} from '../static/packs/sports/sim.js';
import {PRESETS} from '../static/packs/sports/websoccer/src/game/formations.js';
import {FIELD} from '../static/packs/sports/websoccer/src/constants.js';
import assert from 'node:assert/strict';
const r=await engine('websoccer');
const reps=+process.argv[2]||4;
const skills=['easy','normal','hard'];
const names=PRESETS.map(p=>p.key);
const groups={};
let games=0,ticks=0,maxSnapshot=0,ties=0;
for(const mode of process.argv.slice(3).length?process.argv.slice(3):['classic']){
  for(const key of names)for(const difficulty of skills)for(let i=0;i<reps;i++){
    const vs=i%2?key:names[(names.indexOf(key)+i+1)%names.length];
    const bucket=mode+'-'+key;
    const totals=groups[bucket]??={matches:0,score1:0,score2:0,ties:0,nil:0,pk:0,goal:0,play:0,mid:0,time:0,save:0,shots:0,touch:0,kick:0,slide:0,restart:0,off:0,own:0};
    const options={mode,difficulty,seed:89997+16123*games,formations:[key,vs],blue:key,red:vs,offside:i%5!==3,halfSeconds:30,limit:60,humans:[false,false]};
    const s=r.create(options);
    let running=null,active=0,goals=0;
    const inspect=e=>{
      if(!['pkGoal','pkSave'].includes(e.type)&&!s.shoot){
        if(e.type==='goal'){totals.goal++;goals++;if(e.own)totals.own++}
        if(e.type==='kick'){if(e.shot)totals.shots++;totals.kick++}
        if(e.type==='save')totals.save++;
        if(e.type==='slide')totals.slide++;
        if(e.type==='restart'){totals.restart++;if(e.kind==='越位')totals.off++}
      }
    };
    while(s.phase!=='fulltime'&&s.tick<180*60){
      const paused=s.tick%710===0?JSON.parse(JSON.stringify(snapshot(s))):null;
      const old=s.tick;
      r.advance(s,0,2,inspect);
      if(paused){r.advance(paused,0);assert.equal(r.hash(s),r.hash(paused))}
      if(s.phase==='play'){
        totals.play++;active++;
        if(Math.abs(s.ball.y-FIELD.cy)<1000/6)totals.mid++;
      }
      if(s.tick===old)throw Error('clock stuck');
      ticks+=s.tick-old;
      if(!Number.isFinite(s.ball.x+s.ball.y+s.ball.z))throw Error('non finite');
    }
    assert.equal(s.phase,'fulltime');
    assert.equal(goals,s.score[0]+s.score[1]);
    if(mode==='golden')assert(goals===1||s.shoot&&goals===0);
    if(mode==='classic')assert.equal(s.halfTick,s.config.halfTicks);
    totals.matches++;totals.score1+=s.score[0];totals.score2+=s.score[1];
    totals.ties+=+(s.score[0]===s.score[1]);totals.nil+=+(goals===0);
    totals.time+=s.tick/60;
    totals.pk+=+!!s.shoot;
    maxSnapshot=Math.max(maxSnapshot,JSON.stringify(s).length);
    games++;ties+=+(s.score[0]===s.score[1]);
  }
}
for(const [key,o] of Object.entries(groups)){
  const mean=x=>(o[x]/o.matches).toFixed(2);
  console.log(key,o.matches,'scores',mean('score1'),mean('score2'),'ties',o.ties,'0-0',o.nil,'shots',mean('shots'),'saves',mean('save'),'kicks',mean('kick'),'mid',Math.round(100*o.mid/o.play)+'%','pk',o.pk,'s',mean('time'),'outs',mean('restart'),'off',o.off,'own',o.own);
}
console.log({games,ticks,ties,maxSnapshot});
