"""Exercise legal routes, bot timing and the pie rule with local rooms."""
import asyncio
import unittest
from unittest.mock import patch

from core.hub import RoomManager
from games import get_factory
from games.base import GameError


class HexPractice(unittest.IsolatedAsyncioTestCase):
    def create(self, **opts):
        r,h=RoomManager().create_room("hex",get_factory("hex"),"先手",opts)
        r.add_ai()
        self.addCleanup(r.cleanup)
        g=r.game
        with patch("games.arena_base.random.random", return_value=0.9):
            g.start()
        return g,h.id

    async def test_resign_with_ai_thinking(self):
        g,me=self.create(size=13,level="hard")
        g.handle_action(me,"place",{"cell":8})
        await asyncio.sleep(.02)
        g.handle_action(me,"resign",{})
        await asyncio.gather(*g.tasks)
        self.assertEqual(g.phase,"ended")
        self.assertEqual(g.moves,[[8,1]])
        self.assertEqual(sum(bool(i) for i in g.grid),1)
        self.assertNotEqual(me,g.winner["id"])

    async def test_strong_bot_over_center(self):
        g,me=self.create(size=7,level="hard")
        g.handle_action(me,"place",{"cell":24})
        await asyncio.gather(*g.tasks)
        self.assertTrue(g.swapped)
        self.assertEqual(g.seats[1],me)
        self.assertEqual(g.grid[24],1)
        self.assertEqual(g.turn,1)
        with self.assertRaises(GameError):
            g.handle_action(me,"place",{"cell":22,"swapped":False})
        g.handle_action(me,"place",{"cell":10,"swapped":True})
        self.assertEqual(g.grid[10],2)

    async def test_prior_match_and_bad_targets(self):
        g,me=self.create()
        old=g.rid
        with patch("games.arena_base.random.random", return_value=0.9):
            g.start()
        for data in [{"cell":1,"rid":old},{"cell":0,"ply":3},
                     {"cell":1.2},{"cell":True},{"cell":-1},{"cell":"2"}]:
            with self.assertRaises(GameError):
                g.handle_action(me,"place",data)
        self.assertEqual(g.moves,[])

    async def test_every_size_every_level(self):
        for n in [5,7,9,11,13]:
            g,me=self.create(size=n)
            grid=[0]*(n*n)
            for i in range(n-1):
                grid[i*n+2]=1
                grid[i*n+1]=2
            for level in ['easy','normal','hard']:
                copy=grid[:]
                j=await asyncio.to_thread(g._pick,n,copy,g.near,0,level)
                self.assertEqual(copy,grid)
                self.assertEqual(grid[j],0)
                if level!='easy':
                    copy[j]=1
                    self.assertEqual(g._path(n,copy,g.near,0)[0],0)

    async def test_start_randomizes_first_player(self):
        r, h = RoomManager().create_room("hex", get_factory("hex"), "P1")
        other = r.add_player("P2")
        self.addCleanup(r.cleanup)
        g = r.game
        firsts = set()
        for _ in range(40):
            g.start()
            firsts.add(g.seats[0])
            if len(firsts) == 2:
                break
        self.assertEqual(firsts, {h.id, other.id})
