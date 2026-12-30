"""Exercise credit through actual rooms, including no-input boundary cases."""

import math
import random
import unittest

from core.hub import Room
from games import get_factory
from games.pool_plan import aim_info
from games.salvo import terrain, trace
from games.tank import LIMIT


class ActiveArcade(unittest.IsolatedAsyncioTestCase):
    def play(self, key, seats=2, **opts):
        r = Room("TEST", key, get_factory(key), opts)
        self.addCleanup(r.cleanup)
        for i in range(seats):
            r.add_player(f"选手{i}").connected = True
        r.game.start()
        r.book.observe(r)
        return r.game

    def no_credit(self, game):
        self.assertEqual(game.phase, "ended")
        self.assertTrue(game.no_contest)
        self.assertTrue(game.winner.get("cancelled"))
        self.assertFalse(game.winner.get("id") or game.winner.get("ids"))
        game.room.book.observe(game.room)
        for p in game.room.players:
            self.assertEqual(p.score, 0)
            self.assertEqual(game.room.book.page(p.id)["n"], 0)

    async def test_untouched_timeout_and_survivors(self):
        for mode in ("attack", "race", "rescue"):
            g = self.play("icepop", mode=mode)
            g._timeout()
            self.no_credit(g)
        g = self.play("icepop", mode="attack")
        g.shoot(1, 0)
        g.boards[1]["dead"] = True
        g._timeout()
        self.no_credit(g)
        # A tied lead is not a win by default if the other board is idle.
        g = self.play("icepop", mode="race")
        g.boards[1]["shots"] = 1
        g._timeout()
        self.no_credit(g)
        g = self.play("tank")
        g.ticks = LIMIT * 30 - 1
        g._step(1 / 30)
        self.no_credit(g)
        g = self.play("bomberman")
        next(iter(g.actors.values()))["alive"] = False
        g._finish("classic")
        self.no_credit(g)

    async def test_snake_needs_steering_each_life(self):
        g = self.play("snake", mode="comet")
        a = next(iter(g.snakes.values()))
        pid = a["id"]
        x, y = a["segs"][0]
        g.foods = [dict(x=x, y=y, v=2)]
        g.comet = dict(x=x, y=y)
        # A boost packet can echo the rounded spawn angle.
        g.handle_raw(pid, dict(type="sn_input", boost=True, angle=round(a["angle"], 3)))
        g._collect()
        g._take_comet()
        self.assertFalse(a["steered"])
        self.assertEqual(a["score"], 0)
        g.handle_raw(pid, dict(type="sn_input", angle=a["angle"] + 0.3))
        g._take_comet()
        self.assertEqual(a["score"], 100)
        g._kill_snake(a)
        g._respawn(a)
        self.assertFalse(a["steered"])
        self.assertIn(pid, g.entered)
        g._step(g.time_left)
        self.assertEqual(g.room.get_player(pid).score, 10)
        g.room.book.observe(g.room)
        g.start()
        g.room.book.observe(g.room)
        self.assertFalse(g.entered)
        g._step(g.time_left)
        g.room.book.observe(g.room)
        self.assertTrue(g.no_contest)
        self.assertEqual(g.room.get_player(pid).score, 10)
        self.assertEqual(g.room.book.page(pid)["n"], 1)

    async def test_idle_body_blocks_without_receiving_a_kill(self):
        g = self.play("snake")
        active, idle = g.snakes.values()
        g.handle_raw(active["id"], dict(type="sn_input", angle=active["angle"] + 0.5))
        g._kill_snake(active, idle)
        self.assertEqual(idle["score"], 0)
        self.assertEqual(idle["kills"], 0)
        self.assertIn("撞到了蛇身", g.kill_feed[-1])

    async def test_gravity_and_soft_drop_are_not_placement(self):
        for key in (None, "D"):
            g = self.play("tetris")
            for _ in range(6000):
                if g.phase != "playing":
                    break
                for pid in g.stacks:
                    if key:
                        g._step_player(pid, key=key)
                g._advance(0.1)
            self.no_credit(g)
        g = self.play("tetris", 1)
        for _ in range(6000):
            if g.phase != "playing":
                break
            g._advance(0.1)
        self.no_credit(g)

    async def test_timeouts_and_mixed_teams(self):
        for mode in ("classic", "lunar", "aurora", "tide"):
            g = self.play("artillery", mode=mode, seconds=0)
            for _ in range(100):
                if g.phase == "ended":
                    break
                g._skip(g._cur_pid(), timeout=True)
            self.no_credit(g)
        g = self.play("artillery", 4, match="team", seconds=0)
        pid = g.order[0]
        g._move(pid, 1)
        for u in g.units.values():
            u["alive"] = u["side"] == g.units[pid]["side"]
        g._finish()
        self.assertEqual(g.winner["ids"], [pid])
        self.assertEqual(sum(p.score for p in g.room.players), 10)

        g = self.play("bomberman", 4, mode="relay")
        p = next(iter(g.actors.values()))
        g._place_bomb(p)
        for a in g.actors.values():
            a["alive"] = a["team"] == p["team"]
        g._finish("relay")
        self.assertEqual(g.winner["ids"], [p["id"]])
        self.assertEqual(sum(u.score for u in g.room.players), 10)

    async def test_pool_uses_cue_position_not_object_balls(self):
        for mode in ("short", "eight", "nine", "snooker"):
            a = aim_info([[0, 210, 180], [1, 430, 345]], [1], False, mode)
            b = aim_info([[0, 210, 180], [3, 290, 110]], [3], False, mode)
            self.assertEqual(a, b)
            self.assertAlmostEqual(a["angle"], math.atan2(30, 210))
            g = self.play("billiards", rules=mode, clock=30)
            for _ in range(3):
                g.deadline = 1
                self.assertTrue(g.expire())
            self.no_credit(g)

    async def test_playing_opponent_still_wins_the_clock(self):
        g = self.play("billiards", rules="short", clock=30)
        for _ in range(2):
            g.deadline = 1
            self.assertTrue(g.expire())
            if g.phase == "playing":
                g.resolve(dict(first=1, drops=[], frames=[g.balls, g.balls], rail=True))
                g.next_turn()
        self.assertEqual(g.winner["id"], g.seats[1])
        self.assertEqual(g.room.get_player(g.seats[1]).score, 1)
        self.assertFalse(g.no_contest)

    async def test_lunar_defaults_no_longer_target_the_other_spawn(self):
        g = self.play("artillery", mode="lunar", seconds=0)
        for seed in range(32):
            land = terrain("lunar", random.Random(seed))
            for p in g.units.values():
                p["y"] = land[p["x"]]
            for p in g.units.values():
                shot = trace(land, g.units.values(), g.gravity, 0, 0, p["x"], p["y"],
                             p["angle"], p["power"], "normal", record=False)
                self.assertIsNone(shot["direct"])
                self.assertGreater(abs(shot["hx"] - (800 - p["x"])), 48)
