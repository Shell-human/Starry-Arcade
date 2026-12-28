"""Play local AI artillery matches with exactly the production aim and turn logic."""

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
from games.salvo import choose_shot


async def play(mode, n, level, seed, team):
    random.seed(seed)
    room = Room(
        "TEST",
        "artillery",
        get_factory("artillery"),
        dict(seconds=0, mode=mode, level=level, match="team" if team else "solo"),
    )
    for i in range(n):
        room.add_player(str(i))
    g = room.game
    g.start()
    stats = Counter()
    timings = []
    try:
        while g.phase == "playing":
            pid = g._cur_pid()
            u = g.units[pid]
            assert u["alive"] and g.turn <= n * 16
            x = u["x"]
            g._bot_move(pid)
            stats["move"] += int(x != u["x"])
            before = time.perf_counter()
            move = choose_shot(g, pid, level)
            g._fire(pid, move)
            timings.append((time.perf_counter() - before) * 1000)
            stats[move["ammo"]] += 1
            stats["hit"] += int(
                any(
                    g.units[h["pid"]]["side"] != u["side"]
                    for h in g.last_flight["hits"]
                    if h["kind"] != "tide"
                )
            )
            stats.update(h["kind"] for h in g.last_flight["hits"])
            assert len(g.terrain) == 800
            for z in g.units.values():
                assert z["hp"] >= 0 and z["hp"] <= 100 and bool(z["hp"]) == z["alive"]
                if z["alive"]:
                    assert z["y"] == g.terrain[z["x"]]
        assert g.phase == "ended"
        return dict(
            mode=mode,
            n=n,
            level=level,
            seed=seed,
            teams=team,
            shots=g.shot_seq,
            win=int(bool(g.winner["ids"])),
            limit=int(g.winner["limit"]),
            mid=round(statistics.median(timings), 3),
            peak=round(max(timings), 3),
            **stats,
        )
    finally:
        room.cleanup()
        await asyncio.sleep(0)


async def main():
    for mode in ("classic", "lunar", "aurora", "tide"):
        for level in ("easy", "club", "pro"):
            rows = []
            for n, team in [(2, False), (4, True), (6, False), (6, True)]:
                for k in range(int(sys.argv[1])):
                    row = await play(mode, n, level, k + 13 * n, team)
                    rows.append(row)
                    print(json.dumps(row))
            total = Counter()
            for row in rows:
                total.update({k: v for k, v in row.items() if type(v) is int})
            print(
                mode,
                level,
                total["win"],
                "of",
                len(rows),
                "ends by clock",
                total["limit"],
                "shots",
                total["shots"],
                "hit%",
                round(100 * total["hit"] / total["shots"], 1),
                "peak ms",
                max(r["peak"] for r in rows),
                file=sys.stderr,
                flush=True,
            )


asyncio.run(main())
