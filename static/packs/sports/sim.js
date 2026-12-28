// This module intentionally has no DOM dependencies. Both ends consume the exact
// same fixed-timestep simulations. Each wire frame contains two 60Hz ticks.
const games = {
  webracing: () => Promise.all([import('./webracing/src/game/state.js'), import('./webracing/src/game/sim.js')]),
  websoccer: () => Promise.all([import('./websoccer/src/game/state.js'), import('./websoccer/src/game/sim.js')]),
  webtennis: () => Promise.all([import('./webtennis/src/game/state.js'), import('./webtennis/src/game/sim.js')]),
};

export async function engine(id) {
  const [factory, simulation] = await games[id]();
  const create = factory.createMatch || factory.createRace;
  function advance(state, command, ticks=2, emit=null) {
    const sides = state.cars || state.teams || state.players;
    const masks = [];
    for(let i=0;i<sides.length;i++) {
      // Humans and computer opponents are assigned exactly once, at the
      // start. A lost connection must not turn a person into a bot. Clear
      // a queued shot before sending neutral input (a release would shoot).
      if(id!=='webracing'&&sides[i].human&&!(command & (1 << (24+i)))){
        const side=sides[i];
        if(id==='webtennis'){
          side.charging=side.queued=side.strike=false;
          side.charge=side.swing=0;
        }else{
          for(const p of side.players)if(p.charging){p.charging=false;p.charge=0}
          if(state.shoot?.team===i&&state.phase==='pk_aim')state.shoot.charge=0;
        }
        masks.push(0);
        continue;
      }
      // The high bit per seat is the tennis hint or a driver's half-turn.
      const extra=id!=='websoccer'&&(command & (1 << (28+i)));
      masks.push(((command >>> (6*i)) & 63)|(extra?64:0));
    }
    for(let i=0; i<ticks && state.phase!=='over' && state.phase!=='fulltime'; i++){
      simulation.step(state,masks);
      if(emit) for(const event of state.events) emit(event);
    }
  }
  return {create,advance,hash:factory.hashState};
}

export function snapshot(state) {
  // The large, immutable track mesh comes from the local course definition.
  const {track,...data}=state;
  return data;
}
