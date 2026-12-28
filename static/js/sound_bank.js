/* Original short sound effects. Recipes mix one-shot resonances, filtered impacts
 * and friction into mono PCM on demand. Units: seconds, Hz and linear amplitude.
 * No samples, music, network requests, or timers. */
window.HallSoundBank = (() => {
  'use strict';
  const rate = 32000, tau = 2*Math.PI, frames = seconds => Math.round(rate*seconds);

  function render(id) {
    const effect = effects[id];
    if(!Object.prototype.hasOwnProperty.call(effects,id))return null;
    let seed=1291, end=0;
    for(const c of id)seed=(31*seed+c.charCodeAt(0))>>>0;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const samples=new Float32Array(frames(.85));

    // Decay time is the full tail, to -55 dB. Exponential pitch drops recreate
    // the first few milliseconds of an impact much better than a linear sweep.
    function tone(at,hz,to,len,amp,attack=.0016){
      const start=frames(at),n=frames(len);
      const freq=tau/rate, rise=1/Math.max(1,frames(attack));
      const release=Math.exp(-6.4/n),bend=Math.exp(-5/n);
      let a=amp,phase=0,delta=hz-to;
      for(let i=0;i<n;i++){
        phase+=freq*(to+delta);
        samples[start+i]+=a*Math.min(1,i*rise)*Math.sin(phase);
        delta*=bend;a*=release;
      }
      end=Math.max(end,start+n);
    }

    // Resonant band-pass with a short, click-free attack.
    function noise(at,hz,q,len,amp,attack=.0007){
      const start=frames(at),n=frames(len),w=tau*hz/rate;
      const alpha=Math.sin(w)/(2*q),a=1/(1+alpha);
      const b0=alpha*a,a1=2*Math.cos(w)*a,a2=(alpha-1)*a;
      const fade=Math.exp(-5.8/n),rise=1/Math.max(1,frames(attack));
      let v1=0,v2=0,x1=0,x2=0,g=amp;
      for(let i=0;i<n;i++){
        const x=random()*2-1;
        const y=b0*(x-x2)+a1*v1+a2*v2;
        samples[start+i]+=g*Math.min(1,i*rise)*y;
        x2=x1;x1=x;v2=v1;v1=y;g*=fade;
      }
      end=Math.max(end,start+n);
    }
    function knock(at,f,vol,len=.102){
      // Ringing piece, board cavity and the high contact transient.
      tone(at,f*1.09,f,len,.50*vol,.00055);
      tone(at,f*2.26,f*2.18,len*.52,.24*vol,.0005);
      tone(at+.0006,f*3.88,f*3.81,len*.38,.15*vol,.00045);
      noise(at,3250,1,.026,.95*vol,.00024);
      noise(at+.0005,f*1.3,2,len*.77,1.1*vol);
    }
    function stone(white){
      const f=white?726:582;
      knock(0,f,.77,.131);
      tone(.001,326,white?248:215,.195,.37);
      tone(.0014,f*3.37,f*3.36,.077,.14);
      noise(.001,538,1.45,.114,.94);
      knock(.016,1.37*f,.13,.047);
    }
    function glint(at,f,v,len=.26){
      tone(at,f*1.01,f,len,v);
      tone(at,f*1.495,f*1.49,len*.55,v*.37);
      tone(at,f*2.72,f*2.72,len*.29,v*.23);
    }
    function paper(at,v,s=1) {
      noise(at,1650,.68,.087*s,.85*v,.012);
      noise(at+.014*s,4340,1.18,.091*s,.60*v,.011);
      noise(at+.039*s,870,.94,.076*s,1.2*v);
      knock(at+.044*s,285,.28*v,.078);
    }
    function rattle(count,first,gap,f,growth=1.1){
      for(let i=0;i<count;i++){
        knock(first,f*(.78+random()*.55),.60*Math.pow(.93,i),.067);
        first+=gap*(.83+.32*random());gap*=growth;
      }
    }
    function air(at,duration,amp=1){
      noise(at,600,.7,duration,amp*1.18,.031);
      noise(at+.021,1720,.84,duration*.78,amp*.53,.024);
    }
    function burst(at,v){
      noise(at,260,.9,.44,1.85*v);
      noise(at,1250,.78,.153,1.28*v);
      noise(at+.018,395,.6,.56,1.36*v);
      tone(at,205,48,.408,.6*v);
      tone(at+.003,372,102,.216,.24*v);
    }
    function pop(at,f,v){
      tone(at,f,f*2.27,.107,v,.001);
      tone(at,f*2.12,f*3,.057,v*.26);
      noise(at,1800,1.5,.038,.38*v);
    }
    // Each entry represents an event, independent of the game renderer.
    const recipes={
      stoneDark:()=>stone(false),
      stoneLight:()=>stone(true),
      wood:()=>{knock(0,408,1,.145);tone(0,229,167,.155,.36)},
      tile:()=>{knock(0,866,.92,.104);knock(.027,647,.56,.092)},
      capture:()=>{knock(0,602,.72);knock(.046,366,1,.182);noise(.018,865,1,.078,.65)},
      flip:()=>{knock(0,775,.68,.084);noise(.008,2550,.65,.092,.63,.014);knock(.057,478,.65,.1)},
      drop:()=>{knock(0,281,.97,.17);knock(.062,403,.48);knock(.105,398,.23,.068)},
      select:()=>knock(0,940,.56,.058),
      flag:()=>{noise(0,1455,.77,.088,.78,.009);knock(.035,1090,.63,.073)},
      uncover:()=>{noise(0,3560,.68,.111,.62,.003);knock(.015,530,.5,.082)},
      spread:()=>{rattle(6,.005,.018,658);air(0,.26,.56)},
      splash:()=>{noise(0,1250,.83,.37,.99,.013);for(let i=0;i<5;i++)pop(.023+.028*i,315+random()*538,.26-i*.032)},
      // Paper, cards, chips and tokens.
      card:()=>paper(0,1),
      deal:()=>{paper(0,.78,.76);paper(.061,.83,.83);paper(.128,.98,.95)},
      draw:()=>{noise(0,2970,.6,.176,.83,.021);noise(.036,1020,1,.140,1.1,.016);knock(.093,516,.23)},
      fold:()=>{paper(0,.72,1.24);noise(.045,899,.74,.19,.91,.027)},
      chips:()=>{rattle(4,0,.026,1210);glint(.047,1680,.105,.11)},
      check:()=>{knock(0,336,.86,.084);knock(.075,308,.74,.087)},
      allin:()=>{air(0,.29);rattle(8,.04,.018,1120,1.16);glint(.27,990,.21,.24)},
      coin:()=>{glint(0,1620,.33);glint(.047,2031,.22,.26);knock(.16,1352,.51,.06)},
      dice:()=>{rattle(7,0,.023,797,1.16);rattle(4,.018,.021,567,1.32)},
      roll:()=>rattle(7,0,.018,640,1.22),
      gem:()=>{knock(0,1003,.59,.089);glint(.013,1316,.36,.316)},
      magic:()=>{air(0,.43,.58);tone(.002,430,941,.38,.26,.028);glint(.115,1480,.20,.37)},
      // Realtime and sports.
      bubble:()=>pop(0,255,.57),
      pop:()=>{pop(0,409,.51);pop(.046,593,.42);pop(.086,810,.29)},
      shoot:()=>{tone(0,681,149,.101,.38);noise(0,1543,.68,.085,.88)},
      shot:()=>{noise(0,1418,.72,.13,1.27);tone(.002,354,87,.148,.59)},
      cannon:()=>{burst(0,.8);noise(.018,2210,1.1,.127,.88);tone(.014,836,319,.29,.22)},
      boom:()=>burst(0,1),
      bomb:()=>{noise(0,2702,1,.099,.64);burst(.040,.87);knock(.138,334,.49)},
      launch:()=>{tone(0,226,760,.17,.35);noise(0,1340,.93,.18,.97)},
      impact:()=>{knock(0,248,1,.15);noise(.009,569,.72,.142,1.24)},
      bounce:()=>{tone(0,466,172,.14,.54);noise(.001,1567,1.12,.08,.83)},
      kick:()=>{tone(0,248,92,.175,.55);noise(0,550,.8,.127,1.6);noise(.004,2050,.64,.066,.71)},
      racket:()=>{knock(0,434,.99,.12);noise(0,2450,.56,.085,.88);tone(.002,1023,661,.125,.21)},
      cue:()=>{knock(0,789,.93,.091);tone(.001,395,233,.123,.32);noise(0,1700,.62,.072,.67)},
      cushion:()=>{knock(0,362,.72,.091);noise(.003,670,.6,.068,.64);tone(.001,174,129,.123,.39)},
      pocket:()=>{knock(0,609,.65);knock(.046,328,.84);knock(.099,220,.61,.185)},
      ricochet:()=>{knock(0,1325,.69,.067);tone(.004,2185,816,.153,.2)},
      boost:()=>{air(0,.414,1.02);tone(.015,116,321,.354,.36,.026);tone(.018,231,637,.30,.13,.025)},
      skid:()=>{noise(0,2712,1.9,.274,.76,.038);tone(.005,910,649,.25,.16,.034)},
      checkpoint:()=>{glint(0,883,.32);noise(.012,2199,1.67,.134,.35)},
      whistle:()=>{tone(0,1475,1804,.217,.18,.012);tone(.012,1803,1836,.168,.13,.01);noise(0,1925,4,.177,.54,.012)},
      goal:()=>{noise(.002,770,1,.62,1.7,.07);noise(.035,2222,.8,.42,.74,.075);glint(.014,880,.38,.37)},
      // UI, party and round transitions.
      pencil:()=>{noise(0,3107,1.5,.108,.5,.012);noise(.047,2287,1.4,.094,.5,.011)},
      stamp:()=>{noise(.001,980,.9,.108,.82);knock(.003,278,.91,.138)},
      score:()=>{knock(0,737,.65,.068);glint(.027,1091,.23,.15)},
      vote:()=>{paper(0,.76,.73);knock(.077,454,.73,.104)},
      reveal:()=>{paper(0,.64);glint(.061,840,.34,.26)},
      night:()=>{air(0,.5,.71);tone(0,430,229,.61,.23,.04)},
      day:()=>{air(0,.37,.49);glint(.02,708,.28,.433);glint(.09,1347,.10,.31)},
      click:()=>knock(0,777,.58,.059),
      move:()=>knock(0,458,.56,.054),
      rotate:()=>{knock(0,610,.61,.068);tone(.004,641,963,.068,.24)},
      place:()=>knock(0,539,.86,.124),
      turn:()=>{knock(0,841,.45,.079);glint(.01,734,.29,.197)},
      timer:()=>knock(0,1161,.52,.093),
      bell:()=>glint(0,987,.39,.381),
      pickup:()=>{tone(0,584,1150,.128,.33);glint(.044,1203,.17,.133)},
      clear:()=>{pop(0,269,.41);glint(.046,932,.26,.223)},
      good:()=>{knock(0,703,.44,.073);glint(.023,927,.27,.205)},
      tetris:()=>{air(0,.249,.83);tone(.005,445,1087,.227,.35);glint(.076,1260,.25,.281)},
      win:()=>{air(.003,.44,.47);glint(0,781,.37,.53);glint(.076,1175,.23,.455);glint(.109,1572,.13,.523)},
      bad:()=>{tone(0,357,193,.13,.36);knock(.055,228,.64,.088)},
      die:()=>{noise(0,583,1.7,.27,.82);tone(0,424,89,.291,.49)},
      start:()=>{knock(0,557,.72,.083);glint(.051,880,.27,.218)},
      end:()=>{knock(0,413,.62,.119);tone(.037,384,294,.35,.29)},
      enable:()=>{knock(0,782,.48,.074);glint(.03,1053,.27,.20)}
    };
    recipes[id]();
    const pcm=samples.subarray(0,end);
    let peak=0;
    for(let i=0;i<pcm.length;i++) peak=Math.max(peak,Math.abs(pcm[i]));
    const gain=Math.min(2.2,effect/Math.max(.001,peak));
    for(let i=0;i<pcm.length;i++) pcm[i]*=gain*Math.min(1,(pcm.length-i)/192);
    return pcm;
  }
  // Peak targets leave headroom when several effects share a frame.
  const effects=Object.freeze({
    stoneDark:.79,stoneLight:.76,wood:.75,tile:.67,capture:.77,flip:.56,drop:.73,select:.35,
    flag:.56,uncover:.52,spread:.52,splash:.57,card:.63,deal:.59,draw:.6,fold:.6,chips:.63,check:.6,allin:.65,
    coin:.41,dice:.62,roll:.47,gem:.45,magic:.46,bubble:.42,pop:.42,shoot:.56,shot:.66,cannon:.73,boom:.74,
    bomb:.71,launch:.55,impact:.6,bounce:.55,kick:.6,racket:.58,cue:.65,cushion:.42,pocket:.66,ricochet:.44,
    boost:.55,skid:.42,checkpoint:.36,whistle:.29,goal:.61,pencil:.36,stamp:.58,score:.44,vote:.52,
    reveal:.49,night:.42,day:.42,click:.33,move:.27,rotate:.36,place:.58,turn:.39,timer:.32,bell:.38,
    pickup:.39,clear:.4,good:.38,tetris:.48,win:.44,bad:.39,die:.49,start:.37,end:.4,enable:.36
  });
  return Object.freeze({rate, render, types:Object.freeze(Object.keys(effects))});
})();
