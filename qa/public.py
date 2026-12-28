"""Verify a deployment against this checkout. Only open test rooms on loopback."""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import logging
import os
import secrets
import shutil
import sys
from pathlib import Path
from urllib.parse import urlsplit

import aiohttp

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from core.assets import ENTRIES, PACKS  # noqa: E402
from games import CATALOG  # noqa: E402


def sha(data):
    return hashlib.sha256(data).hexdigest()


def static_hashes(manifest):
    if manifest:
        entries = (line.split("  ", 1) for line in manifest.read_text(encoding="utf-8").splitlines())
        return {name: digest for digest, name in entries if name.startswith("static/")}
    return {
        path.relative_to(ROOT).as_posix(): sha(path.read_bytes())
        for path in sorted((ROOT / "static").rglob("*"))
        if path.is_file()
        and not path.is_symlink()
        and not any(part.startswith(".") for part in path.relative_to(ROOT).parts)
    }


def bundle_hashes():
    for name, parts in PACKS.items():
        sep = b"\n;\n" if name.endswith(".js") else b"\n"
        yield "/ui/" + name, sha(sep.join((ROOT / "static" / f).read_bytes() for f in parts))


async def verify_assets(session, base, table):
    async def fetch(url, digest=None):
        async with session.get(base + url, allow_redirects=False) as response:
            if response.status != 200:
                raise RuntimeError(f"{url} returned {response.status}")
            data = await response.read()
            if digest and sha(data) != digest:
                raise RuntimeError(f"{url} has different contents")
            return data

    await fetch("/", table["static/index.html"])
    health = json.loads(await fetch("/health"))
    assert health.get("ok") and health["version"] == "4.4.0", "unexpected health version"
    payload = json.loads(await fetch("/api/v2/catalog"))
    catalog = payload["games"]
    assert catalog == json.loads(json.dumps(CATALOG)), "catalog differs"
    assert payload["ui"] == {k: list(v) for k, v in ENTRIES.items()}, "asset map differs"
    assert len(catalog) == 39 and sum(bool(g.get("fresh")) for g in catalog) == 16
    assert set(payload["ui"]) == {item["id"] for item in catalog}
    assert sum(len(game.get("subgames", [game["id"]])) for game in catalog) == 43
    await asyncio.gather(*(fetch("/" + path, h) for path, h in table.items()))
    await asyncio.gather(*(fetch(url, h) for url, h in bundle_hashes()))
    print(
        f"HTTP 200 / /health /api/v2/catalog · v{health['version']} · 43 entries · "
        f"SHA256 matched {len(table)} static files and {len(PACKS)} UI bundles"
    )
    return catalog


async def exercise(session, base, catalog, lang):
    async with session.post(
        base + "/api/v2/create", json={
            "name": "Playtest" if lang == "en" else "联机验收", "game": "webracing", "lang": lang
        }
    ) as response:
        assert response.status == 200
        host = await response.json()
        assert host['state']['content_lang'] == lang
    sockets = []

    async def connect(me):
        sock = await session.ws_connect(base + "/ws/" + host["code"])
        sockets.append(sock)
        await sock.send_json(
            {
                "type": "hello",
                "pid": me["player_id"],
                "token": me["token"],
                "tag": secrets.token_hex(12),
            }
        )
        return sock

    async def wait(check):
        async with asyncio.timeout(12):
            while True:
                event = await ws.receive_json()
                if event["type"] == "error":
                    raise RuntimeError(event["message"])
                if event["type"] == "state" and check(event["state"]):
                    return event["state"]

    async def send(action, **kw):
        await ws.send_json({"type": "action", "action": action, "data": kw})

    try:
        ws = await connect(host)
        await wait(lambda s: True)
        tiles = [
            (game, key)
            for game in catalog
            if not game.get("client_only")
            for key in game.get("subgames", [game["id"]])
        ]
        assert len(tiles) == 42
        for game, key in sorted(tiles, key=lambda row: row[0]["min"]):
            gid = game["id"]
            await send("switch_game", game_id=gid, options={"subgame": key} if gid == "board" else {})
            state = await wait(
                lambda s: s["game_id"] == gid
                and s["game"]["phase"] == "lobby"
                and (gid != "board" or s["game"].get("subgame") == key)
            )
            assert (state["min_players"], state["max_players"], state["supports_ai"]) == (
                game["min"],
                game["max"],
                game["ai"],
            ), key
            while len(state["players"]) < state["min_players"]:
                n = len(state["players"])
                if state["supports_ai"]:
                    await send("add_ai")
                else:
                    async with session.post(
                        base + "/api/v2/join",
                        json={"name": f"验收{n}", "code": host["code"], "expected_game": key},
                    ) as response:
                        assert response.status == 200, (key, response.status)
                        guest = await response.json()
                        assert guest["state"]["content_lang"] == lang
                        await connect(guest)
                state = await wait(lambda s: len(s["players"]) == n + 1)
            await send("start_game")
            state = await wait(lambda s: s["game"]["phase"] != "lobby")
            assert "error" not in state["game"]
            assert state["content_lang"] == lang
            if gid == "bombparty":
                assert state["game"]["alphabet"] == ("latin" if lang == "en" else "han")
            print(key, len(state["players"]), state["game"]["phase"])
            await send("back_to_lobby")
            await wait(lambda s: s["game"]["phase"] == "lobby")
        print("PASS 42 lobby switches and starts · " + lang)
    finally:
        await asyncio.gather(*(p.close() for p in sockets))


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path, nargs="?", help="optional SHA256 inventory")
    parser.add_argument("mode", nargs="?", choices=("static-only",))
    parser.add_argument("--static-only", action="store_true", help="no test room or WebSockets")
    parser.add_argument(
        "--self-test",
        action="store_true",
        help="start a temporary loopback server, check all games and shut it down",
    )
    args = parser.parse_args()
    if args.self_test and (args.mode or args.static_only or args.manifest):
        parser.error("Use --self-test on its own.")
    base = os.getenv("HOST", "http://127.0.0.1:15929").rstrip("/")
    readonly = args.mode or args.static_only
    if not (args.self_test or readonly) and urlsplit(base).hostname not in {
        "127.0.0.1",
        "::1",
        "localhost",
    }:
        parser.error("Choose --static-only for a non-loopback address.")
    if not __debug__:
        parser.error("Run without -O to enable test assertions.")
    if args.self_test:
        import subprocess

        from aiohttp.test_utils import TestServer
        from server import create_app

        binary = shutil.which("node")
        if (
            not binary
            or int(
                subprocess.check_output(
                    [binary, "-p", "process.versions.node.split('.')[0]"], timeout=8
                )
            )
            < 22
        ):
            parser.error("Node.js 22 or later must be available on PATH.")
        logging.getLogger("aiohttp.access").setLevel(logging.WARNING)
        logging.getLogger("party-hub").setLevel(logging.WARNING)
        async with TestServer(create_app(), host="127.0.0.1") as local:
            await run(str(local.make_url("/")).rstrip("/"), None, False)
        return
    await run(base, args.manifest, readonly)


async def run(base, manifest, readonly):
    async with aiohttp.ClientSession(
        timeout=aiohttp.ClientTimeout(total=45), connector=aiohttp.TCPConnector(limit=7)
    ) as session:
        catalog = await verify_assets(session, base, static_hashes(manifest))
        if not readonly:
            for lang in ('zh', 'en'):
                await exercise(session, base, catalog, lang)


if __name__ == "__main__":
    asyncio.run(main())
