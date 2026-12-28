"""Regression tests for card tables, board games and collaborative mining."""
import unittest
from unittest.mock import patch

from core.hub import RoomManager
from games import get_factory
from games.base import GameError
from desk_patterns import hints, check_patterns


def room(game, players=2, **opts):
    r, _ = RoomManager().create_room(game, get_factory(game), "甲", options=opts)
    for i in range(1, players):
        r.add_player(f"玩家{i}")
    return r


class CardTables(unittest.TestCase):
    def test_atomic_bets_for_joiners(self):
        r = room("blackjack")
        g = r.game
        g.start()
        p, q = r.players
        g.handle_action(p.id, "bet", {"amount": 950})
        with self.assertRaises(GameError):
            g.handle_action(p.id, "rebuy", {})
        mid = r.add_player("丙")
        g.handle_action(mid.id, "bet", {"amount": 50})
        self.assertEqual(g.phase, "betting")
        g.shoe = [{"r": "6", "s": "♥"} for _ in range(50)]
        g.handle_action(q.id, "bet", {"amount": 100})
        self.assertEqual(g.phase, "playing")
        self.assertEqual(g.view(p.id)["dealer"][1]["r"], "?")
        late = r.add_player("丁")
        self.assertFalse(g.view(late.id)["players"][-1]["status"])
        for player in (p, q, mid):
            g.handle_action(player.id, "stand", {})
        self.assertEqual(g.phase, "ended")
        self.assertEqual(g.chips[mid.id], 950)
        self.assertEqual(g.chips[late.id], 1000)
        g.start()
        self.assertIn(late.id, g.order)

    def test_hint_for_planes_and_fours(self):
        for hand, prev in (
            ([4,4,4,5,5,5,10], [3,3,3,4,4,4]),
            ([4,4,4,5,5,5,9,10,11], [3,3,3,4,4,4,7,8]),
            ([4,4,4,5,5,5,9,9,10,10,11], [3,3,3,4,4,4,7,7,8,8]),
            ([4,4,4,4,7,8,12], [3,3,3,3,5,6]),
            ([4,4,4,4,7,7,8,8,12], [3,3,3,3,5,5,6,6]),
        ):
            choices, previous = hints(hand, prev)
            target = previous["pattern"]
            self.assertTrue(any(p["kind"] == target["kind"] and p["main"] > target["main"]
                                for _,p in choices), (hand, prev, choices))

    def test_finishing_hand(self):
        ranks = list(range(3,10))
        choices,_ = hints(ranks)
        self.assertIn(tuple(ranks), [v for v,p in choices if p["kind"]=="straight"])

    def test_browser_landlord_patterns(self):
        check_patterns()

    def test_draw_only_new_card_and_unique_extra_deck(self):
        g = room("uno").game
        g.start()
        pid = g._cur_pid()
        g.deck = []
        g.discard = [{"id":"top","c":"R","v":"4"}]
        cards = [g._draw_one() for _ in range(109)]
        self.assertEqual(len({c["id"] for c in cards}), 109)
        g.deck = [{"id":"new", "c":"W", "v":"wild"}]
        g.handle_action(pid, "draw", {})
        self.assertEqual(g.view(pid)["playable_ids"], ["new"])
        g.handle_action(pid, "play", {"card_id":"new", "color":"Y"})
        self.assertEqual(g.cur_color, "Y")


