"""Atomic ledger changes, invisible reminders, honest decks and choices."""
import unittest
from core.hub import Room
from games import get_factory
from games.base import GameError
from games import _classic_engine as rules


class FriendTableTests(unittest.TestCase):
    def match(self,key,n=4,**opts):
        self.r=Room("TEST",key,get_factory(key),opts)
        self.addCleanup(self.r.cleanup)
        self.ids=[self.r.add_player("小玩家"+str(k)).id for k in range(n)]
        self.g=self.r.game
        self.g.start()

    def act(self,i,op,**packet):
        self.g.handle_action(self.ids[i],op,packet)

    def view(self,i=0):
        return self.g.view(self.ids[i])["classic"]

    def test_balanced_pairs(self):
        self.match("score",balance="even")
        a,b,c,d=self.ids
        for changes in ({a:1},{a:True,b:-1},{a:10001,d:-10001},
                        {a:-2,b:2.0},{a:-2,b:2,c:0,"none":0},None,{},[1,-1]):
            self.assertRaises(GameError,self.act,0,"batch",deltas=changes)
        self.assertRaises(GameError,self.act,0,"add",target=a,delta=7)
        self.assertRaises(GameError,self.act,1,"batch",deltas={a:4,b:-4})
        self.assertFalse(self.view()["undo_label"])
        self.act(0,"batch",deltas={a:4,c:-6,b:2},version=0)
        self.assertEqual([p.score for p in self.r.players],[4,2,-6,0])
        self.assertRaises(GameError,self.act,0,"batch",deltas={a:2,c:-2},version=0)
        self.assertRaises(GameError,self.act,0,"reset_scores",version=0)
        self.act(0,"undo_score",version=1)
        self.assertEqual([p.score for p in self.r.players],[0]*4)
        self.assertEqual(self.view()["version"],2)

    def test_history_limit(self):
        self.match("score")
        for i in range(132):
            self.act(0,"add",target=self.ids[0],delta=i+1)
            self.act(0,"next_round")
        state=self.view()
        entries=state["archive"]+state["rounds"]
        self.assertEqual((entries[0]["round"],len(entries)),(13,120))
        self.assertEqual(self.r.players[0].score,sum(range(1,133)))
        self.assertEqual(state["players"][0]["delta"],0)
        self.assertEqual(len(self.g.croom["data"]["history"]),50)
        self.act(0,"reset_scores")
        self.act(0,"undo_score")
        self.assertEqual(self.view()["archive"],state["archive"])
        self.assertEqual(self.view()["rounds"],state["rounds"])

    def test_no_reminder_leaks(self):
        self.match("heart",redraw="once",n=15)
        old=self.view(1)["players"][0]["card"]
        self.act(1,"remind",target=self.ids[0],revision=0)
        self.assertRaises(GameError,self.act,1,"remind",target=self.ids[0],revision=0)
        self.assertEqual(self.view()["reminders"],[self.ids[1]])
        for i in range(1,15):
            self.assertFalse(self.view(i)["reminders"])
            self.assertEqual(self.view(i)["players"][0]["reminded"],i==1)
        self.assertNotIn("card",self.view()["players"][0])
        self.act(0,"dismiss",revision=0)
        self.act(2,"remind",target=self.ids[0],revision=0)
        self.assertEqual(self.view()["reminders"],[self.ids[2]])
        self.act(0,"swap",revision=0)
        self.assertFalse(self.view()["hits"])
        self.assertFalse(self.view()["can_swap"])
        self.assertNotEqual(old,self.view(1)["players"][0]["card"])
        self.assertFalse(self.view()["reminders"])
        self.assertRaises(GameError,self.act,0,"swap",revision=1)
        self.assertRaises(GameError,self.act,2,"remind",target=self.ids[0],revision=0)
        self.assertRaises(GameError,self.act,0,"hit",revision=0,score=0)
        for j in range(50):
            self.act(j%15,"hit")
            cards=[p["card"] for p in self.g.croom["players"]]
            self.assertEqual(len(set(cards)),15)
        self.assertEqual(len(self.view()["hits"]),36)

    def test_draw_variants_and_replays(self):
        for deck in ("warm","mix","voice"):
            self.match("truth",deck=deck)
            for kind in ("truth","dare"):
                self.act(0,"spin")
                before=self.view()
                self.act(0,"draw",kind=kind)
                self.assertRaises(GameError,self.act,0,"redraw",epoch=before["epoch"])
                count=len(self.g.croom["data"]["decks"][kind])+1
                batch=[self.view()["card"]]
                for i in range(count-1):
                    self.act(0,"redraw")
                    batch.append(self.view()["card"])
                self.assertEqual(len(batch),len(set(batch)))
                if kind=="dare" and deck!="mix":
                    self.assertTrue(set(batch).issubset(rules.SPOKEN))
                if kind=="truth" and deck=="warm":
                    self.assertEqual(set(batch),set(rules.ICE))
            self.assertEqual(len(self.view()["memories"]),2)
            self.act(0,"finish_truth")
            self.assertEqual(self.view()["phase"],"ended")
            self.g.start()
            self.assertEqual(self.view()["completed"],0)

    def test_sync_is_aggregate_only(self):
        self.match("truth",mode="sync")
        for i in range(30):
            self.act(0,"spin")
            self.act(0,"answer",choice=0)
            self.assertIsNone(self.view(1)["sync"]["mine"])
            self.assertIsNone(self.view(1)["sync"]["result"])
            self.assertEqual(len(self.view()["memories"]),min(i,24))
            for j in range(1,4):
                self.act(j,"answer",choice=1)
            self.assertEqual(set(self.view()["memories"][-1]["result"]),{"total","answer","counts","matched"})
        self.assertEqual(len(self.view()["memories"]),24)
        self.act(0,"finish_truth")
        self.assertEqual(self.view()["sync"]["answered"],90)
