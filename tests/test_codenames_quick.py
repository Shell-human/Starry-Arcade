"""Short and standard boards use the same public-clue protocol."""
from unittest import TestCase
from core.hub import Room
from games import get_factory
from games.base import GameError


class Intel(TestCase):
    def match(self,n,quick=True,killers=2):
        r=Room("CASE","codenames",get_factory("codenames"),{"quick":quick,"double_agent":killers==2})
        self.addCleanup(r.cleanup)
        for i in range(n):
            r.add_player("同名"+str(i))
        g=r.game;g.start()
        return g

    def test_counts_and_private_mark(self):
        for n in (2,3,4,7,12):
            for quick in (False,True):
                for count in (1,2):
                    g=self.match(n,quick,count)
                    spy=g.spymasters[g.turn_team]
                    actors=[x for x in g.teams if x not in g.spymasters.values()]
                    roles=[c["role"] for c in g.view(spy)["cards"]]
                    self.assertEqual(roles.count("assassin"),count)
                    self.assertEqual(roles.count(g.turn_team),6 if quick else 9)
                    self.assertEqual(len(roles),16 if quick else 25)
                    a=actors[0]
                    g.handle_action(a,"mark",{"idx":0})
                    self.assertTrue(g.view(a)["cards"][0]["marked"])
                    for pid in g.teams:
                        c=g.view(pid)["cards"][0]
                        self.assertEqual(c["mark_ids"],[a] if g.teams[a]==g.teams[pid] else [])
                        if pid in actors:
                            self.assertEqual(c["role"],"hidden")
                    with self.assertRaises(GameError):
                        g.handle_action(spy,"mark",{"idx":0})
                    self.assertEqual(g.step,0)

    def test_one_reveal_per_snapshot(self):
        g=self.match(3)
        spy=g.spymasters["red"]
        a,b=(p for p in g.teams if p!=spy)
        g.handle_action(spy,"give_clue",{"word":"一起找数字","num":9})
        old=g.match_id
        i,j=[i for i,c in enumerate(g.cards) if c["role"]=="red"][:2]
        g.handle_action(a,"reveal",{"idx":i,"step":1})
        with self.assertRaises(GameError):
            g.handle_action(b,"reveal",{"idx":j,"step":1})
        self.assertFalse(g.cards[j]["revealed"])
        self.assertEqual(g.clue["rem"],9)
        g.handle_action(b,"end_turn",{"step":2})
        h=g.view(a)["history"][0]
        self.assertEqual(h["picks"],[i])
        self.assertEqual(g.view(a)["cards"][h["auto"]]["role"],"blue")
        self.assertEqual(h["end"],"主动结束")
        g.start()
        with self.assertRaises(GameError):
            g.handle_action(spy,"give_clue",{"match_id":old,"word":"一起找数字","num":9})
