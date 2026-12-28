"""Fixed seeds, real authoritative clock steps, no connections or DB."""
import asyncio
import json
import math
from pathlib import Path
import random
import statistics
import sys
import time
import zlib
from collections import Counter

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from core.hub import Room
from games import get_factory


def encode(s):
    return json.dumps(s,ensure_ascii=False,separators=(',',':')).encode()


async def play(n,mode,seed,duration):
    random.seed(seed)
    room=Room("LOCAL","snake",get_factory("snake"),dict(duration=duration,mode=mode,cpu=int(sys.argv[4]) if len(sys.argv)>4 else 1))
    for i in range(n):
        room.add_player('泳者'+str(i),is_ai=True)
    g=room.game
    g.start()
    g.cleanup()
    raw,packed=[],[]
    code,code2=(zlib.compressobj(6,zlib.DEFLATED,-15) for _ in range(2))
    wire,wire2=[],[]
    events=Counter()
    t=time.perf_counter()
    dry={p.id:0 for p in room.players}
    longest=maxjump=0
    try:
        for i in range(duration*30+2):
            before={a['id']:(a['alive'],a['score'],a['segs'][0]) for a in g.snakes.values()}
            g._step(1/30)
            for e in g.events:
                events[e['k']]+=1
            if i%3==0 and seed%100==0:
                old=encode(g._snapshot())
                new=encode(getattr(g,'_frame',g._snapshot)())
                raw.append(len(old));packed.append(len(new))
                wire.append(len(code.compress(old)+code.flush(zlib.Z_SYNC_FLUSH)))
                wire2.append(len(code2.compress(new)+code2.flush(zlib.Z_SYNC_FLUSH)))
            g.events.clear()
            if g.phase=='ended':
                break
            assert len(g.foods)<=160
            for a in g.snakes.values():
                pid=a['id']
                live,score,xy=before[pid]
                dry[pid]=dry[pid]+1 if live and a['alive'] and score==a['score'] else 0
                longest=max(dry[pid],longest)
                if not a['alive']:
                    continue
                x,y=a['segs'][0]
                assert 14<=x<=1086 and 14<=y<=686
                if live:
                    maxjump=max(maxjump,math.dist((x,y),xy))
                assert 12<=a['target_len']<=90 and a['score']>=0
        assert g.phase=='ended'
        assert maxjump<=9.17
        assert g.winner['id']==max(g.snakes.values(),key=lambda s:s['score'])['id'] or not g.winner['id']
        snakes=list(g.snakes.values())
        avg=lambda rows:round(statistics.mean(rows),1) if rows else 0
        return dict(mode=mode,n=n,seed=seed,elapsed=round(time.perf_counter()-t,3),
                    best=max(s['score'] for s in snakes),low=min(s['score'] for s in snakes),
                    score=avg([s['score'] for s in snakes]),no_score=round(longest/30,1),
                    kills=sum(a['kills'] for a in snakes),ties=int(not g.winner['id']),
                    raw=avg(raw),packed=avg(packed),wire=avg(wire),wire2=avg(wire2),**events)
    finally:
        room.cleanup()
        await asyncio.sleep(0)


async def main():
    for mode in sys.argv[1].split(','):
        for n in [2,4,8]:
            runs=[await play(n,mode,n*1000+i,int(sys.argv[3])) for i in range(int(sys.argv[2]))]
            means={k:round(statistics.mean(r.get(k,0) for r in runs),1)
                   for k in ('best','low','score','no_score','kills','ties','die','star','bank')}
            sizes={k:runs[0][k] for k in ('raw','packed','wire','wire2')}
            print(mode,n,len(runs),means,sizes,'seconds',round(sum(r['elapsed'] for r in runs),2),flush=True)


if __name__=='__main__':
    asyncio.run(main())
