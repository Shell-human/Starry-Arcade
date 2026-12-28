"""Room and physics tests for artillery, including tide and alternating teams."""

import copy
import time
import unittest

from core.hub import Room
from games import get_factory
from games.artillery import TIDE_DAMAGE, TURN_LIMIT
from games.base import GameError
from games.salvo import W, trace


class PathTests(unittest.TestCase):
    def trace(self, ammo, power, units=(), land=None):
        return trace(land or [160] * W, units, 260, 0, 0, 110, 160, 40, power, ammo)

    def test_fast_shell_hits_one_column(self):
        land = [385] * W
        land[211] = 5
        for speed in (15, 40, 72, 100):
            shot = self.trace("normal", speed, land=land)
            self.assertTrue(shot["exploded"])
            self.assertTrue(210.99 <= shot["hx"] <= 212)

    def test_drill_depth_integrates_distance_not_time(self):
        for speed in (25, 60, 100):
            start = trace([200] * W, [], 260, 0, 0, 50, 200, 5, speed, "normal")
            end = trace([200] * W, [], 260, 0, 0, 50, 200, 5, speed, "drill")
            self.assertTrue(end["exploded"])
            self.assertAlmostEqual(
                ((start["hx"] - end["hx"]) ** 2 + (start["hy"] - end["hy"]) ** 2) ** 0.5, 31, delta=1.8
            )

    def test_adjacent_enemy_collides_immediately(self):
        target = dict(id="x", alive=True, x=135, y=160)
        shot = trace([160] * W, [target], 260, 0, 0, 110, 160, 3, 100, "normal")
        self.assertEqual(shot["direct"], "x")
        self.assertLessEqual(len(shot["pts"]), 3)

    def test_returning_shell_can_hit_shooter(self):
        p = dict(id="me", alive=True, x=100, y=220)
        shot = trace([220] * W, [p], 260, 0, 0, 100, 220, 90, 60, "normal")
        self.assertEqual(shot["direct"], "me")
        self.assertGreater(len(shot["pts"]), 100)


