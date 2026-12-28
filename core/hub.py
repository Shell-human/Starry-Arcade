"""Unified room, player, WebSocket broadcast and lifecycle manager."""
from __future__ import annotations
import asyncio
import json
import logging
import random
import secrets
import string
import time
import traceback
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional, Set

from aiohttp import web

from core.ballot import Ballot
from core.rounds import RoundBook
from games.base import BaseGame, GameError

logger = logging.getLogger("party-hub")


def request_close(ws: web.WebSocketResponse, code: int, message: bytes) -> asyncio.Task:
    """Order a close from another task without racing the HTTP response finalizer.

    aiohttp 3.9 releases a blocked receive() before sending the requested
    close frame. Keep the task on the response so its handler can wait for
    that frame before returning. Otherwise write_eof() can send 1000 first.
    """
    closing = ws.get("room_close")
    if closing is None:
        closing = asyncio.create_task(ws.close(code=code, message=message))
        ws["room_close"] = closing
    return closing


CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
AVATAR_COLORS = [
    "#ff6b6b", "#4ecdc4", "#ffd166", "#a29bfe", "#ff9f43",
    "#54a0ff", "#1dd1a1", "#ff6b9d", "#48dbfb", "#feca57",
    "#c8d6e5", "#5f27cd",
]
AI_NAMES = [
    "阿强AI", "小美AI", "豆豆AI", "老王AI", "喵喵AI",
    "皮蛋AI", "旺财AI", "包子AI", "可乐AI", "薯条AI",
    "团子AI", "大白AI",
]
AI_NAMES_EN = (
    "Nova AI", "Piper AI", "Milo AI", "Jade AI", "Otis AI",
    "Remy AI", "Kit AI", "Cleo AI", "Ivy AI", "Finn AI",
    "Robin AI", "Sunny AI", "Ash AI", "Pepper AI", "Skye AI",
)


def now_ts() -> float:
    return time.time()


def clean_name(raw: Optional[str], fallback: str = "玩家") -> str:
    s = str(raw or "").strip()
    if not s:
        s = fallback
    return s[:16]


@dataclass
class Player:
    id: str
    name: str
    token: str
    color: str
    is_ai: bool = False
    score: int = 0
    connected: bool = False
    ready: bool = False
    last_seen: float = field(default_factory=now_ts)
    ws: Optional[web.WebSocketResponse] = None
    # Opaque per-tab tag, never a substitute for seat authentication. An old
    # background tab cannot silently take over after an explicit rejoin.
    link_tag: Optional[str] = field(default=None, repr=False)
    frame_task: Optional[asyncio.Task] = field(default=None,repr=False)
    frame_ws: Optional[web.WebSocketResponse] = field(default=None,repr=False)

    def stop_frames(self):
        if self.frame_task and not self.frame_task.done():
            self.frame_task.cancel()
        self.frame_task = self.frame_ws = None

    def public(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "color": self.color,
            "is_ai": self.is_ai,
            "score": self.score,
            "connected": self.connected or self.is_ai,
            "ready": self.ready or self.is_ai,
        }


