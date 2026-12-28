"""A room can accept a player after the match without reinterpreting its results."""

import unittest

from core.hub import Room, RoomManager
from games.base import BaseGame


class HistoryTable(BaseGame):
    game_id = "board"
    subgame = "connect4"
    name = "四子棋"
    max_players = 4

    def start(self):
        self.phase = "playing"
        self.played = [p.id for p in self.room.players]
        self.winner = None

    def view(self, pid):
        if self.phase == "lobby":
            return {"phase": "lobby", "subgame": self.subgame}
        assert pid in self.played
        return {"phase": self.phase, "participated": True, "subgame": self.subgame}


class BetweenGames(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.room = r = Room("TEST", "board", HistoryTable)
        self.player = r.add_player("甲")
        r.add_player("乙")
        r.game.start()
        r.build_state(self.player.id)
        r.game.phase = "ended"
        r.game.winner = {"id": self.player.id}
        # First join before the ending broadcast. The book must seal first.
        self.next = r.add_player("丙")
        self.manager = RoomManager()

    async def asyncTearDown(self):
        self.room.cleanup()

    def message(self, p, action):
        return self.manager.safe_handle_message(self.room, p, dict(type="action", action=action))

    async def test_late_seat_neither_gets_receipt_nor_previous_table(self):
        r = self.room
        waiting = r.build_state(self.next.id)
        self.assertEqual(waiting["game"], dict(phase="ended", waiting_next=True, subgame="connect4"))
        self.assertIsNone(waiting["rounds"])
        self.assertEqual(waiting["players"][-1]["id"], self.next.id)
        old = r.build_state(self.player.id)
        self.assertTrue(old["game"]["participated"])
        self.assertEqual(old["rounds"]["n"], 1)
        self.assertEqual(old["rounds"]["badge"], "win")
        self.assertIn("下一局", self.message(self.next, "play"))
        self.assertIn("准备区", self.message(self.next, "leave_seat"))
        self.assertIsNone(self.message(self.player, "start_game"))
        self.assertTrue(r.build_state(self.next.id)["game"]["participated"])
        r.game.phase = "ended"
        r.game.winner = {"id": self.next.id}
        self.assertEqual(r.build_state(self.next.id)["rounds"]["badge"], "win")
        self.assertEqual(r.build_state(self.next.id)["rounds"]["n"], 1)
        self.assertEqual(r.build_state(self.player.id)["rounds"]["n"], 2)

    async def test_lobby_or_switch_ends_wait(self):
        r = self.room
        self.assertTrue(r.waiting_next(self.next.id))
        self.assertIsNone(self.message(self.player, "back_to_lobby"))
        self.assertFalse(r.waiting_next(self.next.id))
        self.assertEqual(r.build_state(self.next.id)["game"]["phase"], "lobby")
        self.assertIsNone(self.message(self.next, "leave_seat"))
        self.assertIsNone(r.get_player(self.next.id))
        self.assertIn("转交房主", self.message(self.player, "leave_seat"))

    async def test_host_switch_retains_new_players(self):
        self.room.switch_game("board", HistoryTable)
        self.assertFalse(self.room.waiting_next(self.next.id))
        self.assertIsNone(self.room.build_state(self.next.id)["rounds"])
        self.assertIsNone(self.message(self.player, "start_game"))
        self.assertTrue(self.room.build_state(self.next.id)["game"]["participated"])
