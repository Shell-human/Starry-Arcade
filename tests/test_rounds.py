"""Seat-local history with no persistence or extra state in frame broadcasts."""

import json
import unittest
from types import SimpleNamespace as Bag
from unittest.mock import patch

from core.hub import RoomManager
from core.rounds import LIMIT, RoundBook, outcomes
from games import get_factory


def fake(key, *, count=2, winner=None, options=None, **kw):
    players = [Bag(id=i, name="not saved", score=0) for i in "abcd"[:count]]
    game = Bag(phase="ended", winner=winner or {}, options=options or {}, **kw)
    return Bag(game=game, tile_key=key, players=players, human_players=lambda: players)


class History(unittest.TestCase):
    def setUp(self):
        self.room, self.a = RoomManager().create_room(
            "board", get_factory("board"), "私人昵称", options={"subgame": "connect4"}
        )
        self.b = self.room.add_player("另一位")
        self.addCleanup(self.room.cleanup)

    def test_duration_reconnect_switch_release_and_cap(self):
        r = self.room
        book = r.book
        with patch("core.rounds.monotonic", return_value=20):
            r.game.start()
            self.assertIsNone(r.build_state(self.a.id)["rounds"])
        with patch("core.rounds.monotonic", return_value=73):
            r.game.handle_action(self.b.id, "resign", {})
            for i in range(3):
                own = r.build_state(self.a.id)["rounds"]
                lost = r.build_state(self.b.id)["rounds"]
                self.assertTrue(own["celebrate"])
                self.assertFalse(lost["celebrate"])
                self.assertEqual(own["n"], 1)
        first = book.page(self.a.id)
        self.assertEqual(first["rows"], [("connect4", "win", 53, 2)])
        for text in (self.a.id, self.b.id, self.a.name, self.b.name, "role", "chat", "token"):
            self.assertNotIn(text, json.dumps(first, ensure_ascii=False))

        r.switch_game("board", get_factory("board"), {"subgame": "gomoku"})
        self.assertEqual(
            r.build_state(self.a.id)["rounds"], {"n": 1, "badge": None, "celebrate": False}
        )
        for i in range(LIMIT + 2):
            r.game.start()
            book.observe(r)
            r.game.handle_action(self.a.id, "resign", {})
            book.observe(r)
        self.assertEqual(book.page(self.a.id)["n"], LIMIT + 3)
        self.assertEqual(len(book.page(self.a.id)["rows"]), LIMIT)
        self.assertTrue(all(row[0] == "gomoku" for row in book.page(self.a.id)["rows"]))
        r.remove_player(self.b.id)
        self.assertFalse(book.page(self.b.id)["rows"])
        self.assertEqual(book.page(self.a.id)["n"], LIMIT + 3)

    def test_aborted_round_does_not_count(self):
        self.room.game.start()
        self.room.book.observe(self.room)
        self.room.switch_game("uno", get_factory("uno"))
        self.assertEqual(self.room.book.page(self.a.id)["n"], 0)
        self.assertEqual(outcomes(fake("chess", winner={"name": "牌局中断"})), {})
        self.assertEqual(outcomes(fake("tetris", winner={"reason": "error"})), {})
        self.assertEqual(outcomes(fake("webtennis", result=None)), {})

    def test_classic_alignment_after_reveal(self):
        for key, victory, left, right in [
            ("avalon", "evil", "morgana", "merlin"),
            ("undercover", "spy", "blank", "civilian"),
            ("werewolf", "pack", "wolf", "witch"),
            ("werewolf", "village", "villager", "wolf"),
        ]:
            with self.subTest(key=key, victory=victory):
                classic = dict(
                    data={"winner_key": victory},
                    players=[{"id": "a", "role": left}, {"id": "b", "role": right}],
                )
                r = fake(key, croom=classic)
                b = RoundBook()
                b.observe(r)
                self.assertTrue(b.summary("a")["celebrate"])
                self.assertFalse(b.summary("b")["celebrate"])
                self.assertNotIn(json.dumps(left), json.dumps(b.page("a")))
                self.assertNotIn(json.dumps(right), json.dumps(b.page("b")))

    def test_teams_zero_or_blank_and_shared_points(self):
        solo = fake("bomberman", winner=dict(team="", ids=["a"]))
        self.assertEqual(outcomes(solo)["a"], "win")
        team = fake("artillery", winner=dict(team=0, ids=["a", "b"]), count=4)
        self.assertEqual(outcomes(team), {"a": "team", "b": "team", "c": "done", "d": "done"})
        radio = fake("encrypto", teams=[["a", "c"], ["b", "d"]], winning_team=0, count=4)
        self.assertEqual(outcomes(radio), {"a": "team", "b": "done", "c": "team", "d": "done"})
        for key in ("wavelength", "codenames"):
            r = fake(
                key, teams={"a": "red", "b": "blue"}, winner={"team": "red"}, options={"mode": "versus"}
            )
            self.assertEqual(outcomes(r), {"a": "team", "b": "done"})
        self.assertEqual(
            outcomes(fake("gems", winner={"ids": ["a", "c"]}, count=3)),
            {"a": "lead", "b": "done", "c": "lead"},
        )

    def test_poker_each_hand_once_no_spectator_or_blind_score(self):
        poker = dict(
            data={"hand_id": "one", "result": None},
            players=[
                {"id": "a", "in_hand": True, "chips": 105, "buyin": 100, "at_deal": 10},
                {"id": "b", "in_hand": True, "chips": 95, "buyin": 100, "at_deal": -10},
                {"id": "c", "in_hand": False},
            ],
        )
        r = fake("poker", croom=poker, count=3)
        r.game.phase = "playing"
        b = RoundBook()
        b.observe(r)
        self.assertIsNone(b.summary("a"))
        poker["data"]["result"] = {"pots": [{"winner_ids": ["a", "b"]}]}
        b.observe(r)
        b.observe(r)
        self.assertEqual(b.page("a")["n"], 1)
        self.assertFalse(b.summary("a")["celebrate"])
        self.assertTrue(b.summary("b")["celebrate"])
        self.assertIsNone(b.summary("c"))
        poker["data"]["hand_id"] = "two"
        b.observe(r)
        self.assertEqual(b.page("a")["n"], 2)
        self.assertEqual(b.page("a")["rows"][0][-1], 2)

    def test_match_specific_outcomes(self):
        self.assertEqual(
            outcomes(fake("webtennis", result={"duet": True, "cleared": True})),
            {"a": "joint", "b": "joint"},
        )
        self.assertEqual(outcomes(fake("minesweeper", winner={"timeout": True}))["a"], "limit")
        for key in ("icepop", "tetris", "minesweeper"):
            self.assertEqual(outcomes(fake(key, count=1, winner={"id": "a"}))["a"], "clear")
        self.assertEqual(
            outcomes(
                fake("pitparty", count=1, options={"trial": True}, results=[{"id": "a", "time": 14200}])
            )["a"],
            "clear",
        )
        cards = fake(
            "blackjack",
            order=["a", "b"],
            count=3,
            boxes={"a": [Bag(delta=20), Bag(delta=-20)], "b": [Bag(delta=15)]},
        )
        self.assertEqual(outcomes(cards), {"a": "tie", "b": "win"})
        for key in ("truth", "gartic", "draw_guess"):
            self.assertEqual(outcomes(fake(key, winner={"ids": []})), {"a": "done", "b": "done"})

    def test_score_order_not_inferred_from_text(self):
        classic = dict(
            data={"settings": {"order": "low"}},
            players=[{"id": "a", "score": 0}, {"id": "b", "score": 5}],
        )
        for key in ("heart", "score"):
            self.assertEqual(outcomes(fake(key, croom=classic)), {"a": "win", "b": "done"})
        classic["data"]["settings"]["order"] = "high"
        self.assertEqual(outcomes(fake("score", croom=classic)), {"a": "done", "b": "win"})
        classic["players"][0]["score"] = 5
        self.assertEqual(outcomes(fake("score", croom=classic)), {"a": "tie", "b": "tie"})

    def test_earned_badges_exclude_idle_and_delegated_seats(self):
        for key in ("artillery", "tank", "snake", "tetris"):
            self.assertEqual(outcomes(fake(key, winner={"ids": ["a"], "cancelled": True})), {})
        for key in ("encrypto", "bombparty", "fibfinder"):
            self.assertEqual(outcomes(fake(key, winner={"id": "a"}, no_contest=True)), {})
        for key in ("webtennis", "websoccer", "webracing"):
            self.assertEqual(outcomes(fake(key, result={"noContest": True, "winner": 0})), {})
        self.assertEqual(outcomes(fake("minesweeper", winner={"ids": ["b"]})),
                         {"a": "done", "b": "joint"})
        self.assertEqual(outcomes(fake("guandan", count=4,
                                      winner={"ids": ["b", "d"], "assisted": ["b"]})),
                         {"a": "done", "b": "assisted", "c": "done", "d": "team"})
        self.assertEqual(outcomes(fake("chess", winner={"ids": ["a"], "assisted": ["a"]})),
                         {"a": "assisted", "b": "done"})
        self.assertEqual(outcomes(fake("minesweeper", winner={"ids": ["b"], "assisted": ["a"]})),
                         {"a": "assisted", "b": "joint"})

    def test_wavelength_coop_badge_matches_partners_tier(self):
        for n in (4, 7, 10):
            for total, badge in ((1, "done"), (2*n-1, "done"), (2*n, "joint"), (3*n, "joint")):
                row = fake("wavelength", scores={"coop": total}, max_rounds=n, coop_goal=2*n)
                self.assertEqual(outcomes(row), {"a": badge, "b": badge})
