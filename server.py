#!/usr/bin/env python3
"""Unified Multiplayer Casual Games Hub server (aiohttp HTTP + WebSocket)."""
from __future__ import annotations
import asyncio
import json
import logging
import os
import re
import sys
import time
import traceback
from pathlib import Path
from typing import Any, Dict

from aiohttp import WSMsgType, web

BASE = Path(__file__).resolve().parent
if str(BASE) not in sys.path:
    sys.path.insert(0, str(BASE))

from core.hub import RoomManager, clean_name, request_close  # noqa: E402
from core.assets import ENTRIES, register_text_assets
from games import GAME_MAP, get_factory, public_catalog  # noqa: E402
from games.base import GameError  # noqa: E402

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("party-hub")

STATIC_DIR = BASE / "static"
PORT = int(os.environ.get("PORT", "8084"))


def create_app() -> web.Application:
    app = web.Application(client_max_size=8 * 1024 * 1024)
    mgr = RoomManager()

    async def on_startup(_app: web.Application) -> None:
        mgr.start_gc()

    async def on_shutdown(_app: web.Application) -> None:
        # Send the restart code before retiring the rooms.
        coros = []
        for r in list(mgr.rooms.values()):
            for p in list(r.players):
                if p.ws is not None and not p.ws.closed:
                    coros.append(request_close(p.ws, 1001, b"server restarting"))
        try:
            if coros:
                await asyncio.gather(*coros, return_exceptions=True)
        finally:
            # aiohttp 3.9 waits for request-created tasks before on_cleanup.
            # Cancel game timers and release the race referees before that wait.
            mgr.stop_gc()

    async def on_cleanup(_app: web.Application) -> None:
        # Idempotent fallback for partial startup or a late request.
        mgr.stop_gc()

    app.on_startup.append(on_startup)
    app.on_shutdown.append(on_shutdown)
    app.on_cleanup.append(on_cleanup)

    # ---------- Health & Static ----------
    async def health(_req: web.Request) -> web.Response:
        return web.json_response({"ok": True, "rooms": len(mgr.rooms), "version": "4.4.0"})

    index = register_text_assets(app.router, STATIC_DIR)

    # ---------- REST API ----------
    async def catalog(_req: web.Request) -> web.Response:
        data = public_catalog()
        data["ui"] = ENTRIES
        data["server_ms"] = int(time.time() * 1000)
        data["online_rooms"] = len(mgr.rooms)
        data["online_players"] = sum(
            sum(1 for p in r.players if not p.is_ai and p.connected) for r in mgr.rooms.values()
        )
        response = web.json_response(data, headers={"Cache-Control":"no-store","Vary":"Accept-Encoding"})
        response.enable_compression()
        return response

    async def api_create(req: web.Request) -> web.Response:
        try:
            body = await req.json()
            if not isinstance(body, dict):
                raise ValueError
        except Exception:
            return web.json_response({"error": "请求格式错误"}, status=400)
        game_id = str(body.get("game") or "").strip()
        if game_id not in GAME_MAP or GAME_MAP[game_id].get("client_only"):
            return web.json_response({"error": "游戏不存在"}, status=400)
        lang = "en" if body.get("lang") == "en" else "zh"
        name = clean_name(body.get("name"), "Host" if lang == "en" else "房主")
        if not isinstance(body.get("options", {}), dict):
            return web.json_response({"error": "设置格式错误"}, status=400)
        options: Dict[str, Any] = dict(body.get("options") or {})
        if body.get("subgame"):
            options["subgame"] = str(body["subgame"])
        try:
            factory = get_factory(game_id)
            room, player = mgr.create_room(game_id, factory, name, options=options, content_lang=lang)
            return web.json_response({
                "code": room.code,
                "player_id": player.id,
                "token": player.token,
                "game_id": room.game_id,
                "state": room.build_state(player.id),
            })
        except GameError as e:
            return web.json_response({"error": str(e)}, status=400)
        except Exception as e:
            logger.error("create failed: %s\n%s", e, traceback.format_exc())
            return web.json_response({"error": "创建失败，请稍后再试"}, status=500)

    async def api_join(req: web.Request) -> web.Response:
        try:
            body = await req.json()
            if not isinstance(body, dict):
                raise ValueError
        except Exception:
            return web.json_response({"error": "请求格式错误"}, status=400)
        code = str(body.get("code") or "").strip().upper()
        name = clean_name(body.get("name"), "Player" if body.get("lang") == "en" else "玩家")
        if not code:
            return web.json_response({"error": "请输入房间码"}, status=400)
        room = mgr.get(code)
        if room is None:
            return web.json_response({"error": f"找不到房间 {code}"}, status=404)
        expected = body.get("expected_game")
        if expected is not None and expected != room.tile_key:
            # Compare and insert synchronously. The host can change games
            # after an invite page has been open for a while.
            return web.json_response({"error": "房主换了游戏，请核对后再进入"}, status=409)
        pid = body.get("player_id")
        token = body.get("token")
        existing = room.auth(pid, token)
        if existing:
            return web.json_response({
                "code": room.code,
                "player_id": existing.id,
                "token": existing.token,
                "game_id": room.game_id,
                "state": room.build_state(existing.id),
            })
        if pid or token:
            return web.json_response({"error": "原座位已失效，可用房间码重新加入"}, status=403)
        if room.game.is_playing() and not room.game.allow_midgame_join:
            return web.json_response({"error": "该房间游戏进行中，暂不可中途加入"}, status=400)
        try:
            player = room.add_player(name)
            room.add_log(f"{player.name} 加入了房间")
            room.schedule_broadcast()
            return web.json_response({
                "code": room.code,
                "player_id": player.id,
                "token": player.token,
                "game_id": room.game_id,
                "state": room.build_state(player.id),
            })
        except GameError as e:
            return web.json_response({"error": str(e)}, status=400)

    async def api_room_info(req: web.Request) -> web.Response:
        code = req.match_info["code"].upper()
        room = mgr.get(code)
        if not room:
            return web.json_response({"exists": False}, status=404)
        return web.json_response({
            "exists": True,
            "content_lang": room.content_lang,
            "code": room.code,
            "game_id": room.game_id,
            "game_name": room.game.name,
            "subgame": room.game.subgame if room.game_id == "board" else None,
            "players": len(room.players),
            "max_players": room.game.max_players,
            "playing": room.game.is_playing(),
            "ended": room.game.phase == "ended",
            "allow_midgame_join": room.game.allow_midgame_join,
        })

    # ---------- WebSocket ----------
    async def ws_handler(req: web.Request) -> web.WebSocketResponse:
        code = req.match_info["code"].upper()
        old_client = "pid" in req.query or "token" in req.query
        if old_client:
            # Existing clients may still be open during a rolling upgrade.
            pid, token = req.query.get("pid"), req.query.get("token")
            room = mgr.get(code)
            if not room:
                return web.Response(status=404, text="room not found")
            if not room.auth(pid, token):
                return web.Response(status=403, text="unauthorized")

        ws = web.WebSocketResponse(heartbeat=20, max_msg_size=4 * 1024 * 1024)
        await ws.prepare(req)

        async def reject(reason):
            await ws.close(code=reason)
            return ws

        tag = ""
        resume = False
        if not old_client:
            # The new UI keeps seat credentials out of the request URL.
            try:
                first = await ws.receive(timeout=7)
                if first.type != WSMsgType.TEXT or len(first.data) > 768:
                    return await reject(4003)
                hello = json.loads(first.data)
            except asyncio.TimeoutError:
                return await reject(4010)
            except (ValueError, RecursionError):
                return await reject(4003)
            if not isinstance(hello, dict) or hello.get("type") != "hello":
                return await reject(4003)
            pid, token = hello.get("pid"), hello.get("token")
            tag, resume = hello.get("tag"), hello.get("resume", False)
            if not isinstance(tag, str) or not re.fullmatch("[a-f0-9]{24}", tag) or type(resume) is not bool:
                return await reject(4003)

        # A kick, expiry or another connection may have happened while
        # preparing the socket. Check the current room, without yielding.
        room = mgr.get(code)
        if not room or room.closed:
            return await reject(4004)
        player = room.auth(pid, token)
        if not player:
            return await reject(4003)
        if resume and player.link_tag is not None and tag != player.link_tag:
            return await reject(4001)

        old_ws = player.ws
        if old_ws is not None and old_ws is not ws:
            player.stop_frames()
            room.game.on_disconnect(pid)
        player.link_tag = tag
        player.ws = ws
        if room.host_id == player.id:
            room.cancel_handoff()
        player.connected = True
        room.touch()
        if old_ws is not None and not old_ws.closed and old_ws is not ws:
            request_close(old_ws, 4001, b"replaced")

        if player.ws is not ws:
            return ws
        await room.send_json(player, {"type": "state", "state": room.build_state(player.id)})
        asyncio.create_task(room.broadcast_state(exclude={player.id}))

        try:
            async for msg in ws:
                if player.ws is not ws:
                    break
                if msg.type == WSMsgType.TEXT:
                    try:
                        data = json.loads(msg.data)
                    except Exception:
                        continue
                    if not isinstance(data, dict):
                        continue
                    if data.get("type") == "ping":
                        await ws.send_json({"type": "pong", "server_ms": int(time.time()*1000)})
                        continue
                    if data.get("type") == "rounds":
                        # Always use the connection's authenticated seat. A
                        # request has no arguments and causes no room broadcast.
                        room.book.observe(room)
                        await ws.send_json(room.book.page(player.id))
                        continue
                    err = mgr.safe_handle_message(room, player, data)
                    if err:
                        await room.send_json(player, {"type": "error", "message": err})
                elif msg.type == WSMsgType.ERROR:
                    break
        finally:
            if player.ws is ws:
                player.stop_frames()
                player.ws = None
                player.connected = False
                player.ready = False
                room.host_left(player)
                room.game.on_disconnect(player.id)
                room.touch()
                if not room.closed:
                    room.schedule_broadcast()
            closing = ws.get("room_close")
            if closing is not None:
                await asyncio.shield(closing)
        return ws

    app.router.add_get("/health", health)
    app.router.add_get("/", index)
    app.router.add_get("/index.html", index)
    app.router.add_get("/api/v2/catalog", catalog)
    app.router.add_post("/api/v2/create", api_create)
    app.router.add_post("/api/v2/join", api_join)
    app.router.add_get("/api/v2/room/{code}", api_room_info)
    app.router.add_get("/ws/{code}", ws_handler)
    app.router.add_static("/static", STATIC_DIR, show_index=False, append_version=False)
    return app


def main() -> None:
    app = create_app()
    logger.info("Starting party-games-hub on 0.0.0.0:%d", PORT)
    web.run_app(app, host="0.0.0.0", port=PORT, print=None, access_log_format='%a %t %s %b %Tf')


if __name__ == "__main__":
    main()
