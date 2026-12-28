"""Seeded, accelerated arena matches using the exact local referee."""
import asyncio
from collections import Counter
import json
import random
import statistics
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from core.hub import Room
from games import get_factory
from games.bomberman import ARENAS,COLS,ROWS


async def race(seed, mode, count, arena):
    random.seed(seed)
    room=Room("LOCAL","bomberman",get_factory("bomberman"),dict(arena=arena,mode=mode))
    for i in range(count):
        room.add_player('泳者'+str(i),is_ai=True)
    g=room.game
    g.start()
    g.cleanup()  # test owns the clock
    events=Counter()
    collisions=0
    active=set()
    try:
        for tick in range(30*225):
            g._step(1/30)
            for evt in g.events:
                events[evt['k']]+=1
            g.events.clear()
            if g.phase=='ended':
                break
            if tick%3:
                continue
            by_cell={(b['r'],b['c']):b for b in g.bombs}
            assert len(by_cell)==len(g.bombs)
            for pid,a in g.actors.items():
                assert a['active_bombs']==sum(b['owner']==pid for b in g.bombs)
                if not a['alive']:
                    continue
                r,c=int(a['y']),int(a['x'])
                assert 0<r<ROWS-1 and 0<c<COLS-1 and g.grid[r][c]==0,(r,c)
                if (r,c) in by_cell and by_cell[(r,c)]['id'] not in a['pass_bombs']:
                    collisions+=1
                if a.get('moving'):
                    active.add(pid)
        assert g.phase=='ended'
        assert collisions==0,(mode,arena,seed,collisions)
        return dict(mode=mode,arena=arena,n=count,seed=seed,seconds=round(g.elapsed,1),players_moved=len(active),
                    winner=bool(g.winner.get('id') or g.winner.get('ids')),kills=sum(a['kills'] for a in g.actors.values()),
                    max_level=max(a['level'] for a in g.actors.values()),**events)
    finally:
        room.cleanup()
        await asyncio.sleep(0)


async def main():
    for mode in (sys.argv[1] if len(sys.argv)>1 else 'classic').split(','):
        rows=[]
        for i in range(int(sys.argv[2]) if len(sys.argv)>2 else 2):
            for j,arena in enumerate(ARENAS):
                for n in ([4,6] if mode=='relay' else [2,4,6]):
                    result=await race(n*2000+100*j+i,mode,n,arena)
                    rows.append(result)
                    print(json.dumps(result),flush=True)
        for n in [2,4,6]:
            matches=[r for r in rows if r["n"]==n]
            if not matches:
                continue
            avg=lambda key:round(sum(m.get(key,0) for m in matches)/len(matches),1)
            print(mode,n,'players',len(matches),'rounds · median',statistics.median(r['seconds'] for r in matches),
                  'longest',max(r['seconds'] for r in matches),'seconds · active players',avg('players_moved'),
                  'mean crates',avg('brick'),'kills',avg('kills'),'rescues',avg('rescue'),
                  'max level',avg('max_level'),'draws',sum(not r['winner'] for r in matches))


if __name__=='__main__':
    asyncio.run(main())
