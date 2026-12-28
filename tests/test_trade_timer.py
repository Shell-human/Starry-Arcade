"""Trade visibility and timing in the shared room projection."""
import asyncio
import time
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from games.base import GameError
from games.desk import IslandGame, TRADE_SECONDS


def desk():
    g = IslandGame(SimpleNamespace())
    g._seats = ['a','b','c']
    g._names = ['甲','乙','丙']
    g._humans = [0,1,2]
    g._keys = [None]*3
    g._serial = 0
    g._feed = []
    g._active = []
    g._queue = asyncio.Queue()
    g._pending = set()
    g._deal = 'round1'
    g.phase = 'playing'
    g._expires = None
    return g


def offer(waiting):
    trade = dict(give={'wood':1},want={'ore':1},waiting=waiting,
                 rejected=[i for i in (1,2) if i not in waiting])
    trade['from'] = 0
    return dict(active=waiting,lines=[],over=False,state={'trade':trade},
                views={str(i):dict(trade=trade,active=i in waiting,tradeMs=12000)
                       for i in range(3)})


class TradeTiming(unittest.IsolatedAsyncioTestCase):
    async def test_partial_rejection_keeps_key_clock_and_privacy(self):
        g = desk()
        with patch('games.desk.time.monotonic', return_value=10):
            g._update(offer([1,2]),0)
            public = g.view('a')['desk']
            self.assertEqual(public['tradeMs'],1000*TRADE_SECONDS)
            self.assertEqual(set(public['trade']),{'from','give','want'})
            self.assertIn('waiting',g._state['trade'])
            self.assertEqual(public['trade']['want'],{'ore':1})
            key = g.view('c')['key']
        with patch('games.desk.time.monotonic', return_value=18):
            g._update(offer([2]),1)
            self.assertEqual(g.view('c')['key'],key)
            self.assertEqual(g.view('c')['desk']['tradeMs'],4000)
            self.assertEqual(g.view('b')['desk']['tradeMs'],4000)
            self.assertEqual(g.view('a')['desk']['trade'],public['trade'])
            self.assertFalse(g.view('b')['desk']['active'])
            self.assertTrue(g.view('c')['desk']['active'])
            self.assertEqual(g._views['2']['tradeMs'],12000)
        with patch('games.desk.time.monotonic', return_value=22.01):
            self.assertEqual(g.view('c')['desk']['tradeMs'],0)
            with self.assertRaises(GameError):
                g.handle_action('c','accept',{'key':key})
            self.assertTrue(g._queue.empty())

    async def test_deadline_beats_bot_and_queue_poll(self):
        g = desk()
        g._update(offer([1,2]),0)
        g._expires = time.monotonic() + 0.03
        g._automatic = lambda:[1]
        result = await asyncio.wait_for(g._next(),0.45)
        self.assertEqual(result,(-1,{'type':'cancel'}))

    async def test_accept_before_expiry(self):
        g = desk()
        g._update(offer([1,2]),0)
        g._automatic = lambda:[]
        g.handle_action('b','accept',{'key':g.view('b')['key']})
        self.assertEqual(await g._next(),(1,{'type':'accept'}))


if __name__ == '__main__':
    unittest.main()
