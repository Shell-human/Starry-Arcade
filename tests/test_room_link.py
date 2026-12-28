"""Exercise real aiohttp sockets. Use only anonymous local fixtures."""

import asyncio
import logging
import unittest

from aiohttp import WSMsgType
from aiohttp.test_utils import AioHTTPTestCase, TestServer
from server import create_app


class RoomLink(AioHTTPTestCase):
    async def asyncSetUp(self):
        for name in ("aiohttp.access", "aiohttp.client"):
            logger = logging.getLogger(name)
            self.addCleanup(logger.setLevel, logger.level)
            logger.setLevel(logging.WARNING)
        await super().asyncSetUp()
        self.a = await self.seat("create", game="board", subgame="connect4", name="甲")
        self.path = "/ws/" + self.a["code"]

    async def get_application(self):
        return create_app()

    async def get_server(self, app):
        return TestServer(app, access_log=None)

    async def seat(self, endpoint, **body):
        async with self.client.post("/api/v2/" + endpoint, json=body) as r:
            self.assertEqual(r.status, 200)
            return await r.json()

    def hello(self, seat, page="a", reconnect=False):
        return {
            "type": "hello",
            "pid": seat["player_id"],
            "token": seat["token"],
            "tag": page * 24,
            "resume": reconnect,
        }

    async def connect(self, seat, page="a", reconnect=False):
        s = await self.client.ws_connect(self.path)
        await s.send_json(self.hello(seat, page, reconnect))
        msg = await s.receive_json(timeout=2)
        self.assertEqual(msg["type"], "state")
        self.assertEqual(msg["state"]["you"], seat["player_id"])
        for x in (page * 24, seat["token"], "link_tag"):
            self.assertNotIn(x, str(msg))
        return s

    async def closed_as(self, s, code):
        async with asyncio.timeout(2):
            while (msg := await s.receive()).type == WSMsgType.TEXT:
                pass
            self.assertEqual(msg.type, WSMsgType.CLOSE)
            self.assertEqual(msg.data, code)

    async def state(self, s, check):
        async with asyncio.timeout(3):
            while True:
                msg = await s.receive_json()
                if msg["type"] == "state" and check(msg["state"]):
                    return msg["state"]

    async def test_personal_receipt_returns_only_the_sending_seat(self):
        a = await self.connect(self.a)
        b = await self.seat("join", code=self.a["code"], name="乙")
        guest = await self.connect(b, page="b")
        await a.send_json({"type": "action", "action": "start_game"})
        await self.state(guest, lambda s: s["game"]["phase"] == "playing")
        await guest.send_json({"type": "action", "action": "resign"})
        ended = await self.state(guest, lambda s: s["game"]["phase"] == "ended")
        self.assertFalse(ended["rounds"]["celebrate"])
        self.assertNotIn("rows", ended["rounds"])
        for ws, other, badge in [(guest, self.a, "done"), (a, b, "win")]:
            await ws.send_json({"type": "rounds", "pid": other["player_id"]})
            async with asyncio.timeout(3):
                while (packet := await ws.receive_json())["type"] != "rounds":
                    pass
            self.assertEqual(packet["n"], 1)
            self.assertEqual(packet["rows"][0][:2], ["connect4", badge])
            self.assertNotIn(other["player_id"], str(packet))
        await guest.close()
        await a.close()

    async def test_valid_session_renews_without_duplicate_player(self):
        s = await self.connect(self.a)
        await s.close()
        second = await self.connect(self.a, reconnect=True)
        b = await self.seat("join", code=self.a["code"], name="乙")
        t = await self.connect(b, page="b")
        await t.send_json({"type": "action", "action": "ready_seat", "data": {"ready": True}})
        st = await self.state(second, lambda x: x["players"][-1]["ready"])
        self.assertEqual(len(st["players"]), 2)
        self.assertEqual(st["host_id"], self.a["player_id"])
        self.assertNotIn("b" * 24, str(st))
        await t.close()
        await second.close()

    async def test_late_automatic_retry_cannot_interrupt_explicit_rejoin(self):
        first = await self.connect(self.a)
        late = await self.client.ws_connect(self.path)
        current = await self.connect(self.a, page="b")
        await self.closed_as(first, 4001)
        await late.send_json(self.hello(self.a, reconnect=True))
        await self.closed_as(late, 4001)
        await current.send_json({"type": "ping"})
        self.assertEqual((await current.receive_json(timeout=2))["type"], "pong")
        await current.close()
        again = await self.client.ws_connect(self.path)
        await again.send_json(self.hello(self.a, reconnect=True))
        await self.closed_as(again, 4001)
        await (await self.connect(self.a, page="b", reconnect=True)).close()
        await (await self.connect(self.a, page="c")).close()

    async def test_active_guest_receives_kick_and_leave_reasons(self):
        host = await self.connect(self.a)
        for voluntary in (False, True):
            with self.subTest(voluntary=voluntary):
                b = await self.seat("join", code=self.a["code"], name="乙")
                guest = await self.connect(b, page="b")
                await self.state(host, lambda x: len(x["players"]) == 2)
                if voluntary:
                    await guest.send_json({"type": "action", "action": "leave_seat"})
                else:
                    await host.send_json({
                        "type": "action", "action": "kick", "data": {"pid": b["player_id"]}
                    })
                await self.closed_as(guest, 4002 if voluntary else 4000)
                await self.state(host, lambda x: len(x["players"]) == 1)
        await host.close()

    async def test_open_socket_before_kick_never_receives_room(self):
        host = await self.connect(self.a)
        b = await self.seat("join", code=self.a["code"], name="乙")
        w = await self.client.ws_connect(self.path)
        await host.send_json({"type": "action", "action": "kick", "data": {"pid": b["player_id"]}})
        await self.state(host, lambda x: len(x["players"]) == 1)
        await w.send_json(self.hello(b))
        await self.closed_as(w, 4003)
        await host.close()

    async def test_incomplete_or_bad_entry_does_not_replace_socket(self):
        first = await self.connect(self.a)
        msg = self.hello(self.a)
        for invalid in (
            None,
            [],
            {"type": "ping"},
            {"type": "action", "action": "start_game"},
            dict(msg, tag=8),
            dict(msg, tag="x" * 24),
            dict(msg, resume=1),
            dict(msg, token=""),
            dict(msg, pid={}),
            dict(msg, extra=" " * 768),
        ):
            test = await self.client.ws_connect(self.path)
            await test.send_json(invalid)
            await self.closed_as(test, 4003)
        test = await self.client.ws_connect(self.path)
        await test.send_bytes(b"test")
        await self.closed_as(test, 4003)
        await first.send_json({"type": "ping"})
        self.assertEqual((await first.receive_json(timeout=2))["type"], "pong")
        await first.close()

    async def test_gone_and_compatibility(self):
        w = await self.client.ws_connect("/ws/MISSING")
        await w.send_json(self.hello(self.a))
        await self.closed_as(w, 4004)
        s = await self.connect(self.a)
        await s.close()
        old = await self.client.ws_connect(
            self.path, params={"pid": self.a["player_id"], "token": self.a["token"]}
        )
        self.assertEqual((await old.receive_json(timeout=2))["type"], "state")
        lost = await self.client.ws_connect(self.path)
        await lost.send_json(self.hello(self.a, reconnect=True))
        await self.closed_as(lost, 4001)
        await old.close()


if __name__ == "__main__":
    unittest.main()
