"""Regression tests for pool turn ownership and the GPL physics worker."""

import asyncio
import unittest
from unittest.mock import patch

from core.hub import Room
from games import get_factory
from games.base import GameError
from games.pool_plan import SPOTS, free, layout, white
from games.pool_room import calculate


class Pool(unittest.IsolatedAsyncioTestCase):
    def table(self, rules="short", **options):
        r = Room("TEST", "billiards", get_factory("billiards"), dict(rules=rules, **options))
        self.addCleanup(r.cleanup)
        p = r.add_player("杏")
        if rules != "practice":
            r.add_player("花")
        self.pid = p.id
        g = self.g = r.game
        with patch("games.arena_base.random.random", return_value=0.9):
            g.start()
        return g

    def hit(self, first, drops, rail=False):
        g = self.g
        keep = [b for b in g.balls if b[0] not in drops]
        g.resolve(dict(first=first, drops=[[n, 80] for n in drops], frames=[g.balls, keep], rail=rail))
        g.next_turn()

    async def test_contact_and_reconnection(self):
        g = self.table()
        g.handle_action(
            g.seats[0], "strike", dict(angle=0, power=1, sx=0, sy=0, rid=g.rid, serial=g.serial)
        )
        self.assertTrue(g.moving)
        with self.assertRaises(GameError):
            g.handle_action(self.pid, "strike", {})
        for _ in range(200):
            if g.motion:
                break
            await asyncio.sleep(0.01)
        v = g.view(g.seats[0])
        self.assertTrue(v["moving"])
        self.assertEqual(v["motion"]["serial"], g.serial)
        self.assertEqual(v["motion"]["drops"][0][0], 2)
        self.assertEqual(v["shots"], 0)
        self.assertTrue(v["motion"]["hits"])
        old = g.rid
        g.start()
        await asyncio.sleep(0.02)
        self.assertNotEqual(g.rid, old)
        self.assertFalse(g.moving)
        self.assertIsNone(g.motion)
        self.assertEqual(g.shots, 0)
        g.handle_action(self.pid, "strike", dict(rid=old))
        self.assertFalse(g.moving)

    async def test_real_spin(self):
        game = self.table()
        stop = []
        for x, y in [(0, 0), (0, 0.4), (0, -0.4), (0.4, 0), (-0.4, 0)]:
            result = await calculate(dict(balls=game.balls, angle=0, power=0.69, offset=[x, y]))
            self.assertEqual(result["first"], 1)
            stop.append(white(result["frames"][-1]))
        self.assertGreater(stop[1][0], stop[0][0] + 90)
        self.assertLess(stop[2][0], stop[0][0] - 90)
        self.assertGreater(stop[3][1], stop[4][1] + 5)

    async def test_grazing_contact(self):
        h = await calculate(
            dict(
                balls=[
                    [0, 248.857936, 132.99804],
                    [2, 87.00128, 331.16844],
                    [10, 140.35176, 167.12572],
                ],
                angle=2.66041653954,
                power=1,
                offset=[0, 0],
            )
        )
        self.assertEqual(h["first"], 10)

    async def test_snooker_rack_and_snookered_blue(self):
        g = self.table("snooker")
        result = await calculate(dict(balls=g.balls, angle=g.aim["angle"], power=0.72, offset=[0, 0]))
        self.assertIn(result["first"], g.allowed())
        self.assertLess(result["first"], 7)

    async def test_snooker_colors_and_break(self):
        g = self.table("snooker")
        self.hit(1, [1, 2])
        self.assertEqual(g.scores, [2, 0])
        self.assertEqual(len(g.allowed()), 6)
        for b in g.balls:
            if b[0] == 21:
                b[1:] = [777, 245]
        self.hit(21, [21])
        self.assertEqual(g.scores, [9, 0])
        self.assertIn([21, *SPOTS[21]], g.balls)
        self.assertEqual(g.stats[0]["best"], 9)
        self.hit(3, [], False)
        self.assertEqual(g.scores, [9, 0])
        self.assertEqual(g.turn, 1)
        self.hit(19, [19])
        self.assertEqual(g.scores, [14, 0])
        self.assertEqual(g.stats[1]["fouls"], 1)

    async def test_last_red_and_tiebreak(self):
        g = self.table("snooker")
        g.balls = [b for b in g.balls if b[0] not in (2, 3, 4, 5, 6)]
        self.hit(1, [1])
        self.assertEqual(g.allowed(), list(range(16, 22)))
        self.hit(19, [19])
        self.assertIn([19, *SPOTS[19]], g.balls)
        for n in range(16, 21):
            self.assertEqual(g.allowed(), [n])
            self.hit(n, [n])
        g.scores = [0, 7]
        self.hit(21, [21])
        self.assertEqual(g.phase, "playing")
        self.assertEqual(g.allowed(), [21])
        self.hit(-1, [])
        self.assertEqual(g.phase, "ended")
        self.assertEqual(g.winner["id"], g.seats[0])
        self.assertEqual(g.scores, [14, 7])

    async def test_final_black_timeout_obeys_same_score_rule_as_a_foul(self):
        for old, scores, winner in (([4, 2], [4, 9], 1), ([14, 2], [14, 9], 0), ([9, 2], [9, 9], None)):
            g = self.table("snooker", clock=30)
            g.scores = old
            g.balls = [[0, 180, 220], [21, 714, 170]]
            with patch("games.pool_room.now", return_value=g.deadline):
                self.assertTrue(g.expire())
            self.assertEqual(g.scores, scores)
            self.assertEqual(g.log[-1]["delta"], [0, 7])
            if winner is None:
                self.assertEqual(g.phase, "playing")
                self.assertEqual(g.turn, 1)
                self.assertIn([21, *SPOTS[21]], g.balls)
                self.assertIn("加赛", g.message)
            else:
                self.assertEqual(g.phase, "ended")
                self.assertEqual(g.winner["id"], g.seats[winner])
                self.assertEqual(g.deadline, 0)

    async def test_practice_coaching_is_private_to_drills(self):
        for mode in ("short", "nine", "eight", "snooker"):
            self.assertEqual(set(self.table(mode).aim), {"angle"})
        g = self.table("practice", drill="straight")
        tips = g.view(self.pid)["aim"]["tips"]
        self.assertEqual(tips[0], g.aim["tip"])
        self.assertEqual({tip["number"] for tip in tips}, {1, 2, 3})
        for tip in tips:
            self.assertIn(tip["number"], g.allowed())
            self.assertTrue(tip["pocket"])
            self.assertTrue(0.05 <= tip["power"] <= 1)
            shot = await calculate(
                dict(balls=g.balls, angle=tip["angle"], power=tip["power"], offset=[0, 0])
            )
            self.assertEqual(shot["first"], tip["number"])
            self.assertNotIn(0, [row[0] for row in shot["drops"]])
            self.assertIn(
                (tip["number"], *tip["pocket"]),
                [(n, x, y) for n, _, x, y in shot["drops"]],
            )
        g = self.table("practice")
        self.assertEqual(g.aim["angle"], 0)
        g.handle_action(self.pid, "pool_place", dict(serial=True, x=207, y=272))
        self.assertEqual(white(g.balls), (207, 210))
        g.handle_action(self.pid, "pool_place", dict(serial=g.serial, x=207, y=272))
        self.assertNotEqual(g.aim["angle"], 0)

    async def test_hand_one_use_and_turn(self):
        g = self.table("nine", fouls="place")
        self.hit(6, [9, 0])
        self.assertEqual(g.scores, [0, 0])
        self.assertTrue(g.hand)
        self.assertEqual(g.turn, 1)
        self.assertIn(9, [p[0] for p in g.balls])
        self.assertEqual(len(g.balls), 10)
        old = g.serial
        for pid, x, y in [(self.pid, 316, 131), (g.seats[1], 12, 12), (g.seats[1], 608, 210)]:
            with self.assertRaises(GameError):
                g.handle_action(pid, "pool_place", dict(x=x, y=y))
        g.handle_action(g.seats[1], "pool_place", dict(x=219, y=231))
        self.assertEqual(white(g.balls), (219, 231))
        self.assertFalse(g.hand)
        g.handle_action(g.seats[1], "strike", dict(serial=old))
        self.assertFalse(g.moving)
        with self.assertRaises(GameError):
            g.handle_action(g.seats[1], "pool_place", dict(x=132, y=164))
        self.hit(1, [9])
        self.assertEqual(g.winner["id"], g.seats[1])

    async def test_eight_then_black(self):
        g = self.table("eight")
        self.hit(1, [2, 15])
        self.assertEqual(g.scores, [1, 1])
        self.assertEqual(g.group, [1, 2])
        self.assertEqual(g.stats[0]["best"], 1)
        self.hit(3, [1, 3, 4, 5, 6, 7])
        self.assertEqual(g.allowed(), [8])
        self.hit(8, [8])
        self.assertEqual(g.winner["id"], self.pid)
        self.assertEqual(g.room.players[0].score, 1)
        self.hit(8, [8])
        self.assertEqual(g.room.players[0].score, 1)

    async def test_premature_black_and_required_rail(self):
        g = self.table("eight")
        self.hit(1, [])
        self.assertEqual(g.stats[0]["fouls"], 1)
        self.hit(2, [8])
        self.assertEqual(g.winner["id"], self.pid)

    async def test_short_foul_pot_and_validation(self):
        g = self.table()
        for payload in [
            dict(angle=0, power=1, sx=0.44, sy=0.44),
            dict(angle=float("nan"), power=0.9, sx=0, sy=0),
            dict(angle=1, power=0, sx=0, sy=0),
        ]:
            with self.assertRaises(GameError):
                g.handle_action(self.pid, "strike", payload)
        self.hit(1, [0, 2])
        self.assertEqual(g.turn, 1)
        self.assertEqual(g.scores, [0, 1])
        self.assertEqual(white(g.balls), (207, 210))
        self.hit(1, [1])
        self.assertEqual(g.winner["id"], g.seats[1])

    async def test_clock_closes_before_action(self):
        g = self.table("short", clock=30, fouls="place")
        for n in range(3):
            with patch("games.pool_room.now", return_value=g.deadline):
                g.handle_action(g.seats[g.turn], "strike", dict(angle=0, power=0.9, sx=0, sy=0))
                self.assertFalse(g.moving)
                self.assertEqual(g.shots, n + 1)
        self.assertEqual(g.phase, "ended")
        self.assertTrue(g.winner["cancelled"])
        self.assertIsNone(g.winner.get("id"))
        self.assertFalse(any(p.score for p in g.room.players))
        self.assertEqual(g.deadline, 0)

    async def test_practice_reset_and_restrictions(self):
        g = self.table("practice", clock=30, drill="line")
        self.assertEqual(g.deadline, 0)
        self.assertIn("tip", g.aim)
        self.assertEqual(len(g.seats), 1)
        self.hit(1, [1, 2, 3])
        self.assertEqual(g.scores, [3, 0])
        g.handle_action(self.pid, "pool_undo", {})
        self.assertEqual(g.scores, [0, 0])
        self.assertEqual(g.balls, layout("practice", "line"))
        self.assertEqual(g.shots, 0)
        self.assertFalse(g.log)
        with self.assertRaises(GameError):
            g.handle_action(self.pid, "pool_undo", {})
        self.assertFalse(free(g.balls, 471, 149))

    async def test_practice_change_on_join(self):
        r = Room("TEST", "billiards", get_factory("billiards"), dict(rules="practice"))
        self.addCleanup(r.cleanup)
        p = r.add_player("One")
        r.add_player("Two")
        self.assertEqual(r.game.options["rules"], "short")
        with self.assertRaises(GameError):
            r.game.set_options(p.id, dict(rules="practice"))
        with self.assertRaises(GameError):
            r.game.set_options(p.id, dict(clock=False))

    async def test_versus_randomizes_first_breaker_while_practice_stays_solo(self):
        r = Room("TEST", "billiards", get_factory("billiards"), dict(rules="short"))
        self.addCleanup(r.cleanup)
        p1 = r.add_player("One")
        p2 = r.add_player("Two")
        firsts = set()
        for _ in range(40):
            r.game.start()
            firsts.add(r.game.seats[0])
            if len(firsts) == 2:
                break
        self.assertEqual(firsts, {p1.id, p2.id})
        solo = Room("SOLO", "billiards", get_factory("billiards"), dict(rules="practice"))
        self.addCleanup(solo.cleanup)
        me = solo.add_player("Solo")
        for _ in range(10):
            solo.game.start()
            self.assertEqual(solo.game.seats, [me.id])
