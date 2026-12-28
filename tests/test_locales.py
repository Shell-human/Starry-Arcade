"""UI preferences are per device. The question language is part of the room."""
import unittest
from unittest.mock import patch
from types import SimpleNamespace

from aiohttp.test_utils import AioHTTPTestCase, TestServer

from core.hub import RoomManager
from games import get_factory
from server import create_app


class LocaleApi(AioHTTPTestCase):
    async def get_application(self):
        return create_app()

    async def get_server(self, app):
        return TestServer(app, access_log=None)

    async def seat(self, path, **values):
        async with self.client.post("/api/v2/" + path, json=values) as response:
            self.assertEqual(response.status, 200)
            return await response.json()

    async def test_mixed_clients_rejoin_and_invite_preview(self):
        for host_lang, other, alphabet in (("zh", "en", "han"), ("en", "zh", "latin")):
            with self.subTest(room=host_lang):
                host = await self.seat("create", game="bombparty", lang=host_lang,
                                       options={"lang": other, "content_lang": other})
                visitor = await self.seat("join", lang=other, name="返回大厅", code=host["code"])
                back = await self.seat("join", code=host["code"], lang=other,
                                      name="Renamed", player_id=host["player_id"], token=host["token"])
                self.assertEqual(back["player_id"], host["player_id"])
                self.assertEqual([p["name"] for p in back["state"]["players"]],
                                 ["房主" if host_lang == "zh" else "Host", "返回大厅"])
                for seat in (host, visitor, back):
                    self.assertEqual(seat["state"]["content_lang"], host_lang)
                    self.assertEqual(seat["state"]["game"]["alphabet"], alphabet)
                async with self.client.get("/api/v2/room/" + host["code"]) as response:
                    info = await response.json()
                self.assertEqual(info["content_lang"], host_lang)
                self.assertEqual(info["players"], 2)
                for key in ("player_id", "token", "chat", "words", "state"):
                    self.assertNotIn(key, info)

    async def test_legacy_calls_and_invalid_languages(self):
        for options in ({}, {"lang": "eng"}, {"lang": True}, {"lang": None}, {"lang": ["en"]}):
            seat = await self.seat("create", game="bombparty", **options)
            self.assertEqual(seat["state"]["content_lang"], "zh")
            self.assertEqual(seat["state"]["game"]["alphabet"], "han")

    async def test_unexpected_create_errors_remain_server_side(self):
        with patch("server.get_factory", side_effect=RuntimeError("internal detail")), \
                self.assertLogs("party-hub", level="ERROR"):
            async with self.client.post("/api/v2/create", json={"game": "bombparty"}) as response:
                self.assertEqual(response.status, 500)
                self.assertEqual((await response.json())["error"], "创建失败，请稍后再试")

    async def test_bundles_available_with_correct_type_and_validators(self):
        expected = ["en-base.js", "en-credits.js"]
        expected += [f"en-{scope}.{ext}" for scope in ("tables", "party", "arcade", "lessons")
                     for ext in ("js", "css")]
        for resource in expected:
            with self.subTest(resource=resource):
                async with self.client.get("/ui/" + resource) as response:
                    self.assertEqual(response.status, 200)
                    self.assertIn("javascript" if resource.endswith("js") else "css", response.content_type)
                    self.assertGreater(len(await response.read()), 60)
                    tag = response.headers["ETag"]
                async with self.client.get("/ui/" + resource, headers={"If-None-Match": tag}) as response:
                    self.assertEqual(response.status, 304)


class LanguageLifetime(unittest.IsolatedAsyncioTestCase):
    async def test_unexpected_view_and_action_errors_are_not_exposed(self):
        manager = RoomManager()
        self.addCleanup(manager.stop_gc)
        room, player = manager.create_room("bombparty", get_factory("bombparty"), "P1")
        self.addCleanup(room.cleanup)
        with patch.object(room.game, "view", side_effect=RuntimeError("internal detail")), \
                self.assertLogs("party-hub", level="ERROR"):
            self.assertEqual(room.build_state(player.id)["game"]["error"], "无法加载牌局，请重新连接")
        with patch.object(room.game, "handle_action", side_effect=RuntimeError("internal detail")), \
                self.assertLogs("party-hub", level="ERROR"):
            result = manager.safe_handle_message(room, player, {"type": "action", "action": "pass", "data": {}})
            self.assertEqual(result, "操作失败，请重试")

    async def test_switch_and_host_transfer_preserve_room_language(self):
        manager = RoomManager()
        self.addCleanup(manager.stop_gc)
        room, first = manager.create_room("board", get_factory("board"), "P1",
                                          {"subgame": "gomoku"}, content_lang="en")
        self.addCleanup(room.cleanup)
        other = room.add_player("P2")

        def act(p, action, **data):
            result = manager.safe_handle_message(room, p, {
                "type": "action", "action": action, "data": data,
            })
            self.assertIsNone(result)

        other.connected = True
        other.ws = SimpleNamespace(closed=False)
        act(first, "pass_host", pid=other.id)
        other.ws = None
        other.connected = False
        act(other, "switch_game", game_id="bombparty", options={"lang": "zh"})
        act(other, "add_ai")
        self.assertTrue(room.ai_players()[0].name.isascii())
        self.assertEqual(room.content_lang, "en")
        for player in (first, other):
            self.assertEqual(room.build_state(player.id)["game"]["alphabet"], "latin")