class Room:
    def __init__(
        self,
        code: str,
        game_id: str,
        factory: Callable[["Room", Optional[Dict[str, Any]]], BaseGame],
        options: Optional[Dict[str, Any]] = None,
        *,
        content_lang: str = "zh",
    ):
        self.code = code
        # Choose the shared deck before the game factory runs. Each participant
        # can change the interface language without changing a secret word.
        self.content_lang = "en" if content_lang == "en" else "zh"
        self.game_id = game_id
        self.players: List[Player] = []
        self._waiting_next: Set[str] = set()
        self.ballot = Ballot()
        self.book = RoundBook()
        self.host_id: Optional[str] = None
        self._host_timer = None
        self.chat: List[Dict[str, Any]] = []
        self.created_at: float = now_ts()
        self.updated_at: float = now_ts()
        self.ai_seq: int = 0
        self.game: BaseGame = factory(self, options)
        self.closed: bool = False
        self._dirty_broadcast_task: Optional[asyncio.Task] = None

    def touch(self) -> None:
        self.updated_at = now_ts()

    def get_player(self, pid: Optional[str]) -> Optional[Player]:
        if not pid:
            return None
        for p in self.players:
            if p.id == pid:
                return p
        return None

    def auth(self, pid: Optional[str], token: Optional[str]) -> Optional[Player]:
        p = self.get_player(pid)
        if p and not p.is_ai and isinstance(token, str) and token.isascii() and secrets.compare_digest(p.token, token):
            return p
        return None

    def human_players(self) -> List[Player]:
        return [p for p in self.players if not p.is_ai]

    def ai_players(self) -> List[Player]:
        return [p for p in self.players if p.is_ai]

    def add_player(self, name: str, is_ai: bool = False) -> Player:
        if len(self.players) >= self.game.max_players:
            raise GameError(f"房间已满（最多 {self.game.max_players} 人）")
        # Finish the previous players' receipts before changing the roster.
        # A new arrival has no cards, board or replay in that settled deal.
        arriving_late = self.game.phase == "ended"
        if arriving_late:
            self.book.observe(self)
        used_colors = {p.color for p in self.players}
        color = next((c for c in AVATAR_COLORS if c not in used_colors), random.choice(AVATAR_COLORS))
        pid = ("ai_" if is_ai else "p_") + secrets.token_hex(4)
        token = "" if is_ai else secrets.token_urlsafe(12)
        p = Player(
            id=pid,
            name=clean_name(name),
            token=token,
            color=color,
            is_ai=is_ai,
            connected=is_ai,
        )
        self.players.append(p)
        if arriving_late:
            self._waiting_next.add(pid)
        if self.host_id is None and not is_ai:
            self.host_id = p.id
        self.touch()
        self.game.on_player_join(pid)
        if not is_ai:
            self.ballot.reconcile(self)
        return p

    def cancel_handoff(self) -> None:
        if self._host_timer:
            self._host_timer.cancel()
            self._host_timer = None

    def change_host(self, next_owner: Player) -> None:
        """Explicit handoff is separate from the 90 s disconnect grace period."""
        if not next_owner or next_owner.is_ai or next_owner.id == self.host_id:
            raise GameError("请选择另一位真人玩家")
        if not next_owner.connected or next_owner.ws is None or next_owner.ws.closed:
            raise GameError("这位玩家暂时离线")
        if self.game.phase != "lobby":
            raise GameError("请先回准备区再转交房主")
        self.cancel_handoff()
        former = self.get_player(self.host_id)
        self.host_id = next_owner.id
        if former:
            former.ready = False
        next_owner.ready = False
        self.add_log(f"{next_owner.name} 接任了房主")

    def clear_ready(self):
        for p in self.players:
            p.ready = False

    def host_left(self, owner: Player, grace=90) -> None:
        """Keep the seat. Only a human already present when the host left
        can inherit room controls, and only if still online after the grace period."""
        if self.closed or self.host_id != owner.id or owner.ws is not None:
            return
        self.cancel_handoff()
        candidates = [p for p in self.human_players() if p.connected and p.ws is not None and not p.ws.closed]
        if not candidates:
            return

        def transfer():
            self._host_timer = None
            if self.closed or owner.ws is not None or self.host_id != owner.id:
                return
            for other in candidates:
                if (other.connected and other.ws is not None and not other.ws.closed
                        and self.get_player(other.id) is other):
                    self.host_id = other.id
                    self.add_log(f"房主已离线，{other.name} 接任房主，原座位保留")
                    self.schedule_broadcast()
                    return
            self.schedule_broadcast()

        self._host_timer = asyncio.get_running_loop().call_later(grace, transfer)

    def add_ai(self) -> Player:
        if not self.game.supports_ai:
            raise GameError("该游戏暂不支持 AI 机器人")
        if self.game.is_playing():
            raise GameError("游戏进行中无法添加 AI")
        used = {p.name for p in self.players}
        english = self.content_lang == "en"
        names = AI_NAMES_EN if english else AI_NAMES
        fallback = f"Bot {self.ai_seq + 1}" if english else f"机器人{self.ai_seq + 1}"
        name = next((n for n in names if n not in used), fallback)
        self.ai_seq += 1
        return self.add_player(name, is_ai=True)

    @property
    def tile_key(self) -> str:
        return self.game.subgame if self.game_id == "board" else self.game_id

    def start_solo(self, key: str) -> None:
        """Validate the live room, add only required opponents and start in one turn."""
        if self.game.phase != "lobby" or key != self.tile_key:
            raise GameError("游戏已变更，请在准备区重新开始")
        if len(self.players) != 1:
            raise GameError("已有其他玩家入座，请在准备区开始")
        missing = max(0, self.game.min_players - 1)
        if missing and not self.game.supports_ai:
            raise GameError("这款游戏需要朋友一起玩")
        try:
            for _ in range(missing):
                self.add_ai()
            self.game.start()
        except Exception:
            # Do not reserve seats if a rule or worker rejects this setup.
            for bot in self.ai_players():
                self.remove_player(bot.id)
            raise

    def remove_player(self, pid: str, *, voluntary=False) -> None:
        p = self.get_player(pid)
        if not p:
            return
        p.stop_frames()
        self._waiting_next.discard(pid)
        self.book.forget(pid)
        self.players = [x for x in self.players if x.id != pid]
        if not p.is_ai:
            self.ballot.reconcile(self)
        self.game.on_player_leave(pid)
        if p.ws is not None and not p.ws.closed:
            request_close(p.ws, 4002 if voluntary else 4000, b"left" if voluntary else b"removed")
            p.ws = None
            p.connected = False
        if self.host_id == pid:
            humans = self.human_players()
            self.host_id = humans[0].id if humans else None
        self.touch()

    def add_log(self, text: str, kind: str = "sys", sender: str = "系统", color: str = "#ffd166") -> None:
        entry = {
            "id": secrets.token_hex(3),
            "ts": int(now_ts()),
            "kind": kind,
            "sender": sender,
            "color": color,
            "text": str(text)[:200],
        }
        # After switching games, a system line still uses its original terms.
        if kind == "sys":
            entry["game_id"] = self.game_id
        self.chat.append(entry)
        if len(self.chat) > 80:
            self.chat = self.chat[-80:]
        self.touch()

    def switch_game(
        self,
        game_id: str,
        factory: Callable[["Room", Optional[Dict[str, Any]]], BaseGame],
        options: Optional[Dict[str, Any]] = None,
    ) -> None:
        next_game = factory(self, options)
        if len(self.human_players()) > next_game.max_players:
            raise GameError(f"这款游戏最多支持 {next_game.max_players} 人，请先调整人数")
        self.book.observe(self)
        self.book.reset_round()
        self.game.cleanup()
        self.game_id = game_id
        self.game = next_game
        self._waiting_next.clear()
        self.ballot.reset()
        # Trim excess players if switching to a smaller-capacity game (drop AIs first)
        while len(self.players) > self.game.max_players:
            ais = self.ai_players()
            if ais:
                self.players.remove(ais[-1])
            else:
                break
        if not self.game.supports_ai:
            self.players = [p for p in self.players if not p.is_ai]
        for p in self.players:
            p.score = 0
        self.clear_ready()
        for p in self.players:
            self.game.on_player_join(p.id)
        self.add_log(f"房主切换游戏为：{self.game.name}")
        self.touch()

    def waiting_next(self, pid: str) -> bool:
        if self.game.phase != "ended":
            self._waiting_next.clear()
            return False
        return pid in self._waiting_next

    def build_state(self, pid: str) -> Dict[str, Any]:
        self.book.observe(self)
        try:
            if self.waiting_next(pid):
                gview = {"phase": "ended", "waiting_next": True}
                if self.game_id == "board":
                    gview["subgame"] = self.tile_key
            else:
                gview = self.game.view(pid)
        except Exception as e:
            logger.exception("Error building view for room %s game %s: %s", self.code, self.game_id, e)
            gview = {"phase": "lobby", "error": "无法加载牌局，请重新连接"}
        return {
            "code": self.code,
            "content_lang": self.content_lang,
            "game_id": self.game_id,
            "game_name": self.game.name,
            "supports_ai": self.game.supports_ai,
            "min_players": self.game.min_players,
            "max_players": self.game.max_players,
            "allow_midgame_join": self.game.allow_midgame_join,
            "host_id": self.host_id,
            "host_away": bool(self._host_timer),
            "you": pid,
            "rounds": self.book.summary(pid),
            "players": [p.public() for p in self.players],
            **({"ballot": self.ballot.view(pid)} if self.ballot.active(self) else {}),
            "chat": self.chat[-40:],
            "game": gview,
        }

    async def send_json(self, p: Player, payload: Dict[str, Any]) -> None:
        ws = p.ws
        if ws is None or ws.closed:
            return
        try:
            await ws.send_str(json.dumps(payload, ensure_ascii=False, separators=(",", ":")))
        except Exception:
            p.connected = False

    async def broadcast_state(self, exclude: Optional[Set[str]] = None) -> None:
        if self.closed:
            return
        # Timers and bots can finish a round while every socket is away.
        self.book.observe(self)
        coros = []
        for p in list(self.players):
            if p.is_ai or p.ws is None or p.ws.closed or (exclude and p.id in exclude):
                continue
            state = self.build_state(p.id)
            coros.append(self.send_json(p, {"type": "state", "state": state}))
        if coros:
            await asyncio.gather(*coros, return_exceptions=True)

    def schedule_broadcast(self) -> None:
        if self.closed:
            return
        if self._dirty_broadcast_task and not self._dirty_broadcast_task.done():
            return
        async def _run():
            await asyncio.sleep(0)
            # A change during a slow send must queue another broadcast.
            self._dirty_broadcast_task = None
            await self.broadcast_state()
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            # Synchronous room simulations have no clients to notify.
            return
        self._dirty_broadcast_task = loop.create_task(_run())

    def push_frame(self, payload: Dict[str, Any], *, only: Optional[str] = None) -> None:
        """Only for complete real-time snapshots. Bound every connection
        to one in-flight write. Skip stale frames if its socket is backed up.
        Actions, round results and state updates retain reliable delivery.
        """
        if self.closed:
            return
        raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        for p in self.players:
            ws = p.ws
            if p.is_ai or ws is None or ws.closed or (only is not None and p.id != only):
                continue
            if self._waiting_next and self.waiting_next(p.id):
                continue
            if p.frame_ws is not ws:
                p.stop_frames()
                p.frame_ws = ws
            if p.frame_task is None or p.frame_task.done():
                p.frame_task = asyncio.create_task(self._write_frame(p, ws, raw))

    async def _write_frame(self, p, ws, raw):
        try:
            if p.ws is ws and not ws.closed:
                await ws.send_str(raw)
        except Exception:
            if p.ws is ws:
                p.connected = False

    async def broadcast_event(self, payload: Dict[str, Any], exclude: Optional[Set[str]] = None) -> None:
        if self.closed:
            return
        raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        coros = []
        for p in list(self.players):
            if p.is_ai or (exclude and p.id in exclude):
                continue
            ws = p.ws
            if ws is None or ws.closed:
                continue
            coros.append(self._safe_send_str(p, raw))
        if coros:
            await asyncio.gather(*coros, return_exceptions=True)

    async def send_event(self, pid: str, payload: Dict[str, Any]) -> None:
        p = self.get_player(pid)
        if p:
            await self.send_json(p, payload)

    async def _safe_send_str(self, p: Player, raw: str) -> None:
        try:
            if p.ws is not None and not p.ws.closed:
                await p.ws.send_str(raw)
        except Exception:
            p.connected = False

    def cleanup(self) -> None:
        self.closed = True
        self.book = RoundBook()
        self.ballot.reset()
        self.cancel_handoff()
        for player in self.players:
            player.stop_frames()
        self.game.cleanup()
        if self._dirty_broadcast_task and not self._dirty_broadcast_task.done():
            self._dirty_broadcast_task.cancel()


