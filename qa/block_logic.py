"""Replay independently generated key sequences in the JavaScript preview.
Includes gravity between packets, wall kicks, swaps, dig, attack and cancellation.
"""

import json
import random
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from games.block_rules import KEYS, Stack, landing, plan

ROOT = Path(__file__).resolve().parents[1]
rows = []
rng = random.Random(67583)
for seed in range(160):
    holes = [rng.randrange(10) for _ in range(2 * (seed % 6))]
    s = Stack(seed + 72, holes)
    for i in range(42):
        if s.dead:
            break
        for _ in range(rng.randrange(6)):
            s.tick(0.16)
        if s.dead:
            break
        if rng.random() < 0.08:
            s.receive(rng.randint(1, 4), rng.randrange(10), "local")
        before = dict(
            alive=True, grid="".join(str(c) for row in s.grid for c in row), stats=s.checkpoint()
        )
        if i % 3:
            keys = plan(s, "club", rng)
        else:
            keys = rng.choices(KEYS, weights=(6, 6, 7, 5, 4, 2, 1), k=rng.randint(1, 18))
        for key in keys:
            s.key(key)
        target = (
            None
            if s.dead
            else dict(
                grid=sum(s.grid, []),
                cur=s.cur.copy(),
                hold=s.hold,
                held=s.held,
                pending=[p[0] for p in s.pending],
                pieces=s.pieces,
                y=landing(s.grid, s.cur),
                next=list(s.queue)[:3],
            )
        )
        rows.append([before, keys, target])
script = """
const B=require('./static/js/block_input.js'),assert=require('node:assert/strict');
const rows=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
for(const [p,keys,target] of rows){
  const s=B.restore(p,keys.map(op=>({op})));
  assert.equal(s.dead,target===null);
  if(!target)continue;
  const {grid,cur,hold,held,pending,pieces}=s;
  const got={grid,cur,hold,held,pending,pieces,y:B.landing(grid,cur),next:s.next.slice(0,3)};
  assert.deepEqual(got,target);
}
console.log('All',rows.length,'packets matched;',rows.reduce((a,b)=>a+b[1].length,0),'keys,',rows.filter(a=>!a[2]).length,'eliminations');
"""
subprocess.run(["node", "-e", script], input=json.dumps(rows), text=True, check=True, cwd=ROOT)
