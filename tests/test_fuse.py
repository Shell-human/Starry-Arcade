"""Authority over fuse time, votes and the optional vocabulary/tool sets."""
import asyncio
from unittest import IsolatedAsyncioTestCase
from unittest.mock import patch
from core.hub import Room
from core.wordbanks import BOMBPARTY_INDICES, BOMBPARTY_WORDS
from games import get_factory
from games.base import GameError
from games.bombparty import CJK_RE


class FuseCase(IsolatedAsyncioTestCase):
    def make(self,n=3,**opts):
        r=Room("TEST","bombparty",get_factory("bombparty"),opts)
        self.addCleanup(r.cleanup)
        for i in range(n):
            r.add_player("朋友"+str(i))
        r.game.start()
        return r.game

    async def test_power_does_not_remove_votes(self):
        g=self.make(kit=True)
        author,player,voter=g.order
        g.handle_action(author,"submit",{"word":g.prompt_char+"咕咕咕"})
        g.handle_action(voter,"challenge",{})
        before=g.deadline
        seq=g.turn_seq
        with self.assertRaises(GameError):
            g.handle_action(author,"extend",{})
        g.handle_action(player,"extend",{})
        self.assertEqual(g.deadline,before+3)
        self.assertTrue(g.view(voter)["tools"]["extend"])
        g.handle_action(player,"reroll",{})
        self.assertNotEqual(g.turn_seq,seq)
        self.assertEqual(g.deadline,before+3)
        self.assertEqual(g.view(player)["votes"],1)
        self.assertNotIn("voters",g.view(player))
        with self.assertRaises(GameError):
            g.handle_action(player,"submit",{"seq":seq,"word":g.prompt_char+"好"})
        for op in ("extend","reroll"):
            with self.assertRaises(GameError):
                g.handle_action(player,op,{})
        g.handle_action(player,"challenge",{})
        self.assertEqual(g.lives[author],2)
        self.assertEqual(g._cur_pid(),player)
        self.assertEqual(g.records,[])
        self.assertFalse(g.view(player)["tools"]["extend"])

    async def test_four_pool_terminates_and_refills(self):
        self.assertTrue(all(CJK_RE.fullmatch(w) for w in BOMBPARTY_WORDS))
        for first in (False,True):
            for four in (False,True):
                index=BOMBPARTY_INDICES[four,first]
                for ch,choices in index.items():
                    self.assertTrue(choices)
                    for w in choices:
                        self.assertIn(ch,w[:1] if first else w)
                        self.assertTrue(not four or len(w)==4)
            g=self.make(four=True,strict=True,mode="chain" if first else "contains")
            count=g.view(g.order[0])["dictionary_size"]
            self.assertGreaterEqual(count,450)
            with self.assertRaises(GameError):
                g.handle_action(g._cur_pid(),"submit",{"word":g.prompt_char+"好"})
            for i in range(count+12):
                word=g._answers(g.prompt_char)[0]
                g.handle_action(g._cur_pid(),"submit",{"word":word})
                self.assertEqual(len(g.used_words),(i+1)%count)
                if i%15==0:
                    await asyncio.sleep(0)
            self.assertLessEqual(len(g.tasks),18)
            self.assertEqual(len(g.trail),6)
            self.assertEqual(len(g.records),60)

    async def test_auto_and_expired_timer(self):
        g=self.make(kit=True,mode="chain",four=True)
        pid=g._cur_pid()
        with patch("games.bombparty.random.uniform",return_value=0):
            g.prompt_char="龥"
            await g._ai_play(pid,g.turn_seq)
        self.assertFalse(g.tools[pid]["reroll"])
        self.assertNotEqual(g._cur_pid(),pid)
        self.assertEqual(len(g.last_word),4)
        new=g._cur_pid()
        old=g.match_id
        g.deadline=0
        g.handle_action(new,"extend",{})
        self.assertTrue(g.tools[new]["extend"])
        self.assertEqual(g.lives[new],2)
        g.start()
        with self.assertRaises(GameError):
            g.handle_action(g._cur_pid(),"reroll",{"match_id":old})
