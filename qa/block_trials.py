"""Run real, clocked block matches with no sockets or production seats."""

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
from games.block_rules import collision


async def play(mode, n, level, seed):
    random.seed(seed)
    room = Room(
        "TEST",
        "tetris",
        get_factory("tetris"),
        dict(mode=mode, level=level, lines=(10, 20, 40)[seed % 3], layers=(6, 10, 14)[seed % 3]),
    )
    for i in range(n):
        room.add_player("本地" + str(i), is_ai=True)
    g = room.game
    g.start()
    g.cleanup()
    perf = []
    try:
        for i in range(301 * 30):
            start = time.perf_counter()
            g._advance(1 / 30)
            perf.append((time.perf_counter() - start) * 1000)
            if g.phase == "ended":
                break
            if i % 30:
                continue
            for s in g.stacks.values():
                assert len(s.grid) == 20 and not any(map(all, s.grid))
                assert (
                    len(s.pending) <= 12 and s.to_dig == sum(8 in row for row in s.grid)
                    if mode == "dig"
                    else True
                )
                if not s.dead:
                    p = s.cur
                    assert not collision(s.grid, p["type"], p["x"], p["y"], p["r"])
                if mode != "classic":
                    assert s.sent == s.received == 0
        assert g.phase == "ended" and g.winner["reason"] != "error"
        return dict(
            mode=mode,
            seats=n,
            level=level,
            goal=g.goal,
            seed=seed,
            cause=g.winner["reason"],
            seconds=round(g.elapsed, 1),
            peak=round(max(perf), 2),
            cpu=round(sum(perf) / (g.elapsed * 10), 2),
            pieces=sum(s.pieces for s in g.stacks.values()),
            max_lines=max(s.lines for s in g.stacks.values()),
            sent=sum(s.sent for s in g.stacks.values()),
        )
    finally:
        room.cleanup()
        await asyncio.sleep(0)


async def main():
    for mode in ("sprint", "dig", "classic"):
        for level in ("easy", "club", "pro"):
            rows = [
                await play(mode, (2, 4, 8)[(i + i // 3) % 3], level, 120 + i)
                for i in range(int(sys.argv[1]))
            ]
            for row in rows:
                print(json.dumps(row))
            print(
                mode,
                level,
                Counter(r["cause"] for r in rows),
                "med",
                statistics.median(r["seconds"] for r in rows),
                "avg single-core %",
                round(statistics.mean(r["cpu"] for r in rows), 3),
                "max lines",
                max(r["max_lines"] for r in rows),
                file=sys.stderr,
                flush=True,
            )


asyncio.run(main())
