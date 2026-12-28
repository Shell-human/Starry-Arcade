"""Keep one compressed copy per public script or stylesheet, without .gz files."""

from __future__ import annotations

import gzip
import hashlib
from pathlib import Path

from aiohttp import web

# The registration order within a script or stylesheet is significant.
# Keep the core UI and its small, shared drawing/input helpers in one request.
# Invitations and other opt-in sheets are independent of both the hall and
# the room. The client requests them only after pressing a corresponding button.
EXTRAS = {
    # English is optional. Keep the game libraries and their word lists lazy.
    "en-base.js": ("js/i18n/common.js", "js/i18n/playbook.js"),
    "en-credits.js": ("js/i18n/credits.js",),
    "en-arcade.js": ("js/i18n/arcade.js", "js/i18n/sports.js"),
    "en-arcade.css": ("css/en_arcade.css", "css/en_sports.css"),
    **{f"en-{name}.js": (f"js/i18n/{name}.js",)
       for name in ("tables", "party", "lessons")},
    **{f"en-{name}.css": (f"css/en_{name}.css",)
       for name in ("tables", "party", "lessons")},
    "qrcode.js": ("packs/qr/qrcode.js",),
    "ticket.js": ("js/ticket.js",),
    "rounds.js": ("js/rounds.js",),
    "rounds.css": ("css/rounds.css",),
    "lesson.css": tuple(
        "css/" + f + ".css"
        for f in "lesson lesson_boards lesson_tables lesson_party lesson_arcade".split()
    ),
    "lesson.js": tuple(
        "js/learn/" + f + ".js" for f in "core boards tables party arcade aim sports ready".split()
    ),
}
# Every renderer and game-specific style sheet belongs to one lazy bundle.
PACKS = {
    **EXTRAS,
    "lounge.css": (
        "css/hub.css",
        "css/night.css",
        "css/toolkit.css",
        "css/waiting.css",
        "css/ballot.css",
        "css/i18n.css",
    ),
    "lounge.js": tuple(
        "js/" + name + ".js"
        for name in "guide i18n/lang lobby sound_bank sound packs room_link seat_cache hub room_ui ballot prints table_kit g_arcade".split()
    ),
    "arcade.css": ("css/arcade.css",),
    "classic.css": ("css/classic.css",),
}
ENTRIES: dict[str, tuple[str, ...]] = {}


def _group(name, games, js, styles="", *, shared="", before=()):
    script = name + ".js"
    sheet = name + ".css"
    resources = [key + ".css" for key in shared.split()]
    PACKS[script] = (*before, *("js/" + f + ".js" for f in js.split()))
    if styles:
        PACKS[sheet] = tuple("css/" + f + ".css" for f in styles.split())
        resources.append(sheet)
    for game in games.split():
        if game in ENTRIES:
            raise ValueError(game)
        ENTRIES[game] = (*resources, script)


_group("boards", "board minesweeper", "board_kit g_boards g_mines", "boards")
_group("chess", "chess", "g_chess", "chess", shared="boards")
_group("hex", "hex", "g_arena", "arena", before=("packs/arena/hex.js",))
_group("blackjack", "blackjack", "blackjack_math g_cards", "blackjack", shared="boards")
_group("landlord", "doudizhu", "g_tables", "tables")
_group("uno", "uno", "g_uno_plus", "uno_plus")
_group("holdem", "poker", "poker_replay g_poker_plus", "poker_plus poker_replay")
_group("desk", "mahjong guandan", "g_desk", "desk")
_group("market", "magic island gems", "spell_kit gem_plan island_harvest g_market", "market", shared="desk")
_group("party", "draw_guess gartic codenames bombparty wavelength", "ink g_party", "party ink")
_group(
    "friends",
    "heart truth score avalon werewolf undercover",
    "g_mystery g_friends g_classic",
    "mystery friends",
    shared="classic",
)
_group("tools", "tools", "g_tools", shared="classic")
_group("radio", "encrypto fibfinder", "g_partyplus", "partyplus")
_group("kart", "pitparty", "g_kart", "kart", shared="radio")
_group("blocks", "tetris", "block_input g_tetris", "blocks", shared="arcade")
_group("bubble", "bomberman", "g_bubble", "bubble", shared="arcade")
_group("snake", "snake", "g_snake", "snake", shared="arcade")
_group("tank", "tank", "tank_path g_tank", "tank", shared="arcade")
_group(
    "salvo",
    "artillery",
    "art_path art_terrain art_units art_scene g_artillery",
    "artillery",
    shared="arcade",
)
_group("ice", "icepop", "ice_path g_ice", "ice", shared="arcade")
_group("pool", "billiards", "pool_table g_pool", "pool", shared="arcade")
_group("drones", "drones", "drone_map g_drones", "drones", shared="arcade")
_group("sport", "webracing websoccer webtennis", "sports_review g_sports", "sports")


def _gzip(accept: str) -> bool:
    wildcard = False
    for part in accept.lower().split(","):
        name, *params = part.strip().split(";")
        if name.strip() not in ("gzip", "*"):
            continue
        allowed = True
        for field in params:
            key, _, value = field.strip().partition("=")
            if key.strip() == "q":
                try:
                    allowed = 0 < float(value) <= 1
                except ValueError:
                    return False
        if name.strip() == "gzip":
            return allowed
        wildcard = allowed
    return wildcard


def register_text_assets(router: web.UrlDispatcher, base: Path):
    """Register known files only. Keep range, media and zips on FileResponse."""
    types = {
        ".js": "text/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".html": "text/html",
        ".mjs": "text/javascript",
        ".txt": "text/plain",
    }
    cache = {}

    def serve(path: Path, parts=()):
        sources = tuple(base / p for p in parts) if parts else (path,)
        joiner = b"\n;\n" if path.suffix == ".js" else b"\n"

        async def response(request: web.Request):
            if "Range" in request.headers and not parts:
                return web.FileResponse(path)
            try:
                signature = tuple(
                    (s.st_mtime_ns, s.st_size, s.st_ino) for s in (source.stat() for source in sources)
                )
                if path not in cache or cache[path][0] != signature:
                    raw = joiner.join(source.read_bytes() for source in sources)
                    packed = gzip.compress(raw, compresslevel=5, mtime=0)
                    cache[path] = signature, raw, packed, hashlib.sha256(raw).hexdigest()[:24]
            except FileNotFoundError:
                raise web.HTTPNotFound()
            _, raw, packed, tag = cache[path]
            compress = _gzip(request.headers.get("Accept-Encoding", "")) and len(packed) < len(raw)
            etag = tag + ("-gz" if compress else "-raw")
            headers = {"Vary": "Accept-Encoding", "Cache-Control": "no-cache", "ETag": f'"{etag}"'}
            if request.if_none_match and any(t.value in ("*", etag) for t in request.if_none_match):
                return web.Response(status=304, headers=headers)
            if compress:
                headers["Content-Encoding"] = "gzip"
            return web.Response(
                body=packed if compress else raw,
                headers=headers,
                content_type=types.get(path.suffix, "text/plain"),
                charset="utf-8",
            )

        return response

    for name, parts in PACKS.items():
        router.add_get("/ui/" + name, serve(Path(name), parts))
    for path in sorted(base.rglob("*")):
        if (
            (path.suffix in types or path.name == "LICENSE")
            and path.is_file()
            and not path.is_symlink()
            and path.resolve().is_relative_to(base.resolve())
        ):
            router.add_get("/static/" + path.relative_to(base).as_posix(), serve(path))
    return serve(base / "index.html")
