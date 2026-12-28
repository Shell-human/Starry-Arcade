"""Round-trip the actual Node worker, including the private delivery path."""

import asyncio
import json
import time
import unittest

from core.hub import RoomManager
from games import get_factory
from games.base import GameError
from games.drones_room import DronesGame


class Frontline(unittest.IsolatedAsyncioTestCase):
    def create(self, n=1, **opts):
        r, p = RoomManager().create_room("drones", get_factory("drones"), "小飞")
        for i in range(1, n):
            r.add_player("猫" + str(i))
        for player in r.players:
            player.connected = True
        self.r = r
        self.g = g = r.game
        self.p = p.id
        g.set_options(p.id, opts)
        self.sent = []
        r.push_frame = lambda msg, only=None: self.sent.append((only, msg))
        g.start()
        return g

    async def until(self, fun):
        async with asyncio.timeout(5):
            while not fun():
                await asyncio.sleep(0.009)

    async def asyncTearDown(self):
        self.r.cleanup()
        await asyncio.sleep(0.04)
        await self.until(lambda: DronesGame.live == 0)

    async def test_fog_delivery(self):
        g = self.create(3, sight="fog")
        await self.until(lambda: len(self.sent) >= 3)
        self.assertEqual(len(g.seats), 4)
        self.assertTrue(g.bots[3])
        self.assertEqual(g.info["mapId"], "compass-rose")
        for p, m in self.sent:
            self.assertIn(p, g.seats[:3])
            i = g.seats.index(p)
            f = m["frame"]
            self.assertTrue(f["vis"])
            self.assertTrue(f["goals"])
            self.assertTrue(all(e[1] == i or e[2] == "hq" for e in f["ents"]))
            self.assertTrue(all(v[3] is None for j, v in enumerate(f["side"]) if j != i))
            self.assertNotIn("views", m)
            self.assertEqual(f, g.view(p)["battle"])
            json.dumps(m, allow_nan=False)
        self.assertIsNone(g.view("other")["battle"])
        with self.assertRaises(GameError):
            g.handle_action(self.p, "pause", {"paused": True})
        g.handle_action(self.p, "giveup", {})
        await self.until(lambda: g.views[1]["side"][0][0] == 0)
        self.assertEqual(g.phase, "playing")
        with self.assertRaises(GameError):
            g.handle_action(self.p, "order", {"key": "scout"})

    async def test_ticks_pause_rejoin(self):
        g = self.create(terrain="frostbite", limit=120)
        await self.until(lambda: g.field)
        t = time.monotonic()
        await self.until(lambda: g.views[0]["tick"] >= 8)
        self.assertAlmostEqual((time.monotonic() - t), 0.8, delta=0.16)
        g.on_disconnect(self.p)
        await asyncio.sleep(0.14)
        tick = g.views[0]["tick"]
        await asyncio.sleep(0.37)
        self.assertEqual(g.views[0]["tick"], tick)
        self.assertTrue(g.view(self.p)["paused"])
        g.handle_action(self.p, "pause", {"paused": False})
        await self.until(lambda: g.views[0]["tick"] >= tick + 2)
        self.assertEqual(g.info["limit"], 1200)
        g.handle_action(self.p, "giveup", {})
        await self.until(lambda: g.phase == "ended")
        self.assertEqual(g.winner["id"], g.seats[1])

    async def test_worker_queue_and_abilities(self):
        g = self.create(2, mode="classic", opener="blitz", terrain="proving-grounds")
        await self.until(lambda: g.field)
        self.assertEqual(g.views[0]["goals"], [])
        act = lambda a, **d: g.handle_action(self.p, a, d)
        act("rally", x=20, y=19)
        act("order", key="stinger")
        act("order", key="airpad")
        act("support", key="emp", x=14, y=13)
        await self.until(lambda: g.views[0]["tick"] >= 1)
        v = g.views[0]
        self.assertEqual(v["queue"][0][0], "stinger")
        self.assertEqual(v["pending"][0], "airpad")
        self.assertEqual(v["rally"], [20, 19])
        self.assertLess(v["meter"], 12)
        self.assertTrue(v["zones"])
        self.assertFalse(g.views[1]["queue"])
        act("cancel", key="airpad")
        act("cancel", key="stinger")
        await self.until(lambda: not g.views[0]["queue"])
        self.assertIsNone(g.views[0]["pending"])
        self.assertGreaterEqual(g.views[0]["side"][0][3], 900)

    async def test_validation(self):
        g = self.create()
        await self.until(lambda: g.field)
        for a, d in [
            ("cmd", dict(x=4, y=4, rid="old")),
            ("order", dict(key="unknown")),
            ("support", dict(key="emp", x=-1, y=8)),
            ("order", dict(key="turret", x=4)),
            ("cmd", dict(x=float("nan"), y=1)),
            ("stop", dict(group="pick", ids=[-9])),
            ("pause", dict(paused="no")),
            ("order", dict(key=[])),
            ("cmd", dict(x=1, y=1, group="pick", ids=[1] * 257)),
        ]:
            with self.assertRaises(GameError):
                g.handle_action(self.p, a, d)
        self.assertEqual(g.cmd, [])
        for i in range(10):
            g.handle_action(self.p, "stop", {})
        with self.assertRaises(GameError):
            g.handle_action(self.p, "stop", {})
