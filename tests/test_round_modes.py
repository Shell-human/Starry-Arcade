"""Second-pass party variants and bounded real-time writes."""
import asyncio
import unittest
from core.hub import Room
from games import get_factory
from games.base import GameError


class ModeTest(unittest.IsolatedAsyncioTestCase):
    def make(self,gid,n=2,**opts):
        room=Room("TEST",gid,get_factory(gid),opts)
        self.addCleanup(room.cleanup)
        self.ids=[room.add_player(f"P{i}").id for i in range(n)]
        room.game.start()
        return room.game

    async def test_hidden_hint_and_redo(self):
        g=self.make('draw_guess',blind=True)
        a=g._cur_drawer()
        b=next(x for x in self.ids if x!=a)
        g.handle_action(a,'choose_word',{'word':g.word_choices[0]})
        g.hint_level=1
        self.assertEqual(g.view(b)['hint'],'盲猜 · 无提示')
        for gid in [1,1,2,3,3]:
            g.handle_raw(a,{'type':'stroke','gid':gid})
        for _ in range(2):
            g.handle_raw(a,{'type':'draw_undo'})
        g.handle_raw(b,{'type':'draw_redo'})
        self.assertEqual(len(g.strokes),2)
        g.handle_raw(a,{'type':'draw_redo'})
        self.assertEqual([seg['gid'] for seg in g.strokes],[1,1,2])
        g.handle_raw(a,{'type':'stroke','gid':4})
        g.handle_raw(a,{'type':'draw_redo'})
        self.assertEqual([seg['gid'] for seg in g.strokes],[1,1,2,4])
        g.handle_action(b,'guess',{'text':g.word})
        self.assertEqual(g.scores[a],18)
        self.assertEqual(g.phase,'reveal')

    async def test_book(self):
        g=self.make('gartic',steps=5)
        for s,phase in enumerate(('write','draw','guess','draw','guess'),1):
            self.assertEqual(g.phase,phase)
            for pid in self.ids:
                value='data:image/jpeg;base64,YQ==' if phase=='draw' else '猫'
                g.handle_action(pid,'submit',{'content':value,'step':s})
        self.assertEqual(g.phase,'showcase')
        self.assertEqual(len(g.chains[0]),5)
        self.assertEqual(len(g.view(self.ids[1])['show_items']),1)
        for i in range(10):
            g.handle_action(self.ids[0],'next_reveal',{})
        self.assertEqual(g.phase,'ended')

    async def test_spy_privacy(self):
        g=self.make('codenames',double_agent=True)
        spy=g.spymasters['red']
        mate=next(x for x in self.ids if x!=spy)
        self.assertEqual(sum(c['role']=='assassin' for c in g.view(spy)['cards']),2)
        self.assertTrue(all(c['role']=='hidden' for c in g.view(mate)['cards']))
        g.handle_action(spy,'give_clue',{'word':'蓝天白云','num':2})
        with self.assertRaises(GameError):
            g.handle_action(spy,'reveal',{'idx':0})
        self.assertEqual(g.view(mate)['history'][0]['num'],2)

    async def test_blitz(self):
        g=self.make('bombparty',blitz=True)
        self.assertEqual(g.fuse_dur,7)
        for i,ch in enumerate('月光夜色西湖明镜水波山云星河'):
            g.handle_action(g._cur_pid(),'submit',{'word':g.prompt_char+ch})
        self.assertEqual(g.fuse_dur,3.5)
        self.assertEqual(len(g.trail),6)
        prev=g._cur_pid()
        g.deadline=0
        g.handle_action(prev,'submit',{'word':g.prompt_char+'文'})
        self.assertEqual(g.lives[prev],2)
        self.assertFalse(g.last_submit_pid)
        self.assertEqual(g.fuse_dur,5)

    async def test_risk_spent_and_reset(self):
        for value,expected in ((50,8),(39,6),(38,0)):
            g=self.make("wavelength",risk=True)
            for i in range(2):
                a=g._psychic_id()
                b=next(x for x in self.ids if x!=a)
                g.target=50
                g.handle_action(a,'give_clue',{'clue':'风筝'})
                self.assertIsNone(g.view(b)['target'])
                with self.assertRaises(GameError):
                    g.handle_action(a,'lock_guess',{'double':True})
                g.handle_action(b,'move_dial',{'value':value})
                g.handle_action(b,'lock_guess',{'double':True})
                if not i:
                    self.assertEqual(g.last_points,expected)
                self.assertEqual(g.history[i]['double'],i==0)
                g.handle_action(self.ids[0],'next_round',{})
            g.start()
            self.assertFalse(g.doubled)
            self.assertFalse(g.history)

    async def test_chain_warning(self):
        g=self.make("bomberman",arena="grove")
        a=g.actors[self.ids[0]]
        a["max_bombs"]=4
        for x in [7.5,5.5,3.5,1.5]:
            a["x"]=x
            g._place_bomb(a)
        g.bombs[-1]["t"]=.1
        self.assertEqual([b["t"] for b in g._snapshot()["bombs"]],[.1]*4)
        g.grid[1][4]=2
        self.assertEqual([b["t"] for b in g._snapshot()["bombs"]],[2.35,2.35,.1,.1])
        self.assertEqual(g.bombs[0]["t"],2.35)

    async def test_blocked_writer(self):
        class Sink:
            closed=False
            def __init__(self,slow=False):
                self.slow=slow
                self.writes=0
            async def send_str(self,raw):
                self.writes+=1
                if self.slow:
                    await asyncio.Event().wait()
        g=self.make('bomberman')
        g.cleanup()
        a,b=g.room.players
        a.ws=slow=Sink(True)
        b.ws=fast=Sink()
        for i in range(12):
            g.room.push_frame({'type':'bm_tick','state':g._snapshot()})
            await asyncio.sleep(0)
        self.assertEqual((slow.writes,fast.writes),(1,12))
        a.ws=Sink()
        g.room.push_frame({'type':'bm_tick','state':g._snapshot()})
        await asyncio.sleep(0)
        self.assertEqual((a.ws.writes,fast.writes),(1,13))


    async def test_host_reconnect_and_handoff(self):
        class Socket:
            closed=False
            async def send_str(self,raw):
                pass
        g=self.make("bomberman")
        r=g.room
        owner,guest=r.players
        guest.connected=True
        guest.ws=Socket()
        r.host_left(owner,0.01)
        self.assertTrue(r.build_state(guest.id)['host_away'])
        owner.ws=Socket()
        r.cancel_handoff()
        await asyncio.sleep(.025)
        self.assertEqual(r.host_id,owner.id)
        owner.ws=None
        r.host_left(owner,0.01)
        await asyncio.sleep(.025)
        self.assertEqual(r.host_id,guest.id)
        self.assertIs(r.get_player(owner.id),owner)
        self.assertFalse(r.build_state(guest.id)['host_away'])

    async def test_new_arrival_not_host(self):
        g=self.make('bomberman')
        owner=g.room.players[0]
        g.room.host_left(owner,0)
        g.room.players[1].connected=True
        await asyncio.sleep(.01)
        self.assertEqual(g.room.host_id,owner.id)

