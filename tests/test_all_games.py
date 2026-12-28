#!/usr/bin/env python3
"""Room workflows, board rules and HTTP / WebSocket integration."""
from __future__ import annotations
import asyncio
import json
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
if str(BASE) not in sys.path:
    sys.path.insert(0, str(BASE))

import aiohttp
from aiohttp import web

from core.hub import RoomManager
from games import get_factory
from games.boards import xq_legal_moves, XQ_START
from desk_patterns import check_patterns


def test_doudizhu_patterns():
    check_patterns()
    print("PASS: DeskPark doudizhu patterns")


def test_xiangqi_rules():
    b = [row[:] for row in XQ_START]
    red_moves = xq_legal_moves(b, 0)
    assert len(red_moves) > 30
    # Put kings facing directly with nothing between -> should NOT be legal
    empty = [["." for _ in range(9)] for _ in range(10)]
    empty[0][4] = "k"
    empty[9][4] = "K"
    assert (9, 4, 8, 4) not in xq_legal_moves(empty, 0)
    empty[9][4] = "K"
    empty[0][4] = "k"
    empty[5][4] = "R"
    # Moving rook off the center file exposes kings facing each other -> illegal
    moves = xq_legal_moves(empty, 0)
    assert not any(m[0] == 5 and m[1] == 4 and m[3] != 4 for m in moves)
    print("PASS: xiangqi rules & kings facing")


