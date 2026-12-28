"""Public replay, chips and disclosure rules on a live ClassicPartyGame."""

from __future__ import annotations

import asyncio
import json
import unittest
from unittest.mock import AsyncMock, patch

from core.hub import RoomManager
from games import get_factory
from games.base import GameError
from games.poker_review import KEEP


class Review(unittest.IsolatedAsyncioTestCase):
    def table(self, n=2):
        self.r, self.host = RoomManager().create_room("poker", get_factory("poker"), "小麦")
        self.addCleanup(self.r.cleanup)
        for i in range(1, n):
            self.r.add_player(f"看客{i}")
        self.g = self.r.game
        self.g.start()
        self.people = self.g.croom["players"]
        self.d = self.g.croom["data"]

    def act(self, a, **args):
        self.g.handle_action(self.d["turn"], a, args)

    def history(self, pid=None):
        return self.g.view(pid or self.host.id)["classic"]["poker"]["reviews"]

    def latest(self):
        return self.g.review.fetch(self.host.id, self.d["hand_id"])

    def advance(self):
        self.g.handle_action(self.host.id, "next_hand", {})

    def test_folds_unmatched_and_invalid(self):
        self.table()
        self.assertFalse(self.latest())
        with self.assertRaises(GameError):
            self.act("raise", amount=14)
        self.act("raise", amount=110)
        self.assertFalse(self.history())
        self.act("fold")
        h = self.latest()
        self.assertEqual(len(h["moves"]), 2)
        self.assertEqual(h["moves"][0], [0, 0, "raise", 105, 110, 0])
        self.assertEqual(h["moves"][1], [0, 1, "fold", 0, 10, 0])
        self.assertEqual(h["board"], [])
        self.assertEqual(h["pots"], [{"amount": 20, "label": "其他人弃牌", "winners": [0]}])
        self.assertEqual([p["paid"] for p in h["players"]], [10, 10])
        self.assertEqual([p["returned"] for p in h["players"]], [100, 0])
        self.assertEqual([p["net"] for p in h["players"]], [10, -10])

    def test_public_only_even_after_showdown(self):
        self.table(9)
        for i in range(36):
            self.act("call" if i < 8 else "check")
        h = self.latest()
        self.assertEqual(len(h["board"]), 5)
        self.assertEqual([x[0] for x in h["moves"]], [i // 9 for i in range(36)])
        self.assertEqual(sum(x[3] for x in h["moves"]), 75)
        self.assertEqual(sum(x["amount"] for x in h["pots"]), 90)
        self.assertEqual(sum(x["net"] for x in h["players"]), 0)
        self.assertEqual(sum(x["paid"] for x in h["players"]), 90)
        self.assertEqual(set(h), {"number", "players", "dealer", "board", "moves", "pots", "me"})
        raw = json.dumps(h)
        for word in ("hole", "deck", "private", "winner_ids", "reveals", "best", "chat"):
            self.assertNotIn(word, raw)
        for i, p in enumerate(self.people):
            self.assertNotIn(p["id"], raw)
            self.assertEqual(self.g.review.fetch(p["id"], self.d["hand_id"])["me"], i)

    def test_partial_call_three_pots(self):
        self.table(4)
        for p, stack in zip(self.people, (70, 100, 500, 300)):
            p["buyin"] = stack
            p["chips"] = stack - p["total_bet"]
        self.act("allin")  # seat four acts first
        self.act("call")
        self.act("allin")
        self.act("call")
        h = self.latest()
        self.assertEqual(
            h["moves"],
            [
                [0, 3, "raise", 300, 300, 1],
                [0, 0, "call", 70, 70, 1],
                [0, 1, "call", 95, 100, 1],
                [0, 2, "call", 290, 300, 0],
            ],
        )
        self.assertEqual([p["amount"] for p in h["pots"]], [280, 90, 400])
        self.assertEqual(sum(p["net"] for p in h["players"]), 0)
        self.assertEqual(len(h["board"]), 5)

    def test_rebuy_during_hand_does_not_rewrite_bet(self):
        self.table(3)
        self.act("raise", amount=40)
        self.act("fold")
        self.g.handle_action(self.people[1]["id"], "rebuy", dict(amount=900))
        self.act("call")
        self.act("raise", amount=27)
        self.act("fold")
        h = self.latest()
        self.assertEqual(h["moves"][-2], [1, 2, "bet", 27, 27, 0])
        self.assertEqual([p["net"] for p in h["players"]], [-40, -5, 45])
        self.assertEqual([p["returned"] for p in h["players"]], [0, 0, 27])
        self.assertEqual(len(h["board"]), 3)

    def test_late_join_own_eligibility_and_new_deal(self):
        self.table()
        guest = self.r.add_player("新同伴")
        original = self.d["hand_id"]
        self.act("fold")
        self.assertEqual(self.history(guest.id), [])
        self.assertIsNone(self.g.review.fetch(guest.id, original))
        self.assertIsNone(self.g.review.fetch("unknown", original))
        before = json.dumps(self.latest())
        self.advance()
        self.assertIsNone(self.latest())
        self.assertEqual(json.dumps(self.g.review.fetch(self.host.id, original)), before)
        self.act("fold")
        self.act("fold")
        self.assertEqual(len(self.history()), 2)
        self.assertEqual(self.history(guest.id), [[self.d["hand_id"], 2]])

    def test_immediate_runout_retains_both_posted_blinds(self):
        self.table()
        self.act("fold")
        for p, stack in zip(self.people, [3, 11]):
            p["buyin"] = p["chips"] = stack
        self.advance()
        h = self.latest()
        self.assertEqual(h["moves"], [])
        self.assertEqual(h["dealer"], 1)
        self.assertEqual([x["posted"] for x in h["players"]], [3, 5])
        self.assertEqual([x["returned"] for x in h["players"]], [0, 2])
        self.assertEqual(sum(x["amount"] for x in h["pots"]), 6)
        self.assertEqual(len(h["board"]), 5)

    def test_retention_and_lobby_reset(self):
        self.table()
        first = self.d["hand_id"]
        for i in range(KEEP + 2):
            if i:
                self.advance()
            self.act("fold")
        self.assertEqual([x[1] for x in self.history()], list(range(KEEP + 2, 2, -1)))
        self.assertIsNone(self.g.review.fetch(self.host.id, first))
        self.g.handle_action(self.host.id, "back_lobby", {})
        self.assertFalse(self.history())

    def test_cap_does_not_break_payout(self):
        self.table()
        with patch("games.poker_review.MAX_MOVES", 1):
            self.act("raise", amount=50)
            self.act("fold")
        self.assertFalse(self.latest())
        self.assertTrue(self.d["result"])
        self.advance()
        self.act("fold")
        self.assertIsNotNone(self.latest())

    async def test_sends_to_one_seat_only(self):
        self.table()
        self.act("fold")
        tag = self.d["hand_id"]
        with patch.object(self.r, "send_event", AsyncMock()) as send:
            self.assertFalse(self.g.handle_raw(self.host.id, {"type": "chat"}))
            self.assertTrue(self.g.handle_raw(self.host.id, {"type": "poker_review", "tag": []}))
            self.assertTrue(self.g.handle_raw(self.host.id, {"type": "poker_review", "tag": tag}))
            await asyncio.sleep(0)
            await asyncio.sleep(0)
            send.assert_awaited_once_with(
                self.host.id, {"type": "poker_review", "tag": tag, "hand": self.latest()}
            )
            self.assertFalse(self.g.tasks)
