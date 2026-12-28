"""Deterministic falling blocks and authoritative room integration."""

import random
import unittest

from core.hub import Room
from games import get_factory
from games.base import GameError
from games.block_rules import NAMES, Stack, collision, plan
from games.tetris import LIMIT


def well(stack, height):
    stack.grid = [[0] * 10 for _ in range(20 - height)] + [
        [1] * 5 + [0] + [1] * 4 for _ in range(height)
    ]
    stack.cur = dict(type="I", x=3, y=0, r=1)


class Blocks(unittest.TestCase):
    def test_bags_and_hold(self):
        a = Stack(3241)
        b = Stack(3241)
        for _ in range(40):
            bag = []
            for _ in range(7):
                self.assertEqual(a.cur, b.cur)
                bag.append(a.cur["type"])
                a._spawn()
                b._spawn()
            self.assertEqual(sorted(bag), sorted(NAMES))
        a.key("H")
        self.assertEqual(a.hold, b.cur["type"])
        self.assertEqual(a.cur["type"], b.queue[0])
        prev = a.checkpoint()
        a.key("H")
        self.assertEqual(prev, a.checkpoint())
        a.key("P")
        queue = list(a.queue)
        a.key("H")
        self.assertEqual(a.cur, b.cur)
        self.assertEqual(queue, list(a.queue))

    def test_lock_and_delay_limit(self):
        s = Stack(10)
        s.cur = dict(type="O", x=4, y=18, r=0)
        for _ in range(8):
            for key in ["L", "R"]:
                s.tick(0.025)
                s.key(key)
        self.assertEqual(s.resets, 15)
        self.assertEqual(s.pieces, 0)
        s.tick(0.48)
        self.assertEqual(s.pieces, 1)
        s.tick(0.77)
        self.assertEqual(s.cur["y"], 1)

    def test_wall_kicks_and_ceiling(self):
        s = Stack(10)
        s.cur = dict(type="I", x=-2, y=5, r=1)
        s.key("CC")
        self.assertEqual(s.cur, dict(type="I", x=0, y=5, r=0))
        s.cur = dict(type="I", x=4, y=18, r=0)
        s.key("CW")
        self.assertEqual(s.cur["r"], 1)
        self.assertTrue(s.grounded())
        s.cur = dict(type="L", x=0, y=-1, r=0)
        s._lock()
        self.assertTrue(s.dead)

    def test_spin_combo_and_clean_quad(self):
        s = Stack(11)
        well(s, 4)
        self.assertEqual(s.key("P"), 7)
        self.assertEqual(s.lines, 4)
        self.assertEqual(s.last["points"], 1500)
        self.assertEqual(s.last["rows"], [16, 17, 18, 19])
        self.assertTrue(s.last["perfect"])
        self.assertTrue(s.streak)
        s.grid[17][3] = s.grid[17][5] = s.grid[19][3] = 2
        s.grid[18] = [2] * 3 + [0] * 3 + [2] * 4
        s.cur = dict(type="T", x=3, y=17, r=0)
        s.rotated = True
        self.assertEqual(s.key("P"), 4)
        self.assertEqual(s.spins, 1)
        self.assertEqual(s.last["points"], 1250)
        self.assertTrue(s.last["chain"])
        self.assertEqual(s.max_combo, 2)
        s.key("P")
        self.assertEqual(s.combo, 0)
        self.assertTrue(s.streak)

    def test_attack_cancel_and_rise(self):
        s = Stack(132)
        s.receive(11, 2, "first")
        s.receive(5, 4, "second")
        self.assertEqual(s.received, 12)
        well(s, 4)
        self.assertEqual(s.key("P"), 0)
        self.assertEqual(s.last["cancel"], 7)
        self.assertEqual(len(s.pending), 5)
        self.assertFalse(any(map(any, s.grid)))
        self.assertEqual(s.key("P"), 0)
        self.assertEqual(s.last["applied"], 5)
        self.assertEqual(s.last_hit, ("second", 2))
        self.assertEqual(s.grid[19], [8] * 4 + [0] + [8] * 5)
        self.assertEqual(s.grid[18], [8] * 2 + [0] + [8] * 7)
        self.assertFalse(s.pending)

    def test_bot_places_only_reachable_pieces(self):
        s = Stack(4739)
        rng = random.Random(59)
        for _ in range(80):
            for key in plan(s, "pro", rng):
                s.key(key)
                p = s.cur
                self.assertFalse(s.dead)
                self.assertFalse(collision(s.grid, p["type"], p["x"], p["y"], p["r"]))
            self.assertEqual(sum(bool(c) for row in s.grid for c in row), s.pieces * 4 - s.lines * 10)
        self.assertGreaterEqual(s.lines, 22)


