"""Seeded games with the production plans and referee."""

import asyncio
import json
import random
import statistics
import sys
import time
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from core.hub import Room
from games import get_factory
from games.ice_room import STARS, plan, reach


async def play(mode, n, level, formation, seed):
    random.seed(seed)
    colors = (3, 4, 5)[seed % 3]
    rows = (3, 5, 7)[(seed + seed // 3) % 3]
    opts = dict(mode=mode, level=level, formation=formation, rows=rows, colors=colors)
    r = Room("TEST", "icepop", get_factory("icepop"), opts)
    for i in range(n):
        r.add_player(str(i))
    g = r.game
    g.start()
    g.cleanup()
    timings = []
    stats = Counter()
    try:
        schedule = [random.random() + 1 for _ in range(n)]
        for step in range(220 * n):
            i = min(range(n), key=lambda j: schedule[j])
            elapsed = schedule[i]
            if elapsed > 150:
                g._timeout()
                elapsed = 150
                break
            a = g.boards[i]
            begin = time.perf_counter()
            angle, swap, crystal = plan(a, level)
            if swap:
                g._swap(a)
            g.shoot(i, angle, crystal)
            timings.append((time.perf_counter() - begin) * 1000)
            grid = a["grid"]
            assert reach(grid, a["offset"], [k for k in grid if not k[0]]) == set(grid)
            assert all(0 <= y < 8 - (x + a["offset"]) % 2 and x <= 13 for x, y in grid)
            assert a["stars"] <= set(grid)
            if mode == "rescue":
                assert len(a["stars"]) + a["freed"] == STARS
            assert a["fx"]["target"] is not None
            stats["rise"] += a["fx"]["rises"]
            stats["reflected"] += len(a["fx"]["line"]) > 2
            stats["prism"] += crystal
            stats["swap"] += swap
            stats["blocked"] += a["fx"]["blocked"]
            if g.phase == "ended":
                break
            lo, hi = {"easy": (2.12, 3.63), "club": (1.48, 2.46), "pro": (0.97, 1.75)}[level]
            schedule[i] = elapsed + random.uniform(lo, hi) if not a["dead"] else 1e6
        assert g.phase == "ended"
        gone = sum(a["dead"] for a in g.boards)
        return {
            **opts,
            "n": n,
            "seed": seed,
            "shots": g.serial,
            "sec": round(elapsed, 2),
            "dead": gone,
            "msg": g.message,
            "work_ms": round(statistics.mean(timings), 3),
            "won": int(bool(g.winner.get("id"))),
            **stats,
        }
    finally:
        r.cleanup()
        await asyncio.sleep(0)


async def main():
    for mode in ("attack", "race", "rescue"):
        for n in (1, 2, 6, 20):
            cases = []
            for j in range(int(sys.argv[1])):
                for k, level in enumerate(("easy", "club", "pro")):
                    for i, formation in enumerate(("full", "arch", "peaks")):
                        case = await play(mode, n, level, formation, 91 + j * 7 + k * 3 + i)
                        cases.append(case)
                        print(json.dumps(case, ensure_ascii=False))
            print(
                mode,
                n,
                len(cases),
                Counter(c["msg"] for c in cases),
                "median seconds",
                round(statistics.median(c["sec"] for c in cases), 1),
                "avg ms",
                round(statistics.mean(c["work_ms"] for c in cases), 3),
                file=sys.stderr,
                flush=True,
            )


asyncio.run(main())
