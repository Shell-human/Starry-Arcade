"""Finished teams survive a seat change until a new round really starts."""

from copy import deepcopy
import unittest

from core.hub import Room, RoomManager
from games import get_factory
from games.bomberman import STAR_GOAL


class ArcadeResultSeats(unittest.IsolatedAsyncioTestCase):
    def room(self, key, n=4, **options):
        self.manager = RoomManager()
        r = Room("TEST", key, get_factory(key), options)
        self.addCleanup(r.cleanup)
        for i in range(n):
            r.add_player(f"P{i}")
        return r

    def send(self, r, action, **data):
        message = {"type": "action", "action": action, "data": data}
        return self.manager.safe_handle_message(r, r.players[0], message)

    def replace_winner(self, r, leaving, key, expected):
        self.assertEqual(r.game.phase, "ended")
        self.assertIn(leaving, r.game.winner["ids"])
        winners = deepcopy(r.game.winner)
        remaining = [p.id for p in r.players if p.id != leaving]

        def check_results():
            for pid in remaining:
                view = r.build_state(pid)["game"]
                self.assertEqual(view["winner"], winners)
                self.assertEqual(view[key], expected)
                self.assertEqual(view["my_team"], expected[pid])

        check_results()
        self.assertIsNone(self.send(r, "remove_player", pid=leaving))
        check_results()
        # A failed three-player rematch must not overwrite the previous teams.
        self.assertTrue(self.send(r, "start_game"))
        check_results()
        joined = r.add_player("Next")
        self.assertTrue(r.build_state(joined.id)["game"]["waiting_next"])
        check_results()
        self.assertIsNone(self.send(r, "start_game"))
        next_view = r.build_state(joined.id)["game"]
        self.assertEqual(next_view["phase"], "playing")
        self.assertEqual(set(next_view[key]), {p.id for p in r.players})
        self.assertEqual(next_view["my_team"], next_view[key][joined.id])

    async def test_rescue_preserves_swapped_teams_until_rematch(self):
        r = self.room("bomberman", mode="relay")
        host, leaving, _, _ = [p.id for p in r.players]
        self.assertIsNone(self.send(r, "swap", a=host, b=leaving))
        selected = r.build_state(host)["game"]["teams"]
        self.assertEqual(selected[leaving], "lagoon")
        self.assertIsNone(self.send(r, "start_game"))
        g = r.game
        for actor in g.actors.values():
            g.handle_action(actor["id"], "bomb", {})
        g._step(1 / 30)
        self.assertEqual(len(g.bombs), len(g.actors))
        for actor in g.actors.values():
            actor["alive"] = actor["team"] == selected[leaving]
        g._finish("relay")
        self.replace_winner(r, leaving, "teams", selected)

    async def test_star_match_does_not_add_late_joiner_to_previous_round(self):
        r = self.room("bomberman", n=2, mode="stars")
        self.assertIsNone(self.send(r, "start_game"))
        host = r.host_id
        r.game._place_bomb(r.game.actors[host])
        r.game.actors[host]["points"] = STAR_GOAL
        r.game._finish("stars")
        self.assertIn(host, r.game.winner["ids"])
        expected = {p.id: "" for p in r.players}
        r.add_player("Next")
        self.assertEqual(r.build_state(host)["game"]["teams"], expected)

    async def test_artillery_preserves_original_sides_until_rematch(self):
        r = self.room("artillery", match="team", seconds=0)
        leaving = r.players[1].id
        self.assertIsNone(self.send(r, "start_game"))
        g = r.game
        expected = {pid: u["side"] for pid, u in g.units.items()}
        # Play through the random order once before resolving both sides.
        for _ in g.order:
            pid = g._cur_pid()
            g._move(pid, 2)
            g._skip(pid)
        for unit in g.units.values():
            unit["alive"] = unit["side"] == expected[leaving]
        g._next_turn_setup()
        self.replace_winner(r, leaving, "seats", expected)

    async def test_solo_does_not_publish_previous_team_choices(self):
        r = self.room("artillery", match="team", seconds=0)
        self.assertIsNone(self.send(r, "set_options", match="solo"))
        self.assertIsNone(self.send(r, "start_game"))
        for _ in r.game.order:
            if r.game._cur_pid() == r.host_id:
                break
            r.game._skip(r.game._cur_pid())
        self.assertEqual(r.game._cur_pid(), r.host_id)
        r.game._move(r.host_id, 2)
        for unit in r.game.units.values():
            unit["alive"] = unit["id"] == r.host_id
        r.game._next_turn_setup()
        view = r.build_state(r.host_id)["game"]
        self.assertEqual(view["phase"], "ended")
        self.assertIn(r.host_id, view["winner"]["ids"])
        self.assertEqual(view["seats"], {})
        self.assertIsNone(view["my_team"])
