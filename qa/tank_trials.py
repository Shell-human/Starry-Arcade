"""Accelerated matches against real AI players, without any open ports."""
import asyncio
import json
from pathlib import Path
import random
import statistics
import sys
import time
from collections import Counter
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from core.hub import Room
from games import get_factory


async def play(mode,n,arena,seed):
    random.seed(seed)
    room=Room("LOCAL","tank",get_factory("tank"),dict(mode=mode,arena=arena,target_kills=3))
    for i in range(n):
        room.add_player('坦克'+str(i),is_ai=True)
    g=room.game
    g.start()
    g.cleanup()
    count=Counter()
    start=time.perf_counter()
    overlap=inside=0
    try:
        for tick in range(181*30):
            g._step(1/30)
            for e in g.events:
                count[e['k']]+=1
            g.events.clear()
            if g.phase=='ended':
                break
            if tick%3:
                continue
            for a in g.tanks.values():
                if a['alive']:
                    for u in (-13,13):
                        for v in (-13,13):
                            assert g._tile_at(a['x']+u,a['y']+v) in (0,3)
                if any(b['alive'] and a['alive'] and a is not b and
                       (b['x']-a['x'])**2+(b['y']-a['y'])**2<25**2 for b in g.tanks.values()):
                    overlap+=1
            inside+=sum(g._tile_at(b['x'],b['y']) in (1,2) for b in g.bullets)
            if hasattr(g,'core') and g.core:
                for t in g.tanks.values():
                    assert not (t['id']==g.core.get('carrier') and not t['alive'])
        return dict(seed=seed,arena=arena,mode=mode,n=n,t=round(time.perf_counter()-start,3),
                    complete=int(g.phase=='ended'),winner=bool((g.winner or {}).get('id')),
                    seconds=round((tick+1)/30,1),overlap=overlap,inside=inside,
                    kills=sum(t['kills'] for t in g.tanks.values()),**count)
    finally:
        room.cleanup()
        await asyncio.sleep(0)


async def main():
    for mode in sys.argv[1].split(','):
        for n in [2,4,6]:
            rows=[]
            for j,arena in enumerate(sys.argv[2].split(',')):
                for k in range(int(sys.argv[3])):
                    row=await play(mode,n,arena,n*1000+100*j+k)
                    rows.append(row)
                    print(json.dumps(row),flush=True)
            avg=lambda key:round(statistics.mean(r.get(key,0) for r in rows),1)
            print('mean',mode,n,len(rows),'wins',sum(r['winner'] for r in rows),
                'completed',sum(r['complete'] for r in rows),'seconds',avg('seconds'),
                'longest',max(r['seconds'] for r in rows),'kills',avg('kills'),
                'bounces',avg('ricochet'),'items',avg('pickup'),'goals',avg('deliver'),
                'overlaps',avg('overlap'),'inside',avg('inside'),'cpu',round(sum(r['t'] for r in rows),1),flush=True)


if __name__=='__main__':
    asyncio.run(main())
