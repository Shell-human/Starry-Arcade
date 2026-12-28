"""Snake, pickup order, deterministic ties, compact frames and timeouts."""
import math
import random
import unittest

from core.hub import Room
from games import get_factory
from games.snake import TICK
from games.base import GameError


class Serpents(unittest.IsolatedAsyncioTestCase):
    def game(self,n=2,**options):
        r=Room("TEST","snake",get_factory("snake"),options)
        self.addCleanup(r.cleanup)
        for i in range(n):
            r.add_player(f'测试{i}')
        g=r.game
        g.start()
        return g

    @staticmethod
    def turn(g):
        for pid, snake in g.snakes.items():
            g.handle_raw(pid,dict(type="sn_input",angle=snake["angle"] + .25))

    async def test_ties_survive_room_order(self):
        g=self.game()
        self.turn(g)
        p,q=g.snakes.values()
        for a in (p,q):
            a.update(shield=0,score=100)
        p["segs"]=[[200,300],[194,300]]
        q["segs"]=[[209,300],[215,300]]
        g._collisions()
        for a in (p,q):
            self.assertFalse(a["alive"])
            self.assertEqual((a["score"],a["kills"],a["deaths"]),(70,0,1))
        g.time_left=TICK
        g._step(TICK)
        self.assertIsNone(g.winner["id"])
        self.assertCountEqual(g.winner["ids"],[p["id"],q["id"]])

    async def test_intercept(self):
        g=self.game()
        self.turn(g)
        a,b=g.snakes.values()
        a.update(shield=0,segs=[[100,200],[100,194]])
        b.update(shield=0,segs=[[126-6*i,200] for i in range(12)])
        g._collisions()
        self.assertEqual((a["alive"],b["alive"],b["kills"],b["score"]),(False,True,1,80))
        g.time_left=TICK
        for _ in range(3):
            g._step(TICK)
        self.assertEqual(g.room.get_player(b["id"]).score,10)

    async def test_bank_and_lose(self):
        g=self.game(mode="bank")
        self.turn(g)
        p,q=g.snakes.values()
        for a,n in [(p,10),(q,6)]:
            a.update(load=n,segs=[g.depots[0]])
        g._deposit()
        g._deposit()
        self.assertEqual((p["score"],p["load"],p["delivered"],p["surge"]),(150,0,10,3))
        self.assertEqual((q["score"],q["load"],q["delivered"],q["surge"]),(60,0,6,0))
        p["load"]=7
        g._kill_snake(p,q)
        self.assertEqual((p["score"],p["load"],p["surge"],q["score"]),(150,0,0,140))
        g.start()
        self.assertTrue(all(a["delivered"]==a["score"]==a["trips"]==0 for a in g.snakes.values()))

    async def test_dot_fairness_and_capacity(self):
        g=self.game(mode="bank")
        self.turn(g)
        p,q=g.snakes.values()
        p["segs"][0]=[100,101]
        q.update(load=9,target_len=89)
        q["segs"][0]=[120,101]
        g.foods=[{"x":114,"y":101,"v":2},{"x":110,"y":101,"v":1}]
        g._collect()
        self.assertEqual((p["score"],q["score"],q["load"],q["target_len"]),(0,20,10,90))
        self.assertEqual(g.foods[0]["x"],110)

    async def test_fresh_round_and_new_life(self):
        g=self.game()
        original=g.round_id
        a=next(iter(g.snakes.values()))
        def steer(**kw):
            g.handle_raw(a["id"],dict(type="sn_input",**kw))
        for bad in (None,{},[],True,"6",math.inf,math.nan,1<<4000):
            steer(boost=False if bad is True else bad,angle=bad)
            self.assertEqual(g.inputs[a["id"]]["angle"],a["angle"])
            self.assertFalse(g.inputs[a["id"]]["boost"])
        steer(angle=2.3,boost=True)
        for _ in range(21):
            g._step(TICK)
        self.assertFalse(a["boost"])
        g._kill_snake(a)
        steer(angle=1,boost=True)
        g._respawn(a)
        self.assertEqual(g.inputs[a["id"]]["angle"],a["angle"])
        self.assertFalse(g.inputs[a["id"]]["boost"])
        g.start()
        steer(round=original,boost=True)
        self.assertFalse(g.inputs[a["id"]]["boost"])

    async def test_controls_and_looks(self):
        g=self.game(mode=[],duration='9',pace=1)
        self.assertEqual(g.options,dict(mode="classic",duration=90,pace=100,cpu=1))
        p,q=g.snakes
        with self.assertRaises(GameError):
            g.handle_action(q,"look",dict(n=1))
        g.phase="lobby"
        with self.assertRaises(GameError):
            g.set_options(q,dict(mode="comet"))
        g.set_options(p,dict(mode="bank",pace=80,duration=60))
        g.handle_action(q,"look",dict(n=3))
        g.start()
        a=g.snakes[q]
        self.assertEqual(a["look"],3)
        head=a["segs"][0]
        g._step(TICK)
        self.assertAlmostEqual(math.dist(head,a["segs"][0]),155*TICK*.8)
        g.on_player_leave(q)
        self.assertNotIn(q,g.looks)

    async def test_each_frame_can_be_decoded_by_itself(self):
        self.addCleanup(random.setstate,random.getstate())
        random.seed(455)
        g=self.game(n=8,mode="bank")
        for a in g.snakes.values():
            a["is_ai"]=True
        for i in range(136):
            g._step(TICK)
            if i%17:
                continue
            s=g._frame()
            self.assertEqual(len(s["foods"]),len(g.foods))
            for n,f in zip(s["foods"],g.foods):
                self.assertEqual(s["palette"][n&15],f['c'])
                self.assertEqual(1+((n>>4)&1),f['v'])
                self.assertLessEqual(abs((n>>16)*.5-f["x"]),.25)
                self.assertLessEqual(abs(((n>>5)&2047)*.5-f["y"]),.25)
            for a,b in zip(s["snakes"],g.snakes.values()):
                if not b["alive"]:
                    self.assertEqual(a["segs"],[])
                    continue
                x,y,data=a["segs"]
                self.assertEqual(len(data),2*(len(b["segs"])-1))
                for j,(u,v) in enumerate(b["segs"]):
                    if j:
                        x+=ord(data[2*j-2])-65
                        y+=ord(data[2*j-1])-65
                    self.assertLessEqual(abs(x*.5-u),.25)
                    self.assertLessEqual(abs(y*.5-v),.25)
