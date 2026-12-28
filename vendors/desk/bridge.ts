// Stateless adapter. All game setup, validation, adjudication and bot decisions
// are made by DeskPark. The room server retains the state between RPCs.
import { createInterface } from 'node:readline';
import { guandan, gdCandidates, GD_KIND_NAME } from './src/games/guandan';
import { sichuan, FAN_NAME, CLAUSE_NAME } from './src/games/sichuan';
import { countKinds, kindOf, kindSuit } from './src/mahjong/tiles';
import { waitingKinds } from './src/mahjong/analysis';
import { doudizhu, countValues, beatingCombos, valuesToCards } from './src/games/doudizhu';
import { chess } from './src/games/chess';
import { spellstones, rackOdds } from './src/games/spellstones';
import { hexisle, tradeRates, robberVictims, TRADE_MS } from './src/games/hexisle';
import { gemguild } from './src/games/gemguild';
import { txBot } from './src/games/texas/bot';
import { Rng } from './src/core/rng';

function readyTiles(view) {
  const me = view.players[view.seat], after = {};
  if (me.won || view.phase !== 'play') return after;
  const hand = view.hand;
  const counts = countKinds(hand);
  function waits() {
    if (counts.some((n,k) => n && kindSuit(k) === me.que)) return [];
    return waitingKinds(counts, me.melds.length, k => kindSuit(k) !== me.que)
      .filter(k => view.visible[k] < 4);
  }
  if (hand.length % 3 === 1) after.now = waits();
  for (const tile of hand) {
    if (!view.legal?.discard.includes(tile.id)) continue;
    const k = kindOf(tile);
    if (k in after) continue;
    counts[k]--;
    after[k] = waits();
    counts[k]++;
  }
  return after;
}

function recommend(game, state, seat, view) {
  const action = game.bot(view, seat, new Rng(state.rng + (state.round ?? state.turnNo ?? state.keys?.length ?? 0)*2617 + seat));
  if (!game.validate(state, seat, action)) return action;
  // A bot choice must never strand a room (e.g. an unusual tribute hand).
  if (game === doudizhu) {
    if (view.phase==='bidding') return {type:'bid',score:0};
    return view.lastPlay?{type:'pass'}:{type:'play',cards:[view.hand.at(-1).id]};
  }
  if (game === hexisle) {
    if (view.trade) return {type:'reject'};
    if (view.phase === 'main' || view.phase === 'roadBuilding') return {type:'end'};
    if (view.phase === 'roll') return {type:'roll'};
    if (view.phase === 'robber') {
      for (let hex=0;hex<19;hex++) {
        const a={type:'robber',hex,victim:robberVictims(state,hex,seat)[0]};
        if (!game.validate(state,seat,a)) return a;
      }
    }
  }
  if (game === guandan) {
    if (view.phase === 'tribute') {
      const card = view.hand.find(c => !game.validate(state,seat,{type:'return',card:c.id}));
      return { type:'return', card:card.id };
    }
    return view.lastPlay ? {type:'pass'} : {type:'play', cards:[view.hand.at(-1).id]};
  }
  if (game !== sichuan) throw Error('Invalid recommendation for '+game.meta.id);
  const L = view.legal;
  if (L.hu) return {type:'hu'};
  if (L.pass) return {type:'pass'};
  return {type:'discard', tile:L.discard[0]};
}

function islandSpots(state, i) {
  const check = (type, len) => Array.from({length:len},(_,at)=>at)
    .filter(at=>!hexisle.validate(state,i,{type,at}));
  const out={settle:[],road:[],city:[],robber:[],buy:false};
  if (state.phase==='robber') {
    for(let hex=0;hex<19;hex++){
      const victims=robberVictims(state,hex,i);
      if(!hexisle.validate(state,i,{type:'robber',hex,victim:victims[0]}))
        out.robber.push({hex,victims});
    }
  } else if(['main','setup','roadBuilding'].includes(state.phase)&&!state.trade){
    out.settle=check('settle',54);
    out.road=check('road',72);
    out.city=check('city',54);
    out.buy=!hexisle.validate(state,i,{type:'buy'});
  }
  return out;
}

