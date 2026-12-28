"""The island histogram is one count per public roll, even on a rejoin."""

import asyncio
import unittest
from types import SimpleNamespace

from games.desk import IslandGame


class RollHistory(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.game = IslandGame(
            SimpleNamespace(
                players=[SimpleNamespace(id=k, name=k, is_ai=False) for k in ("a", "b", "c")]
            )
        )

    async def start(self):
        game = self.game
        game.start()
        # Stop the driver before its first await. The following seat updates
        # stand in for completed engine replies, never arbitrary client input.
        jobs = game.tasks.copy()
        game.cleanup()
        await asyncio.gather(*jobs, return_exceptions=True)

    def update(self, events):
        self.game._update(
            dict(
                state=dict(events=events, phase="main"),
                views={str(i): dict(events=events, active=i == 0) for i in range(3)},
                active=[0],
                lines=[],
                over=False,
            ),
            0,
        )

    async def test_rolling_window_and_seat_views(self):
        self.assertNotIn("desk", self.game.view("a"))
        await self.start()
        events = []
        counts = [0] * 11
        for i in range(1, 83):
            pair = [1 + i % 6, 1 + (i // 6) % 6]
            events += [dict(type="roll", seq=2 * i, dice=pair), dict(type="trade", seq=2 * i + 1)]
            events = events[-24:]
            counts[sum(pair) - 2] += 1
            self.update(events)
            self.update(events)
            for pid in "abc":
                seen = self.game.view(pid)["desk"]["rolls"]
                self.assertEqual(counts, seen)
                seen[0] = 1000
        self.assertEqual(sum(counts), 82)
        self.assertNotIn("rolls", self.game._views["0"])
        self.assertIsNone(self.game.view("unknown")["desk"])
        self.game.phase = "ended"
        self.assertEqual(self.game.view("a")["desk"]["rolls"], counts)
        await self.start()
        self.update([dict(type="roll", seq=1, dice=[6, 6])])
        self.assertEqual(self.game.view("b")["desk"]["rolls"], [0] * 10 + [1])

    async def test_plain_update_does_not_reuse_last_dice(self):
        await self.start()
        self.update([dict(type="roll", seq=8, dice=[1, 6])])
        self.update([dict(type="discard", seq=9), dict(type="robber", seq=10)])
        self.assertEqual(self.game.view("a")["desk"]["rolls"], [0] * 5 + [1] + [0] * 5)