async def test_all_engines():
    mgr = RoomManager()

    # 1. UNO
    r, p1 = mgr.create_room("uno", get_factory("uno"), "A")
    p2 = r.add_player("B")
    r.game.start()
    v1 = r.game.view(p1.id)
    assert len(v1["hand"]) == 7 and v1["phase"] == "playing"
    cur = r.game.view(p1.id)["cur_pid"]
    r.game.handle_action(cur, "draw", {})
    r.game.cleanup()

    # 2. Doudizhu
    from test_extended import ddz_round
    await ddz_round()

    # 3. Blackjack
    r, p1 = mgr.create_room("blackjack", get_factory("blackjack"), "A")
    r.game.start()
    r.game.handle_action(p1.id, "bet", {"amount": 50})
    assert r.game.phase in ("playing", "ended")
    if r.game.phase == "playing":
        r.game.handle_action(p1.id, "stand", {})
    assert r.game.phase == "ended"
    r.game.cleanup()

    # 4. Boards (all 5 subgames + Battleship privacy)
    for sub in ("gomoku", "connect4", "othello", "xiangqi", "battleship"):
        r, p1 = mgr.create_room("board", get_factory("board"), "A", options={"subgame": sub})
        p2 = r.add_player("B")
        r.game.start()
        if sub == "battleship":
            assert "opp_ships" not in r.game.view(p1.id)  # privacy check!
            r.game.handle_action(p1.id, "ready", {})
            r.game.handle_action(p2.id, "ready", {})
            cur = r.game._cur_pid()
            r.game.handle_action(cur, "fire", {"r": 0, "c": 0})
        elif sub == "gomoku":
            cur = r.game._cur_pid()
            r.game.handle_action(cur, "move", {"r": 7, "c": 7})
        elif sub == "connect4":
            cur = r.game._cur_pid()
            r.game.handle_action(cur, "move", {"c": 3})
        elif sub == "othello":
            cur = r.game._cur_pid()
            mv = r.game.view(cur)["valid_moves"][0]
            r.game.handle_action(cur, "move", {"r": mv[0], "c": mv[1]})
        elif sub == "xiangqi":
            cur = r.game._cur_pid()
            mv = r.game.view(cur)["legal_moves"][0]
            r.game.handle_action(cur, "move", {"r1": mv[0], "c1": mv[1], "r2": mv[2], "c2": mv[3]})
        r.game.cleanup()

    # 5. Minesweeper
    r, p1 = mgr.create_room("minesweeper", get_factory("minesweeper"), "A")
    r.game.start()
    r.game.handle_action(p1.id, "reveal", {"r": 5, "c": 5})
    assert r.game.state[5][5] >= 0  # safe first click!
    r.game.cleanup()

    # 6. Draw & Guess (word privacy)
    r, p1 = mgr.create_room("draw_guess", get_factory("draw_guess"), "A")
    p2 = r.add_player("B")
    r.game.start()
    dr = r.game._cur_drawer()
    guesser = p2.id if dr == p1.id else p1.id
    choice = r.game.view(dr)["word_choices"][0]
    r.game.handle_action(dr, "choose_word", {"word": choice})
    assert r.game.view(guesser)["word"] == ""  # hidden!
    assert r.game.view(dr)["word"] == choice
    assert r.game._check_guess(guesser, choice) is True
    r.game.cleanup()

    # 7. Gartic Phone
    r, p1 = mgr.create_room("gartic", get_factory("gartic"), "A")
    p2 = r.add_player("B")
    r.game.start()
    r.game.handle_action(p1.id, "submit", {"content": "猫吃火锅"})
    r.game.handle_action(p2.id, "submit", {"content": "狗弹钢琴"})
    assert r.game.phase == "draw"
    r.game.cleanup()

    # 8. Codenames (spymaster privacy)
    r, p1 = mgr.create_room("codenames", get_factory("codenames"), "A")
    p2 = r.add_player("B")
    p3 = r.add_player("C")
    r.game.start()
    t = r.game.turn_team
    spy = r.game.spymasters[t]
    non_spy = next(p.id for p in r.players if p.id not in r.game.spymasters.values())
    assert all(c["role"] == "hidden" for c in r.game.view(non_spy)["cards"])
    assert any(c["role"] != "hidden" for c in r.game.view(spy)["cards"])
    r.game.cleanup()

    # 9. BombParty
    r, p1 = mgr.create_room("bombparty", get_factory("bombparty"), "A")
    p2 = r.add_player("B")
    r.game.start()
    cur = r.game._cur_pid()
    ch = r.game.prompt_char
    r.game.handle_action(cur, "submit", {"word": f"大{ch}词"})
    assert r.game.last_word == f"大{ch}词"
    r.game.cleanup()

    # 10. Wavelength (target privacy)
    r, p1 = mgr.create_room("wavelength", get_factory("wavelength"), "A")
    p2 = r.add_player("B")
    r.game.start()
    psy = r.game._psychic_id()
    guesser = p2.id if psy == p1.id else p1.id
    assert r.game.view(psy)["target"] is not None
    assert r.game.view(guesser)["target"] is None  # hidden!
    r.game.handle_action(psy, "give_clue", {"clue": "测试"})
    r.game.handle_action(guesser, "move_dial", {"value": r.game.target})
    r.game.handle_action(guesser, "lock_guess", {})
    assert r.game.last_points == 4
    r.game.cleanup()

    # 11. Tetris (including AI opponent)
    r, p1 = mgr.create_room("tetris", get_factory("tetris"), "A")
    r.add_ai()
    r.game.start()
    r.game.handle_raw(p1.id, dict(type="block_keys", round=r.game.round, seq=1, ops=["P"]*30))
    assert r.game.phase == "ended"
    assert r.game.winner["id"] == r.players[1].id
    r.game.cleanup()

    # 12-14. Bomberman (corner slide + pass_bombs) / Snake (shield + spine) / Tank (hull + bush)
    for gid in ("bomberman", "snake", "tank"):
        r, p1 = mgr.create_room(gid, get_factory(gid), "A")
        r.add_ai()
        r.game.start()
        if gid == "bomberman":
            r.game.handle_raw(p1.id, {"type": "bm_input", "dx": 1.0, "dy": 0.0, "bomb": True})
        elif gid == "tank":
            r.game.handle_raw(p1.id, {"type": "tk_input", "dx": 1.0, "dy": 0.0, "aim": 1.2, "fire": True})
        for _ in range(10):
            r.game._step(1.0 / 30.0)
        snap = r.game._snapshot()
        assert snap is not None
        r.game.cleanup()

    # 15. Artillery
    r, p1 = mgr.create_room("artillery", get_factory("artillery"), "A")
    p2 = r.add_player("B")
    r.game.start()
    cur = r.game._cur_pid()
    r.game.handle_action(cur, "fire", {"angle": 45, "power": 60, "ammo": "normal"})
    assert len(r.game.last_shots) == 1
    assert r.game.shot_seq == 1
    r.game.cleanup()

    # 16-22. All 7 natively integrated classic party games!
    # Avalon (5 players)
    r, p1 = mgr.create_room("avalon", get_factory("avalon"), "P1")
    for i in range(2, 6):
        r.add_player(f"P{i}")
    r.game.start()
    v1 = r.game.view(p1.id)["classic"]
    assert v1["phase"] == "reveal" and v1["avalon"]["evil_count"] == 2
    r.game.handle_action(p1.id, "force_propose", {})
    assert r.game.phase == "propose"

    # Werewolf (6 players)
    r, p1 = mgr.create_room("werewolf", get_factory("werewolf"), "W1")
    for i in range(2, 7):
        r.add_player(f"W{i}")
    r.game.start()
    assert r.game.phase == "role"
    r.game.handle_action(p1.id, "begin_night", {})
    assert r.game.phase.startswith("night_")

    # Undercover (4 players)
    r, p1 = mgr.create_room("undercover", get_factory("undercover"), "U1")
    for i in range(2, 5):
        r.add_player(f"U{i}")
    r.game.start()
    assert r.game.phase == "describe"

    # Poker (2 players)
    r, p1 = mgr.create_room("poker", get_factory("poker"), "K1")
    p2 = r.add_player("K2")
    r.game.start()
    pk = r.game.view(p1.id)["classic"]["poker"]
    assert pk["hand_active"] is True and pk["pot"] > 0

    # Heart (3 players), Truth (2 players), Score (2 players)
    for gid, n in (("heart", 3), ("truth", 2), ("score", 2)):
        r, p1 = mgr.create_room(gid, get_factory(gid), "H1")
        for i in range(2, n + 1):
            r.add_player(f"H{i}")
        r.game.start()
        assert r.game.phase == "playing"

    print("PASS: original game paths including updated landlord")


