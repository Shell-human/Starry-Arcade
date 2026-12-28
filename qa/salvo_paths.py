"""Compare the JS sight and Python referee, including high-altitude wind, tunneling and grazing hits."""

import json
import random
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from games.artillery import ArtilleryGame
from games.salvo import AMMO_INFO, SHEAR, H, W, terrain, trace

cases = []
r = random.Random(1123)
count = int(sys.argv[1]) if len(sys.argv) > 1 else 20
for mode in ("classic", "lunar", "aurora", "tide"):
    for i in range(count):
        land = terrain(mode, r)
        gravity = 150 if mode == "lunar" else 260
        wind = 0 if mode == "lunar" else round(r.uniform(-55, 55), 1)
        upper = round(-1.25 * wind, 1) if mode == "aurora" else wind
        pos = [61, 213, 365, 471, 600, 732]
        if i % 3 == 0:
            x = r.randrange(80, 710)
            land[x] = max(122, land[x] - 120)
        if i % 3 == 1:
            pos[1] = pos[0] + 24
        if i % 12 == 11:
            land = [H - 15] * W  # a near miss can remove the last ground
        units = [
            dict(id=str(x), name="车手", x=x, y=land[x], alive=True, hp=100 if i % 2 else 7+j*10)
            for j, x in enumerate(pos)
        ]
        game = dict(
            w=W,
            h=H,
            ammo_info=AMMO_INFO,
            terrain=land,
            units=units,
            shear=SHEAR,
            wind=wind,
            upper=upper,
            gravity=gravity,
        )
        trials = []
        for _ in range(42):
            p = r.choice(units)
            angle = r.randint(5, 175)
            power = r.randint(15, 100)
            ammo = r.choice(list(AMMO_INFO))
            hits = []
            arcs = []
            for a in [angle - 7, angle, angle + 7] if ammo == "triple" else [angle]:
                t = trace(land, units, gravity, wind, upper, p["x"], p["y"], a, power, ammo)
                hits.append([t["exploded"], t["direct"], t["hx"], t["hy"], len(t["pts"])])
                arcs.append(t)
            referee = ArtilleryGame(None)
            referee.terrain = list(land)
            referee.units = {u["id"]: u.copy() for u in units}
            for shot in sorted(arcs, key=lambda s: len(s["pts"])):
                if shot["exploded"]:
                    referee._apply_explosion(shot["hx"], shot["hy"], ammo, direct=shot["direct"])
            loss = [u["hp"]-referee.units[u["id"]]["hp"] for u in units]
            trials.append([p, angle, power, ammo, hits, loss])
        cases.append([game, trials])

script = """
const A=require('./static/js/art_path.js'), assert=require('node:assert/strict');
const cases=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
let n=0,direct=0,hits=0,maxDiff=0,salvos=0,losses=0,falls=0;
for(const [g,trials] of cases)for(const [me,a,p,ammo,expected,loss] of trials){
 const shots=A.salvo(g,me,a,p,ammo);
 assert.equal(shots.length,expected.length);
 const forecast=A.forecast(g,shots);
 assert.deepEqual(g.units.map(u=>forecast.get(u.id)?.damage||0),loss);
 salvos++;
 losses+=forecast.size;
 falls+=Array.from(forecast.values()).filter(o=>o.fall).length;
 shots.forEach((s,i)=>{
   const [boom,id,x,y,steps]=expected[i];
   assert.equal(s.exploded,boom);assert.equal(s.direct,id);assert.equal(s.pts.length,steps);
   maxDiff=Math.max(maxDiff,Math.abs(s.hx-x),Math.abs(s.hy-y));
   n++;if(id)direct++;if(boom)hits++;
 });
}
console.log({n,hits,direct,maxDiff,salvos,losses,falls});
assert(maxDiff<.101);
"""
subprocess.run(["node", "-e", script], input=json.dumps(cases), text=True, check=True, cwd=ROOT)
