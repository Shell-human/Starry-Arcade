"""Dial locking, uneven teams, hidden targets and intercept expiry."""
import asyncio
from unittest import IsolatedAsyncioTestCase
from core.hub import Room
from games import get_factory
from games.base import GameError


class WaveTests(IsolatedAsyncioTestCase):
    def play(self, n=5, **opts):
        r = Room("TEST", "wavelength", get_factory("wavelength"),
                 {"mode": "versus", "intercept": True, "target_score": 6, **opts})
        self.addCleanup(r.cleanup)
        for i in range(n):
            r.add_player("南风" + str(i))
        g = r.game
        g.start()
        return g

    def guess(self, g, distance):
        author = g._psychic_id()
        side = g.teams[author]
        friend = next(k for k, team in g.teams.items() if k != author and team == side)
        rival = next(k for k, team in g.teams.items() if team != side)
        g.target = 32
        g.handle_action(author, "give_clue", {"clue": "三分糖"})
        g.handle_action(friend, "move_dial", {"value": 32 + distance})
        with self.assertRaises(GameError):
            g.handle_action(friend, "lock_guess", {"expected": 30})
        g.handle_action(friend, "lock_guess", {"expected": 32 + distance})
        for player in (friend, rival):
            v = g.view(player)
            self.assertIsNone(v["target"])
            self.assertEqual(v["can_intercept"], player == rival)
            self.assertTrue(all(r["round"] < g.round_num for r in v["history"]))
        with self.assertRaises(GameError):
            g.handle_action(friend, "intercept", {"side": "left"})
        return rival

    async def test_rotation(self):
        for n in range(4, 13):
            g = self.play(n)
            cycle = g.order + [g.order[0]]
            self.assertEqual(set(g.order), set(g.teams))
            self.assertTrue(all(g.teams[a] != g.teams[b] for a,b in zip(cycle,cycle[1:])))
            for team in ("red", "blue"):
                self.assertEqual(len({g.order.count(p) for p,t in g.teams.items() if t == team}), 1)
        with self.assertRaises(GameError):
            self.play(3)

    async def test_tie_and_bullseye(self):
        g = self.play()
        rival = self.guess(g, 6)
        side = g.teams[rival]
        g.scores[side] = 5
        g.scores[g.teams[g._psychic_id()]] = 3
        g.handle_action(rival, "intercept", {"side": "left"})
        self.assertEqual([g.scores[s] for s in ("red","blue")], [6,6])
        g.handle_action(g.room.host_id, "next_round", {})
        self.assertEqual(g.phase, "clue")
        rival = self.guess(g, 5)
        with self.assertRaises(GameError):
            g.handle_action(rival, "intercept", {"round": 1, "side": "left"})
        g.handle_action(rival, "intercept", {"side": "left"})
        self.assertEqual(g.history[-1]["bonus"], 0)
        g.handle_action(g.room.host_id, "next_round", {})
        self.assertEqual(g.winner["team"], side)
        self.assertEqual(g.scores[side],10)

    async def test_expiry_and_late_reply_only_score_once(self):
        g = self.play()
        self.guess(g, -9)
        g.counter_deadline = 1
        task = g.counter_task
        await asyncio.wait_for(task, 1)
        self.assertEqual(g.phase, "reveal")
        self.assertEqual(g.last_points, 3)
        self.assertIsNone(g.history[0]["counter"])
        g.handle_action(g.room.host_id, "next_round", {})
        rival = self.guess(g, -9)
        g.counter_deadline = 1
        g.handle_action(rival, "intercept", {"side": "right"})
        await g._expire(g.match_id, 1)
        self.assertEqual(len(g.history), 2)
        self.assertEqual(g.scores, {"red": 3, "blue": 3, "coop": 0})
