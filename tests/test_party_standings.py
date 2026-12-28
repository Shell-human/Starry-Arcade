"""Completed score sheets follow the participants, not the current room list."""

import unittest
from copy import deepcopy
from unittest.mock import patch

from core.hub import Room
from games import get_factory
from games.base import GameError


class PartyStandings(unittest.IsolatedAsyncioTestCase):
    def open_room(self, key, n=2, **options):
        room = Room("TEST", key, get_factory(key), options)
        self.addCleanup(room.cleanup)
        for i in range(n):
            room.add_player(f"选手{i}")
        room.game.start()
        room.book.observe(room)
        return room

    def change_seats(self, room, fields, remove=None):
        """Exercise both the live room and the separate, public game report."""
        host = room.host_id
        before = deepcopy(room.build_state(host))
        self.assertEqual(before["game"]["phase"], "ended")
        old = before["game"]["players"]
        self.assertCountEqual([p["id"] for p in old], [p.id for p in room.players])
        for player in old:
            self.assertEqual(set(player), {"id", "name", *fields})

        guest = room.add_player("下局加入")
        self.assertEqual(room.build_state(guest.id)["game"], {"phase": "ended", "waiting_next": True})
        self.assertEqual(room.build_state(host)["game"]["players"], old)
        room.remove_player(remove or room.players[1].id, voluntary=True)
        after = room.build_state(host)
        self.assertNotEqual(after["players"], before["players"])
        self.assertEqual(after["game"]["players"], old)
        self.assertEqual(after["game"]["winner"], before["game"]["winner"])
        self.assertEqual(after["rounds"], before["rounds"])
        self.assertIsNone(room.book.summary(guest.id))

        room.game.start()
        restarted = room.build_state(guest.id)["game"]
        self.assertNotIn("waiting_next", restarted)
        self.assertEqual(room.game.table_players(), room.players)
        if "players" in restarted:
            self.assertCountEqual([p["id"] for p in restarted["players"]], [p.id for p in room.players])
        return restarted

    async def test_coop_counts_a_midgame_friend_but_not_a_late_guest(self):
        room = self.open_room("minesweeper", 1, diff="easy")
        game = room.game
        friend = room.add_player("途中加入")
        game.handle_action(friend.id, "reveal", {"r": 0, "c": 0})
        for r in range(game.h):
            for c in range(game.w):
                if game.phase == "playing" and (r, c) not in game.mines:
                    game.handle_action(room.host_id, "reveal", {"r": r, "c": c})
        self.assertCountEqual(game.winner["ids"], [room.host_id, friend.id])
        fresh = self.change_seats(room, {"color", "points", "last", "stun_ms"})
        self.assertTrue(all(p["points"] == 0 and p["last"] is None for p in fresh["players"]))

    async def test_timed_out_mines_keep_their_original_report(self):
        room = self.open_room("minesweeper", diff="easy", mode="challenge")
        room.game.handle_action(room.host_id, "reveal", {"r": 0, "c": 0})
        room.game._expire()
        self.assertEqual(room.build_state(room.host_id)["rounds"]["badge"], "limit")
        self.change_seats(room, {"color", "points", "last", "stun_ms"})

    async def test_bomb_winner_can_leave_without_losing_their_row(self):
        room = self.open_room("bombparty", lives=1, kit=True)
        game = room.game
        game.order = [room.players[1].id, room.host_id]
        winner = game._cur_pid()
        game.handle_action(winner, "submit", {"word": game._answers(game.prompt_char)[0]})
        game._explode(game._cur_pid(), "超时")
        self.assertEqual(game.winner["id"], winner)
        fresh = self.change_seats(room, {"color", "is_ai", "lives", "words"}, remove=winner)
        self.assertTrue(all(p["lives"] == 1 for p in fresh["players"]))

    async def test_drawing_standings_keep_points_without_caching_the_word_bank(self):
        room = self.open_room("draw_guess", rounds=1, custom_words="青草，路灯，星星")
        game = room.game
        for _ in range(2):
            artist = game._cur_drawer()
            other = next(p.id for p in room.players if p.id != artist)
            game.handle_action(artist, "choose_word", {"word": game.word_choices[0]})
            game.handle_action(other, "guess", {"text": game.word})
            self.assertEqual(game.phase, "reveal")
            game._cancel_timer()
            with patch("games.draw_guess.asyncio.sleep"):
                await game._next_after_delay(game.round_num, game.drawer_idx)
        self.assertTrue(all(p["points"] > 0 for p in game.view(room.host_id)["players"]))
        self.assertNotIn("custom_words", game.view(room.host_id)["options"])
        fresh = self.change_seats(room, {"color", "points", "guessed", "is_drawer"})
        self.assertTrue(all(p["points"] == 0 for p in fresh["players"]))

    async def test_quiz_tie_excludes_the_late_zero_and_keeps_the_leaver(self):
        room = self.open_room("fibfinder", 3, rounds=2)
        game = room.game
        for turn in range(2):
            for p in room.players:
                game.handle_action(p.id, "lie", {"serial": game.serial, "skip": True})
            wrong = next(i for i, (_, text) in enumerate(game.choices) if text != game.truth)
            for p in room.players:
                game.handle_action(p.id, "vote", {"serial": game.serial, "choice": wrong})
            if turn == 0:
                game.handle_action(room.host_id, "next", {"serial": game.serial})
        self.assertIn("并列", game.winner)
        self.assertEqual(room.build_state(room.host_id)["rounds"]["badge"], "tie")
        fresh = self.change_seats(room, {"score"})
        self.assertNotIn("players", fresh)
        self.assertEqual(fresh["history"], [])

    async def test_radio_keeps_the_winning_or_tied_teams_until_restart_succeeds(self):
        for tie in (False, True):
            with self.subTest(tie=tie):
                room = self.open_room("encrypto", 4)
                game = room.game
                for turn in range(1, 17):
                    game.handle_action(game.writer, "signal", {
                        "serial": game.serial, "clues": ["Alpha", "Bravo", "Charlie"],
                    })
                    for team in (game.active, 1 - game.active):
                        if turn < 3 and team != game.active:
                            continue
                        solver = next(pid for pid in game.teams[team] if pid != game.writer)
                        correct = team == game.active if tie else team == 1
                        digits = game.answer if correct else game.answer[::-1]
                        game.handle_action(solver, "guess", {"serial": game.serial, "digits": digits})
                    if game.phase == "ended":
                        break
                    game.handle_action(room.host_id, "next", {"serial": game.serial})
                self.assertEqual(game.phase, "ended")
                self.assertEqual(game.winning_team, None if tie else 1)
                before = deepcopy(room.build_state(room.host_id)["game"])
                for p in before["players"]:
                    self.assertEqual(set(p), {"id", "name"})
                leaving = room.players[1].id
                remaining = room.players[3].id
                room.remove_player(leaving, voluntary=True)
                with self.assertRaises(GameError):
                    game.start()
                guest = room.add_player("补位")
                self.assertEqual(room.build_state(room.host_id)["game"], before)
                self.assertEqual(room.book.summary(remaining)["badge"], "tie" if tie else "team")
                self.assertEqual(room.build_state(guest.id)["game"], {"phase": "ended", "waiting_next": True})
                game.start()
                fresh = room.build_state(guest.id)["game"]
                self.assertEqual(fresh["teams"][1], [remaining, guest.id])
                self.assertNotIn("all_words", fresh)
                self.assertNotIn("players", fresh)
                self.assertNotIn("winning_team", fresh)
                self.assertEqual(fresh["archive"], [])

    async def test_kart_reports_the_old_trial_but_restarts_as_multiplayer(self):
        # Drive the match lifecycle here. The separate engine tests cover the worker.
        with patch("games.partyplus.PitPartyGame._race"):
            room = self.open_room("pitparty", 1, trial=True, map="islet")
            game = room.game
            await game.tasks[-1]
            game.phase = "ended"
            game.results = [{"id": room.host_id, "time": 37333}]
            game.winner = "计时完成"
            original = deepcopy(room.build_state(room.host_id)["game"])
            self.assertTrue(original["options"]["trial"])
            for attempt in range(2):
                guest = room.add_player("赛车手")
                self.assertEqual(room.build_state(room.host_id)["game"]["options"], original["options"])
                self.assertTrue(room.waiting_next(guest.id))
                if attempt == 0:
                    room.remove_player(guest.id)
                    self.assertEqual(room.build_state(room.host_id)["game"]["options"], original["options"])
            self.assertEqual(room.book.summary(room.host_id)["badge"], "clear")
            game.start()
            await game.tasks[-1]
            fresh = room.build_state(guest.id)["game"]
            self.assertFalse(fresh["options"]["trial"])
            self.assertEqual(len(fresh["roster"]), 2)
            self.assertEqual(fresh["results"], [])