function dispatch({id, seed, options, previous, seat, action, humans, count}) {
  if (id==='pokerBot') return txBot(options,seat,new Rng(seed));
  const mj = id === 'mahjong';
  const game = ({mahjong:sichuan,guandan,doudizhu,chess,magic:spellstones,gems:gemguild,island:hexisle})[id];
  const players=Array.from({length:count},(_,i)=>({name:String(i+1),isBot:!humans.includes(i)}));
  let state = previous;
  let lines = [];
  if (!state) {
    state = game.setup({options, seed, players});
  } else if (state.phase === 'roundOver') {
    // Host's "next hand" is the hub's equivalent of four ready clicks.
    for (const i of players.keys()) state = game.apply(state,i,{type:'ready'});
  } else {
    if (seat!==-1 && !game.activeSeats(state).includes(seat)) return {error:'当前无需你操作'};
    if (!action) action = recommend(game,state,seat,game.view(state,seat));
    const error = game.validate(state,seat,action);
    if (error) return {error};
    const before = state;
    state = game.apply(state,seat,action);
    if (mj) {
      lines = game.describe(before,state,seat,action);
    } else if(id==='guandan') {
      let text = action.type==='pass'?'不出':action.type==='return'?'已还贡':GD_KIND_NAME[state.lastPlay.pattern.kind];
      if (state.jiefeng != null && before.jiefeng == null) lines.push({seat:state.jiefeng,text:'接风，获得出牌权'});
      else lines.push({seat,text});
    }
  }

  const over = ['roundOver','matchOver','over'].includes(state.phase);
  const active = over ? [] : game.activeSeats(state);
  const views = {};
  for (const i of humans) {
    const v = game.view(state,i);
    v.active = active.includes(i);
    delete v.ready;
    if (mj) {
      v.waits = readyTiles(v);
      if (over) {
        v.ledger = v.result.ledger.map(e=>({...e,label:CLAUSE_NAME[e.clause]}));
        v.fan = v.players.map(p=>p.won?.score.items.map(item=>FAN_NAME[item.id]).join(' · ') || '');
      }
    }
    if (id==='island') {
      v.rates=tradeRates(state,i);
      if(v.active)v.spots=islandSpots(state,i);
      if(state.trade)v.tradeMs=TRADE_MS;
    }
    if (id==='magic'&&!over)v.odds=rackOdds(v,i);
    if (id==='gems'&&v.active) {
      const own=v.players[i];
      const cards=[...v.market.flat(),...own.reserved].filter(Boolean);
      v.buys=cards.filter(c=>!game.validate(state,i,{type:'buy',card:c.id})).map(c=>c.id);
      v.canPass=!game.validate(state,i,{type:'pass'});
    }
    if(id==='doudizhu'&&v.active&&v.phase==='playing'){
      const possible=beatingCombos(countValues(v.hand),v.lastPlay?.pattern ?? null);
      v.moves=possible.map(g=>valuesToCards(v.hand,g.values).map(c=>c.id))
        .filter(cards=>!game.validate(state,i,{type:'play',cards}));
    }
    if (v.active&&id!=='chess') {
      v.advice = recommend(game,state,i,v);
      if (id==='guandan' && v.phase==='playing') {
        const candidates = gdCandidates(v.hand,v.level,v.lastPlay?.pattern ?? null);
        candidates.sort((a,b)=>a.wilds-b.wilds || a.pattern.main-b.pattern.main);
        v.moves = candidates.slice(0,80).map(c=>c.cards.map(t=>t.id));
      }
    }
    views[i] = v;
  }
  return {state,active,views,lines,over};
}

const stream = createInterface({input: process.stdin, crlfDelay: Infinity, terminal: false});
stream.on('line', row=>{
  try { process.stdout.write(JSON.stringify(dispatch(JSON.parse(row)))+'\n'); }
  catch (err) {
    console.error(err);
    process.stdout.write('{"fatal":true}\n');
  }
});
