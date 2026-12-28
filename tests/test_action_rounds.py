"""Authoritative simulation and rematch checks for the three optional rulesets."""
import unittest

from core.hub import Room
from games import get_factory
from games.base import GameError


class ActionRounds(unittest.IsolatedAsyncioTestCase):
    def game(self, gid, **options):
        room = Room("TEST", gid, get_factory(gid), options)
        self.addCleanup(room.cleanup)
        for i in range(2):
            room.add_player(f"P{i}")
        room.game.start()
        return room.game

    async def test_classic_stays_default(self):
        snake = self.game("snake")
        tank = self.game("tank")
        artillery = self.game("artillery")
        for game in (snake, tank, artillery):
            self.assertEqual(game.options["mode"], "classic")
        self.assertEqual(snake.time_left, 90)
        snake._step(1/30)
        self.assertIsNone(snake._snapshot()["comet"])
        self.assertEqual(tank.options["target_kills"], 7)
        self.assertIsNone(tank._snapshot()["zone"])
        self.assertEqual(artillery.gravity, 260)

    async def test_nearest_snake_gets_one_star_and_free_boost(self):
        game = self.game("snake", mode="comet", duration=30)
        a, b = game.snakes.values()
        # Both snakes are actively steering when they reach the same star.
        for s in (a, b):
            game.handle_raw(s["id"], {"type": "sn_input", "angle": s["angle"] + .25})
        cx, cy = game.comet["x"], game.comet["y"]
        a["segs"][0] = [cx - 22, cy]
        b["segs"][0] = [cx + 5, cy]
        game._take_comet()
        game._take_comet()
        self.assertEqual((a["score"], b["score"], b["stars"]), (0, 100, 1))
        self.assertEqual(game.comet_wait, 4)
        self.assertEqual(b["surge"], 3)
        self.assertIsNone(game.comet)
        game.foods = [dict(x=50, y=50, v=1) for _ in range(60)]
        b["target_len"] = 12
        game.handle_raw(b["id"], {"type":"sn_input", "boost":True})
        game._step(1/30)
        self.assertTrue(b["boost"])
        self.assertEqual(b["target_len"], 12)
        game._move_comet(4)
        self.assertNotEqual((cx, cy), (game.comet["x"], game.comet["y"]))
        game.start()
        self.assertEqual(game.time_left, 30)
        self.assertTrue(all(s["stars"] == s["surge"] == 0 for s in game.snakes.values()))

    async def test_equal_scores_are_tied(self):
        game = self.game("snake")
        game.time_left = .01
        game._step(1/30)
        self.assertEqual(game.phase, "ended")
        self.assertIsNone(game.winner["id"])
        self.assertTrue(all(p.score == 0 for p in game.room.players))

    async def test_zone_stops_when_contested_then_resets_on_rematch(self):
        game = self.game("tank", mode="control", target_kills=3)
        a, b = game.tanks.values()
        a.update(x=378, y=280)
        game._move(a, 1, 0, 2)
        self.assertEqual(a["x"], 380)
        game._update_zone(5)
        self.assertEqual(a["points"], 30)
        self.assertEqual(game._snapshot()["zone"]["owner"], a["id"])
        b.update(x=420, y=280)
        game._update_zone(10)
        self.assertTrue(game.contested)
        self.assertIsNone(game.zone_owner)
        self.assertEqual((a["points"], b["points"]), (30, 0))
        b["alive"] = False
        game._update_zone(5)
        self.assertEqual(game.phase, "ended")
        self.assertEqual(game.winner["id"], a["id"])
        self.assertEqual(game.room.get_player(a["id"]).score, 10)
        game.start()
        self.assertIsNone(game.winner)
        self.assertIsNone(game.zone_owner)
        self.assertTrue(all(t["points"] == 0 for t in game.tanks.values()))

    async def test_corner_hit_on_steel_and_brick(self):
        game = self.game("tank")
        owner = next(iter(game.tanks))
        game.map[4][5] = game.map[5][4] = 0
        for tile in (1, 2):
            game.map[5][5] = tile
            shot = dict(x=198, y=198, vx=120, vy=120, life=2, bounces=1, owner=owner)
            game.bullets = [shot]
            game._step(1/30)
            if tile == 1:
                self.assertEqual((shot["vx"], shot["vy"], shot["bounces"]), (-120, -120, 0))
                self.assertEqual(game.events[-1]["k"], "ricochet")
            else:
                self.assertFalse(game.bullets)
                self.assertEqual(game.map[5][5], 0)
                self.assertEqual(game.events[-1]["k"], "brick")

    async def test_lunar_flight_and_ammunition_reset(self):
        game = self.game("artillery", mode="lunar")
        first = game._cur_pid()
        self.assertEqual((game.gravity, game.wind), (150, 0))
        game.handle_action(first, "fire", {"angle":45, "power":35, "ammo":"triple"})
        self.assertEqual(len(game.last_shots), 3)
        self.assertEqual(game.wind, 0)
        self.assertEqual(game.units[first]["ammo"]["triple"], 2)
        game.start()
        self.assertEqual(game.units[first]["ammo"]["triple"], 3)
        self.assertEqual(game.last_shots, [])
        self.assertEqual(game.shot_seq, 0)
        self.assertEqual((game.gravity, game.wind), (150, 0))

    async def test_artillery_move_checks_full_path_before_consuming_fuel(self):
        game = self.game("artillery")
        pid = game._cur_pid()
        unit = game.units[pid]
        start = unit["x"]
        game.terrain[start + 10] = 440
        with self.assertRaises(GameError):
            game.handle_action(pid, "move", {"dx":20})
        self.assertEqual((unit["x"], game.fuel), (start, 70))
        unit["hp"] = 1
        hits = game._apply_explosion(start, unit["y"]-10, "normal")
        self.assertEqual(hits[0]["dmg"], 1)
        self.assertFalse(unit["alive"])
