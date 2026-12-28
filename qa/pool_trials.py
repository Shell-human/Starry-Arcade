"""Exercise the distributed worker and room reducer. No waiting on animations."""

import asyncio
import json
import math
import random
import statistics
import subprocess
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from core.hub import Room
from games import get_factory
from games.pool_plan import setup_hand, white
from games.pool_room import sparse

js = """
const {evaluate}=require('./vendors/pool.cjs');
const rl=require('node:readline').createInterface({input:process.stdin});
rl.on('line',line=>console.log(JSON.stringify(evaluate(JSON.parse(line)))));
"""


class Worker:
    def __init__(self):
        self.proc = subprocess.Popen(["node", "-e", js], cwd=ROOT, stdin=-1, stdout=-1, text=True)

    def __call__(self, data):
        self.proc.stdin.write(json.dumps(data) + "\n")
        self.proc.stdin.flush()
        return json.loads(self.proc.stdout.readline())

    def close(self):
        self.proc.stdin.close()
        assert self.proc.wait(3) == 0


def verify(balls, h):
    frames = h["frames"]
    final = frames[-1]
    assert all(len(p) == 3 and 9.975 <= p[1] <= 830.025 and 9.975 <= p[2] <= 410.025 for p in final), (
        final
    )
    assert sorted([n for n, *_ in final] + [n for n, *_ in h["drops"]]) == sorted(n for n, *_ in balls)
    assert len(frames) <= 301 and len(frames) >= 2
    assert h["steps"] < 4800
    for i, (n, x, y) in enumerate(final):
        for _, u, v in final[:i]:
            assert math.hypot(x - u, y - v) >= 19.98, (n, x, y, u, v)
    state = {}
    size = 0
    for frame, changed in zip(frames, sparse(frames)):
        for n, *xy in changed:
            if xy:
                state[n] = xy
            else:
                del state[n]
        assert [[n, *coords] for n, coords in state.items()] == frame
        size += len(changed)
    return sum(map(len, frames)), size


async def match(engine, mode, level, j):
    rng = random.Random(j * 19 + 14)
    rules = "place" if j % 2 else "auto"
    drill = ("straight", "line", "rail", "rack")[j % 4]
    r = Room(
        "TEST",
        "billiards",
        get_factory("billiards"),
        dict(rules=mode, level=level, drill=drill, fouls=rules),
    )
    r.add_player("A")
    if mode != "practice":
        r.add_player("B")
    g = r.game
    g.start()
    stats = Counter()
    try:
        for k in range(120):
            if g.hand:
                x, y = setup_hand(g.balls, g.allowed())
                if (x, y) != white(g.balls):
                    g.place(x, y)
            angle, power = g.robot_plan(rng)
            params = dict(angle=angle, power=power, balls=g.balls, offset=[0, 0])
            h = engine(params)
            raw, packed = verify(g.balls, h)
            g.resolve(h)
            stats["raw"] += raw
            stats["coords"] += packed
            stats["steps"] += h["steps"]
            stats["frames"] += len(h["frames"])
            stats["contacts"] += len(h["hits"])
            stats["drops"] += len(h["drops"])
            stats["scratch"] += 0 in g.last
            assert len({p[0] for p in g.balls}) == len(g.balls)
            assert len([p for p in g.balls if not p[0]]) == 1
            assert g.shots == k + 1
            if g.phase == "ended":
                break
            assert g.allowed()
        return dict(
            mode=mode,
            level=level,
            test=j,
            shots=g.shots,
            winner=bool(g.winner and g.winner.get("id")),
            why=g.message,
            mode_hand=rules,
            score=g.scores,
            foul=sum(s["fouls"] for s in g.stats),
            **stats,
        )
    finally:
        r.cleanup()


async def main():
    worker = Worker()
    try:
        for mode in ("short", "nine", "eight", "snooker", "practice"):
            for level in ("easy", "club", "pro"):
                cases = []
                for j in range(int(sys.argv[1])):
                    case = await match(worker, mode, level, j)
                    print(json.dumps(case, ensure_ascii=False), flush=True)
                    cases.append(case)
                print(
                    mode,
                    level,
                    len(cases),
                    int(statistics.median(a["shots"] for a in cases)),
                    "shots",
                    sum(x["foul"] for x in cases),
                    "fouls",
                    Counter(a["why"] for a in cases),
                    file=sys.stderr,
                    flush=True,
                )
    finally:
        worker.close()


if __name__ == "__main__":
    asyncio.run(main())
