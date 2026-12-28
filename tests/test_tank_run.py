"""Ground, simultaneous impacts, stealth, server time and objectives."""
import asyncio
import json
import math
import unittest

from core.hub import Room
from games import get_factory
from games.base import GameError
from games.tank import LIMIT, RANGE, SPAWNS, FIELDS, field, TILE


class Rovers(unittest.IsolatedAsyncioTestCase):
    def make(self,start=True,**options):
        r=Room("TEST","tank",get_factory("tank"),options)
        self.addCleanup(r.cleanup)
        for name in ("山","水"):
            r.add_player(name)
        g=r.game
        if start:
            g.start()
            g.cleanup()
        return g

    async def test_bag_and_all_objectives_reachable(self):
        g=self.make()
        maps=[g.map_id]
        for _ in range(11):
            g.start()
            maps.append(g.map_id)
        for k in (0,4,8):
            self.assertCountEqual(maps[k:k+4],FIELDS)
        self.assertTrue(all(a!=b for a,b in zip(maps,maps[1:])))
        for mode in ("classic","control","core"):
            for name in FIELDS:
                m=field(name,mode)
                stack=[(1,1)]
                seen=set()
                while stack:
                    x,y=stack.pop()
                    if (x,y) in seen or m[y][x] in (1,2):
                        continue
                    seen.add((x,y))
                    stack.extend([(x-1,y),(x+1,y),(x,y-1),(x,y+1)])
                goals=list(SPAWNS)
                if mode!="classic":
                    goals.extend([(10,7),(2,7),(10,2),(17,7),(10,11)])
                for x,y in goals:
                    self.assertIn((int(x),int(y)),seen)
                self.assertTrue(all(r==r[::-1] for r in m))
                self.assertEqual(m,m[::-1])

    async def test_carrier_drops_then_delivers(self):
        g=self.make(mode="core")
        p,q=g.tanks.values()
        p.update(x=400,y=280,shield=0)
        g._run_core(1/30)
        self.assertEqual(g.core["carrier"],p["id"])
        self.assertGreater(p["shield"],1)
        g.map[7][10]=3
        self.assertFalse(g._hidden(p))
        g._damage(p,dict(owner=q["id"],reflected=True))
        self.assertIsNone(g.core["carrier"])
        self.assertEqual((q["points"],q["banked"]),(4,1))
        self.assertTrue(g.core["return_in"])
        q.update(x=400,y=280)
        g._run_core(.4)
        first=g.core["axis"]
        q["x"],q["y"]=g.core["pads"][0]
        g._run_core(.05)
        self.assertEqual((q["points"],q["runs"]),(24,1))
        self.assertNotEqual(first,g.core["axis"])
        g._run_core(.05)
        self.assertFalse(g.core["carrier"])
        g.start()
        self.assertEqual(sum(t["points"] for t in g.tanks.values()),0)

    async def test_stealth_per_recipient_and_reconnect(self):
        class Sink:
            closed=False
            def __init__(self):
                self.data=[]
            async def send_str(self,raw):
                self.data.append(json.loads(raw))
        g=self.make()
        p,q=g.room.players
        g.map[1][1]=3
        t=g.tanks[p.id]
        g._action("pickup",t,item="shield")
        public=g._snapshot()
        p.ws=Sink();q.ws=Sink()
        for who in (p,q):
            g.room.push_frame(g._visible(public,who.id),only=who.id)
        await asyncio.sleep(0)
        self.assertEqual([len(p.ws.data),len(q.ws.data)],[1,1])
        self.assertIn("x",p.ws.data[0]["tanks"][0])
        self.assertEqual(q.ws.data[0]["events"],[])
        for k in ("x","y","hull","angle","recoil","driving"):
            self.assertNotIn(k,q.ws.data[0]["tanks"][0])
            self.assertNotIn(k,g.view(q.id)["snap"]["tanks"][0])
        g._fire(t)
        self.assertIn("x",g.view(q.id)["snap"]["tanks"][0])
        p.ws=q.ws=None

    async def test_fire_against_cover(self):
        for kit in RANGE:
            g=self.make()
            p,q=g.tanks.values()
            p.update(x=65,y=60,angle=-math.pi/2,kit=kit)
            g._fire(p)
            g._step(1/30)
            b=g.bullets[0]
            self.assertGreater(b["vy"],0)
            self.assertTrue(40<b["y"]<60)
            self.assertEqual(b["bounces"],RANGE[kit]["bounce"]-1)
            self.assertEqual(g._tile_at(b["x"],b["y"]),0)
            g.bullets.clear()
            g.map[1][2]=2
            p.update(cd=0,angle=0)
            g._fire(p)
            g._step(1/30)
            self.assertEqual(g.map[1][2],0)
            self.assertEqual(bool(g.bullets),kit=="anvil")

    async def test_do_not_overlap(self):
        g=self.make()
        p,q=g.tanks.values()
        p.update(x=65,y=60)
        q.update(x=145,y=60)
        for i in range(90):
            g._move(p,1,0,5)
            g._move(q,-1,0,5)
        self.assertGreaterEqual(q["x"]-p["x"],27)
        self.assertLess(q["x"]-p["x"],33)
        self.assertEqual(q["y"],p["y"])

    async def test_settings_and_release(self):
        g=self.make(start=False,mode=1,arena=[],target_kills="3")
        p,q=g.room.players
        self.assertEqual(g.options["target_kills"],7)
        with self.assertRaises(GameError):
            g.set_options(q.id,{"mode":"control"})
        with self.assertRaises(GameError):
            g.set_options(p.id,{"arena":"no"})
        g.handle_action(q.id,"kit",{"key":"anvil"})
        g.start()
        self.assertEqual(g.tanks[q.id]["kit"],"anvil")
        old=g.round_id
        g.handle_raw(p.id,dict(type="tk_input",round=old,held=True,dx=1,dy=float("nan"),aim=[]))
        for _ in range(45):
            g._step(1/30)
        self.assertEqual(g.tanks[p.id]["shots"],2)
        self.assertEqual(g.inputs[p.id]["dx"],0)
        g.start()
        g.handle_raw(p.id,dict(type="tk_input",round=old,held=True,fire=True))
        g._step(1/30)
        self.assertEqual(g.tanks[p.id]["shots"],0)

    async def test_joint_winner_and_timeout(self):
        g=self.make(target_kills=3)
        p,q=g.tanks.values()
        for a in (p,q):
            g._fire(a)
            a.update(kills=2,shield=0.)
        g.bullets.clear()
        for a,b in ((p,q),(q,p)):
            g.bullets.append(dict(id=a["slot"],x=b["x"],y=b["y"],vx=150,vy=0,owner=a["id"],life=1.))
        g._step(1/30)
        self.assertEqual(g.phase,"ended")
        self.assertIsNone(g.winner["id"])
        self.assertEqual(len(g.winner["ids"]),2)
        self.assertEqual(sum(p.score for p in g.room.players),0)
        g.start()
        g.ticks=LIMIT*30-1
        g._fire(g.tanks[q["id"]])
        g.tanks[q["id"]]["kills"]=2
        g._step(1/30)
        g._step(1/30)
        self.assertEqual(g.winner["id"],q["id"])
        self.assertEqual(g.room.players[1].score,10)
