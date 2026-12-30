"""Separate completed rounds from interruptions and later seat changes."""

import asyncio
import unittest
from unittest.mock import patch

from core.hub import Room
from games import get_factory
from games.base import GameError


class ArcadeReceipts(unittest.IsolatedAsyncioTestCase):
    def open_round(self, key, people=2, **options):
        room = Room("TEST", key, get_factory(key), options)
        self.addCleanup(room.cleanup)
        for index in range(people):
            room.add_player(f"朋友{index}")
        game = room.game
        if key == "drones":
            # Exercise the real referee boundary without starting a worker.
            game.begin()
            game.opponent()
        else:
            game.start()
        room.book.observe(room)
        return game

    def check_badge(self, game, expected):
        room = game.room
        self.assertEqual(game.phase, "ended")
        for _ in range(2):
            room.book.observe(room)
        for player in room.human_players():
            page = room.book.page(player.id)
            if expected is None:
                self.assertEqual(page["n"], 0)
                self.assertIsNone(room.book.summary(player.id))
            else:
                self.assertEqual(page["n"], 1)
                key, badge, _, humans = page["rows"][0]
                self.assertEqual((key, badge, humans), (room.tile_key, expected, len(room.human_players())))
                self.assertEqual(room.book.summary(player.id)["celebrate"], expected == "lead")

    async def test_drones_draw_and_cancellation_are_not_inferred_from_text(self):
        for count in (1, 2, 4):
            with self.subTest(humans=count):
                game = self.open_round("drones", count)
                game.end(-1, "结束")
                self.check_badge(game, "tie")
                game.begin()
                game.room.book.observe(game.room)
                game.end(None, "结束")
                game.room.book.observe(game.room)
                for player in game.room.human_players():
                    self.assertEqual(
                        game.room.book.summary(player.id), {"n": 1, "badge": None, "celebrate": False}
                    )

    async def test_billiards_draw_is_distinct_from_ending_practice(self):
        for count in (1, 2):
            game = self.open_round("billiards", count, rules="short")
            game.cap()
            self.check_badge(game, "tie")
        practice = self.open_round("billiards", 1, rules="practice")
        practice.handle_action(practice.seats[0], "resign", {})
        self.check_badge(practice, "done")

    async def test_join_after_practice_keeps_report_then_starts_two_player_table(self):
        game = self.open_round("billiards", 1, rules="practice", drill="line")
        room = game.room
        host = room.host_id
        game.handle_action(host, "resign", {})
        guest = room.add_player("同桌")
        self.assertEqual(room.build_state(host)["game"]["options"]["rules"], "practice")
        self.assertIsNone(room.book.summary(guest.id))
        game.start()
        self.assertEqual(game.mode, "short")
        self.assertEqual(game.options["rules"], "short")
        self.assertCountEqual(game.seats, [host, guest.id])
        self.assertEqual(game.bots, [False, False])

    async def test_tied_places_and_failed_challenges(self):
        with patch("games.ice_room.random.randint", return_value=1450):
            duel = self.open_round("icepop")
        for i in range(len(duel.boards)):
            duel.shoot(i, 0)
        duel._timeout()
        self.check_badge(duel, "lead")
        challenge = self.open_round("icepop", 1)
        challenge.shoot(0, 0, False)
        challenge._timeout()
        self.check_badge(challenge, "done")

        snake = self.open_round("snake")
        for pid, actor in snake.snakes.items():
            snake.handle_raw(pid, dict(type="sn_input", angle=actor["angle"] + .25))
        snake._step(snake.time_left)
        self.check_badge(snake, "lead")
        tank = self.open_round("tank")
        for vehicle in tank.tanks.values():
            tank._fire(vehicle)
        tank._victory()
        self.check_badge(tank, "lead")
        arena = self.open_round("bomberman")
        for actor in arena.actors.values():
            arena._place_bomb(actor)
            actor["alive"] = False
        arena._finish("classic")
        self.check_badge(arena, "tie")

    async def test_interrupted_ticks_do_not_create_receipts(self):
        for key in ("snake", "tank", "bomberman"):
            with self.subTest(game=key):
                game = self.open_round(key)
                with self.assertLogs("party-hub", level="ERROR"), patch.object(
                    game, "_step", side_effect=RuntimeError("interrupted tick")
                ):
                    await asyncio.sleep(0)
                await game.room.broadcast_state()
                self.check_badge(game, None)

    async def test_tetris_report_uses_original_players_until_rematch(self):
        game = self.open_round("tetris")
        room = game.room
        first, second = room.players
        game._step_player(first.id, key="L")
        game.handle_raw(
            second.id, dict(type="block_keys", seq=1, round=game.round, ops=["P"] * 24)
        )
        self.assertEqual(game.phase, "ended")
        before = room.build_state(first.id)["game"]["players"]
        self.assertEqual([p["id"] for p in before], [first.id, second.id])
        self.assertTrue(all(p["stats"] for p in before))
        third = room.add_player("新朋友")
        room.remove_player(second.id)
        after = room.build_state(first.id)
        self.assertEqual(after["game"]["players"], before)
        self.assertEqual(after["rounds"]["n"], 1)
        self.assertIsNone(room.book.summary(third.id))
        self.assertIsNone(room.book.summary(second.id))

        game.start()
        players = game.view(first.id)["players"]
        self.assertEqual([p["id"] for p in players], [first.id, third.id])
        self.assertTrue(all(p["stats"]["pieces"] == 0 for p in players))

