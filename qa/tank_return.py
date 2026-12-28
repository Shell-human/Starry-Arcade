"""Compare the three preview rays with individual live referee traces.

Warnings concern the original position with no interception or shield.
Shots are isolated to keep destruction of a crate by a different shell from
affecting the comparison.
"""

import asyncio
import json
import math
import random
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from core.hub import Room
from games import get_factory
from games.tank import FIELDS, RANGE, field

CHECK = """
const {preview}=require('./static/js/tank_path.js');
const [grid,rows]=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
const out=rows.map(row=>{
  const a=preview(grid,40,...row,true);
  const b=preview(grid,40,...row,false);
  if (a.length!==3||b.length!==1||JSON.stringify(a[2])!==JSON.stringify(b[0]))throw Error('centre ray differs');
  return a.map(r=>r.risk);
});
console.log(JSON.stringify(out));
"""


def compare(g, a, key, mode, rng):
    grid = field(key, mode)
    rows = []
    answers = []
    for kit, spec in RANGE.items():
        for i in range(96):
            g.map = [r[:] for r in grid]
            if i < 16:
                x, y = 60.0, 60.0
                angle = i * math.pi / 8
            else:
                while True:
                    x, y = rng.randint(54, 746), rng.randint(54, 506)
                    if g._clear(a, x, y):
                        break
                angle = rng.uniform(-math.pi, math.pi)
            a.update(x=x, y=y, kit=kit, angle=angle, alive=True, shield=0.0, cd=0.0, triple=5.0)
            g.bullets.clear()
            g._fire(a)
            assert len(g.bullets) == 3
            flags = []
            for idx in (0, 2, 1):
                a.update(alive=True)
                g.map = [r[:] for r in grid]
                g.events.clear()
                for _ in range(90):
                    if not g._advance(g.bullets[idx], 1 / 30):
                        break
                flags.append(not a["alive"])
            rows.append([spec, x, y, angle])
            answers.append(flags)
    found = json.loads(
        subprocess.check_output(
            ["node", "-e", CHECK], cwd=ROOT, input=json.dumps([grid, rows]).encode()
        )
    )
    assert len(found) == len(answers)
    for row, real, preview in zip(rows, answers, found, strict=True):
        assert real == preview, (key, mode, row, real, preview)
    return (
        3 * len(rows),
        sum(sum(group) for group in answers),
        sum(not c and (a or b) for a, b, c in answers),
    )


async def main():
    rng = random.Random(7312)
    room = Room("LOCAL", "tank", get_factory("tank"))
    try:
        for n in range(2):
            room.add_player("测试" + str(n))
        g = room.game
        g.start()
        g.cleanup()
        a, b = g.tanks.values()
        b["alive"] = False
        counts = [compare(g, a, key, m, rng) for key in FIELDS for m in ("classic", "control")]
        total, risks, sides = map(sum, zip(*counts, strict=True))
        assert 0 < sides < risks < total
        print(
            f"{total} return checks · {risks} crossings · {sides} spreads at risk only from side shots"
        )
    finally:
        room.cleanup()


if __name__ == "__main__":
    asyncio.run(main())