class Boards(unittest.IsolatedAsyncioTestCase):
    async def test_rewind_bot_reply(self):
        for sub, moves in (
            ("gomoku", ({"r":7,"c":7},{"r":7,"c":8})),
            ("connect4", ({"c":1},{"c":3})),
            ("xiangqi", ({"r1":6,"c1":0,"r2":5,"c2":0},{"r1":3,"c1":0,"r2":4,"c2":0})),
        ):
            r = room("board", 1, subgame=sub)
            ai = r.add_ai()
            g = r.game
            with patch("games.boards.random.shuffle", lambda x: None):
                g.start()
            human = r.players[0].id
            g.handle_action(human, "move", moves[0])
            g.handle_action(ai.id, "move", moves[1])
            self.assertTrue(g.view(human)["can_undo"])
            g.handle_action(human, "undo", {})
            self.assertEqual(g.turn, 0)
            self.assertFalse(g.history)
            self.assertFalse(g.tasks)
            self.assertFalse(g.view(human)["can_undo"])
            self.assertIsNone(g.last_move)
            g.cleanup()

    async def test_othello_counts_and_highlights(self):
        g = room("board", subgame="othello").game
        g.start()
        view = g.view(g._cur_pid())
        self.assertEqual(len(view["flip_counts"]), 4)
        self.assertEqual(set(view["flip_counts"].values()), {1})
        while g.phase == "playing":
            pid = g._cur_pid()
            r, c = g.view(pid)["valid_moves"][0]
            g.handle_action(pid, "move", {"r":r,"c":c})
        self.assertGreater(sum(g.view(pid)["counts"]), 4)
        self.assertEqual(g.view(pid)["valid_moves"], [])

    async def test_ship_setup_privacy_and_validation(self):
        r = room("board", subgame="battleship")
        g = r.game
        g.start()
        p, q = r.players
        ships = [{"cells":[(y,x) for x in range(k)]} for y,k in enumerate((5,4,3,3,2))]
        original = g.bs_ships[p.id]
        for invalid in (None, {}, {"cells": None}, {"cells": [[1]]*5},
                        {"cells": [[0, n] for n in (0, 1, 2, 3, 4.2)]},
                        {"cells": [[0, n] for n in (0, True, 2, 3, 4)]}):
            with self.assertRaises(GameError):
                g.handle_action(p.id, "place_ships", {"ships": [invalid, *ships[1:]]})
            self.assertIs(g.bs_ships[p.id], original)
        with self.assertRaises(GameError):
            g.handle_action(p.id,"ready",{"match_id":"previous"})
        self.assertNotIn(p.id, g.bs_ready)
        ships[0]["cells"][-1] = (0,8)
        with self.assertRaises(GameError):
            g.handle_action(p.id,"place_ships",{"ships":ships})
        ships[0]["cells"][-1] = (0,4)
        g.handle_action(p.id,"place_ships",{"ships":ships})
        g.handle_action(p.id,"ready",{})
        with self.assertRaises(GameError):
            g.handle_action(p.id,"randomize",{})
        g.handle_action(q.id,"ready",{})
        self.assertNotIn("opp_ships",g.view(q.id))
        g.turn = g.order.index(q.id)
        g.handle_action(q.id,"fire",{"r":4,"c":0})
        self.assertEqual(g._cur_pid(),q.id)
        g.handle_action(q.id,"fire",{"r":4,"c":1})
        self.assertEqual(g.view(q.id)["opp_remaining"],4)
        self.assertEqual(g.view(q.id)["last_move"],[g.turn,4,1])


class Mines(unittest.TestCase):
    def test_two_modes(self):
        for mode, expected in (("race",[10,0]),("coop",[10,10])):
            r = room("minesweeper", mode=mode)
            g = r.game
            g.start()
            p, q = r.players
            g.handle_action(p.id,"flag",{"r":1,"c":1})
            g.handle_action(p.id,"reveal",{"r":1,"c":1})
            self.assertFalse(g.generated)
            g.handle_action(p.id,"reveal",{"r":3,"c":3})
            self.assertEqual(g.state[3][3],0)
            self.assertTrue(g.started_at)
            g.state = [[-1 if (y,x) in g.mines else g._adj(y,x) for x in range(g.w)] for y in range(g.h)]
            g._check_win()
            self.assertEqual([p.score,q.score],expected)
            self.assertEqual(g.phase,"ended")
            self.assertEqual(sum(row.count(-4) for row in g.view(p.id)["grid"]),g.mine_count)


if __name__ == "__main__":
    unittest.main()
