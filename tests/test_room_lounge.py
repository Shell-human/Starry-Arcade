"""Regression tests for voluntary seating, switch and touch disconnect flows."""
import asyncio
from types import SimpleNamespace
import unittest

from core.hub import RoomManager
from games import get_factory
from aiohttp.test_utils import AioHTTPTestCase
from server import create_app


class LoungeTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.m = RoomManager()
        self.addCleanup(self.m.stop_gc)

    def act(self, r, who, action, **data):
        return self.m.safe_handle_message(r, who, {"type":"action","action":action,"data":data})

    async def test_solo_start_uses_real_min_and_never_starts_a_second_match(self):
        for gid, key, count in [("board", "battleship", 2), ("minesweeper", "minesweeper", 1)]:
            r, h = self.m.create_room(gid, get_factory(gid), "船长", options={"subgame": key})
            self.addCleanup(r.cleanup)
            self.assertTrue(self.act(r, h, "solo_start", key="gomoku"))
            self.assertTrue(self.act(r, h, "solo_start", key=[]))
            self.assertEqual(len(r.players), 1)
            self.assertIsNone(self.act(r, h, "solo_start", key=key, seats=10))
            self.assertTrue(r.game.is_playing())
            self.assertEqual(len(r.ai_players()), count - 1)
            self.assertTrue(self.act(r, h, "solo_start", key=key))
            self.assertEqual(len(r.players), count)

    async def test_solo_start_rechecks_join_and_does_not_occupy_seats_on_error(self):
        from unittest.mock import patch
        from games.base import GameError

        r, h = self.m.create_room("avalon", get_factory("avalon"), "麦")
        self.addCleanup(r.cleanup)
        self.assertTrue(self.act(r, h, "solo_start", key="avalon"))
        self.assertIsNone(self.act(r, h, "switch_game", game_id="mahjong"))
        with patch.object(r.game, "start", side_effect=GameError("暂时不可用")):
            self.assertEqual(self.act(r, h, "solo_start", key="mahjong"), "暂时不可用")
        self.assertEqual(r.players, [h])
        guest = r.add_player("南风")
        for user in [guest, h]:
            self.assertTrue(self.act(r, user, "solo_start", key="mahjong"))
        self.assertEqual(r.players, [h, guest])
        self.assertEqual(r.game.phase, "lobby")

    async def test_fill_only_missing(self):
        r, h = self.m.create_room("mahjong", get_factory("mahjong"), "麦芽")
        p = r.add_player("雨")
        self.assertTrue(self.act(r, p, "fill_ai"))
        self.assertEqual(len(r.players), 2)
        self.assertIsNone(self.act(r, h, "fill_ai"))
        self.assertIsNone(self.act(r, h, "fill_ai"))
        self.assertEqual(len(r.players), 4)
        self.assertEqual(len(r.ai_players()), 2)
        self.assertTrue(self.act(r, h, "pass_host", pid=r.players[2].id))
        self.assertIsNone(self.act(r, h, "switch_game", game_id="avalon"))
        self.assertTrue(self.act(r, h, "fill_ai"))
        self.assertEqual(len(r.players), 2)
        self.assertTrue(self.act(r, h, "switch_game", game_id=[], options={}))
        self.assertTrue(self.act(r, h, "switch_game", game_id="uno", options=45))
        self.assertEqual(r.game_id, "avalon")

    async def test_ready_handoff_and_leave(self):
        r,h=self.m.create_room("board",get_factory("board"),"A")
        p=r.add_player("B")
        self.assertTrue(self.act(r,h,"leave_seat"))
        self.assertTrue(self.act(r,h,"pass_host",pid=p.id))
        self.assertTrue(self.act(r,p,"pass_host",pid=p.id))
        self.assertTrue(self.act(r,h,"ready_seat",ready=True))
        self.assertIsNone(self.act(r,p,"ready_seat",ready=True))
        self.assertTrue(p.ready)
        self.assertIsNone(self.act(r,h,"start_game"))
        self.assertFalse(p.ready)
        self.assertTrue(self.act(r,p,"leave_seat"))
        self.assertIsNone(self.act(r,h,"back_to_lobby"))
        p.connected=True
        p.ws=SimpleNamespace(closed=False)
        self.assertIsNone(self.act(r,h,"pass_host",pid=p.id))
        self.assertEqual(r.host_id,p.id)
        p.ws=None
        self.assertTrue(self.act(r,h,"start_game"))
        self.assertIsNone(self.act(r,h,"leave_seat"))
        self.assertIsNone(r.auth(h.id,h.token))
        self.assertEqual(len(r.players),1)

    async def test_release_stuck_inputs(self):
        for key,active,inactive in [
            ("bomberman",dict(dx=1,dy=0,skill=True,bomb=True),dict(dx=0.,dy=0.)),
            ("tank",dict(dx=1,dy=1,fire=True,aim=2),dict(dx=0.,dy=0.,fire=False,aim=2)),
            ("snake",dict(boost=True,angle=1),dict(boost=False,angle=1)),
        ]:
            r,h=self.m.create_room(key,get_factory(key),"A")
            r.game.inputs[h.id]=active
            r.game.on_disconnect(h.id)
            self.assertEqual(r.game.inputs[h.id],inactive,key)


