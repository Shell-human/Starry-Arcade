"""Kart trials, participant changes, steering and round lifetime."""
import asyncio
from unittest import IsolatedAsyncioTestCase
from core.hub import Room
from games import get_factory
from games.base import GameError


class PitTests(IsolatedAsyncioTestCase):
    def setUp(self):
        self.room = Room('LOCAL', 'pitparty', get_factory('pitparty'), {})
        self.addCleanup(self.room.cleanup)
        self.g = self.room.game
        self.host = self.room.add_player('车手')
        self.host.connected = True
        self.pid = self.host.id

    async def test_trial_is_solo(self):
        g = self.g
        self.assertEqual(len(set(g.tracks)), 7)
        for track in g.tracks:
            g.set_options(self.pid, dict(map=track, laps=3, trial=True))
            self.assertEqual(g.options['map'], track)
            self.assertEqual(g.options['laps'], 1)
        g.set_options(self.pid, dict(map=[], laps=True, trial='false', pace='invalid'))
        self.assertEqual(g.options, dict(map='glen', laps=1, trial=True, pace='club'))
        ai = self.room.add_ai()
        self.assertFalse(g.options['trial'])
        with self.assertRaises(GameError):
            g.set_options(self.pid, {'trial':True})
        with self.assertRaises(GameError):
            g.set_options(ai.id, {'pace':'pro'})
        g.set_options(self.pid, {'pace':'pro'})
        self.assertEqual(g.options['pace'],'pro')
        self.room.remove_player(ai.id)
        g.set_options(self.pid, {'trial':True})
        self.room.add_player('对手')
        self.assertFalse(g.options['trial'])

    async def test_garage_exclusive(self):
        g = self.g
        for i in range(3):
            self.room.add_player('车手' + str(i))
        choices=[x['charId'] for x in g.seats.values()]
        self.assertEqual(len(set(choices)),4)
        with self.assertRaises(GameError):
            g.handle_action(self.pid, 'garage', {'charId':choices[-1]})
        g.handle_action(self.pid, 'garage', {'cartId':'dart', 'charId':'bean'})
        self.assertEqual(g.seats[self.pid],{'cartId':'dart', 'charId':'bean'})

    async def test_stale_and_held_inputs(self):
        g = self.g
        g.start()
        original = dict(type='drive',seed=g.seed,s=-.72,g=1,d=1,b=0,reset=True,item=True,assist=True)
        self.assertFalse(g.handle_raw(self.pid,{**original,'seed':'old'}))
        self.assertEqual(g.inputs,{})
        for invalid in (float('nan'),1.1,[],True,'1'):
            g.handle_raw(self.pid,{**original,'s':invalid})
        self.assertEqual(g.inputs,{})
        self.assertTrue(g.handle_raw(self.pid,original))
        g.handle_raw(self.pid,dict(type='drive',seed=g.seed,s=.14,g=1))
        u = g.inputs[self.pid]
        self.assertTrue(u['item'] and u['reset'])
        self.assertEqual((u['s'],u['d'],u['b']),(.14,0,0))
        g.on_disconnect(self.pid)
        self.assertEqual(g.inputs,{})
        task = g.tasks[-1]
        self.assertIn(task,g._running)
        g.cleanup()
        await asyncio.gather(task, return_exceptions=True)
        self.assertNotIn(task,g._running)

    async def test_manual_controls_and_short_taps(self):
        g = self.g
        ai = self.room.add_ai()
        g.start()
        def push(s=0,**data):
            return g.handle_raw(self.pid,dict(type='drive',seed=g.seed,s=s,**data))

        self.assertFalse(g.handle_raw(ai.id,dict(type='drive',seed=g.seed,s=1,g=1)))
        self.assertFalse(g.handle_raw('observer',dict(type='drive',seed=g.seed,s=-1)))
        self.assertTrue(push(-1,g=1,d=1,assist=True))
        self.assertTrue(push())
        tick = g.inputs[self.pid]['ts']
        take = lambda when: g._sample_inputs({self.pid},when)[self.pid]
        u = take(tick)
        self.assertNotIn('assist',u)
        self.assertEqual((u['s'],u['g'],u['d']),(-1,1,1))
        u = take(tick+.05)
        self.assertEqual((u['s'],u['g'],u['d']),(0,0,0))
        push(1)
        push(-.2)
        push(-.45)
        push()
        self.assertEqual(take(tick+.10)['s'],-.45)
        self.assertEqual(take(tick+.15)['s'],0)
        push(-1)
        self.assertEqual(take(tick+.20)['s'],-1)
        push(-1)
        push()
        self.assertEqual(take(tick+.25)['s'],0)
        push(1,g=1,d=1,item=True,reset=True)
        push(1,g=1,d=1,item=True,reset=True,release=True)
        u = take(tick+.3)
        self.assertTrue(u['release'])
        self.assertFalse(any(u[key] for key in ('g','d','b','item','reset','s')))
        push(1,g=1,d=1,item=True)
        self.assertEqual(g._sample_inputs(set(),tick+.35),{})
        self.assertEqual(g._sample_inputs({self.pid},tick+1),{})
        g.on_disconnect(self.pid)
        self.assertFalse(g._pending)
        self.assertFalse(g.inputs)
        task = g.tasks[-1]
        g.cleanup()
        await asyncio.gather(task, return_exceptions=True)

    async def test_trial_frame_and_shutdown(self):
        self.g.set_options(self.pid,{'trial':True,'map':'islet'})
        self.g.start()
        task = self.g.tasks[-1]
        for _ in range(100):
            if self.g.frame or self.g.phase=='ended':
                break
            await asyncio.sleep(.025)
        frame = self.g.frame
        self.assertTrue(frame)
        self.assertEqual(frame['boxes'],[])
        self.assertEqual(frame['phase'],'grid')
        self.assertEqual(frame['sectors'],[0])
        self.g.cleanup()
        done,_=await asyncio.wait([task],timeout=2)
        self.assertIn(task,done,"Closing on a frame must stop the worker")
        await asyncio.gather(task, return_exceptions=True)
        self.assertNotIn(task,self.g._running)
