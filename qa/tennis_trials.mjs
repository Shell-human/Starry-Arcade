import {engine,snapshot} from '../static/packs/sports/sim.js';
import {COURT} from '../static/packs/sports/webtennis/src/constants.js';
import {buttons} from './tennis_driver.mjs';
import assert from 'node:assert/strict';
const r=await engine('webtennis');
const kinds=['hard','clay','grass'],levels=['easy','normal','hard'];
const reps=+process.argv[2]||5;
function human(s,i,who){
  if(!who||who==='ai')return 0;
  return (buttons(s,i,who)<<(i*6))|(1<<(24+i))|(1<<(28+i));
}
function series(mode,strategy){
  for(const difficulty of levels){
    let n=0,won=0,elapsed=0,maxSec=0,shots=0,points=0,top=0,fault=0,aces=0,miss=0,bests=0,net=0;
    for(const court of kinds)for(let j=0;j<reps;j++){
      const i=mode==='rally'?0:j%2;
      const opts={mode,court,difficulty,gamesToWin:1,seed:49173+109*j+21631*kinds.indexOf(court),
        humans:[0,1].map(side=>strategy!=='ai'&&side===i)};
      const s=r.create(opts);
      while(s.tick<60*360&&s.phase!=='over'){
        const cmd=human(s,mode==='rally'?0:i,strategy);
        const before=!(s.tick%380)?JSON.parse(JSON.stringify(snapshot(s))):null;
        r.advance(s,cmd,2,e=>{
          if(e.type==='point'){points++;if(e.why==='发球直接得分')aces++}
          if(e.type==='fault')fault++;
          if(e.type==='net')net++;
          if(e.type==='hit'){ shots++;if(!e.serve&&s.shot?.i===e.player)assert.equal(s.lastHitter,e.player) }
        });
        if(before){r.advance(before,cmd);assert.equal(r.hash(s),r.hash(before))}
        for(const p of s.players)assert(Number.isFinite(p.x+p.y+p.vx+p.vy)&&p.dir*(p.y-COURT.cy)>=12);
      }
      n++;won+=+(s.games[i]>s.games[1-i]||mode==='rally'&&s.rally.best>=s.config.goal);
      if(s.phase!=='over')miss++;
      elapsed+=s.tick/60;maxSec=Math.max(s.tick/60,maxSec);
      top=Math.max(s.rally.best,top);bests+=s.rally.best;
      if(mode==='rally'){assert.equal(s.tick,3600);assert(s.rally.best<=s.rally.valid[0]+s.rally.valid[1])}
    }
    total+=n;failed+=miss;
    console.log(mode,strategy,difficulty,n,'wins',won,'mean sec',Math.round(elapsed/n),'max s',Math.ceil(maxSec),
      'mean rally',mode==='match'?(shots/Math.max(1,points)).toFixed(2):'-','best mean/max',(bests/n).toFixed(1),top,'pts',points,'aces',aces,'fault',fault,'nets',net,'timeouts',miss);
  }
}
let total=0,failed=0;
for(const profile of (process.argv.slice(3).length?process.argv.slice(3):['ai','beginner','smart','lob','taps','coach'])){
  series(profile==='coach'?'rally':'match',profile);
}
console.log({total,failed});assert.equal(failed,0);
