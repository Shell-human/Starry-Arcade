"""State isolation and transitions behind the desktop and mobile room screens."""
import json
import unittest
from core.hub import RoomManager
from games import get_factory, CATALOG
from games.base import GameError


class PartyTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.mgr = RoomManager()
        self.addCleanup(self.mgr.stop_gc)

    def seats(self, gid, n, **options):
        r, _ = self.mgr.create_room(gid, get_factory(gid), '主持', options)
        for i in range(n - 1):
            r.add_player('玩家' + str(i))
        return r

    def action(self, r, action, **kwargs):
        return self.mgr.safe_handle_message(r, r.players[0], {'type': 'action', 'action': action, 'data': kwargs})

    async def test_switch_replay(self):
        for game in CATALOG:
            if game.get('client_only'):
                continue
            for sub in game.get('subgames', [None]):
                with self.subTest(game=game['id'], sub=sub):
                    r = self.seats('uno', 1)
                    r.add_ai()
                    self.assertIsNone(self.action(r, 'switch_game', game_id=game['id'], options={'subgame': sub} if sub else {}))
                    while len(r.players) < r.game.min_players:
                        r.add_player('玩家')
                    for _ in range(2):
                        self.assertIsNone(self.action(r, 'start_game'))
                        for player in r.human_players():
                            st = r.build_state(player.id)
                            self.assertNotIn('error', st['game'])
                            json.dumps(st, allow_nan=False)
                        self.assertIsNone(self.action(r, 'back_to_lobby'))
                        self.assertEqual(r.game.phase, 'lobby')
                    r.cleanup()

    async def test_keep_seats(self):
        r = self.seats('uno', 3)
        self.assertTrue(self.action(r, 'switch_game', game_id='board'))
        self.assertEqual(r.game_id, 'uno')
        self.assertIsNone(self.action(r, 'start_game'))
        self.assertTrue(self.action(r, 'kick', pid=r.players[1].id))
        self.assertTrue(self.action(r, 'start_game'))
        self.assertEqual(len(r.players), 3)

    async def test_small_table(self):
        r = self.seats('codenames', 2)
        g = r.game
        g.start()
        a, b = [p.id for p in r.players]
        self.assertTrue(g.coop)
        self.assertFalse(g.view(b)['is_spymaster'])
        with self.assertRaises(GameError):
            g.handle_action(b, 'become_spy', {})
        g.handle_action(a, 'give_clue', {'word': '室内场景', 'num': 1})
        red = next(i for i, c in enumerate(g.cards) if c['role'] == 'red')
        g.handle_action(b, 'reveal', {'idx': red})
        g.handle_action(b, 'end_turn', {})
        self.assertEqual(g.view(b)['red_left'], 8)
        self.assertEqual(g.view(b)['blue_left'], 7)
        self.assertEqual(g.turn_team, 'red')

    async def test_team_mark(self):
        r = self.seats('codenames', 4)
        g = r.game
        g.start()
        a, b = [p.id for p in r.players[2:]]
        g.handle_action(a, 'mark', {'idx': 2})
        self.assertTrue(g.view(a)['cards'][2]['marks'])
        self.assertFalse(g.view(b)['cards'][2]['marks'])

    async def test_alternate_teams(self):
        r = self.seats('wavelength', 5, mode='versus')
        g = r.game
        g.start()
        t = None
        for _ in range(6):
            psy = g._psychic_id()
            self.assertNotEqual(g.teams[psy], t)
            t = g.teams[psy]
            g.handle_action(psy, 'give_clue', {'clue':'凉爽'})
            opp = next(p.id for p in r.players if g.teams[p.id] != t)
            mate = next(p.id for p in r.players if g.teams[p.id] == t and p.id != psy)
            self.assertIsNone(g.view(mate)['target'])
            self.assertTrue(g.view(mate)['can_guess'])
            self.assertFalse(g.view(opp)['can_guess'])
            with self.assertRaises(GameError):
                g.handle_action(opp, 'lock_guess', {})
            g.handle_action(mate, 'move_dial', {'value': 100 - g.target if abs(50-g.target)>10 else 0})
            g.handle_action(mate, 'lock_guess', {})
            g.handle_action(psy, 'next_round', {})

    async def test_draw_bank(self):
        r = self.seats('draw_guess', 3, custom_only=True, custom_words='大象，苹果，午餐')
        g = r.game
        g.start()
        self.assertEqual(set(g.word_choices), {'大象', '苹果', '午餐'})
        for p in r.players:
            self.assertNotIn('custom_words', g.view(p.id)['options'])
        g.handle_action(g._cur_drawer(), 'choose_word', {'word':'苹果'})
        g.strokes = [{'gid': 1}]*3000
        other = next(p.id for p in r.players if p.id != g._cur_drawer())
        self.assertEqual(len(g.view(other)['strokes']), 3000)
        self.assertEqual(g.view(other)['word'], '')

    async def test_step_sync(self):
        r = self.seats('gartic', 2)
        g = r.game
        g.start()
        a, b = [p.id for p in r.players]
        g.handle_action(a, 'submit', {'content': '夜空', 'step': 1})
        g.handle_action(b, 'submit', {'content': '白天', 'step': 1})
        with self.assertRaises(GameError):
            g.handle_action(b, 'submit', {'content': '白天', 'step': 1})
        self.assertEqual(g.view(b)['prompt_item']['content'], '夜空')

    async def test_bomb_timeout_and_vote(self):
        r = self.seats('bombparty', 3)
        g = r.game
        g.start()
        prev = g._cur_pid()
        g._explode(prev, '超时')
        self.assertNotEqual(prev, g._cur_pid())
        target = g._cur_pid()
        g.handle_action(target, 'submit', {'word':'小小' + g.prompt_char})
        others = [p.id for p in r.players if p.id != target]
        g.handle_action(others[0], 'challenge', {})
        self.assertEqual(g.lives[target], 3)
        g.handle_action(others[1], 'challenge', {})
        self.assertEqual(g.lives[target], 2)

    async def test_avalon_end_seats(self):
        r = self.seats('avalon', 5)
        r.game.start()
        r.game.croom['data']['leader_idx'] = 4
        r.game.croom['phase'] = 'ended'
        r.remove_player(r.players[2].id)
        self.assertNotIn('error', r.build_state(r.host_id)['game'])

