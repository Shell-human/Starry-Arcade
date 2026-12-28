"""Room-local votes only. No switch, interruption, or choice disclosure."""

import asyncio
import unittest

from core.ballot import TITLES, playable
from core.hub import RoomManager
from games import get_factory


class BallotCases(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.manager = RoomManager()
        self.r, self.h = self.manager.create_room("uno", get_factory("uno"), "舟")
        self.addCleanup(self.manager.stop_gc)
        self.addCleanup(self.r.cleanup)
        self.g = self.r.add_player("云")

    def act(self, who, action, **data):
        return self.manager.safe_handle_message(
            self.r, who, {"type": "action", "action": action, "data": data}
        )

    def vote(self, who, key, turn=None):
        return self.act(
            who,
            "vote_next",
            key=key,
            **{"from": self.r.tile_key, "round": self.r.ballot.round if turn is None else turn},
        )

    def poll(self, who):
        return self.r.build_state(who.id)["ballot"]

    async def test_no_switch_spam_or_identity(self):
        self.assertEqual(len(TITLES), 42)
        self.assertTrue(playable("gomoku", 2))
        self.assertTrue(playable("mahjong", 2))
        self.assertFalse(playable("avalon", 2))
        for invalid in [None, "tools", "uno", "board", "avalon", [], "陌生游戏", {}]:
            self.assertTrue(self.vote(self.g, invalid))
        before = list(self.r.chat)
        for p in (self.h, self.g):
            for _ in range(5):
                self.assertIsNone(self.vote(p, "mahjong"))
        self.assertEqual(self.poll(self.h)["tally"], {"mahjong": 2})
        self.assertIsNone(self.vote(self.g, "gomoku"))
        result = self.poll(self.h)
        self.assertEqual(
            result,
            {"round": self.r.ballot.round, "mine": "mahjong", "tally": {"mahjong": 1, "gomoku": 1}},
        )
        self.assertEqual(self.poll(self.g)["mine"], "gomoku")
        self.assertIsNone(self.vote(self.g, ""))
        self.assertIsNone(self.poll(self.g)["mine"])
        self.assertEqual(self.r.game_id, "uno")
        self.assertEqual(self.r.chat, before)
        self.assertTrue(self.act(self.g, "switch_game", game_id="mahjong"))

    async def test_reserved_seats_bots_offline_and_handoff(self):
        bot = self.r.add_ai()
        self.assertTrue(self.vote(bot, "mahjong"))
        self.assertIsNone(self.vote(self.g, "gomoku"))
        self.assertIsNone(self.vote(self.h, "mahjong"))
        self.g.connected = False
        self.assertEqual(self.poll(self.h)["tally"]["gomoku"], 1)
        p = self.r.add_player("海")
        self.assertEqual(self.poll(p)["tally"], {"mahjong": 1})
        self.assertIsNone(self.poll(self.g)["mine"])
        self.assertIsNone(self.vote(p, "tank"))
        self.r.remove_player(p.id)
        self.assertEqual(self.poll(self.g)["tally"], {"mahjong": 1})
        self.r.remove_player(self.h.id)
        self.assertNotIn("ballot", self.r.build_state(self.g.id))
        self.assertTrue(self.vote(self.g, "tank"))

    async def test_ballot_resets_on_start_and_switch_not_during_review(self):
        self.assertIsNone(
            self.act(self.h, "switch_game", game_id="board", options={"subgame": "gomoku"})
        )
        self.assertIsNone(self.vote(self.g, "chess"))
        stamp = self.r.ballot.round
        self.assertIsNone(self.act(self.h, "switch_subgame", subgame="othello"))
        self.assertTrue(self.vote(self.g, "chess", stamp))
        self.assertIsNone(self.vote(self.g, "chess"))
        self.assertIsNone(self.act(self.h, "start_game"))
        self.assertNotIn("ballot", self.r.build_state(self.h.id))
        self.assertTrue(self.vote(self.g, "uno"))
        self.assertIsNone(self.act(self.h, "resign"))
        self.assertEqual(self.poll(self.g)["tally"], {})
        self.assertIsNone(self.vote(self.g, "uno"))
        self.assertIsNone(self.act(self.h, "back_to_lobby"))
        self.assertEqual(self.poll(self.g)["tally"], {"uno": 1})
        self.assertIsNone(self.act(self.h, "switch_game", game_id="uno"))
        self.assertEqual(self.poll(self.g)["tally"], {})

    async def test_coalesced_private_event_and_cancellation(self):
        sent = []

        async def record(p, msg):
            sent.append((p.id, msg))

        self.h.connected = self.g.connected = True
        self.r.send_json = record
        for i in range(97):
            self.assertIsNone(self.vote(self.g, "mahjong" if i % 2 else "gomoku"))
        await asyncio.sleep(0.16)
        self.assertEqual(len(sent), 2)
        for pid, event in sent:
            self.assertEqual(event["type"], "ballot")
            self.assertEqual(event["ballot"]["mine"], "gomoku" if pid == self.g.id else None)
            self.assertEqual(event["ballot"]["tally"], {"gomoku": 1})
        self.assertIsNone(self.vote(self.h, "mahjong"))
        self.r.cleanup()
        await asyncio.sleep(0.12)
        self.assertEqual(len(sent), 2)