class SalvoTests(unittest.IsolatedAsyncioTestCase):
    def match(self, n=2, start=True, **opts):
        r = Room("TEST", "artillery", get_factory("artillery"), {"seconds": 0, **opts})
        self.addCleanup(r.cleanup)
        for i in range(n):
            r.add_player("P" + str(i))
        if start:
            r.game.start()
        return r.game

    async def test_team_order_and_winners(self):
        g = self.match(6, match="team")
        order = [g.units[k]["side"] for k in g.order]
        self.assertTrue(all(a != b for a, b in zip(order, order[1:])))
        winners = [pid for pid, u in g.units.items() if u["side"] == "blue"]
        for _ in g.order:
            pid = g._cur_pid()
            g._move(pid, 1)
            g._skip(pid)
        for u in g.units.values():
            if u["side"] == "red":
                u["alive"] = False
        g.units[winners[0]]["alive"] = False
        g._next_turn_setup()
        self.assertEqual(g.winner["team"], "blue")
        self.assertEqual(set(g.winner["ids"]), set(winners))
        for p in g.room.players:
            self.assertEqual(p.score, 10 * int(p.id in winners))

    async def test_unbalanced_team_and_option_checks(self):
        g = self.match(4, start=False)
        a, b, c, d = [p.id for p in g.room.players]
        g.set_options(a, {"match": "team"})
        with self.assertRaises(GameError):
            g.handle_action(a, "art_side", dict(pid=b, side="red"))
        g.handle_action(a, "art_side", dict(pid=a, side="blue"))
        with self.assertRaises(GameError):
            g.start()
        g.handle_action(b, "art_side", dict(side="red"))
        g.start()
        self.assertTrue(g.team)
        with self.assertRaises(GameError):
            g.set_options(a, {"seconds": True})
        with self.assertRaises(GameError):
            g.handle_action(a, "art_side", dict(side="red"))

    async def test_tides_after_each_complete_cycle(self):
        g = self.match(3, mode="tide")
        p, q, r = g.order
        init = g.tide
        g.units[p]["y"] = 381
        g.units[q]["y"] = 100
        g._skip(p)
        self.assertEqual(g.tide, init)
        g._skip(q)
        self.assertEqual(g.tide, init)
        g._skip(r)
        self.assertEqual(g.cycle, 2)
        self.assertEqual(g.tide, init - 17)
        self.assertEqual(g.units[p]["hp"], 100 - TIDE_DAMAGE)
        self.assertEqual(g.units[q]["hp"], 100)
        self.assertEqual(g._cur_pid(), p)

    async def test_tide_can_end_in_draw(self):
        g = self.match(mode="tide")
        for p in g.units.values():
            p["hp"] = 8
            p["y"] = 390
        for pid in g.order:
            g._skip(pid)
        self.assertFalse(g.winner["ids"])
        self.assertEqual(g.phase, "ended")

    async def test_wind_layers_and_reconnect(self):
        g = self.match(mode="aurora")
        a, b = g.order
        self.assertLess(g.wind * g.upper, 0)
        self.assertAlmostEqual(g.upper, -1.25 * g.wind, delta=0.051)
        state = copy.deepcopy(g.view(a))
        g.handle_action(a, "move", dict(dx=11))
        g.handle_action(a, "fire", dict(shot_seq=0, angle=53, power=61, ammo="triple"))
        view = g.view(a)
        self.assertEqual(view["initial"], state["terrain"])
        self.assertEqual(view["flight"]["before"]["fuel"], 59)
        self.assertEqual(view["flight"]["before"]["terrain"], state["terrain"])
        self.assertEqual(view["flight"]["before"]["wind"], state["wind"])
        self.assertEqual(len(view["flight"]["shots"]), 3)
        self.assertTrue(all(u["ammo"] is None for u in view["flight"]["before"]["units"]))
        self.assertEqual(next(u for u in view["units"] if u["id"] == a)["ammo"]["triple"], 2)
        self.assertTrue(next(u for u in g.view(b)["units"] if u["id"] == a)["ammo"] is None)

    async def test_authored_timeouts_and_stale_turns(self):
        g = self.match()
        p, q = g.order
        for payload in (
            dict(turn=5),
            dict(round="old"),
            dict(angle="x"),
            dict(power=10**400),
            dict(angle=float("nan")),
            dict(ammo="foreign"),
        ):
            with self.assertRaises(GameError):
                g.handle_action(p, "fire", payload)
        self.assertEqual(g.shot_seq, 0)
        g.handle_action(p, "fire", dict(angle=150, power=20))
        with self.assertRaises(GameError):
            g.handle_action(q, "fire", {})
        g.ready = 0
        g.deadline = time.time() - 0.5
        with self.assertRaises(GameError):
            g.handle_action(q, "move", dict(dx=8))
        await g._wait_turn(q, g.round, g.turn)
        self.assertEqual(g.units[q]["timeouts"], 1)
        self.assertEqual(g._cur_pid(), p)
        self.assertIsNone(g.last_flight)
        await g._wait_turn(q, "old", 2)
        self.assertEqual(g.units[q]["timeouts"], 1)

    async def test_end_on_limit(self):
        g = self.match()
        p, q = g.order
        g._move(p, 1)
        g.units[p]["damage"] = 72
        for _ in range(TURN_LIMIT):
            g._skip(p)
            g._skip(q)
        self.assertTrue(g.winner["limit"])
        self.assertEqual(g.winner["ids"], [p])
        self.assertEqual(g.cycle, TURN_LIMIT)

    async def test_friendly_damage_not_counted(self):
        g = self.match(4, match="team")
        p, q, r, s = g.order
        a, b = g.units[p], g.units[r]
        hits = g._apply_explosion(b["x"], b["y"] - 10, "normal", a, r)
        self.assertTrue(hits[0]["dmg"])
        self.assertEqual(a["damage"], 0)
        self.assertEqual(a["kills"], 0)
