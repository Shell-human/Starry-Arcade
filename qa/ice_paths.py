"""Compare the browser's reticle to the authority before and after row shifts."""

import json
import random
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from games.ice_room import FLOOR, PRESSURE, STARS, build, match_group, reach, trace

rng = random.Random(681)
cases = []
bounce = 0
for n in range(256):
    rows = n % 10 + 1
    a = build(rows, 3 + n % 3, ["full", "arch", "peaks"][(n // 3) % 3], n)
    offset = int(n % 4 > 1)
    grid = a["grid"]
    if offset:
        grid = {(r + 1, c): v for (r, c), v in grid.items()}
        grid.update({(0, i): rng.randint(1, 4) for i in range(7)})
    rescue = n % 3 == 0
    saved = (n // 3) % 3 if rescue else 0
    stars = set(sorted(grid)[-(STARS - saved):]) if rescue else set()
    charge = 0 if rescue else n % 13
    miss = n % 5
    chain = 0 if miss else n % 7
    visible = dict(grid=[[*p, v] for p, v in grid.items()], offset=offset, ball=a["ball"],
                   stars=sorted(stars), freed=saved, charge=charge, miss=miss, chain=chain)
    lines = []
    for angle in [0, 0.55, -0.55, 1.17, -1.17] + [rng.uniform(-1.17, 1.17) for _ in range(27)]:
        crystal = rng.random() < 0.45
        cell, path = trace(grid, offset, angle)
        assert cell
        bounce += len(path) > 2
        color, group = match_group(grid, offset, cell, a["ball"], crystal)
        clear = len(group) >= (2 if crystal else 3)
        remaining = set(grid) | {cell}
        fallen = set()
        gain = blocked = freed = 0
        if clear:
            remaining -= group
            after = {p: grid[p] for p in remaining}
            held = reach(after, offset, [p for p in after if p[0] == 0])
            fallen = remaining - held
            remaining = held
            freed = len((group | fallen) & stars)
            gain = len(group) * 10 + len(fallen) * 25 + chain * 15 + freed * 80
            blocked = min(charge, max(0, len(group) + len(fallen) - 3) + chain)
        solved = not remaining or saved + freed >= STARS
        rises = not solved and ((not clear and miss == 4) or charge - blocked >= PRESSURE)
        danger = any(r + int(rises) >= FLOOR for r, _ in remaining)
        result = [sorted(i * 10 + j for i, j in fallen), freed, gain, blocked, solved, rises, danger]
        lines.append([angle, crystal, list(cell), path, color, sorted(i * 10 + j for i, j in group), result])
    cases.append([visible, lines])

js = r"""
const fs=require('node:fs'),assert=require('node:assert/strict'),s=require('./static/js/ice_path.js');
let count=0,drops=0,rescues=0,defense=0;
for(const [a,items] of JSON.parse(fs.readFileSync(0,'utf8'))){
  const M=s.make(a);
  for(const [angle,crystal,p,path,color,group,result] of items){
    const shot=s.project(M,a,angle,crystal);
    assert.deepEqual(shot.target,p);
    assert.equal(shot.line.length,path.length);
    shot.line.forEach(([x,y],i)=>assert(Math.hypot(x-path[i][0],y-path[i][1])<.0011));
    assert.deepEqual([...shot.connected].sort((a,b)=>a-b),group);
    assert.equal(shot.color,color);
    assert.equal(shot.clear,group.length>=(crystal?2:3));
    const {falls,freed,gain,blocked,solved,rises,danger}=shot;
    assert.deepEqual([[...falls].sort((a,b)=>a-b),freed,gain,blocked,solved,rises,danger],result);
    if(falls.size)drops++;
    if(freed)rescues++;
    if(blocked)defense++;
    assert(Math.hypot(...s.along(shot.line,1).slice(0,2).map((v,i)=>v-shot.line.at(-1)[i]))<1e-6);
    count++;
  }
}
console.log(count,'lines, colours, groups and forecasts matched',{drops,rescues,defense});
"""
subprocess.run(["node", "-e", js], input=json.dumps(cases), text=True, check=True, cwd=ROOT)
print(bounce, "bank shots")