async def test_http_and_ws():
    import server
    app = server.create_app()
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 18084)
    await site.start()
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get("http://127.0.0.1:18084/health") as resp:
                assert resp.status == 200
                data = await resp.json()
                assert data["ok"] is True
            async with session.get("http://127.0.0.1:18084/") as resp:
                assert resp.status == 200
                assert "好友联机游戏大厅" in await resp.text()
            async with session.get("http://127.0.0.1:18084/legacy") as resp:
                assert resp.status == 404  # no legacy redirect page!
            async with session.get("http://127.0.0.1:18084/api/v2/catalog") as resp:
                assert resp.status == 200
                cat = await resp.json()
                assert len(cat["categories"]) == 4 and len(cat["games"]) == 39
                assert not any(g.get("legacy") for g in cat["games"])
            # Native WebSocket test for Avalon
            async with session.post("http://127.0.0.1:18084/api/v2/create", json={"game": "avalon", "name": "Host"}) as resp:
                assert resp.status == 200
                c = await resp.json()
            code, pid, tok = c["code"], c["player_id"], c["token"]
            async with session.ws_connect(f"http://127.0.0.1:18084/ws/{code}?pid={pid}&token={tok}") as ws:
                msg = await asyncio.wait_for(ws.receive_json(), timeout=3)
                assert msg["type"] == "state" and msg["state"]["game_id"] == "avalon"
                assert msg["state"]["game"]["classic"]["game"] == "avalon"

            # Real-time tick & keyboard movement test for Bomberman over WS (guards against broadcast_event regression!)
            async with session.post("http://127.0.0.1:18084/api/v2/create", json={"game": "bomberman", "name": "Host"}) as resp:
                c = await resp.json()
            code, pid, tok = c["code"], c["player_id"], c["token"]
            async with session.ws_connect(f"http://127.0.0.1:18084/ws/{code}?pid={pid}&token={tok}") as ws:
                await asyncio.wait_for(ws.receive_json(), timeout=3)
                await ws.send_json({"type": "action", "action": "add_ai", "data": {}})
                await asyncio.wait_for(ws.receive_json(), timeout=3)
                await ws.send_json({"type": "action", "action": "start_game", "data": {}})
                x0 = x1 = None
                ticks = 0
                while ticks < 8:
                    m = await asyncio.wait_for(ws.receive_json(), timeout=2)
                    if m.get("type") == "bm_tick":
                        ticks += 1
                        me = next(a for a in m["state"]["actors"] if a["id"] == pid)
                        if ticks == 1:
                            x0 = me["x"]
                            await ws.send_json({"type": "raw", "data": {"type": "bm_input", "dx": 1, "dy": 0, "bomb": True}})
                        elif ticks == 8:
                            x1 = me["x"]
                            assert len(m["state"]["bombs"]) >= 1
                assert x1 > x0 + 0.2, f"Bomberman did not move: x0={x0}, x1={x1}"
        print("PASS: HTTP + WebSocket integration tests (real-time movement verified)")
    finally:
        await runner.cleanup()


async def main():
    test_doudizhu_patterns()
    test_xiangqi_rules()
    await test_all_engines()
    await test_http_and_ws()
    print("ALL TESTS PASSED")


if __name__ == "__main__":
    asyncio.run(main())
