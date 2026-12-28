"""Room and wire invariants for the shared 30 Hz sports referee."""

import asyncio
import time
import unittest
from unittest.mock import AsyncMock, patch

from core.hub import Room
from games import get_factory
from games.base import GameError


class SportsProtocol(unittest.IsolatedAsyncioTestCase):
    async def test_shutdown_releases_active_races_before_runner_wait(self):
        # Some runners wait for tasks created during a match before they
        # invoke on_cleanup. Neither referee may keep that wait open.
        from core.hub import RoomManager
        from games.sports import _REFEREE
        from server import create_app

        manager = RoomManager()
        with patch("server.RoomManager", return_value=manager):
            app = create_app()
        app.freeze()
        await app.startup()
        self.addAsyncCleanup(app.cleanup)
        race, host = manager.create_room("webracing", get_factory("webracing"), "驾驶员")
        kart, _ = manager.create_room("pitparty", get_factory("pitparty"), "车手")
        host.connected = True
        with patch.object(_REFEREE, "register"):
            race.game.start()
        token = race.game.token
        _REFEREE.matches[token] = race.game
        self.addCleanup(_REFEREE.matches.pop, token, None)
        worker = kart.game.spawn(asyncio.Event().wait())
        await asyncio.sleep(0)
        self.assertFalse(worker.done())
        await app.shutdown()
        await asyncio.sleep(0)
        self.assertTrue(worker.cancelled())
        self.assertNotIn(token, _REFEREE.matches)
        self.assertTrue(race.closed and kart.closed)
        self.assertFalse(manager.rooms)

    def session(self, key="webracing", n=2):
        room = Room("TEST", key, get_factory(key))
        self.addCleanup(room.cleanup)
        for i in range(n):
            room.add_player(f"P{i}").connected = True
        game = room.game
        with patch("games.sports._REFEREE.register"):
            game.start()
        return game, [p.id for p in room.players]

    def raw(self, game, seat, mask):
        return game.handle_raw(seat, {"type": "sport_input", "round": game.token, "mask": mask})

    async def test_field_wait_for_both_then_release_on_disconnect(self):
        g, (p, q) = self.session("websoccer")
        self.assertEqual(g.command(time.monotonic())[1], -1)
        self.raw(g, p, 18)
        self.assertEqual(g.command(time.monotonic())[1], -1)
        self.raw(g, q, 33)
        now = time.monotonic()
        self.assertEqual(g.command(now)[1], (3 << 24) | 18 | (33 << 6))
        g.room.get_player(q).connected = False
        g.on_disconnect(q)
        self.assertEqual(g.command(now + 0.8)[1], (1 << 24) | 18)
        self.assertEqual(g.command(now + 3)[1], 0)
        self.assertEqual(g.command(now + 8)[1], 0)
        self.raw(g, p, 18)
        self.assertEqual(g.command(time.monotonic())[1], (1 << 24) | 18)
        g.room.get_player(q).connected = True
        self.raw(g, q, 16)
        self.assertEqual(g.command(time.monotonic())[1], (3 << 24) | 18 | (16 << 6))

    async def test_grid_assignment_survives_stale_input_disconnect_and_rejoin(self):
        g, (p, q) = self.session()
        self.assertEqual(g.params["manual"], 2)
        self.assertNotIn("guided", g.params)
        self.assertEqual(g.params["humans"], [True, True])
        self.assertEqual(g.command(time.monotonic())[1], -1)
        self.raw(g, p, 18)  # A cached client may still request the old pilot.
        self.raw(g, q, 24)
        seats = 3 << 24
        self.assertEqual(g.command(time.monotonic())[1], seats | 16 | (24 << 6))
        g.frame = 1
        now = time.monotonic()
        self.assertEqual(g.command(now + 0.7)[1], seats)
        self.raw(g, q, 16)
        self.raw(g, q, 20)
        g.room.get_player(q).connected = False
        g.on_disconnect(q)
        self.assertEqual(g.command(now + 20)[1], seats)
        self.assertFalse(g.queues[1])
        g.room.get_player(q).connected = True
        self.assertEqual(g.command(time.monotonic())[1], seats)
        self.raw(g, q, 20)
        self.assertEqual(g.command(time.monotonic())[1], seats | (20 << 6))
        g.room.remove_player(q, voluntary=True)
        self.assertEqual(g.command(time.monotonic())[1], seats)
        self.assertEqual(g.command(now + 100)[1], seats)

    async def test_racing_timeout_has_no_winner_or_points(self):
        game, _ = self.session("webracing", 4)
        game.accept(
            10800, 15 << 24, None, None,
            dict(winner=-1, timeout=True, scores=[1, 2, 3, 4]),
        )
        self.assertEqual(game.phase, "ended")
        self.assertEqual(game.winner, {"name": "无人完赛 · 达到时间上限", "id": None})
        self.assertTrue(all(p.score == 0 for p in game.room.players))

    async def test_racing_no_contest_is_not_a_win_or_draw(self):
        game, _ = self.session("webracing", 4)
        game.accept(
            1830, 15 << 24, None, None,
            dict(winner=-1, noContest=True, timeout=False, scores=[1, 2, 3, 4]),
        )
        self.assertEqual(game.winner, {"name": "无人参赛 · 试试自己转向", "id": None})
        self.assertTrue(all(p.score == 0 for p in game.room.players))

    async def test_racing_manual_mask_and_seat_four_half_lock(self):
        g, ids = self.session("webracing", 4)
        for pid in ids:
            self.raw(g, pid, 0)
        seats = 15 << 24
        def cmd():
            return g.command(time.monotonic())[1]

        self.assertEqual(cmd(), seats)
        for invalid in (None, True, "16", 1.0, -1, 128, 1 << 32):
            self.raw(g, ids[3], invalid)
            self.assertEqual(cmd(), seats)
        self.raw(g, ids[3], 64 | 8 | 16)
        packed = cmd()
        self.assertEqual(packed, seats | (1 << 31) | (24 << 18))
        g.accept(1, packed, None, None, None)
        self.assertEqual(g.tape[0], packed)
        for key, expected in [(64, 0), (1, 0), (2, 0), (18, 16), (33, 32), (12, 0), (3, 3), (0, 0)]:
            self.raw(g, ids[3], key)
            self.assertEqual(cmd(), seats | (expected << 18))

    async def test_racing_steering_replaces_intermediate_positions_but_keeps_taps(self):
        game, (p,) = self.session("webracing", 1)

        def press(*values):
            for value in values:
                self.raw(game, p, value)
            return game.command(time.monotonic())[1] & 63

        self.assertEqual(press(4, 20), 20)
        self.assertEqual(press(84, 16, 88, 24), 24)
        self.assertEqual(press(16, 0), 0)
        self.assertEqual(press(16, 0), 16)
        self.assertEqual(press(), 0)
        self.assertEqual(press(16), 16)
        self.assertEqual(press(24, 16), 24)
        self.assertEqual(press(), 16)
        self.assertEqual(press(20, 3, 0, 16), 3)
        self.assertEqual(press(), 16)

    async def test_only_solo_can_pause_and_resume(self):
        g, (p, _) = self.session()
        with self.assertRaises(GameError):
            g.handle_action(p, "sport_pause", dict(round=g.token, paused=True))
        g, (p,) = self.session("websoccer", 1)
        self.raw(g, p, 16)
        for bad in (0, 1, [], {}, "false", None):
            with self.assertRaises(GameError):
                g.handle_action(p, "sport_pause", dict(round=g.token, paused=bad))
        self.assertFalse(g.paused)
        g.on_disconnect(p)
        self.assertTrue(g.paused)
        self.assertFalse(g.queues[0])
        self.raw(g, p, 16)
        self.assertEqual(g.command(time.monotonic())[1], -1)
        g.handle_action(p, "sport_pause", dict(round="old", paused=False))
        self.assertTrue(g.paused)
        g.handle_action(p, "sport_pause", dict(round=g.token, paused=False))
        self.assertEqual(g.command(time.monotonic())[1], 1 << 24)

    async def test_mask_bounds_and_short_taps(self):
        g, (p,) = self.session("webtennis", 1)
        for val in (1.25, "16", True, None, {}, [-30], -1, 128, 2**32):
            self.assertTrue(self.raw(g, p, val))
        self.raw(g, "visitor", 17)
        self.assertEqual(g.ready, set())
        for val in (16, 16, 0, 32, 16, 16, 0):
            self.raw(g, p, val)
        self.assertEqual(list(g.queues[0]), [16, 0, 32, 16, 0])
        self.assertEqual([g.command(time.monotonic())[1] & 63 for _ in range(6)], [16, 0, 32, 16, 0, 0])
        for val in range(1, 33):
            self.raw(g, p, val)
        self.assertEqual(list(g.queues[0]), [28, 29, 30, 31, 32])

    async def test_lobby_types(self):
        g, (p, _) = self.session()
        g.phase = "lobby"
        g.set_options(
            p, {"laps": True, "direction": [], "mode": "random", "track": "neon", "other": True}
        )
        self.assertNotIn("other", g.options)
        self.assertEqual(g.options["track"], "neon")
        self.assertIs(type(g.options["laps"]), int)
        self.assertEqual(g.options["mode"], "classic")
        self.assertEqual(g.options["direction"], "forward")

    async def test_field_options_are_typed_frozen_and_forwarded(self):
        g, (p, q) = self.session("websoccer")
        g.phase = "lobby"
        g.set_options(
            p,
            dict(
                mode="golden",
                limit=45,
                stadium="night",
                blue="532",
                red="442diamond",
                halfSeconds=120,
                offside=False,
                tie="shoot",
            ),
        )
        g.set_options(p, dict(limit="90", red="4312", offside=0, halfSeconds=45, unavailable=1))
        with patch("games.sports._REFEREE.register"):
            g.start()
        self.assertEqual(g.params["limit"], 60)
        self.assertEqual(g.params["red"], "433")
        self.assertIs(g.params["offside"], True)
        self.assertEqual(g.params["halfSeconds"], 30)
        self.assertNotIn("unavailable", g.params)
        for k, v in dict(mode="golden", stadium="night", blue="532", tie="shoot").items():
            self.assertEqual(g.params[k], v)
        with self.assertRaises(GameError):
            g.set_options(p, dict(mode="penalties"))
        g.accept(1, 3 << 24, None, None, dict(winner=1, timeout=False, scores=[0, 0], pk=[1, 2]))
        self.assertEqual(g.room.get_player(q).score, 10)
        self.assertEqual(g.room.get_player(p).score, 0)

    async def test_checkpoint_and_one_replay_delivery(self):
        g, (p, q) = self.session()
        g.room.send_event = AsyncMock()
        request = {"type": "sport_replay", "round": g.token}
        g.handle_raw(p, request)
        for i, cmd in enumerate([3] * 10 + [1] * 16 + [0] * 6, 1):
            g.accept(i, cmd, None, {"tick": 60} if i == 30 else None, None)
        self.assertEqual(g.checkpoint["tick"], 60)
        self.assertEqual(g.history, [0, 0])
        self.assertEqual(len(g.recent), 10)
        self.assertNotIn("tape", g.view(p))
        await asyncio.sleep(0)
        g.room.send_event.assert_not_called()
        g.accept(33, 5, None, None, dict(winner=1, timeout=False))
        self.assertEqual(g.room.get_player(q).score, 10)
        self.assertEqual(g.result["cmd"], [1, 1, 1] + [0] * 6 + [5])
        self.assertEqual(g.phase, "ended")
        g.handle_raw("visitor", request)
        g.handle_raw(p, {**request, "round": "old"})
        for i in range(8):
            g.handle_raw(p, request)
        await asyncio.sleep(0)
        g.room.send_event.assert_awaited_once_with(p, {**request, "runs": [10, 3, 26, 1, 32, 0, 33, 5]})
        with patch("games.sports._REFEREE.register"):
            g.start()
        self.assertFalse(g.tape)
        self.assertFalse(g.replay_at)
        g.handle_raw(q, request)
        await asyncio.sleep(0)
        g.room.send_event.assert_awaited_once()
