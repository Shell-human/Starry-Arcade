"""Chinese chess notation and house-rule adjudication, including undo."""
import unittest
from copy import deepcopy

from core.hub import Room
from games import get_factory
from games.boards import XQ_START, xq_notation, xq_legal_moves, xq_ai


class XiangqiUpdate(unittest.TestCase):
    def match(self):
        room = Room("TEST", "board", get_factory("board"), {"subgame": "xiangqi"})
        room.add_player("甲")
        room.add_player("乙")
        self.addCleanup(room.cleanup)
        room.game.start()
        return room.game

    def play(self, g, move):
        g.handle_action(g._cur_pid(), "move", dict(zip(("r1","c1","r2","c2"), move)))

    def test_notation_from_both_ends(self):
        b = deepcopy(XQ_START)
        for move, label in [((7,7,7,4),"炮二平五"), ((0,1,2,2),"马2进3"),
                            ((9,7,7,6),"马二进三"), ((3,4,4,4),"卒5进1")]:
            self.assertEqual(xq_notation(b, move), label)
        b[4][8]="R"
        self.assertEqual(xq_notation(b,(4,8,4,6)), "前车平三")
        self.assertEqual(xq_notation(b,(9,8,7,8)), "后车进二")

    def test_repetition_and_undo(self):
        g = self.match()
        loop=[(9,7,7,6),(0,1,2,2),(7,6,9,7),(2,2,0,1)]
        for m in loop: self.play(g,m)
        g.handle_action(g._cur_pid(),"undo",{})
        self.assertEqual(len(g.view(g.order[1])["notation"]),3)
        self.play(g,loop[-1])
        self.assertEqual(g.phase,"playing")
        for m in loop: self.play(g,m)
        self.assertEqual(g.phase,"ended")
        self.assertIsNone(g.winner["id"])
        self.assertEqual(g.moves[-1]["notation"],"马3退2")
        self.assertEqual(g.view(g.order[0])["replay"]["moves"][0]["notation"],"马二进三")

    def test_perpetual_check_loses(self):
        g = self.match()
        b = [["."]*9 for _ in range(10)]
        b[9][4],b[0][4],b[4][4],b[1][3]="K","k","P","R"
        g.board=b
        for m in [(1,3,1,4),(0,4,0,3),(1,4,1,3),(0,3,0,4)]*2:
            self.play(g,m)
        self.assertEqual(g.phase,"ended")
        self.assertEqual(g.winner["id"],g.order[1])
        self.assertIn("红方长将",g.last_msg)

    def test_no_capture_limit(self):
        g=self.match()
        g.moves=[dict(capture=".",notation="兵五进一",side=i%2) for i in range(119)]
        self.play(g,(9,7,7,6))
        self.assertEqual(g.phase,"ended")
        self.assertIn("120 手",g.last_msg)

    def test_ai_legal_and_nonmutating(self):
        b=deepcopy(XQ_START)
        self.assertIn(xq_ai(b,1),xq_legal_moves(b,1))
        self.assertEqual(b,XQ_START)
