"""v4 native room contract, per-seat isolation, safe transitions."""
import asyncio
import unittest, json
from games import get_factory, GAME_MAP
from games.base import GameError
from games.desk import _worker
from core.hub import RoomManager
NEW='chess mahjong guandan doudizhu gems island magic encrypto fibfinder pitparty hex icepop billiards drones webracing webtennis websoccer'.split()

async def wait_for_game(g,n=1):
    for _ in range(400):
        if g._serial>=n or g.phase=='ended':return
        await asyncio.sleep(.01)
    raise AssertionError('timed out waiting for desk worker')


async def wait_for_shutdown(tasks, *workers):
    """Let cancelled drivers close their pipes before the test loop exits."""
    async with asyncio.timeout(5):
        for result in await asyncio.gather(*tasks, return_exceptions=True):
            if isinstance(result, Exception):
                raise result
        for proc in workers:
            # The final driver releases the reference before Node sees EOF.
            # A worker still shared with another room must keep running.
            if proc is not None and proc is not _worker.proc:
                await proc.wait()


async def ddz_round():
    r,p=RoomManager().create_room('doudizhu',get_factory('doudizhu'),'抹茶')
    r.add_player('柠檬');r.add_player('海盐');g=r.game
    first_worker = None
    try:
        g.start();await wait_for_game(g)
        first_worker = _worker.proc
        cur=g._active[0];pid=g._seats[cur];key=g.view(pid)['key']
        assert g.view(pid)['desk']['phase']=='bidding'
        assert all(len(g.view(p.id)['desk']['hand'])==17 and not g.view(p.id)['desk']['bottom'] for p in r.players)
        assert len({c['id'] for p in r.players for c in g.view(p.id)['desk']['hand']})==51
        g.handle_action(pid,'bid',{'score':3,'key':key});await wait_for_game(g,2)
        assert g.view(pid)['plays']==[]
        assert len(g.view(pid)['desk']['hand'])==20 and g.view(pid)['desk']['phase']=='playing'
        for _ in range(155):
            if g.phase=='ended':break
            pid=g._seats[g._active[0]];v=g.view(pid)
            move=v['desk']['advice']
            g.handle_action(pid,move['type'],dict(move,key=v['key']))
            await wait_for_game(g,g._serial+1)
            recent=g.view(pid)['plays']
            assert 1<=len(recent)<=16
            assert all(g.view(q.id)['plays']==recent for q in r.players)
            assert recent[-1]['cards']==[[c['rank'],c['suit']] for c in
                                        g._state['lastMoves'][g._seats.index(pid)].get('cards',[])]
        assert g.phase=='ended'
        result=g._state['result']
        assert sum(result['deltas'])==0 and result['deltas']==[p.score for p in r.players]
        g.start();await wait_for_game(g)
        assert g._state['result'] is None and g._state['round']==2
        assert not g.view(pid)['plays']
    finally:
        tasks, second_worker = tuple(g.tasks), _worker.proc
        r.cleanup()
        await wait_for_shutdown(tasks, first_worker, second_worker)

class Rooms(unittest.IsolatedAsyncioTestCase):
    async def test_full_switch(self):
        mgr=RoomManager();r,h=mgr.create_room('uno',get_factory('uno'),'玩家')
        for name in NEW:
            r.switch_game(name,get_factory(name),{})
            g=r.game
            self.assertEqual(r.code,r.build_state(h.id)['code'])
            self.assertEqual(g.game_id,name)
            self.assertEqual((g.min_players,g.max_players,g.supports_ai),tuple(GAME_MAP[name][k] for k in ['min','max','ai']))
            self.assertEqual(r.host_id,h.id)
            while len(r.players)<g.min_players:r.add_player('同伴')
            g.start()
            if hasattr(g,'_serial'):await wait_for_game(g)
            await asyncio.sleep(.06)
            for p in r.players:json.dumps(r.build_state(p.id),allow_nan=False)
            self.assertNotEqual(g.phase,'lobby')
            tasks, worker = tuple(g.tasks), _worker.proc
            self.assertIsNone(mgr.safe_handle_message(r,h,{'type':'action','action':'back_to_lobby'}))
            for p in list(r.players[1:]):r.remove_player(p.id)
            await wait_for_shutdown(tasks, worker)
        r.cleanup()
    async def test_hex_validation(self):
        r,h=RoomManager().create_room('hex',get_factory('hex'),'A')
        r.add_player('B');g=r.game;g.start()
        first=g.seats[0]
        for bad in [-1,float('inf'),float('nan'),'x',99]:
            with self.assertRaises(GameError):g.handle_action(first,'place',{'cell':bad})
        g.handle_action(first,'place',{'cell':0})
        with self.assertRaises(GameError):g.handle_action(first,'place',{'cell':1})
        r.cleanup()
