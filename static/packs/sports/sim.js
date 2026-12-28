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
      // A driver's identity is fixed by the starting grid. In the other
      // sports, bits 24–27 allow temporary CPU substitutes.
      if(id!=='webracing')sides[i].human=!!(command & (1 << (24+i)));
      // The high bit per seat is tennis footwork or a driver's half-turn.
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
