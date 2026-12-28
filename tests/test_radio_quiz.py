"""Two live party tables. Check draft isolation, timeouts, decks and settlement."""
from unittest import IsolatedAsyncioTestCase
import time

from core.hub import Room
from games import get_factory
from games.base import GameError
from games.partyplus import (WORDS, FACTS, TOPICS, TOPIC_OF, answer_key, visible_number)


class PartyGames(IsolatedAsyncioTestCase):
    def table(self, key, n=4, **opts):
        room = Room('LOCAL', key, get_factory(key), opts)
        self.addCleanup(room.cleanup)
        players = [room.add_player(f'玩家{i}').id for i in range(n)]
        g = room.game
        g.start()
        return g, players

    def act(self, g, pid, cmd, **params):
        g.handle_action(pid, cmd, {'serial':g.serial, **params})

    async def test_deck_coverage(self):
        self.assertEqual(len(FACTS),144)
        self.assertEqual(len(TOPIC_OF),len(FACTS))
        self.assertEqual(len(WORDS),len(set(WORDS)))
        for topic, deck in TOPICS.items():
            self.assertGreaterEqual(len(deck),36)
            for prompt,*choices in deck:
                self.assertEqual(prompt.count('____'),1)
                self.assertEqual(len(choices),3)
                self.assertEqual(len({answer_key(choice) for choice in choices}),3)
                self.assertTrue(all(answer_key(choice) for choice in choices))
                self.assertEqual(TOPIC_OF[prompt],topic)
                self.assertEqual([answer_key(x) for x in choices],[answer_key(visible_number(x)) for x in choices])
        for arabic,chinese in [('０','零'),('12','一十二'),('２','两'),('107','一百零七'),
                               ('１０１０','一千零一十'),('2500','二千五百')]:
            self.assertEqual(answer_key(arabic),answer_key(chinese))
            self.assertEqual(visible_number(arabic),visible_number(chinese))
        self.assertEqual(visible_number('两只鞋'),'两只鞋')
        self.assertEqual(visible_number('Team-B'),'Team-B')
        for category in ['mixed', *TOPICS]:
            g,_=self.table('fibfinder',deck=category,rounds=8)
            for _ in range(45):
                before=g._recent[:]
                g.start()
                self.assertEqual(len(set(row[0] for row in g.deck)),8)
                self.assertTrue(all(row[0] not in before for row in g.deck))
                self.assertEqual({TOPIC_OF[row[0]] for row in g.deck},
                                 set(TOPICS) if category=='mixed' else {category})

    async def test_quip(self):
        g,ids=self.table('fibfinder',n=12,rounds=2,finale=True)
        previous=g.serial
        for mult in [1,2]:
            self.assertEqual(g.multiplier,mult)
            for key in ['truth','spares','choices','lies','votes','rows']:
                self.assertNotIn(key,g.view(ids[0]))
            with self.assertRaises(GameError):
                self.act(g,ids[0],'lie',text=g.truth)
            self.act(g,ids[0],'lie',text='全场的答案')
            with self.assertRaises(GameError):
                self.act(g,ids[1],'lie',text='全场的 答案！')
            self.assertIsNone(g.view(ids[1])['mine'])
            for pid in ids[1:]:
                self.act(g,pid,'lie',skip=True)
            self.assertEqual(len(g.choices),3)
            options = g.view(ids[0])['choices']
            self.assertTrue(all(set(row)=={'text','own'} for row in options))
            mine = next(i for i,r in enumerate(options) if r['own'])
            self.assertFalse(any(r['own'] for r in g.view(ids[1])['choices']))
            with self.assertRaises(GameError):
                self.act(g,ids[1],'vote',choice=mine,serial=previous)
            with self.assertRaises(GameError):
                self.act(g,ids[0],'vote',choice=mine)
            self.act(g,ids[0],'vote',choice=g.choices.index((None,g.truth)))
            self.assertIsNone(g.view(ids[1])['vote'])
            self.assertNotIn('votes',g.view(ids[1]))
            for pid in ids[1:]:
                self.act(g,pid,'vote',choice=mine)
            self.assertEqual(g.archive[-1]['delta'][ids[0]],6500*mult)
            self.assertEqual(sum(g.archive[-1]['delta'].values()),6500*mult)
            if mult==1:
                self.act(g,ids[0],'next')
        self.assertEqual(g.phase,'ended')
        self.assertEqual(g.room.players[0].score,19500)
        g.start()
        self.assertEqual(g.room.players[0].score,0)
        self.assertEqual(g.view(ids[0])['history'],[])

    async def test_radio_personal_drafts(self):
        g,ids=self.table('encrypto',n=8,fast=True,fresh=True)
        previous=g.serial
        self.assertAlmostEqual(g.expires/1000-time.time(),45,delta=1)
        self.assertFalse(any('answer' in g.view(p) for p in ids if p!=g.writer))
        self.assertTrue(all('all_words' not in g.view(p) for p in ids))
        self.assertTrue(all(g.view(p)['words']==g.words[int(p in g.teams[1])] for p in ids))
        good=['窗边的雾','厨房里的灯','橘子汽水']
        self.act(g,g.writer,'clue_draft',clues=good)
        self.assertEqual(g.partial,good)
        self.act(g,g.writer,'clue_draft',clues=['后窗',g.words[0][0],'后窗。'])
        self.assertEqual(g.partial,['后窗','',''])
        self.assertTrue(all('issues' not in g.view(p) for p in ids if p!=g.writer))
        self.assertTrue(g.view(g.writer)['issues'][1])
        g._transmit()
        self.assertEqual(g.clues,['后窗','—','—'])
        self.assertAlmostEqual(g.expires/1000-time.time(),35,delta=1)
        a,b,c=g.teams[0][1:]
        with self.assertRaises(GameError):
            self.act(g,a,'draft',serial=previous,digits=[1])
        with self.assertRaises(GameError):
            self.act(g,g.writer,'guess',digits=g.answer)
        with self.assertRaises(GameError):
            self.act(g,ids[1],'guess',digits=g.answer)
        self.act(g,a,'draft',digits=g.answer)
        self.act(g,b,'draft',digits=[1])
        self.assertEqual(g.view(c)['drafts'][a],g.answer)
        self.assertNotIn('drafts',g.view(g.writer))
        self.assertEqual(g.view(ids[1])['drafts'],{})
        g._reveal()
        self.assertEqual(g.archive[-1]['own'],g.answer)
        self.act(g,ids[0],'next')
        self.act(g,g.writer,'signal',clues=good)
        self.act(g,g.teams[1][1],'guess',digits=g.answer)
        self.act(g,ids[0],'next')
        with self.assertRaises(GameError):
            self.act(g,g.writer,'signal',clues=['后窗！','霜白','柠黄'])
        self.assertFalse(g.partial[0])
        self.act(g,g.writer,'signal',clues=good)
        self.assertTrue(g.view(ids[1])['can_guess'])
        self.act(g,ids[1],'guess',digits=g.answer)
        self.act(g,c,'guess',digits=g.answer)
        self.assertEqual(g.stats,[[0,0],[1,0]])

    async def test_stalemate(self):
        g,ids=self.table('encrypto')
        for turn in range(1,17):
            self.assertEqual(g.turn,turn)
            self.act(g,g.writer,'signal',clues=['信号甲','信号乙','信号丙'])
            for i in (g.active,1-g.active):
                if turn<3 and i!=g.active:
                    continue
                who=next(pid for pid in g.teams[i] if pid!=g.writer)
                self.act(g,who,'guess',digits=g.answer if i==g.active else g.answer[::-1])
            if turn<16:
                self.act(g,ids[0],'next')
        self.assertEqual(g.phase,'ended')
        self.assertEqual(g.winner,'两队平局')
        self.assertEqual(g.view(ids[-1])['all_words'],g.words)
        before=g.words
        g.start()
        self.assertFalse(set(before[0]+before[1])&set(g.words[0]+g.words[1]))
        self.assertEqual(g.archive,[])
        self.assertNotIn('all_words',g.view(ids[0]))

    async def test_sparse_drafts_cannot_replace_a_complete_submission(self):
        g,ids=self.table('encrypto',n=8)
        self.act(g,g.writer,'signal',clues=['测试甲','测试乙','测试丙'])
        first,second,third=g.teams[0][1:]
        self.act(g,first,'draft',digits=g.answer)
        self.act(g,second,'draft',digits=[0,0,3])
        self.assertEqual(g.view(third)['drafts'][second],[0,0,3])
        self.assertEqual(g.view(g.teams[1][0])['drafts'],{})
        for partial in ([0,0,3],[2,0,3],[False,0,3],[0,4,4],[5,1,2],[]):
            with self.assertRaises(GameError):
                self.act(g,first,'guess',digits=partial)
        self.assertEqual(g.view(third)['drafts'][first],g.answer)
        with self.assertRaises(GameError):
            self.act(g,second,'draft',digits=[2,0,2])
        g._reveal()
        self.assertEqual(g.archive[-1]['own'],g.answer)
        self.act(g,ids[0],'next')
        self.act(g,g.writer,'signal',clues=['测试丁','测试戊','测试己'])
        self.act(g,g.teams[1][1],'draft',digits=[4,0,1])
        g._reveal()
        self.assertEqual(g.archive[-1]['own'],[])
