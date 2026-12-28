"""Check round continuity, controls and the public fields used by arcade HUDs."""
import unittest
from unittest.mock import patch

from core.hub import Room
from games import get_factory


class ArcadeTests(unittest.IsolatedAsyncioTestCase):
    def room(self, gid, count=2):
        room = Room("TEST", gid, get_factory(gid))
        for i in range(count):
            room.add_player(f"P{i}")
        self.addCleanup(room.cleanup)
        room.game.start()
        return room.game, room.players[0].id

    async def test_checkpoint_for_rejoining_player(self):
        game, pid = self.room("tetris")
        initial = game.view(pid)["progress"]
        keys = ["L", "CW", "P", "H", "R"]
        packet = dict(type="block_keys", seq=1, round=game.round, ops=keys)
        game.handle_raw(pid, packet)
        own = game.view(pid)
        self.assertEqual(sum(bool(c) for c in own["players"][0]["grid"]), 4)
        self.assertEqual(own["progress"]["draws"], 3)
        self.assertEqual(own["progress"]["hold"], initial["next"][0])
        self.assertEqual(own["progress"]["cur"]["type"], initial["next"][1])
        self.assertEqual(own["progress"]["seq"], 5)
        self.assertEqual(own["progress"]["pending"], [])
        self.assertEqual(game.view(game.room.players[1].id)["progress"]["seq"], 0)
        game.start()
        game.handle_raw(pid, packet)
        self.assertEqual(game.view(pid)["progress"]["seq"], 0)
        self.assertFalse(any(game.view(pid)["players"][0]["grid"]))

    async def test_blast_warning_and_shrink(self):
        game, pid = self.room("bomberman")
        game._place_bomb(game.actors[pid])
        snap = game._snapshot()
        self.assertEqual(snap["actors"][0]["available"], 0)
        self.assertEqual(snap["bombs"][0]["range"], 2)
        self.assertIsNone(snap["closing"])
        game.elapsed = 69
        self.assertEqual(game._snapshot()["closing"], (1, 1))

    async def test_snake_boost_and_respawn(self):
        game, pid = self.room("snake")
        game.handle_raw(pid, {"type": "sn_input", "boost": True})
        game._step(1 / 30)
        self.assertTrue(game._snapshot()["snakes"][0]["boost"])
        game._kill_snake(game.snakes[pid])
        self.assertGreater(game._snapshot()["snakes"][0]["respawn"], 0)
        game._respawn(game.snakes[pid])
        self.assertEqual(game.snakes[pid]["boost_acc"], 0)
        self.assertEqual(game._snapshot()["snakes"][0]["length"], 16)

    async def test_tank_ai_respects_bush_until_firing(self):
        game, pid = self.room("tank")
        target, observer = game.tanks.values()
        game.map[1][1] = 3
        before = observer["angle"]
        game._update_ai(observer, 1 / 30)
        self.assertEqual(before, observer["angle"])
        game._fire(target)
        game._update_ai(observer, 1 / 30)
        self.assertNotEqual(before, observer["angle"])
        self.assertFalse(game._snapshot()["tanks"][0]["in_bush"])

    async def test_fuel_and_suicide_do_not_skip_next_player(self):
        game, pid = self.room("artillery", 4)
        current, upcoming = game.order[:2]
        old_x = game.units[current]["x"]
        game.fuel = 3
        game.handle_action(current, "move", {"dx": 20})
        self.assertEqual(game.units[current]["x"], old_x + 3)
        self.assertEqual(game.fuel, 0)
        game.units[current]["hp"] = 1
        shell = {"exploded": True, "hx": old_x + 3, "hy": game.units[current]["y"], "pts": [[0, 0]]}
        with patch.object(game, "_simulate_projectile", return_value=shell):
            game.handle_action(current, "fire", {"angle": 40, "power": 50})
        self.assertFalse(game.units[current]["alive"])
        self.assertEqual(game._cur_pid(), upcoming)
