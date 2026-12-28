"""Ice arena resolution and rematch boundaries."""

import unittest
from unittest.mock import patch

from core.hub import Room
from games import get_factory
from games.base import GameError
from games.ice_room import CHARGE, build, match_group, pos, reach


class Ice(unittest.IsolatedAsyncioTestCase):
    def board(self, n=1, **opts):
        r = Room("TEST", "icepop", get_factory("icepop"), opts)
        self.addCleanup(r.cleanup)
        for i in range(n):
            r.add_player(str(i))
        self.g = g = r.game
        g.start()
        self.pid = g.seats[0]
        return g.boards[0]

    def fire(self, **extras):
        self.g.handle_action(self.pid, "bubble", dict(angle=0, **extras))

    def played_boards(self, n, **opts):
        # Equal first shots with no incidental clear, rescue or garbage.
        with patch("games.ice_room.random.randint", return_value=1450):
            self.board(n, **opts)
        for i in range(n):
            self.g.shoot(i, 0)
        self.assertTrue(all(b["shots"] == 1 and not b["freed"] for b in self.g.boards))
        return self.g

    async def test_shapes(self):
        for rows in (3, 5, 7):
            for shape in ("arch", "full", "peaks"):
                a = build(rows, 5, shape, 71, True)
                grid = a["grid"]
                self.assertEqual(reach(grid, 0, [p for p in grid if not p[0]]), set(grid))
                self.assertEqual(len(a["stars"]), 3)
                self.assertLessEqual(a["stars"], set(grid))
                if shape != "full":
                    self.assertLess(len(grid), 8 * rows - rows // 2)

    async def test_all_lanes_start_equal(self):
        a = self.board(20, formation="random", mode="rescue")
        for b in self.g.boards[1:]:
            self.assertEqual((b["grid"], b["stars"], b["ball"]), (a["grid"], a["stars"], a["ball"]))
            self.assertIsNot(a["grid"], b["grid"])
            self.assertIsNot(a["rng"], b["rng"])
        self.fire()
        view = self.g.view(self.g.seats[-1])
        self.assertEqual(view["me"]["shots"], 0)
        self.assertEqual(view["peers"][0]["shots"], 1)
        self.assertNotIn("grid", view["peers"][0])
        self.assertNotIn("rng", view["me"])

    async def test_fall_saves_star(self):
        a = self.board(mode="rescue")
        # Three top cells anchor a pair hanging off the right side of the chain.
        a.update(
            grid={(0, 2): 1, (0, 3): 1, (0, 4): 1, (1, 4): 2, (2, 5): 2},
            ball=1,
            stars={(0, 2), (0, 3), (2, 5)},
        )
        self.fire()
        self.assertEqual(a["falls"], 2)
        self.assertEqual(a["freed"], 3)
        self.assertEqual(a["score"], 4 * 10 + 2 * 25 + 3 * 80)
        self.assertEqual(a["energy"], 6)
        self.assertEqual(self.g.winner["id"], self.pid)
        self.assertEqual(self.g.message, "三颗星星全部获救")

    async def test_crystal_chooses_largest_color_and_does_not_recharge(self):
        a = self.board()
        a.update(grid={(0, 2): 1, (0, 3): 1, (0, 4): 3, (0, 5): 2}, ball=4)
        self.assertEqual(match_group(a["grid"], 0, (1, 3), 4, True)[0], 1)
        with self.assertRaises(GameError):
            self.fire(crystal=True)
        self.assertEqual(a["shots"], 0)
        a["energy"] = CHARGE
        self.fire(crystal=True)
        self.assertEqual(a["fx"]["color"], 1)
        self.assertEqual(a["fx"]["total"], 3)
        self.assertEqual(a["energy"], 0)
        self.assertEqual(a["used"], 1)

    async def test_pressure_cap_and_block(self):
        a = self.board(2)
        b = self.g.boards[1]
        a["charge"] = 5
        self.assertEqual(self.g._pressure(0, 4), (4, 0))
        self.assertEqual(self.g._pressure(0, 84), (1, 12))
        self.assertEqual(b["charge"], 12)
        self.assertEqual(a["blocked"], 5)
        self.assertEqual(a["sent"], 12)
        self.assertEqual(self.g._pressure(0, 5), (0, 0))
        self.assertEqual(self.g._pressure(1, 14), (12, 2))
        self.assertEqual(a["charge"], 2)

    async def test_shift_preserves_positions_and_stars(self):
        a = self.board(mode="rescue")
        for _ in range(2):
            old = a["offset"]
            positions = {pos(r, c, old)[0] for r, c in a["stars"]}
            prev = a["grid"]
            a["charge"] = 8
            self.g._push(a)
            self.assertEqual(a["charge"], 2)
            self.assertEqual({pos(r, c, 1 - old)[0] for r, c in a["stars"]}, positions)
            for (r, c), v in prev.items():
                self.assertEqual(a["grid"][r + 1, c], v)
            self.assertEqual(len(a["grid"]) - len(prev), 7 + old)

    async def test_five_misses_only_one_row(self):
        a = self.board()
        a["grid"] = {(0, 0): 1, (0, 5): 2}
        a["ball"] = 4
        a["miss"] = 4
        self.fire()
        self.assertTrue(a["fx"]["rises"])
        self.assertEqual(a["offset"], 1)
        self.assertEqual(a["miss"], 0)
        self.assertEqual(len(a["grid"]), 10)
        self.assertNotIn(5, [a["ball"], a["reserve"]])

    async def test_swap_replay_and_mismatched_ball(self):
        a = self.board()
        a.update(ball=1, reserve=2)
        packet = dict(rid=self.g.rid, shots=0, swaps=0)
        self.g.handle_action(self.pid, "swap", packet)
        self.g.handle_action(self.pid, "swap", packet)
        self.assertEqual((a["swaps"], a["ball"], a["reserve"]), (1, 2, 1))
        self.fire(**packet)
        self.fire(shots=False, swaps=1)
        self.fire(shots=0, swaps=True)
        self.assertEqual(a["shots"], 0)
        self.fire(shots=0, swaps=1)
        self.assertEqual((a["shots"], a["fx"]["color"]), (1, 2))

    async def test_stale_actions(self):
        a = self.board()
        g = self.g
        self.fire(shots=0, rid=g.rid)
        self.fire(shots=1)
        self.assertEqual(a["shots"], 1)
        a["ready"] = 0
        self.fire(shots=0)
        self.assertEqual(a["shots"], 1)
        old = g.rid
        g.start()
        self.fire(shots=0, rid=old)
        self.assertEqual(g.boards[0]["shots"], 0)
        for x in (float("inf"), float("nan"), 1.18, -1.18):
            with self.assertRaises(GameError):
                g.handle_action(self.pid, "bubble", dict(angle=x))

    async def test_pause_and_timeout(self):
        a = self.board()
        g = self.g
        until = g.until
        with patch("games.ice_room.now", return_value=until - 100):
            g.on_disconnect(self.pid)
        with patch("games.ice_room.now", return_value=until + 5000):
            self.fire()
            self.assertEqual(a["shots"], 0)
            g.handle_action(self.pid, "ice_pause", dict(paused=False))
            self.assertEqual(g.until, until + 5100)
        with patch("games.ice_room.now", return_value=until + 5100):
            self.fire()
            self.assertEqual(a["shots"], 0)
            self.assertEqual(g.phase, "ended")
            self.assertNotIn("id", g.winner)

    async def test_rescued_count_precedes_points(self):
        g = self.played_boards(3, mode="rescue")
        g.on_disconnect(self.pid)
        self.assertFalse(g.paused_at)
        g.boards[1]["score"] = 500
        g.boards[2]["freed"] = 1
        g._timeout()
        self.assertEqual(g.winner["id"], g.seats[2])
        self.assertEqual(g.room.players[2].score, 1)
        g._timeout()
        self.assertEqual(g.room.players[2].score, 1)

    async def test_tie_and_stale_settings(self):
        g = self.played_boards(3)
        with self.assertRaises(GameError):
            g.set_options(self.pid, dict(rows=3))
        self.assertEqual(g.options["rows"], 5)
        g._timeout()
        self.assertEqual(g.winner["ids"], g.seats)
        self.assertTrue(all(not p.score for p in g.room.players))

    async def test_invalid_option_types(self):
        r = Room("TEST", "icepop", get_factory("icepop"), dict(rows=3.0, colors=[]))
        self.addCleanup(r.cleanup)
        p = r.add_player("A")
        self.assertEqual((r.game.options["rows"], r.game.options["colors"]), (5, 4))
        for d in (dict(duration=90.0), dict(colors=3.0), dict(mode="bad"), dict(formation=True)):
            with self.assertRaises(GameError):
                r.game.set_options(p.id, d)
