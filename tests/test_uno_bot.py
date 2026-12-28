"""Tactical bot inputs, deterministic endgames and optionally stacked turns."""

import random
import unittest
from unittest.mock import AsyncMock, patch

from core.hub import RoomManager
from games import get_factory
from games.base import GameError
from games.uno import choose_move, make_deck


def piece(kind, suit, tag=""):
    return {"id": suit + kind + tag, "c": suit, "v": kind}


class Tactics(unittest.TestCase):
    def choose(self, cards, legal, seats=2, remaining=1, **options):
        return choose_move(
            cards, legal, "R", seats, remaining, tactical=True, challenge=True, **options
        )

    def test_host_chooses_style_in_waiting_room(self):
        room, host = RoomManager().create_room("uno", get_factory("uno"), "杏子")
        self.addCleanup(room.cleanup)
        other = room.add_player("苹果")
        game = room.game
        self.assertEqual(game.options["bot"], 0)
        for pid, bot in [(other.id, 1), (host.id, 2), (host.id, "1")]:
            with self.assertRaises(GameError):
                game.set_options(pid, {"bot": bot})
        game.set_options(host.id, {"bot": 1})
        self.assertEqual(game.view(other.id)["options"]["bot"], 1)
        game.start()
        with self.assertRaises(GameError):
            game.set_options(host.id, {"bot": 0})

    def test_keep_the_turn_for_a_win(self):
        cards = [piece("9", "R"), piece("skip", "R")]
        chosen, color = self.choose(cards, cards, remaining=5)
        self.assertEqual(chosen, cards[1])
        self.assertIsNone(color)

    def test_defend_without_bluffing(self):
        cards = [piece("+4", "W"), piece("9", "R"), piece("rev", "R"), piece("3", "B")]
        self.assertEqual(self.choose(cards, cards[:3], seats=4)[0], cards[2])
        self.assertEqual(self.choose(cards, cards[:2], seats=4)[0], cards[1])

    def test_choose_longest_suit(self):
        cards = [piece("wild", "W"), piece("3", "G"), piece("6", "G"), piece("1", "Y")]
        self.assertEqual(self.choose(cards, cards[:1]), (cards[0], "G"))

    def test_only_public_request_or_skip_breaks_a_colour_tie(self):
        cards = [piece("wild", "W"), piece("1", "R"), piece("5", "G")]
        self.assertEqual(self.choose(cards, cards[:1], requested="R")[1], "G")
        self.assertEqual(self.choose(cards, cards[:1], missed="R")[1], "R")

    def test_skip_with_no_follow_up_can_force_an_unwanted_draw(self):
        cards = [piece("rev", "R"), piece("9", "B"), piece("5", "B")]
        pick, _ = self.choose(cards, cards[:2], remaining=6)
        self.assertEqual(pick, cards[1])

    def test_choices_never_leave_legal_subset(self):
        rng = random.Random(27)
        for n in range(1, 24):
            hand = make_deck()[:n]
            legal = rng.sample(hand, rng.randint(1, n))
            for tactical in (True, False):
                pick, color = choose_move(hand, legal, "R", 4, 3, tactical=tactical, challenge=True)
                self.assertIn(pick, legal)
                if pick["c"] == "W":
                    self.assertIn(color, "RYGB")
                else:
                    self.assertIsNone(color)


class InRoom(unittest.IsolatedAsyncioTestCase):
    def init_turn(self, style):
        room, host = RoomManager().create_room("uno", get_factory("uno"), "星光")
        self.addCleanup(room.cleanup)
        bot = room.add_ai()
        game = room.game
        game.set_options(host.id, {"bot": style})
        game._maybe_schedule_ai = lambda: None
        game.start()
        game.turn_order = [bot.id, host.id]
        game.discard = [piece("6", "R")]
        game.cur_color = "R"
        game.hands[host.id] = [piece("7", "B")]
        return game, bot.id, host.id

    async def test_catch_only_when_requested_and_on_turn(self):
        for style in (0, 1):
            game, bot, host = self.init_turn(style)
            game.hands[bot] = [piece("5", "R"), piece("1", "B")]
            with patch("games.uno.asyncio.sleep", new_callable=AsyncMock):
                await game._ai_turn(bot)
            self.assertEqual(len(game.hands[host]), 1 + 2 * style)
            self.assertEqual(game._cur_pid(), host)
            self.assertEqual(game.step, 1)
            self.assertIn(bot, game.uno_called)

    async def test_announce_even_when_last_card_was_just_drawn(self):
        game, bot, host = self.init_turn(1)
        game.hands[bot] = [piece("1", "B")]
        game.uno_called.update({bot, host})
        game.deck = [piece("3", "R")]
        with patch("games.uno.asyncio.sleep", new_callable=AsyncMock):
            await game._ai_turn(bot)
        self.assertEqual(game.step, 2)
        self.assertEqual(game.hands[bot], [piece("1", "B")])
        self.assertEqual(len(game.hands[host]), 1)
        self.assertIn(bot, game.uno_called)
        self.assertEqual(game._cur_pid(), host)

    async def test_cancel_follow_up_after_draw(self):
        game, bot, host = self.init_turn(0)
        game.hands[bot] = [piece("1", "B")]
        game.deck = [piece("9", "R")]

        async def pause(seconds):
            if seconds == 0.5:
                game.phase = "ended"

        with patch("games.uno.asyncio.sleep", new=pause):
            await game._ai_turn(bot)
        self.assertEqual(game.step, 1)
        self.assertEqual(len(game.hands[bot]), 2)
        self.assertEqual(game.stats[bot]["played"], 0)
