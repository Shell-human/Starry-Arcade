"""A new seat must not rewrite the finished team's roles or picture credits."""
from copy import deepcopy
from unittest import IsolatedAsyncioTestCase
from unittest.mock import patch

from core.hub import RoomManager
from games import get_factory


class SocialResultTests(IsolatedAsyncioTestCase):
    def table(self, key, n, **options):
        self.manager = RoomManager()
        room, self.host = self.manager.create_room(key, get_factory(key), "甲", options)
        self.addCleanup(room.cleanup)
        self.room = room
        for name in "乙丙丁"[:n - 1]:
            room.add_player(name)
        self.act(self.host, "start_game")
        return room.game

    def act(self, player, action, **data):
        if isinstance(player, str):
            player = self.room.get_player(player)
        error = self.manager.safe_handle_message(
            self.room, player, {"type": "action", "action": action, "data": data}
        )
        self.assertIsNone(error, action)

    def result(self, pid):
        state = self.room.build_state(pid)
        return deepcopy((state["game"], state["rounds"]))

    def replace(self, old, *, check_short_table=False):
        self.assertEqual(self.room.game.phase, "ended")
        records = {p.id: self.result(p.id) for p in self.room.players if p is not old}
        self.act(self.host, "kick", pid=old.id)
        if check_short_table:
            error = self.manager.safe_handle_message(
                self.room, self.host, {"type": "action", "action": "start_game"}
            )
            self.assertIn("两队", error)
        for pid, record in records.items():
            self.assertEqual(self.result(pid), record)

        new = self.room.add_player(old.name)
        self.assertNotEqual(new.id, old.id)
        self.assertEqual(self.result(new.id), ({"phase": "ended", "waiting_next": True}, None))
        for pid, record in records.items():
            self.assertEqual(self.result(pid), record)
        return new

    def reveal_assassin(self, game):
        captain = game.spymasters[game.turn_team]
        guesser = next(pid for pid, side in game.teams.items()
                       if side == game.turn_team and pid != captain)
        index = next(i for i, card in enumerate(game.cards) if card["role"] == "assassin")
        self.act(captain, "give_clue", word="山间的小木屋", num=1)
        self.act(guesser, "reveal", idx=index)

    async def test_codenames_captain_and_private_marks(self):
        game = self.table("codenames", 4)
        captain, marker = self.room.players[1:3]
        index = next(i for i, card in enumerate(game.cards) if card["role"] != "assassin")
        self.act(marker, "mark", idx=index)
        self.reveal_assassin(game)
        self.replace(captain)
        new = self.replace(marker)
        red = game.view(self.host.id)
        self.assertEqual(red["spymasters"]["blue"], captain.id)
        self.assertEqual(red["cards"][index]["marks"], [marker.name])
        self.assertEqual(red["cards"][index]["mark_ids"], [marker.id])
        self.assertEqual(game.view(self.room.players[1].id)["cards"][index]["marks"], [])

        self.act(self.host, "start_game")
        self.assertEqual(set(game.teams), {p.id for p in self.room.players})
        self.assertTrue(all(pid in game.teams for pid in game.spymasters.values()))
        self.assertFalse(self.room.waiting_next(new.id))
        self.assertEqual(game.history, [])

    async def test_fourth_guest_does_not_rewrite_coop(self):
        game = self.table("codenames", 3)
        self.reveal_assassin(game)
        before = self.result(self.host.id)
        fourth = self.room.add_player("丁")
        self.assertEqual(self.result(self.host.id), before)
        self.assertTrue(game.coop)
        self.assertEqual(set(game.teams.values()), {"red"})
        self.assertTrue(self.room.waiting_next(fourth.id))
        self.act(self.host, "start_game")
        self.assertFalse(game.coop)
        self.assertEqual(sorted(game.teams.values()), ["blue", "blue", "red", "red"])

    def score_wave(self, game, rounds):
        for _ in range(rounds):
            author = game.view(self.host.id)["psychic_id"]
            side = game.teams[author]
            friend = next(pid for pid, team in game.teams.items()
                          if pid != author and (game.options["mode"] == "coop" or team == side))
            target = game.view(author)["target"]
            self.act(author, "give_clue", clue="初春的早晨")
            self.act(friend, "move_dial", value=target)
            self.act(friend, "lock_guess", expected=target)
            self.act(self.host, "next_round")
        self.assertEqual(game.phase, "ended")
        return self.room.get_player(author)

    async def test_wave_last_author_for_returning_guests(self):
        with patch("games.wavelength.random.shuffle", lambda values: None):
            game = self.table("wavelength", 3, mode="coop", rounds=5)
        author = self.score_wave(game, 5)
        new = self.replace(author)
        view = game.view(self.host.id)
        self.assertEqual([p["id"] for p in view["players"] if p["is_psychic"]], [author.id])
        self.act(self.host, "start_game")
        self.assertIn(new.id, game.order)
        self.assertNotIn(author.id, game.teams)
        self.assertEqual(game.history, [])

    async def test_wave_failed_rematch_then_replace_red_guest(self):
        with patch("games.wavelength.random.shuffle", lambda values: None):
            game = self.table("wavelength", 4, mode="versus", target_score=6)
        author = self.score_wave(game, 3)
        self.assertEqual(game.teams[author.id], "red")
        new = self.replace(author, check_short_table=True)
        self.act(self.host, "start_game")
        self.assertEqual(game.teams[new.id], "red")
        self.assertNotIn(author.id, game.teams)
        self.assertEqual(set(game.order), {p.id for p in self.room.players})

    async def test_gallery_credits_survive_until_next_book(self):
        game = self.table("gartic", 3)
        author = self.room.players[1]
        for content in ("消失的橙子", "data:image/png;base64,AA==", "消失的苹果"):
            for player in self.room.players:
                self.act(player, "submit", content=content)
        for _ in range(len(game.order) * game.total_steps):
            self.act(self.host, "next_reveal")
        self.assertEqual(game.phase, "ended")
        old_book = game.book
        new = self.replace(author)
        chains = game.view(self.host.id)["all_chains"]
        pages = [page for chain in chains for page in chain["items"] if page["pid"] == author.id]
        self.assertEqual(len(pages), 3)
        self.assertTrue(all((page["name"], page["color"]) == (author.name, author.color)
                            for page in pages))
        self.assertEqual(chains[game.order.index(author.id)]["owner"], author.name)
        self.act(self.host, "start_game")
        self.assertIn(new.id, game.order)
        self.assertNotIn(author.id, game.order)
        self.assertNotEqual(game.book, old_book)
        self.assertNotIn("all_chains", game.view(new.id))
