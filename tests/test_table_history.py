"""A game's closing seats must survive later changes to the people in the room."""

import copy
import json
import unittest

from core.hub import RoomManager
from games import get_factory


class TableHistory(unittest.IsolatedAsyncioTestCase):
    def open(self, key, **options):
        self.manager = RoomManager()
        room, p = self.manager.create_room(key, get_factory(key), "朋友甲", options=options)
        self.addCleanup(room.cleanup)
        q = room.add_player("朋友乙")
        g = room.game
        g.start()
        return room, g, p, q

    def action(self, room, player, action, **kw):
        return self.manager.safe_handle_message(
            room,
            player,
            {
                "type": "action",
                "action": action,
                "data": kw,
            },
        )

    def swap(self, room, old, guest, *, name="新朋友"):
        self.assertEqual(room.game.phase, "ended")
        before = copy.deepcopy(room.build_state(old.id)["game"])
        f = room.game._result_seats[guest.id]
        self.assertEqual(set(f._fields), {"id", "name", "is_ai", "color", "score"})
        self.assertEqual(f.score, guest.score)
        self.assertNotIn(guest.token, json.dumps(before))
        self.assertIsNone(self.action(room, old, "remove_player", pid=guest.id))
        newcomer = room.add_player(name)
        for _ in range(2):
            state = room.build_state(old.id)
            self.assertEqual(state["game"]["players"], before["players"])
            self.assertEqual(state["game"]["winner"], before["winner"])
            self.assertEqual([x["id"] for x in state["players"]], [old.id, newcomer.id])
            waiting = room.build_state(newcomer.id)["game"]
            self.assertTrue(waiting["waiting_next"])
            self.assertNotIn("players", waiting)
            self.assertNotIn("history", waiting)
            self.assertNotIn("replay", waiting)
        self.assertIsNone(self.action(room, old, "start_game"))
        self.assertFalse(room.waiting_next(newcomer.id))
        self.assertFalse(room.game._result_seats)
        current = room.build_state(newcomer.id)["game"]
        self.assertEqual({row["id"] for row in current["players"]}, {newcomer.id, old.id})
        return newcomer

    async def test_uno_winner_and_totals_survive_only_on_finished_table(self):
        room, g, p, q = self.open("uno", goal=250)
        g.turn_idx = g.turn_order.index(q.id)
        g.hands[q.id] = [{"c": g.cur_color, "v": "2", "id": "last"}]
        g.hands[p.id] = [{"c": g.cur_color, "v": "4", "id": "other"}]
        g.handle_action(q.id, "play", {"card_id": "last"})
        self.assertEqual(g.winner["id"], q.id)
        self.assertEqual(g.totals[q.id], 4)
        n = self.swap(room, p, q, name=q.name)
        self.assertEqual(g.totals, {p.id: 0, n.id: 0})

    async def test_bet_sheet_and_private_history(self):
        room, g, p, q = self.open("blackjack")
        g.shoe = [{"r": "6", "s": "♥"} for _ in range(48)]
        for pl in (p, q):
            g.handle_action(pl.id, "bet", {"amount": 35})
        for pl in (p, q):
            g.handle_action(pl.id, "stand", {})
        self.assertEqual(g.history[q.id][0]["delta"], -35)
        # A third player can enter without first vacating a seat.
        who = copy.deepcopy(g.view(p.id)["players"])
        observer = room.add_player("后来者")
        self.assertEqual(g.view(p.id)["players"], who)
        room.remove_player(observer.id)
        n = self.swap(room, p, q)
        self.assertNotIn(q.id, g.history)
        self.assertNotIn(q.id, g.chips)
        self.assertEqual(g.view(n.id)["history"], [])
        self.assertEqual(g.view(p.id)["history"][0]["delta"], -35)

    async def test_old_board_labels_and_replay_type(self):
        for key in ("gomoku", "othello", "xiangqi", "connect4", "battleship"):
            with self.subTest(tile=key):
                room, g, p, q = self.open("board", subgame=key)
                if key == "battleship":
                    g._finish_draw("平局")
                else:
                    g.handle_action(p.id, "resign", {})
                    self.assertEqual(g.winner["id"], q.id)
                # A delayed option edit must not reinterpret the replay as another game.
                changed = "othello" if key == "gomoku" else "gomoku"
                self.assertIsNotNone(self.action(room, p, "set_options", subgame=changed))
                self.assertEqual(room.tile_key, key)
                self.swap(room, p, q)
