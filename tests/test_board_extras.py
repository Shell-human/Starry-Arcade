"""Practice levels must be legal, bounded and independent of private information."""
import unittest
from copy import deepcopy
from games import board_bots, boards, get_factory
from games.base import GameError
from core.hub import RoomManager


class CooperativeMines(unittest.TestCase):
    def setUp(self):
        r,h = RoomManager().create_room("minesweeper",get_factory("minesweeper"),"甲")
        self.g,self.p,self.q=r.game,h.id,r.add_player("乙").id
        self.addCleanup(r.cleanup)
        self.g.start()

    def test_two_flags_and_stale_moves(self):
        g=self.g
        packet={"match_id":g.match_id,"r":4,"c":6,"cell":-1}
        for pid in [self.p,self.q]:
            g.handle_action(pid,"flag",packet)
        self.assertEqual(g.view(self.q)["flag_owners"],{"4,6":self.p})
        self.assertEqual(g.state[4][6],-2)
        g.handle_action(self.q,"flag",{**packet,"cell":-2})
        self.assertFalse(g.flags_by)
        g.start()
        with self.assertRaises(GameError):
            g.handle_action(self.p,"reveal",packet)
        self.assertFalse(g.generated)

    def test_changed_neighbors_cancel_chord(self):
        g=self.g
        g.mines={(0,1)}
        g.generated=True
        g.state[0][0]=1
        packet={"r":0,"c":0,"cell":1,"around":[1,-1,-2,-1]}
        g.handle_action(self.p,"flag",{"r":0,"c":1})
        g.handle_action(self.q,"chord",packet)
        self.assertEqual(g.state[1][1],-1)
        g.handle_action(self.q,"chord",{**packet,"around":[1,-2,-1,-1]})
        self.assertEqual(g.state[1][1],1)

    def test_bad_settings_and_coordinate(self):
        for r in [None,"",True,1.2,[],{}]:
            with self.assertRaises(GameError):
                self.g.handle_action(self.p,"flag",{"r":r,"c":0})
        self.g.phase="lobby"
        for options in ({"diff":[]},{"mode":1},{"diff":"strange"},{"test":1}):
            with self.assertRaises(GameError):
                self.g.set_options(self.p,options)