class BlockGames(unittest.IsolatedAsyncioTestCase):
    def game(self, n=2, **opts):
        r = Room("TEST", "tetris", get_factory("tetris"), opts)
        for i in range(n):
            r.add_player(f"P{i}")
        self.addCleanup(r.cleanup)
        r.game.start()
        return r.game

    async def test_strict_settings_daily(self):
        g = self.game(mode="dig", layers=10, queue="today", lines=True)
        self.assertEqual(g.options["lines"], 10)
        self.assertEqual(g.seed, g.today())
        self.assertEqual(g.goal, 10)
        s, b = g.stacks.values()
        self.assertEqual(s.grid, b.grid)
        self.assertEqual(s.to_dig, 10)
        g.start()
        self.assertEqual(s.checkpoint(), next(iter(g.stacks.values())).checkpoint())
        g.phase = "lobby"
        with self.assertRaises(GameError):
            g.set_options(g.room.host_id, {"level": "nonsense"})

    async def test_no_forged_progress_and_replay(self):
        g = self.game()
        a, b = g.stacks
        key = dict(type="block_keys", seq=1, round=g.round, ops=["P"])
        state = g.view(a)
        for packet in (
            {"type": "tetris_board", "score": 100000},
            {"type": "tetris_attack", "lines": 8},
            {"type": "tetris_dead"},
            {**key, "seq": True},
            {**key, "seq": 4},
            {**key, "round": "old"},
            {**key, "ops": ["H", {}]},
            {**key, "ops": ["P"] * 49},
            {**key, "ops": "P"},
        ):
            g.handle_raw(a, packet)
        self.assertEqual(state, g.view(a))
        g.handle_raw(a, key)
        g.handle_raw(a, key)
        self.assertEqual(g.stacks[a].pieces, 1)
        self.assertEqual(g.stacks[b].received, 0)

    async def test_target_and_knockout(self):
        g = self.game(3)
        a, b, c = g.stacks
        with self.assertRaises(GameError):
            g.handle_action(a, "block_target", dict(round=g.round, target=a))
        g.handle_action(a, "block_target", dict(round=g.round, target=c))
        well(g.stacks[a], 4)
        g._step_player(a, key="P")
        self.assertEqual(g.stacks[c].received, 7)
        self.assertEqual(g.stacks[b].received, 0)
        g.stacks[c].grid[0][0] = 3
        g._step_player(c, key="P")
        self.assertTrue(g.stacks[c].dead)
        self.assertEqual(g.kos[a], 1)
        self.assertNotIn(a, g.targets)
        g.handle_raw(b, dict(type="block_keys", seq=1, round=g.round, ops=["P"] * 40))
        self.assertEqual(g.winner["ids"], [a])
        self.assertEqual(g.room.get_player(a).score, 10)
        g._finish([a], "last")
        self.assertEqual(g.room.get_player(a).score, 10)

    async def test_dig_and_sprint(self):
        for mode in ("dig", "sprint"):
            g = self.game(mode=mode)
            a, b = g.stacks
            s = g.stacks[a]
            well(s, 4)
            s.grid[-4:] = [[v * 8 for v in row] for row in s.grid[-4:]]
            if mode == "dig":
                s.to_dig = 4
            else:
                s.lines = 6
            g._step_player(a, key="P")
            self.assertEqual(g.stacks[b].received, 0)
            self.assertEqual(g.winner["reason"], "goal")
            self.assertEqual(g.winner["id"], a)

    async def test_pause_rejoin_and_solo_loss(self):
        g = self.game(1)
        a = g.room.host_id
        g.on_disconnect(a)
        g._advance(1)
        self.assertTrue(g.view(a)["paused"])
        self.assertEqual(g.elapsed, 0)
        g.handle_action(a, "block_pause", dict(round=g.round, pause=False))
        g._advance(0.05)
        self.assertGreater(g.elapsed, 0)
        g.handle_raw(a, dict(type="block_keys", seq=1, round=g.round, ops=["P"] * 20))
        self.assertEqual(g.winner["reason"], "out")
        self.assertIsNone(g.winner["id"])

    async def test_clock_and_tie(self):
        g = self.game()
        a, b = g.stacks
        with self.assertRaises(GameError):
            g.handle_action(a, "block_pause", dict(round=g.round, pause=True))
        for pid in (a, b):
            g._step_player(pid, key="L")
        g.elapsed = LIMIT
        g._advance(0.01)
        self.assertEqual(g.winner["reason"], "time")
        self.assertEqual(g.winner["ids"], [a, b])
