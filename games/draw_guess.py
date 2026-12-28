"""Draw & Guess with realtime stroke broadcasting, custom wordbanks, hints & chat interception."""
from __future__ import annotations
import asyncio
import json
import math
import random
import re
import secrets
import time
import zlib
from typing import Any, Dict, List, Optional

from core.wordbanks import DRAW_WORDS
from games import english_words as en
from games.base import BaseGame, GameError


class DrawGuessGame(BaseGame):
    game_id = "draw_guess"
    name = "你画我猜"
    supports_ai = False
    min_players = 2
    max_players = 12
    allow_midgame_join = True

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.options.setdefault("rounds", 2)
        self.options.setdefault("draw_time", 75)
        self.options.setdefault("custom_words", "")
        self.english = getattr(room, "content_lang", "zh") == "en"
        self.order: List[str] = []
        self.drawer_idx: int = 0
        self.round_num: int = 1
        self.total_rounds: int = 2
        self.word: str = ""
        self.word_choices: List[str] = []
        self.strokes: List[Dict[str, Any]] = []
        self.redo = []
        self.cleared = None
        self.turn = ""
        self.album = []
        self.originals = {}
        self.revision = 0
        self.options.setdefault("blind",False)
        self.guessed: set[str] = set()
        self.deadline: float = 0.0
        self.hint_level: int = 0
        self.used_words: set[str] = set()
        self.scores: Dict[str, int] = {}
        self.last_msg: str = ""
        self._timer_task: Optional[asyncio.Task] = None

    def _word_pool(self) -> List[str]:
        raw = str(self.options.get("custom_words") or "")
        custom = [w.strip() for w in raw.replace("，", ",").replace("\n", ",").split(",") if w.strip()]
        custom = list(dict.fromkeys(w[:24] for w in custom))
        if self.english:
            custom = en.unique(custom)
        if self.options.get("custom_only"):
            if len(custom) < 3:
                raise GameError("专属词库至少需要 3 个不同的词")
            return custom
        if self.english:
            return en.unique(custom + en.DRAW)
        pool = list(dict.fromkeys(custom + DRAW_WORDS))
        return pool or DRAW_WORDS

    def _pick_choices(self, k: int = 3) -> List[str]:
        pool = self._word_pool()
        avail = [w for w in pool if w not in self.used_words]
        if len(avail) < k:
            self.used_words.clear()
            avail = pool
        return random.sample(avail, min(k, len(avail)))

    def _cur_drawer(self) -> Optional[str]:
        if not self.order:
            return None
        return self.order[self.drawer_idx % len(self.order)]

    def start(self) -> None:
        self.cleanup()
        if len(self.room.players) < self.min_players:
            raise GameError("至少需要 2 名玩家")
        if self.options.get("custom_only"):
            self._word_pool()  # Validate before replacing a previous result.
        self.order = [p.id for p in self.room.players]
        random.shuffle(self.order)
        self.drawer_idx = 0
        self.round_num = 1
        self.total_rounds = max(1, min(5, int(self.options.get("rounds", 2))))
        self.scores = {pid: 0 for pid in self.order}
        self.used_words.clear()
        self.album.clear()
        self.originals.clear()
        self.winner = None
        self._begin_choosing()

    def _cancel_timer(self) -> None:
        if self._timer_task and not self._timer_task.done():
            self._timer_task.cancel()
        self._timer_task = None

    def _begin_choosing(self) -> None:
        self._cancel_timer()
        self.turn = secrets.token_hex(6)
        self.revision = 0
        self.cleared = None
        self.strokes = []
        self.redo.clear()
        self.guessed = set()
        self.word = ""
        self.hint_level = 0
        self.word_choices = self._pick_choices(3)
        self.phase = "choosing"
        self.deadline = time.time() + 18.0
        dp = self.room.get_player(self._cur_drawer())
        self.last_msg = f"第 {self.round_num}/{self.total_rounds} 轮 · 请 {dp.name if dp else ''} 选词作画"
        self._timer_task = self.spawn(self._choose_timeout(self.round_num, self.drawer_idx))

    async def _choose_timeout(self, rn: int, di: int) -> None:
        await asyncio.sleep(18.0)
        if self.phase == "choosing" and self.round_num == rn and self.drawer_idx == di:
            self._start_drawing(self.word_choices[0] if self.word_choices else ("apple" if self.english else "苹果"))
            self.room.schedule_broadcast()

    def _start_drawing(self, word: str) -> None:
        self._cancel_timer()
        self.word = word
        self.used_words.add(word)
        self.word_choices = []
        self.strokes = []
        self.redo.clear()
        self.guessed = set()
        self.hint_level = 0
        self.phase = "drawing"
        dur = max(30, min(180, int(self.options.get("draw_time", 75))))
        self.deadline = time.time() + dur
        dp = self.room.get_player(self._cur_drawer())
        self.last_msg = f"{dp.name if dp else ''} 正在作画，快在下方猜词！"
        self._timer_task = self.spawn(self._draw_timer(self.round_num, self.drawer_idx, dur))

    async def _draw_timer(self, rn: int, di: int, dur: int) -> None:
        half = dur / 2.0
        await asyncio.sleep(half)
        if self.phase != "drawing" or self.round_num != rn or self.drawer_idx != di:
            return
        self.hint_level = 1
        self.room.schedule_broadcast()
        await asyncio.sleep(dur - half)
        if self.phase != "drawing" or self.round_num != rn or self.drawer_idx != di:
            return
        self._end_turn("时间到！")
        self.room.schedule_broadcast()

    def _end_turn(self, reason: str) -> None:
        self._cancel_timer()
        if self.word and self.strokes:
            artist = self.room.get_player(self._cur_drawer())
            self.album.append({"turn": self.turn, "name": artist.name if artist else "玩家",
                               "round": self.round_num, "word": self.word, "hits": len(self.guessed)})
            # Keep the originals out of routine snapshots. Retrieve one at a
            # time, only after the match. The album never leaves this room.
            packed = json.dumps(self.strokes, separators=(",", ":")).encode()
            self.originals[self.turn] = zlib.compress(packed, 1)
            while sum(map(len, self.originals.values())) > 4 * 1024**2:
                del self.originals[self.album.pop(0)["turn"]]
        self.phase = "reveal"
        self.deadline = time.time() + 4.5
        self.last_msg = f"{reason} 正确答案是：【{self.word}】" if self.word else reason
        self.room.add_log(self.last_msg)
        self._timer_task = self.spawn(self._next_after_delay(self.round_num, self.drawer_idx))

    async def _next_after_delay(self, rn: int, di: int) -> None:
        await asyncio.sleep(4.5)
        if self.phase != "reveal" or self.round_num != rn or self.drawer_idx != di:
            return
        # Include a new player even if they joined during the last turn.
        for p in self.room.players:
            if p.id not in self.order:
                self.order.append(p.id)
        self.drawer_idx += 1
        if self.drawer_idx >= len(self.order):
            self.drawer_idx = 0
            self.round_num += 1
        if self.round_num > self.total_rounds:
            self.phase = "ended"
            self.round_num = self.total_rounds
            self.deadline = 0
            ranked = sorted(self.scores.items(), key=lambda x: -x[1])
            if ranked:
                top = ranked[0][1]
                winners = [self.room.get_player(pid) for pid, score in ranked if score == top]
                for player in winners:
                    if player and top:
                        player.score += 10
                names = "、".join(player.name for player in winners if player)
                label = "并列第一" if len(winners) > 1 else "夺冠"
                self.winner = {"id": ranked[0][0] if top and len(winners) == 1 else None,
                               "ids":[p.id for p in winners if top and p],
                               "name": f"{names} {label}（{top} 分）" if top else "本局无人猜中"}
                self.last_msg = ("🎉 游戏结束！" if top else "游戏结束，") + self.winner["name"]
            self.freeze_seats()
            self.room.add_log(self.last_msg)
        else:
            self._begin_choosing()
        self.room.schedule_broadcast()

    def _check_guess(self, pid: str, text: str) -> bool:
        if self.phase != "drawing" or not self.word:
            return False
        drawer = self._cur_drawer()
        key = en.canonical if self.english else str.lower
        clean, target = key(text.strip()), key(self.word)
        if pid == drawer or pid in self.guessed:
            return target in clean
        if target in clean and clean != target:
            asyncio.create_task(self.room.send_event(pid, {"type": "draw_note",
                                "text": "猜中时只填答案即可，刚才那句没有发给大家"}))
            return True
        if clean == target:
            self.guessed.add(pid)
            rem = max(0.0, self.deadline - time.time())
            pts = max(10, int(10 + rem * 0.8))
            if len(self.guessed) == 1:
                pts += 10
            if self.options.get("blind"):
                pts += 10
            self.scores[pid] = self.scores.get(pid, 0) + pts
            # A timed-out choice and a lucky guess on a blank board aren't a drawing.
            if drawer and self.strokes:
                self.scores[drawer] = self.scores.get(drawer, 0) + (18 if self.options.get("blind") else 12)
            pl = self.room.get_player(pid)
            msg = f"🎉 {pl.name if pl else ''} 猜中了！+{pts} 分"
            self.last_msg = msg
            self.room.add_log(msg)
            asyncio.create_task(self.room.broadcast_event({"type": "chat", "entry": self.room.chat[-1]}))
            active = [p.id for p in self.room.players if p.connected and p.id != drawer]
            guessers = active or [p.id for p in self.room.players if p.id != drawer]
            if guessers and all(g in self.guessed for g in guessers):
                self._end_turn("全部猜中！")
            self.room.schedule_broadcast()
            return True
        return False

    @staticmethod
    def _segment(msg: dict) -> dict:
        if not isinstance(msg, dict):
            raise GameError("请使用画板作画")
        def value(key, top, low=0, fallback=0):
            try:
                n = float(msg.get(key, fallback))
                if math.isfinite(n):
                    return round(max(low, min(top, n)), 1)
            except (ValueError, TypeError, OverflowError):
                pass
            raise GameError("画笔参数有误")
        seg = {k: value(k, 1000) for k in ("x1", "y1", "x2", "y2")}
        seg["w"] = value("w", 32, 1, 4)
        seg["gid"] = int(value("gid", 2**53-1))
        color = str(msg.get("c", "#111"))
        seg["c"] = color if re.fullmatch(r"#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?",color) else "#111"
        if msg.get("shape") in ("rect", "oval", "line"):
            seg["shape"] = msg["shape"]
            if msg.get("solid") is True:
                seg["solid"] = True
        return seg

    def _replace(self, msg, pid=None):
        # A client can keep drawing during the round trip. Echo its operation
        # number so it can replay any subsequently drawn ink on the new base.
        tag = msg.get("tag")
        payload = {"type": "draw_replace", "turn": self.turn, "rev": self.revision,
                   "strokes": list(self.strokes), "undo": bool(self.strokes or self.cleared),
                   "redo": bool(self.redo), "tag": tag if type(tag) is int else 0}
        if pid:
            asyncio.create_task(self.room.send_event(pid, payload))
        else:
            asyncio.create_task(self.room.broadcast_event(payload))

    def handle_raw(self, pid: str, msg: Dict[str, Any]) -> bool:
        t = msg.get("type")
        if t == "chat":
            return self._check_guess(pid, str(msg.get("text", "")))
        if t == "draw_album":
            turn = str(msg.get("turn", ""))
            if self.phase == "ended" and turn in self.originals:
                data = json.loads(zlib.decompress(self.originals[turn]))
                asyncio.create_task(self.room.send_event(pid, {
                    "type": "draw_album", "turn": turn, "strokes": data}))
            return True
        if t not in ("stroke", "strokes", "draw_clear", "draw_undo", "draw_redo", "draw_sync"):
            return False
        if self.phase != "drawing" or msg.get("turn", self.turn) != self.turn:
            return True
        if t == "draw_sync":
            self._replace(msg, pid)
            return True
        if pid != self._cur_drawer():
            return True
        if t in ("stroke", "strokes"):
            batch = msg.get("items") if t == "strokes" else [msg]
            if not isinstance(batch, list) or not 1 <= len(batch) <= 40:
                raise GameError("每次请发送 1 到 40 个笔画片段")
            remaining = max(0, 6000 - len(self.strokes))
            items = [self._segment(item) for item in batch[:remaining]]
            if items:
                self.strokes.extend(items)
                self.redo.clear()
                self.revision += 1
                payload = {"type": "draw_strokes", "items": items} if t == "strokes" else {
                    "type": "draw_stroke", "seg": items[0]}
                payload.update(turn=self.turn, rev=self.revision)
                asyncio.create_task(self.room.broadcast_event(payload, exclude={pid}))
            if remaining < len(batch):
                asyncio.create_task(self.room.send_event(pid, {"type": "draw_note",
                                     "text": "画板已满，请先撤回或清空"}))
            return True
        # At most one cleared board can be restored, in addition to ordinary
        # undo/redo. A None entry represents a clear operation on the redo stack.
        if t == "draw_clear" and self.strokes:
            self.cleared, self.strokes = self.strokes, []
            self.redo.clear()
        elif t == "draw_redo" and self.redo:
            chunk = self.redo.pop()
            if chunk is None:
                self.cleared, self.strokes = self.strokes, []
            else:
                self.strokes.extend(chunk)
        elif t == "draw_undo":
            if self.strokes:
                last_gid = self.strokes[-1]["gid"]
                split = len(self.strokes)-1
                while split and self.strokes[split-1]["gid"] == last_gid:
                    split -= 1
                self.redo.append(self.strokes[split:])
                del self.strokes[split:]
            elif self.cleared:
                self.strokes, self.cleared = self.cleared, None
                self.redo.append(None)
        self.revision += 1
        self._replace(msg)
        return True

    def handle_action(self, pid: str, action: str, data: Dict[str, Any]) -> None:
        if data.get("turn", self.turn) != self.turn:
            raise GameError("已轮换画手")
        if action == "choose_word":
            if self.phase != "choosing" or pid != self._cur_drawer():
                raise GameError("当前不能选词")
            w = str(data.get("word") or "").strip()
            if w not in self.word_choices:
                raise GameError("请从给定词语中选择")
            self._start_drawing(w)
            return
        if action == "guess":
            if self.phase != "drawing":
                return
            txt = str(data.get("text") or "").strip()[:120]
            if not txt:
                return
            if not self._check_guess(pid, txt):
                pl = self.room.get_player(pid)
                self.room.add_log(txt, kind="chat", sender=pl.name if pl else "", color=pl.color if pl else "#fff")
                asyncio.create_task(self.room.broadcast_event({"type": "chat", "entry": self.room.chat[-1]}))
            return
        if action == "skip_turn":
            if pid == self.room.host_id and self.phase in ("choosing", "drawing"):
                self._end_turn("房主跳过了本回合")
                return
            raise GameError("只有房主可以跳过")
        raise GameError("未知操作")

    def _masked_word(self) -> str:
        if not self.word:
            return ""
        if self.options.get("blind"):
            return "盲猜 · 无提示"
        if self.english and self.word.isascii():
            letters = [c for c in self.word if c.isalnum()]
            n = len(letters)
            if not self.hint_level or n <= 1:
                return f"{n} 字母"
            return letters[0] + " _" * (n - 1) + f" ({n})"
        n = len(self.word)
        if self.hint_level == 0 or n <= 1:
            return f"{n} 个字"
        return f"{self.word[0]}" + " _" * (n - 1) + f"（{n}字）"

    def view(self, pid: str) -> Dict[str, Any]:
        drawer = None if self.phase == "ended" else self._cur_drawer()
        is_drawer = pid == drawer
        show_word = is_drawer or self.phase in ("reveal", "ended") or pid in self.guessed
        return {
            "phase": self.phase,
            "options": self.options if pid == self.room.host_id and self.phase == "lobby" else {
                k: v for k, v in self.options.items() if k != "custom_words"
            },
            "winner": self.winner,
            "turn": self.turn,
            "rev": self.revision,
            "undo": is_drawer and bool(self.strokes or self.cleared),
            "redo": is_drawer and bool(self.redo),
            "album": self.album if self.phase == "ended" else [],
            "round": self.round_num,
            "total_rounds": self.total_rounds,
            "drawer_id": drawer,
            "is_drawer": is_drawer,
            "word": self.word if show_word else "",
            "hint": self._masked_word() if not show_word else self.word,
            "word_choices": self.word_choices if (self.phase == "choosing" and is_drawer) else [],
            "deadline": int(self.deadline * 1000) if self.deadline else 0,
            "guessed": list(self.guessed),
            "strokes": self.strokes if self.phase in ("drawing", "reveal", "ended") else [],
            "players": [
                {"id": p.id, "name": p.name, "color": p.color, "points": self.scores.get(p.id, 0),
                 "guessed": p.id in self.guessed, "is_drawer": p.id == drawer}
                for p in self.table_players()
            ],
            "last_msg": self.last_msg,
        }