class BoardExtraTests(unittest.TestCase):
    def board(self, key, **options):
        r,h=RoomManager().create_room("board",get_factory("board"),"红",{"subgame":key,**options})
        r.add_player("蓝")
        self.addCleanup(r.cleanup)
        return r,h,r.game

    def test_levels_and_setup(self):
        r,h,g=self.board("gomoku")
        self.assertFalse(g.options["ask_undo"])
        self.assertEqual(g.options["level"],"normal")
        with self.assertRaises(GameError):
            g.set_options(r.players[-1].id,{"level":"hard"})
        with self.assertRaises(GameError):
            g.set_options(h.id,{"level":"none"})
        g.set_options(h.id,{"level":"hard","ask_undo":True})
        self.assertEqual(g.options["level"],"hard")
        g.start()
        with self.assertRaises(GameError):
            g.set_options(h.id,{"level":"easy"})
        g.handle_action(g.order[0],"move",{"r":0,"c":5})
        self.assertEqual(g.view(h.id)["marks"],[5])

    def test_two_person_takeback(self):
        _,_,g=self.board("connect4",ask_undo=True)
        g.start()
        first,second=g.order
        g.handle_action(first,"move",{"c":3})
        g.handle_action(first,"undo",{})
        pending=g.view(second)["undo_pending"]
        self.assertEqual(pending["from"],first)
        self.assertEqual(len(g.history),1)
        with self.assertRaises(GameError):
            g.handle_action(first,"undo_reply",{"id":pending["id"],"accept":True})
        g.handle_action(second,"undo_reply",{"id":pending["id"],"accept":False})
        self.assertEqual(len(g.history),1)
        self.assertIsNone(g.undo_pending)
        g.handle_action(first,"undo",{})
        g.handle_action(second,"undo_reply",{"id":g.undo_pending["id"],"accept":True})
        self.assertEqual(g.turn,0)
        self.assertFalse(g.history)
        self.assertIsNone(g.undo_pending)
        g.handle_action(first,"move",{"c":3})
        g.handle_action(first,"undo",{})
        pending=g.undo_pending
        g.handle_action(second,"move",{"c":4})
        self.assertIsNone(g.undo_pending)
        with self.assertRaises(GameError):
            g.handle_action(second,"undo_reply",{"id":pending["id"],"accept":True})
        self.assertEqual(len(g.history),2)

    def test_delayed_move_does_not_cross_games(self):
        _,_,g=self.board("gomoku")
        g.start()
        play={"match_id":g.match_id,"ply":0,"r":7,"c":7}
        g.start()
        with self.assertRaises(GameError):
            g.handle_action(g.order[0],"move",play)
        self.assertFalse(g.moves)
        play["match_id"]=g.match_id
        g.handle_action(g.order[0],"move",play)
        with self.assertRaises(GameError):
            g.handle_action(g.order[1],"move",{**play,"r":6})
        self.assertEqual(len(g.moves),1)

    def test_line_tactics(self):
        empty=[[-1]*15 for _ in range(15)]
        self.assertEqual(board_bots.gomoku(empty,0),(7,7))
        for token in (0,1):
            a=deepcopy(empty)
            for p in (0,1,3,4):
                a[p][p]=token
            self.assertEqual(board_bots.gomoku(a,0),(2,2))
            b=[[-1]*7 for _ in range(6)]
            b[5][:3]=[token]*3
            before=deepcopy(b)
            self.assertEqual(board_bots.connect_four(b,0),3)
            self.assertEqual(before,b)

    def test_reused_ply_after_takeback(self):
        _, _, g = self.board("connect4")
        g.start()
        p, q = g.order
        g.handle_action(p, "move", {"c": 3})
        old = {"c": 4, "ply": 1, "branch": g.view(q)["branch"], "match_id": g.match_id}
        g.handle_action(p, "undo", {})
        g.handle_action(p, "move", {"c": 2})
        with self.assertRaises(GameError):
            g.handle_action(q, "move", old)
        self.assertEqual(len(g.moves), 1)
        g.handle_action(q, "move", {**old, "branch": g.view(q)["branch"]})
        self.assertEqual(g.board[-1][4], 1)

    def test_private_fleet_revision(self):
        _, _, g = self.board("battleship")
        g.start()
        p, q = g.order
        moves = {"ships": g.view(p)["my_ships"], "layout": g.view(p)["layout"]}
        g.handle_action(p, "randomize", {"layout": moves["layout"]})
        self.assertEqual(g.view(q)["layout"], 0)
        self.assertEqual(g.view(p)["layout"], 1)
        for action in ("place_ships", "ready"):
            with self.assertRaises(GameError):
                g.handle_action(p, action, moves)
        self.assertNotIn(p, g.bs_ready)
        g.handle_action(p, "ready", {"layout": 1})
        g.handle_action(q, "ready", {"layout": 0})
        self.assertEqual(g.phase, "playing")
        self.assertNotIn("layout", g.view(p))

    def test_reject_invalid_cells(self):
        for key in ("gomoku", "connect4", "othello", "xiangqi", "battleship"):
            _, _, g = self.board(key)
            g.start()
            fire = key == "battleship"
            if fire:
                for p in g.order:
                    g.handle_action(p, "ready", {})
            for c in (None, False, 0.5, {}, [], "1"):
                data = {"r": 0, "c": c, "r1": 9, "c1": c, "r2": 7, "c2": 2}
                with self.assertRaises(GameError):
                    g.handle_action(g.order[0], "fire" if fire else "move", data)
            self.assertEqual(g.moves, [])

    def test_preview_matches_chinese_notation(self):
        _, _, g = self.board("xiangqi")
        g.start()
        for coords in ([9, 7, 7, 6], [0, 1, 2, 2], [7, 7, 0, 7]):
            cur = g._cur_pid()
            other = g.order[1 - g.turn]
            view = g.view(cur)
            label = view["legal_labels"][view["legal_moves"].index(coords)]
            self.assertEqual(g.view(other)["legal_labels"], [])
            g.handle_action(cur, "move", dict(zip(("r1", "c1", "r2", "c2"), coords)))
            self.assertEqual(g.moves[-1]["notation"], label)

    def test_legal_boards(self):
        _,_,g=self.board("othello")
        g.start()
        start=deepcopy(g.board)
        self.assertIn(board_bots.othello(start,0),boards.ot_valid_moves(g.board,0))
        self.assertEqual(start,g.board)
        shots={"4,3":"hit","4,4":"hit","4,2":"miss"}
        self.assertEqual(board_bots.sonar(shots,boards.SHIP_SIZES),(4,5))
        for level in ("easy","normal","hard"):
            copy=deepcopy(boards.XQ_START)
            self.assertIn(boards.xq_ai(copy,0,None,level),boards.xq_legal_moves(boards.XQ_START,0))
            self.assertEqual(copy,boards.XQ_START)
