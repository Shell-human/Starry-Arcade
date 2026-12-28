"""Collision, upgrades and randomized arena regression tests."""
from collections import deque
import unittest

from core.hub import Room
from games import get_factory
from games.bomberman import ARENAS, DIRS, SPAWNS


class Bubbles(unittest.IsolatedAsyncioTestCase):
    def make(self, **opts):
        room = Room("TEST", "bomberman", get_factory("bomberman"), opts)
        self.addCleanup(room.cleanup)
        for name in ("P1", "P2"):
            room.add_player(name)
        game = room.game
        game.start()
        self.g = game
        self.a,self.b = game.actors.values()
        return game

    def tick(self,n):
        for i in range(n):
            self.g._step(1/30)

    async def test_sliding_and_lost_release(self):
        g=self.make(arena="grove")
        a=self.a
        g.handle_raw(a["id"],dict(type="bm_input",dx=1,dy=-1))
        self.tick(20)
        self.assertGreater(a["x"],3)
        self.assertGreaterEqual(a["y"],1.28)
        self.tick(6)
        before=a["x"]
        self.tick(10)
        self.assertEqual(before,a["x"])
        a.update(x=1.5,y=1.5)
        g.handle_raw(a["id"],dict(type="bm_input",dx=-1,dy=1))
        self.tick(18)
        self.assertGreater(a["y"],3)
        a.update(x=1.89,y=1.5)
        g._walk(a,0,1,1.4)
        self.assertLess(a["x"],1.72)
        self.assertGreater(a["y"],2.4)

    async def test_corner_trap_even_boosted(self):
        g=self.make()
        a,b=self.a,self.b
        g.grid[2][1]=1
        a.update(skill="rush",speed=5.8)
        b.update(x=2.5,y=1.5)
        for actor in (a,b):
            g.handle_raw(actor["id"],dict(type="bm_input",dx=1,skill=actor is a,bomb=actor is b))
        self.tick(18)
        for actor in (a,b):
            g.handle_raw(actor["id"],dict(type="bm_input",dx=1))
        self.tick(17)
        self.assertLessEqual(a["x"],1.721)
        self.assertGreater(b["x"],5.5)
        g.inputs[a["id"]].update(dy=1)
        self.tick(36)
        self.assertFalse(a["alive"])
        self.assertEqual(b["kills"],1)
        self.assertEqual(b["active_bombs"],0)
        self.assertEqual(g.winner["id"],b["id"])

    async def test_centre_overlap_exit_once(self):
        g=self.make()
        a,b=self.a,self.b
        b.update(x=1.5,y=1.5)
        g._place_bomb(a)
        for actor in (a,b):
            self.assertTrue(actor["pass_bombs"])
            g._walk(actor,1,0,.55)
            self.assertFalse(actor["pass_bombs"])
            old=actor["x"]
            g._walk(actor,-1,0,2)
            self.assertGreaterEqual(actor["x"],old)
            g._walk(actor,1,0,2)
            g._walk(actor,-1,0,7)
            self.assertGreaterEqual(actor["x"],2.28-1e-6)
        g.bombs[0]["t"]=0
        self.tick(17)
        g._walk(a,-1,0,3)
        self.assertLess(a["x"],1.7)

    async def test_edge_retreat_and_shrink(self):
        g=self.make()
        a,b=self.a,self.b
        a.update(x=1.92)
        b.update(x=2.5,y=1.5)
        g._place_bomb(b)
        self.assertFalse(a["pass_bombs"])
        g._walk(a,1,0,2)
        self.assertAlmostEqual(a["x"],1.92)
        g._walk(a,-1,0,.42)
        self.assertAlmostEqual(a["x"],1.5)
        b.update(x=2.06)
        g.elapsed=70
        self.tick(1)
        self.assertGreater(b["x"],2.28)
        self.assertTrue(b["alive"])
        g._walk(b,1,0,1)
        self.assertGreater(b["x"],3.28)

    async def test_skills_loot_and_chains(self):
        g=self.make()
        a=self.a
        a.update(skill="remote",max_bombs=2)
        g._skill(a)
        self.assertEqual(a["cd"],0)
        g.grid[2][1]=2
        for r in (2,3):
            g.grid[r][3]=0
        g._place_bomb(a)
        a["x"]=3.5
        g._place_bomb(a)
        a["x"]=6.5
        g._skill(a)
        self.assertEqual(g.bombs[0]["t"],0)
        self.assertGreater(g.bombs[1]["t"],0)
        self.tick(1)
        self.assertFalse(g.bombs)
        self.assertIn("2,1",g.pending)
        self.assertNotIn("2,1",g.items)
        self.tick(15)
        self.assertIn("2,1",g.items)
        a.update(x=1.5,y=2.5)
        old=a["cd"]
        self.tick(1)
        self.assertEqual((a["taken"],a["level"]),(1,2))
        self.assertLess(a["cd"],old-2)
        g._gain(a,4)
        self.assertEqual(a["level"],3)
        a.update(cd=0,skill="guard")
        g._skill(a)
        self.assertEqual(a["cd"],9)
        self.assertEqual(a["guard"],1.5)
        g._place_bomb(a)
        g.bombs[0]["t"]=0
        self.tick(22)
        self.assertTrue(a["alive"])

    async def test_random_cycle_safe_starts_and_connectivity(self):
        g=self.make(skills=False)
        g._skill(self.a)
        self.assertFalse(self.a["guard"])
        seen=[]
        for i in range(30):
            if i: g._build_map()
            if seen:
                self.assertNotEqual(seen[-1],g.map_id)
            seen.append(g.map_id)
            if len(seen)%len(ARENAS)==0:
                self.assertEqual(set(seen[-len(ARENAS):]),set(ARENAS))
            cells={(r,c) for r,row in enumerate(g.grid) for c,v in enumerate(row) if v!=1}
            q=deque([(1,1)])
            while q:
                r,c=q.popleft()
                if (r,c) in cells:
                    cells.remove((r,c))
                    q.extend((r+dr,c+dc) for dr,dc in DIRS)
            self.assertFalse(cells, (g.map_id,cells))
            for c,r in SPAWNS:
                self.assertEqual(g.grid[r][c],0)
                danger=g._danger_cells((r,c,2))
                self.assertIsNotNone(g._bfs_next_step((r,c),lambda y,x:(y,x) not in danger,set()))