class RoomManager:
    def __init__(self, legacy_has_code: Optional[Callable[[str], bool]] = None):
        self.rooms: Dict[str, Room] = {}
        self.legacy_has_code = legacy_has_code
        self._gc_task: Optional[asyncio.Task] = None

    def start_gc(self) -> None:
        if self._gc_task is None or self._gc_task.done():
            self._gc_task = asyncio.create_task(self._gc_loop())

    def stop_gc(self) -> None:
        if self._gc_task and not self._gc_task.done():
            self._gc_task.cancel()
        for r in list(self.rooms.values()):
            r.cleanup()
        self.rooms.clear()

    async def _gc_loop(self) -> None:
        while True:
            await asyncio.sleep(300)
            cutoff = now_ts() - 7200  # 2 hours idle
            for code, room in list(self.rooms.items()):
                any_conn = any(p.connected and not p.is_ai for p in room.players)
                if not any_conn and room.updated_at < cutoff:
                    room.cleanup()
                    self.rooms.pop(code, None)

    def new_code(self) -> str:
        for _ in range(500):
            code = "".join(random.choice(CODE_ALPHABET) for _ in range(4))
            if code in self.rooms:
                continue
            if self.legacy_has_code and self.legacy_has_code(code):
                continue
            return code
        return "".join(random.choice(string.ascii_uppercase + string.digits) for _ in range(5))

    def create_room(
        self,
        game_id: str,
        factory: Callable[[Room, Optional[Dict[str, Any]]], BaseGame],
        host_name: str,
        options: Optional[Dict[str, Any]] = None,
        *,
        content_lang: str = "zh",
    ) -> tuple[Room, Player]:
        code = self.new_code()
        room = Room(code, game_id, factory, options=options, content_lang=content_lang)
        player = room.add_player(clean_name(host_name, "Host" if room.content_lang == "en" else "房主"))
        room.add_log(f"{player.name} 创建了房间 {code}，把链接发给朋友就能一起玩！")
        self.rooms[code] = room
        return room, player

    def get(self, code: Optional[str]) -> Optional[Room]:
        if not code:
            return None
        return self.rooms.get(code.strip().upper())

    def safe_handle_message(self, room: Room, player: Player, msg: Dict[str, Any]) -> Optional[str]:
        """Synchronous router for incoming WS JSON messages.
        Returns error string to send to caller if any."""
        if room.closed or room.get_player(player.id) is not player:
            return "你已离开房间"
        mtype = msg.get("type")
        room.touch()
        player.last_seen = now_ts()
        try:
            if mtype == "ping":
                return None
            if mtype == "chat":
                text = str(msg.get("text", "")).strip()[:120]
                if not text:
                    return None
                # Give game a chance to intercept (e.g. draw_guess guessing!)
                if not room.waiting_next(player.id) and room.game.handle_raw(player.id, {"type": "chat", "text": text}):
                    return None
                room.add_log(text, kind="chat", sender=player.name, color=player.color)
                asyncio.create_task(room.broadcast_event({
                    "type": "chat",
                    "entry": room.chat[-1],
                }))
                return None
            if mtype == "raw":
                if not isinstance(msg.get("data"), dict):
                    raise GameError("操作格式错误")
                if room.waiting_next(player.id):
                    return "已入座，下一局开始后就能操作"
                room.game.handle_raw(player.id, msg["data"])
                return None
            if mtype == "action":
                action = str(msg.get("action") or "")
                data = msg.get("data") or {}
                if not isinstance(data, dict):
                    raise GameError("参数格式错误")
                previous_tile = room.tile_key
                room.book.observe(room)
                if action == "vote_next":
                    room.ballot.cast(room, player.id, data)
                    return None
                if action == "ready_seat":
                    if room.game.phase != "lobby" or player.id == room.host_id:
                        raise GameError("只能在准备区标记准备状态")
                    player.ready = data.get("ready") is True
                elif action == "pass_host":
                    if player.id != room.host_id:
                        raise GameError("只有房主可以转交房间")
                    room.change_host(room.get_player(data.get("pid")))
                elif action == "leave_seat":
                    if room.game.phase != "lobby":
                        raise GameError("请等房主回到准备区后再离座")
                    if player.id == room.host_id:
                        raise GameError("请先转交房主再离座")
                    room.remove_player(player.id, voluntary=True)
                    room.add_log(f"{player.name} 离开了房间")
                elif action == "fill_ai":
                    if player.id != room.host_id:
                        raise GameError("只有房主可以添加 AI")
                    if not room.game.supports_ai or room.game.phase != "lobby":
                        raise GameError("现在不能补充 AI")
                    # Use the server's current seat count. A simultaneous join or
                    # a second tap must not consume extra seats.
                    missing = max(0, room.game.min_players - len(room.players))
                    for _ in range(missing):
                        room.add_ai()
                    if missing:
                        room.add_log(f"已补入 {missing} 位 AI，人数足够开局")
                elif action == "add_ai":
                    if player.id != room.host_id:
                        raise GameError("只有房主可以添加 AI")
                    ai = room.add_ai()
                    room.add_log(f"添加了机器人 {ai.name}")
                elif action == "remove_player" or action == "kick":
                    if player.id != room.host_id:
                        raise GameError("只有房主可以踢人")
                    if room.game.is_playing():
                        raise GameError("对局中不能移出玩家，请先回到准备区")
                    tid = data.get("pid")
                    target = room.get_player(tid)
                    if not target or tid == player.id:
                        raise GameError("无法移除该玩家")
                    room.remove_player(tid)
                    room.add_log(f"{target.name} 被移出了房间")
                elif action == "set_options":
                    if room.game.phase != "lobby":
                        raise GameError("请回到准备区后再修改设置")
                    room.game.set_options(player.id, data)
                elif action in ("start_game", "solo_start"):
                    if player.id != room.host_id:
                        raise GameError("只有房主可以开始游戏")
                    if room.game.is_playing():
                        raise GameError("游戏已经开始")
                    if action == "solo_start":
                        room.start_solo(data.get("key"))
                    elif len(room.players) < room.game.min_players:
                        hint = "，可用 AI 补位" if room.game.supports_ai else ""
                        raise GameError(f"至少需要 {room.game.min_players} 人才能开始{hint}")
                    else:
                        room.game.start()
                    room._waiting_next.clear()
                    room.ballot.reset()
                    room.book.reset_round()
                    room.clear_ready()
                    room.add_log(f"游戏开始：{room.game.name}！")
                elif action == "back_to_lobby":
                    if player.id != room.host_id:
                        raise GameError("只有房主可以返回大厅")
                    from games import get_factory
                    opts = dict(room.game.options)
                    room.game.cleanup()
                    room.game = get_factory(room.game_id)(room, opts)
                    room._waiting_next.clear()
                    room.book.reset_round()
                    room.clear_ready()
                    for p in room.players:
                        room.game.on_player_join(p.id)
                    room.add_log("已返回房间大厅，等待开始下一局")
                elif action == "switch_game":
                    if player.id != room.host_id:
                        raise GameError("只有房主可以切换游戏")
                    from games import get_factory, GAME_MAP
                    new_gid = data.get("game_id")
                    if not isinstance(new_gid, str) or new_gid not in GAME_MAP or GAME_MAP[new_gid].get("client_only"):
                        raise GameError("无法切换到该游戏")
                    if not isinstance(data.get("options", {}), dict):
                        raise GameError("设置格式错误")
                    room.switch_game(new_gid, get_factory(new_gid), data.get("options"))
                else:
                    if room.waiting_next(player.id):
                        raise GameError("已入座，下一局开始后就能操作")
                    room.game.handle_action(player.id, action, data)
                    if room.game.phase != "ended":
                        room._waiting_next.clear()
                if room.tile_key != previous_tile and action != "switch_game":
                    room.ballot.reset()
                room.book.observe(room)
                room.schedule_broadcast()
                return None
            return None
        except GameError as e:
            return str(e)
        except Exception as e:
            logger.error("WS error room=%s game=%s: %s\n%s", room.code, room.game_id, e, traceback.format_exc())
            return "操作失败，请重试"