class LoungeWireTests(AioHTTPTestCase):
    async def asyncSetUp(self):
        import logging
        access=logging.getLogger("aiohttp.access")
        self.addCleanup(access.setLevel,access.level)
        access.setLevel(logging.WARNING)
        await super().asyncSetUp()

    async def get_application(self):
        return create_app()

    async def get_server(self, app):
        from aiohttp.test_utils import TestServer
        return TestServer(app, access_log=None)

    async def test_assets(self):
        import gzip
        path="/static/js/lobby.js"
        plain=await self.client.get(path,headers={"Accept-Encoding":"gzip;q=0, *;q=1"})
        self.assertNotIn("Content-Encoding",plain.headers)
        gz=await self.client.get(path,headers={"Accept-Encoding":"gzip"},auto_decompress=False)
        self.assertEqual(gz.headers["Content-Encoding"],"gzip")
        self.assertIn("Accept-Encoding",gz.headers["Vary"])
        self.assertNotEqual(plain.headers["ETag"],gz.headers["ETag"])
        self.assertEqual(await plain.read(),gzip.decompress(await gz.read()))
        cached=await self.client.get(path,headers={"If-None-Match":gz.headers["ETag"]})
        self.assertEqual(cached.status,304)

    async def test_credits_link_to_readable_local_licenses(self):
        import re
        credits = await self.client.get("/static/sources.html")
        self.assertEqual(credits.status, 200)
        body = await credits.text()
        projects = re.findall(r'class="project" href="https://github.com/([^"]+)"', body)
        self.assertEqual(len(set(projects)), 12)
        links = re.findall(r'class="license" href="(/static/packs/[^"]+)"', body)
        self.assertEqual(len(links), len(projects))
        for path in sorted(set(links)):
            with self.subTest(path=path):
                reply = await self.client.get(path)
                self.assertEqual(reply.status, 200)
                self.assertEqual(reply.content_type, "text/plain")
                self.assertIn("license", (await reply.text()).lower())

    async def test_packed_code_keeps_source_order(self):
        from core.assets import PACKS
        from server import STATIC_DIR
        loaded=[]
        for bundle, parts in PACKS.items():
            res=await self.client.get("/ui/"+bundle)
            self.assertEqual(res.status,200)
            joiner=b"\n;\n" if bundle.endswith(".js") else b"\n"
            self.assertEqual(await res.read(),joiner.join((STATIC_DIR/f).read_bytes() for f in parts))
            loaded.extend(parts)
        self.assertEqual(len(loaded),len(set(loaded)))
        for folder, glob in (("js","*.js"), ("css","*.css")):
            for f in (STATIC_DIR/folder).rglob(glob):
                self.assertIn(str(f.relative_to(STATIC_DIR)),loaded)

    async def test_each_game_has_an_independent_client_entry(self):
        from core.assets import ENTRIES, EXTRAS, PACKS
        response = await self.client.get("/api/v2/catalog")
        data = await response.json()
        all_ids = {g["id"] for g in data["games"]}
        self.assertEqual(set(ENTRIES), all_ids)
        self.assertEqual(set(data["ui"]), all_ids)
        files = {"lounge.js", "lounge.css"}
        self.assertTrue({"qrcode.js", "ticket.js", "lesson.js", "lesson.css"} <= EXTRAS.keys())
        for gid, parts in data["ui"].items():
            self.assertEqual(tuple(parts), ENTRIES[gid])
            self.assertEqual(len(parts), len(set(parts)))
            self.assertTrue(parts[-1].endswith(".js"))
            self.assertTrue(parts[:-1])
            self.assertTrue(all(p.endswith(".css") for p in parts[:-1]))
            for name in parts:
                self.assertRegex(name, r"^[a-z][a-z0-9-]*\.(css|js)$")
                self.assertIn(name, PACKS)
                files.add(name)
        self.assertFalse(files.intersection(EXTRAS))
        self.assertEqual(files.union(EXTRAS), set(PACKS))
        self.assertNotIn("js/g_boards.js", PACKS["lounge.js"])
        self.assertIn("js/g_boards.js", PACKS[ENTRIES["board"][-1]])
        self.assertNotIn("js/g_tables.js", PACKS[ENTRIES["board"][-1]])
        for name in ["play.js", "play.css", "game.js.map"]:
            self.assertEqual((await self.client.get("/ui/"+name)).status, 404)

    async def test_info_and_disconnect(self):
        async def seat(path, **data):
            async with self.client.post("/api/v2/"+path, json=data) as r:
                self.assertEqual(r.status,200)
                return await r.json()
        async def connect(s):
            ws = await self.client.ws_connect("/ws/"+s["code"], params={"pid":s["player_id"],"token":s["token"]})
            self.assertEqual((await ws.receive_json(timeout=2))["type"],"state")
            return ws
        h=await seat("create", game="board", subgame="connect4", name="私人昵称")
        view=await self.client.get("/api/v2/room/"+h["code"])
        info=await view.json()
        self.assertEqual(info["subgame"],"connect4")
        self.assertNotIn("私人昵称",str(info))
        self.assertNotIn("token",info)
        self.assertEqual(info["players"],1)
        self.assertFalse(info["ended"])
        # The host changed games between the public preview and a fresh
        # seat request. Reject the stale invite without filling the room.
        changed=await self.client.post("/api/v2/join", json={
            "code":h["code"],"name":"路过","expected_game":"gomoku"})
        self.assertEqual(changed.status,409)
        info=await (await self.client.get("/api/v2/room/"+h["code"])).json()
        self.assertEqual(info["players"],1)
        w=await connect(h)
        await w.send_json({"type":"ping"})
        pong=await w.receive_json(timeout=2)
        self.assertEqual(pong["type"],"pong")
        self.assertIn("server_ms",pong)
        peer=await seat("join", code=h["code"],name="友人",expected_game="connect4")
        v=await connect(peer)
        await v.send_json({"type":"action","action":"ready_seat","data":{"ready":True}})
        async with asyncio.timeout(3):
            while True:
                msg=await w.receive_json()
                if msg["state"]["players"][-1]["ready"]:
                    break
        await v.close()
        async with asyncio.timeout(3):
            while True:
                msg=await w.receive_json()
                if not msg["state"]["players"][-1]["connected"]:
                    self.assertFalse(msg["state"]["players"][-1]["ready"])
                    break
        await w.close()
