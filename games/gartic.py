"""Gartic Phone (画画传声筒): Write -> Draw -> Guess -> ... + synchronized showcase gallery."""
from __future__ import annotations
import asyncio
import random
import re
import secrets
import time
from typing import Any, Dict, List, Optional

from core.wordbanks import GARTIC_STARTERS
from games import english_words as en
from games.base import BaseGame, GameError


class GarticGame(BaseGame):
    game_id = "gartic"
    name = "画画传声筒"
    supports_ai = False
    min_players = 2
    max_players = 12

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.options.setdefault("step_time", 60)
        self.options.setdefault("steps", 0)
        self.english = getattr(room, "content_lang", "zh") == "en"
        self.starters = en.STARTERS if self.english else GARTIC_STARTERS
        self.prompts = []
        self.order: List[str] = []
        self.total_steps: int = 4
        self.step: int = 0
        # chains[owner_idx] = list of {"pid", "kind": "write"/"draw"/"guess", "content"}
        self.chains: List[List[Dict[str, Any]]] = []
        self.submissions: Dict[str, Any] = {}
        self.book = ""
        self.deadline: float = 0.0
        self.show_chain: int = 0
        self.show_item: int = 0
        self.last_msg: str = ""
        self._timer: Optional[asyncio.Task] = None

    def _step_kind(self, s: int) -> str:
        if s == 0:
            return "write"
        return "draw" if s % 2 == 1 else "guess"

    def _chain_idx_for(self, pid: str, s: int) -> int:
        n = len(self.order)
        pidx = self.order.index(pid)
        return (pidx - s) % n

    def start(self) -> None:
        self.cleanup()
        self.book = secrets.token_hex(6)
        n = len(self.room.players)
        if n < self.min_players:
            raise GameError("至少需要 2 名玩家")
        self.order = [p.id for p in self.room.players]
        random.shuffle(self.order)
        count = self.options.get("steps")
        self.total_steps = count if count in (3,5) else min(max(3, n), 6)
        self.prompts = random.sample(self.starters, min(8, len(self.starters)))
        self.step = 0
        self.chains = [[] for _ in range(n)]
        self.show_chain = 0
        self.show_item = 0
        self.winner = None
        self._begin_step(0)

    def _begin_step(self, s: int) -> None:
        if self._timer and not self._timer.done():
            self._timer.cancel()
        self.step = s
        self.submissions = {}
        kind = self._step_kind(s)
        dur = 40 if kind in ("write", "guess") else max(40, min(120, int(self.options.get("step_time", 60))))
        self.deadline = time.time() + dur
        self.phase = kind
        labels = {"write": "写下一句离谱的话", "draw": "把你收到的句子画出来", "guess": "看画猜这句话"}
        self.last_msg = f"第 {s + 1}/{self.total_steps} 步：{labels[kind]}"
        self._timer = self.spawn(self._step_timeout(s, dur))

    async def _step_timeout(self, s: int, dur: int) -> None:
        await asyncio.sleep(dur)
        if self.phase in ("write", "draw", "guess") and self.step == s:
            self._finalize_step()
            self.room.schedule_broadcast()

    def _finalize_step(self) -> None:
        if self._timer and not self._timer.done():
            self._timer.cancel()
        kind = self._step_kind(self.step)
        for pid in self.order:
            cidx = self._chain_idx_for(pid, self.step)
            val = self.submissions.get(pid)
            if val is None or (isinstance(val, str) and not val.strip()):
                if kind == "write":
                    val = random.choice(self.starters)
                elif kind == "guess":
                    val = "(No guess in time)" if self.english else "（超时没猜出来）"
                else:
                    val = ""
            self.chains[cidx].append({
                "pid": pid,
                "kind": kind,
                "content": val,
            })
        if self.step + 1 >= self.total_steps:
            self.phase = "showcase"
            self.show_chain = 0
            self.show_item = 0
            self.last_msg = "🎬 全员完成！进入同步放映厅，由房主点击下一步揭晓歪楼全过程"
            self.room.add_log(self.last_msg)
        else:
            self._begin_step(self.step + 1)

    def handle_action(self, pid: str, action: str, data: Dict[str, Any]) -> None:
        if data.get("book", self.book) != self.book:
            raise GameError("上一局已结束")
        if action == "submit" and self.phase in ("write", "draw", "guess"):
            if pid not in self.order:
                raise GameError("你不在本局中")
            if data.get("step", self.step + 1) != self.step + 1 or pid in self.submissions:
                raise GameError("这一步已经提交")
            content = str(data.get("content") or "")
            if self.phase == "draw":
                if len(content) > 600_000:
                    raise GameError("画作数据过大")
                if not re.fullmatch(r"data:image/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}", content):
                    raise GameError("请提交画板中的图片")
            else:
                content = content.strip()[:80]
                if not content:
                    raise GameError("请输入内容")
            self.submissions[pid] = content
            if len(self.submissions) >= len(self.order):
                self._finalize_step()
            return

        if action == "random_prompt" and self.phase == "write":
            # Just informational handled on client too, safe noop
            return

        if self.phase == "showcase":
            if data.get("page", [self.show_chain,self.show_item]) != [self.show_chain,self.show_item]:
                return
            if action == "next_reveal":
                if pid != self.room.host_id:
                    raise GameError("只有房主可以控制放映进度")
                cur_chain = self.chains[self.show_chain]
                if self.show_item + 1 < len(cur_chain):
                    self.show_item += 1
                elif self.show_chain + 1 < len(self.chains):
                    self.show_chain += 1
                    self.show_item = 0
                else:
                    self.phase = "ended"
                    self.freeze_seats()
                    self.last_msg = "全部画册已回放完毕！"
                return
            if action == "prev_reveal":
                if pid != self.room.host_id:
                    raise GameError("只有房主可以控制放映进度")
                if self.show_item > 0:
                    self.show_item -= 1
                elif self.show_chain > 0:
                    self.show_chain -= 1
                    self.show_item = len(self.chains[self.show_chain]) - 1
                return
            if action == "select_chain":
                if pid != self.room.host_id:
                    raise GameError("只有房主可以切换画册")
                idx = int(data.get("index", 0))
                if 0 <= idx < len(self.chains):
                    self.show_chain = idx
                    self.show_item = len(self.chains[idx]) - 1
                return
        raise GameError("当前无法操作")

    def handle_raw(self, pid: str, msg: Dict[str, Any]) -> bool:
        """Send one illustration to one seat, only once its page is public.

        Gallery pages can contain up to 36 full pictures. Keep them out of
        snapshots sent for unrelated events such as a seat reconnecting.
        """
        if msg.get("type") != "gartic_picture":
            return False
        if msg.get("book") != self.book or pid not in self.order:
            return True
        chain, page = msg.get("chain"), msg.get("page")
        if type(chain) is not int or type(page) is not int:
            return True
        if self.phase == "showcase":
            if chain != self.show_chain or page > self.show_item:
                return True
        elif self.phase != "ended":
            return True
        if not 0 <= chain < len(self.chains) or not 0 <= page < len(self.chains[chain]):
            return True
        item = self.chains[chain][page]
        if item["kind"] == "draw" and item["content"]:
            asyncio.create_task(self.room.send_event(pid, {
                "type": "gartic_picture", "book": self.book, "chain": chain,
                "page": page, "content": item["content"]
            }))
        return True

    def view(self, pid: str) -> Dict[str, Any]:
        out: Dict[str, Any] = {
            "phase": self.phase,
            "book": self.book,
            "options": self.options,
            "winner": self.winner,
            "step": self.step + 1,
            "total_steps": self.total_steps,
            "deadline": int(self.deadline * 1000) if self.phase in ("write", "draw", "guess") else 0,
            "submitted": pid in self.submissions,
            "submitted_count": len(self.submissions),
            "total_count": len(self.order),
            "starters": self.prompts if self.phase == "write" else [],
            "last_msg": self.last_msg,
        }
        if self.phase in ("draw", "guess") and pid in self.order and pid not in self.submissions:
            cidx = self._chain_idx_for(pid, self.step)
            chain = self.chains[cidx]
            if chain:
                out["prompt_item"] = {k: chain[-1][k] for k in ("kind", "content")}
        if self.phase in ("showcase", "ended"):
            authors = {p.id: p for p in self.table_players()}

            def enrich(item):
                pl = authors.get(item["pid"])
                return {
                    "pid": item["pid"],
                    "name": pl.name if pl else "玩家",
                    "color": pl.color if pl else "#fff",
                    "kind": item["kind"],
                    "content": "" if item["kind"] == "draw" else item["content"],
                    "has_image": item["kind"] == "draw" and bool(item["content"]),
                }
            if self.phase == "showcase" and self.chains:
                owner = authors.get(self.order[self.show_chain])
                out["show_chain"] = self.show_chain
                out["chain_count"] = len(self.chains)
                out["chain_owner"] = owner.name if owner else ""
                out["show_items"] = [enrich(x) for x in self.chains[self.show_chain][:self.show_item + 1]]
                out["has_next"] = (self.show_item + 1 < len(self.chains[self.show_chain])) or (self.show_chain + 1 < len(self.chains))
            else:
                out["all_chains"] = [
                    {
                        "owner": authors[self.order[i]].name if self.order[i] in authors else f"#{i+1}",
                        "items": [enrich(x) for x in ch],
                    }
                    for i, ch in enumerate(self.chains)
                ]
        return out
