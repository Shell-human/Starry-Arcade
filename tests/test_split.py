"""Twenty-one fixtures. Scripted shoes are in draw order."""
import random
import unittest
from unittest.mock import patch

from games.base import GameError
from games.blackjack import faces, hand_value, make_shoe
from core.hub import RoomManager
from games import get_factory


class Split(unittest.TestCase):
    def make(self, ranks, players=1):
        self.room, player = RoomManager().create_room('blackjack', get_factory('blackjack'), '甲')
        self.addCleanup(self.room.cleanup)
        for index in range(1, players):
            self.room.add_player('同伴'+str(index))
        self.g, self.pid = self.room.game, player.id
        self.g.start()
        self.g.shoe = [{"s":"♠","r":"2"}]*50 + [{"r":v,"s":"♦"} for v in reversed(ranks.split())]
        self.act('bet',amount=50)
        return self.g

    def act(self, name, **data):
        self.g.handle_action(self.pid,name,data)

    def top(self):
        return self.g.view(self.pid)['players'][0]

    def test_both_hands_distinct_and_initial_repeat(self):
        g=self.make('10 8 8 8 Q 3 9')
        self.assertTrue(self.top()['can_split'])
        self.act('split')
        self.assertEqual(self.top()['bet'],100)
        self.assertEqual(g.chips[self.pid],900)
        self.assertFalse(self.top()['can_split'])
        self.assertEqual(g.view(self.pid)['box_idx'],0)
        with self.assertRaises(GameError):
            self.act('split')
        self.act('stand')
        self.assertEqual(g.view(self.pid)['box_idx'],1)
        self.assertTrue(self.top()['can_double'])
        self.assertEqual(g.view(self.pid)['dealer'][1]['r'],'?')
        with self.assertRaises(GameError):
            self.act('hit',step=1)
        self.act('double')
        self.assertEqual(g.phase,'ended')
        self.assertEqual([b['value'] for b in self.top()['boxes']],[18,20])
        self.assertEqual([b['delta'] for b in self.top()['boxes']],[0,100])
        self.assertEqual(g.bets[self.pid],150)
        self.assertEqual(g.chips[self.pid],1100)
        self.assertEqual(self.room.players[0].score,100)
        old=g.round_id
        g.start()
        self.assertEqual(g.view(self.pid)['last_bet'],50)
        with self.assertRaises(GameError):
            self.act('bet',round_id=old,amount=20)

    def test_split_aces_only_one_and_no_natural(self):
        g=self.make('10 7 A A J 3')
        self.act('split')
        self.assertEqual(g.phase,'ended')
        self.assertEqual([b['delta'] for b in self.top()['boxes']],[50,-50])
        self.assertEqual(g.chips[self.pid],1000)
        self.assertEqual(g.winner['ids'],[])
        self.assertEqual(self.top()['delta'],0)

    def test_history_freezes_after_split_and_double(self):
        g=self.make('A 6 5 5 9 2 10')
        self.assertEqual(g.view(self.pid)['history'],[])
        self.act('split')
        self.act('stand')
        self.act('double')
        roll=g.view(self.pid)['history'][0]
        self.assertEqual(roll['dealer'],17)
        self.assertEqual(roll['values'],[14,17])
        self.assertEqual(roll['up'],[39,44])
        self.assertEqual(roll['initial'],50)
        self.assertEqual(roll['stake'],150)
        self.assertEqual([p['stake'] for p in roll['hands']],[50,100])
        self.assertEqual([p['delta'] for p in roll['hands']],[-50,0])
        self.assertEqual([p['cards'] for p in roll['hands']],[[43,47],[43,40,48]])
        self.assertEqual(faces([{'s':'♠','r':'A'},{'s':'♦','r':'K'}]),[0,51])
        self.assertEqual(sorted(faces(make_shoe(1))),list(range(52)))
        g.start()
        self.assertEqual(g.view(self.pid)['history'][0],roll)
        self.assertEqual(g.view(self.pid)['dealer'],[])

    def test_record_omits_other_seats_and_the_live_dealer(self):
        g=self.make('9 9 5 8 A 8',2)
        other=self.room.players[1].id
        g.handle_action(other,'bet',{'amount':20})
        self.act('stand')
        self.assertFalse(g.view(self.pid)['history'])
        self.assertEqual(g.view(other)['dealer'][1]['r'],'?')
        g.handle_action(other,'stand',{})
        mine=g.view(self.pid)['history'][0]
        theirs=g.view(other)['history'][0]
        self.assertEqual([p['cards'] for p in mine['hands']],[[43,46]])
        self.assertEqual([p['cards'] for p in theirs['hands']],[[39,46]])
        self.assertEqual(mine['up'],theirs['up'])
        self.assertEqual(g.view(self.room.add_player('丙').id)['history'],[])

    def test_against_natural_and_soft_totals(self):
        g=self.make('A K A A 10 10')
        self.act('split')
        self.assertEqual([b['delta'] for b in self.top()['boxes']],[-50,-50])
        self.assertEqual(g.chips[self.pid],900)
        g=self.make('7 A A J')
        self.assertEqual(g.chips[self.pid],1075)
        self.assertEqual(g.phase,'ended')
        g=self.make('A 10 A J')
        self.assertEqual(g.chips[self.pid],1000)
        self.assertEqual(g.phase,'ended')
        g=self.make('9 9 A A 9 K')
        self.act('hit')
        self.assertEqual(self.top()['value'],21)
        self.assertEqual(g.phase,'ended')

    def test_multiplayer_no_leak_and_rejections(self):
        g=self.make('K 7 10 J 5 3 8 9',2)
        other=self.room.players[1].id
        for x in ['123.5',55.7,None,True,[],{},'9',99999]:
            with self.assertRaises(GameError):
                g.handle_action(other,'bet',{'amount':x})
        g.handle_action(other,'bet',{'amount':'50','round_id':g.round_id,'step':0})
        self.act('split')
        self.act('stand');self.act('stand')
        self.assertEqual(g.view(other)['cur_pid'],other)
        self.assertFalse(g.view(other)['players'][1]['can_split'])
        g.handle_action(other,'stand',{})
        self.assertEqual(g.phase,'ended')
        self.assertEqual(g.view(other)['history'][0]['delta'],-50)
        self.assertEqual(g.view(self.pid)['history'][0]['delta'],100)
        self.assertEqual([p.score for p in self.room.players],[100,-50])

    def test_insufficient_and_busted_branch(self):
        g=self.make('9 9 10 10 9 10 8')
        before=g.chips[self.pid]
        g.chips[self.pid]=49
        for action in ('split','double'):
            with self.assertRaises(GameError):
                self.act(action)
        g.chips[self.pid]=before
        self.act('split')
        self.act('hit')
        self.assertEqual(self.top()['boxes'][0]['status'],'bust')
        self.assertEqual(g.view(self.pid)['box_idx'],1)
        self.act('stand')
        self.assertEqual(g.phase,'ended')
        self.assertEqual(g.chips[self.pid],1000)

    def test_conservation(self):
        rng=random.Random(45322)
        deterministic=patch('games.blackjack.random.shuffle',rng.shuffle)
        deterministic.start()
        self.addCleanup(deterministic.stop)
        g=self.make('10 7 6 2',6)
        for round_no in range(350):
            if round_no:g.start()
            for p in self.room.players:
                if p.id in g.bets:continue
                if g.chips[p.id]<100:g.handle_action(p.id,'rebuy',{})
                g.handle_action(p.id,'bet',{'amount':rng.choice([10,20,50,100])})
            before=[g.chips[p.id]+g.bets[p.id] for p in self.room.players]
            for _ in range(160):
                if g.phase=='ended':break
                state=g.view(self.pid)
                self.assertEqual(state['dealer'][1]['r'],'?')
                self.assertEqual(state['dealer_value'],hand_value(state['dealer'][:1]))
                p=next(p for p in state['players'] if p['id']==state['cur_pid'])
                action='split' if p['can_split'] else 'double' if p['can_double'] and rng.random()<.5 else 'hit' if p['value']<17 else 'stand'
                g.handle_action(p['id'],action,{'round_id':g.round_id,'step':g.step})
            self.assertEqual(g.phase,'ended')
            for balance,card in zip(before,g.view(self.pid)['players']):
                self.assertEqual(card['bet'],sum(b['stake'] for b in card['boxes']))
                self.assertEqual(card['chips'],balance+card['delta'])
                self.assertEqual(card['delta'],sum(b['delta'] for b in card['boxes']))
                rec=g.view(card['id'])['history'][0]
                self.assertEqual(sum(p['delta'] for p in rec['hands']),rec['delta'])
                self.assertEqual(sum(p['stake'] for p in rec['hands']),rec['stake'])
                self.assertEqual([p['cards'] for p in rec['hands']],[faces(b['cards']) for b in card['boxes']])
                self.assertLessEqual(len(g.view(card['id'])['history']),10)
