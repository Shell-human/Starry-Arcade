"""Personal room credit must reflect decisions, never just a pilot toggle."""
import asyncio
import unittest
from unittest.mock import patch

from core.hub import Room
from games import get_factory
from games.base import GameError


class DeskCredit(unittest.IsolatedAsyncioTestCase):
    async def table(self, key):
        room = Room("DEMO", key, get_factory(key))
        game = room.game
        for i in range(game.min_players):
            room.add_player(f"P{i}")
        self.addCleanup(room.cleanup)
        # Do not race a live bot. Start() still creates the actual decision queue.
        with patch.object(game, "spawn", side_effect=lambda work: work.close()):
            game.start()
        game._active = [0]
        game._keys[0] = "current"
        return game

    async def test_only_explicit_verified_adoption_counts(self):
        game = await self.table("doudizhu")
        game._views["0"] = {"advice": {"type": "play", "cards": [9, 8]}, "hand": [8, 9, 10]}

        def send(tiles, adopted=None):
            data = dict(key="current", cards=tiles, adopted=adopted)
            game.handle_action(game._seats[0], "play", data)
            seat, move, _ = game._queue.get_nowait()
            game._pending.discard(seat)
            game._record_decision(seat, move)

        send([9, 8])
        send([9, 8], False)
        send([8, 10], True)
        send([9, 8], "true")
        self.assertEqual(game._decisions[0], [4, 0])
        send([8, 9], True)
        self.assertEqual(game._decisions[0], [4, 1])
        with self.assertRaises(GameError):
            game.handle_action(game._seats[0], "play", dict(key="stale", cards=[8, 9], adopted=True))
        self.assertEqual(game._decisions[0], [4, 1])

    async def test_only_accepted_moves_reach_the_counter(self):
        game = await self.table("doudizhu")
        game._views["0"] = {"advice": {"type": "play", "cards": [9, 8]}}
        pid = game._seats[0]
        game.handle_action(pid, "play", dict(key="current", cards=[8, 9], adopted=True))
        # Duplicate input while the first move is pending does not change its origin.
        game.handle_action(pid, "play", dict(key="current", cards=[8, 9]))
        self.assertIn(0, game._hinted)
        self.assertEqual(game._decisions[0], [0, 0])
        self.assertEqual(game._queue.qsize(), 1)

    async def test_forced_moves_do_not_change_the_ratio(self):
        for key, projection, kind in [
            ("doudizhu", {"moves": []}, "pass"),
            ("guandan", {"hand": [1]}, "play"),
            ("mahjong", {"legal": {"mustHu": True}}, "hu"),
            ("mahjong", {"legal": {"discard": [0, 1]}, "hand": [
                dict(id=i, suit="wan", rank=1) for i in (0, 1)
            ]}, "discard"),
            ("magic", {"castThisTurn": 5}, "stop"),
            ("gems", {"nobleChoices": [3]}, "noble"),
            ("gems", {}, "pass"),
            ("island", {}, "roll"),
            ("island", {}, "end"),
        ]:
            with self.subTest(game=key, action=kind):
                game = await self.table(key)
                game._views["0"] = dict(projection, advice={"type": kind})
                game._record_decision(0, None)
                game._record_decision(0, {"type": kind})
                self.assertEqual(game._decisions[0], [0, 0])

    async def test_partner_retains_win_and_penalties_still_apply(self):
        game = await self.table("doudizhu")
        game._decisions = {0: [1, 3], 1: [2, 2], 2: [0, 3]}
        deltas = [2, 2, -4]
        game._state = {"phase": "roundOver", "result": {"deltas": deltas, "landlordWin": False}}
        game._settle()
        self.assertEqual(game.winner["ids"], game._seats[1:2])
        self.assertEqual(game.winner["assisted"], game._seats[::2])
        self.assertEqual([p.score for p in game.room.players], [0, 2, -4])
        self.assertEqual(deltas, [2, 2, -4])
        with patch.object(game, "spawn", side_effect=lambda work: work.close()):
            game.start()
        self.assertTrue(all(v == [0, 0] for v in game._decisions.values()))
        self.assertIsNone(game.winner)

    async def test_autoplay_does_not_turn_into_a_win_after_taking_over(self):
        game = await self.table("chess")
        pid = game._seats[0]
        game.handle_action(pid, "desk_auto", {"on": True})
        for _ in range(4):
            game._record_decision(0, None)
        game.handle_action(pid, "desk_auto", {"on": False})
        game._record_decision(0, {"type": "move"})
        game._state = {"result": {"winner": 0}}
        game._settle()
        self.assertEqual(game.winner["ids"], [])
        self.assertEqual(game.winner["assisted"], [pid])
        self.assertEqual(game.room.players[0].score, 0)
        self.assertEqual(game._state["result"]["winner"], 0)

    async def test_chess_defaults_to_random_side_and_varies_across_starts(self):
        room = Room("CHSS", "chess", get_factory("chess"))
        self.addCleanup(room.cleanup)
        room.add_player("P0")
        room.add_player("P1")
        self.assertEqual(room.game.options["side"], "random")
        seen = set()
        for _ in range(25):
            room.game.start()
            for _ in range(200):
                if room.game._state is not None:
                    break
                await asyncio.sleep(0.01)
            seen.add(tuple(room.game._state["colors"]))
            room.game.cleanup()
            room.game.phase = "ended"
            if len(seen) == 2:
                break
        self.assertEqual(seen, {("w", "b"), ("b", "w")})