class ClassicReceipts(unittest.TestCase):
    def play(self, key, count, **opts):
        room = Room("TEST", key, get_factory(key), opts)
        self.addCleanup(room.cleanup)
        ids = [room.add_player(f"朋友{i}").id for i in range(count)]
        room.game.start()
        room.book.observe(room)
        return room.game, ids

    def test_completed_low_scores_are_not_replaced_by_a_waiting_zero(self):
        game, ids = self.play("score", 2, order="low")
        room = game.room
        host, other = ids
        game.handle_action(host, "batch", {"deltas": {host: 1, other: 5}})
        game.handle_action(host, "finish_scores", {})
        guest = room.add_player("新朋友")
        before = room.build_state(host)
        self.assertEqual(before["rounds"]["badge"], "win")
        self.assertEqual([p["score"] for p in before["game"]["classic"]["players"]], [1, 5])
        self.assertTrue(room.build_state(guest.id)["game"]["waiting_next"])
        self.assertIsNone(room.book.summary(guest.id))
        self.assertEqual(room.book.page(host)["rows"][0][-1], 2)
        room.remove_player(other)
        self.assertEqual(room.build_state(host)["game"], before["game"])
        self.assertIsNone(game.view(other)["classic"])
        self.assertIsNone(room.book.summary(other))
        with self.assertRaises(GameError):
            game.handle_action(other, "start", {})
        with self.assertRaises(GameError):
            game.handle_action(host, "start", {"stamp": "expired"})
        game.handle_action(host, "start", {})
        live = game.view(host)["classic"]["players"]
        self.assertEqual([(p["id"], p["score"]) for p in live], [(host, 0), (guest.id, 0)])

    def test_heart_reveals_only_the_original_cards_then_deals_to_new_seat(self):
        game, ids = self.play("heart", 3)
        host = ids[0]
        for pid in ids:
            game.handle_action(pid, "hit", {})
        game.handle_action(host, "finish_scores", {})
        before = game.view(host)["classic"]
        guest = game.room.add_player("下一位")
        self.assertEqual(game.view(host)["classic"], before)
        self.assertEqual([p["id"] for p in before["players"]], ids)
        self.assertIsNone(game.view(guest.id)["classic"])
        with self.assertRaises(GameError):
            game.handle_action(ids[1], "start", {})
        game.start()
        live = game.view(guest.id)["classic"]["players"]
        self.assertEqual([p["id"] for p in live], [*ids, guest.id])
        self.assertTrue(all(p.get("card") for p in live[:-1]))
        self.assertNotIn("card", live[-1])

    def test_rejected_avalon_rematch_keeps_original_reveal_and_decisions(self):
        game, ids = self.play("avalon", 7, morgana=True, mordred=True)
        for pid in ids:
            game.handle_action(pid, "ready", {})
        for _ in range(5):
            table = game.view(ids[0])["classic"]
            leader = next(p["id"] for p in table["players"] if p["is_leader"])
            game.handle_action(leader, "propose", {"team": ids[:table["avalon"]["team_size"]]})
            for pid in ids:
                game.handle_action(pid, "vote", {"approve": False})
        self.assertEqual(game.phase, "ended")
        before = game.view(ids[0])["classic"]
        game.room.remove_player(ids[-1])
        with self.assertRaises(GameError):
            game.start()  # Three special evil roles no longer fit a six-player table.
        self.assertEqual(game.view(ids[0])["classic"], before)
        guest = game.room.add_player("新成员")
        game.start()
        replay = game.view(guest.id)["classic"]
        self.assertEqual([p["id"] for p in replay["players"]], [*ids[:-1], guest.id])
        self.assertFalse(replay["avalon"]["decisions"])
        self.assertTrue(all("role" not in p for p in replay["players"][:-1]))
