"""BombParty (词语拆弹中文版): Contains-char & Word-chain modes with shrinking fuse, AI & challenge voting."""
from __future__ import annotations
import asyncio
import random
import re
import secrets
import time
from typing import Any, Dict, List, Optional

from core.wordbanks import (
    BOMBPARTY_CHARS,
    BOMBPARTY_WORDS,
    BOMBPARTY_INDICES,
)
from games.base import BaseGame, GameError

CJK_RE = re.compile(r"^[\u4e00-\u9fff]{2,8}$")
VOCAB_SIZE = {four:sum(map(len,BOMBPARTY_INDICES[four,True].values())) for four in (False,True)}


class BombPartyGame(BaseGame):
    game_id = "bombparty"
    name = "词语拆弹"
    supports_ai = True
    min_players = 2
    max_players = 10

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.options.setdefault("mode", "contains")  # contains / chain
        self.options.setdefault("strict", False)     # False = lenient + challenge button
        self.options.setdefault("lives", 3)
        self.options.setdefault("blitz", False)
        self.options.setdefault("four", False)
        self.options.setdefault("kit", False)
        self.match_id = ""
        self.tools = {}
        self.extra = 0
        self.last_tool = ""
        self.records = []
        self.trail = []
        self.tally = {}
        self.loss = ""
        self.order: List[str] = []
        self.turn_idx: int = 0
        self.lives: Dict[str, int] = {}
        self.prompt_char: str = ""
        self.used_words: set[str] = set()
        self.last_word: str = ""
        self.last_submitter: str = ""
        self.last_submit_pid: str = ""
        self.fuse_dur: float = 12.0
        self.deadline: float = 0.0
        self.votes: set[str] = set()
        self.turn_seq: int = 0
        self.last_msg: str = ""
        self._fuse_task: Optional[asyncio.Task] = None

    def _alive(self) -> List[str]:
        return [pid for pid in self.order if self.lives.get(pid, 0) > 0]

    def _cur_pid(self) -> Optional[str]:
        alive = self._alive()
        if not alive:
            return None
        return alive[self.turn_idx % len(alive)]

    def _index(self):
        return BOMBPARTY_INDICES[bool(self.options.get("four")), self.options.get("mode") == "chain"]

    def _answers(self, ch):
        return [w for w in self._index().get(ch, ()) if w not in self.used_words]

    def _pick_prompt(self, chain_from: str = "", avoid="") -> str:
        if chain_from and self.options.get("mode") == "chain":
            if not self.options.get("strict") or self._answers(chain_from[-1]):
                return chain_from[-1]
            self.room.add_log("词库里没有可接的词，已换一个起始字")
        # Prefer familiar characters that still have multiple valid answers.
        # Searching the entire vocabulary is only needed near exhaustion.
        opts = [ch for ch in dict.fromkeys(BOMBPARTY_CHARS) if ch!=avoid and self._answers(ch)]
        if not opts:
            opts = [ch for ch in self._index() if ch!=avoid and self._answers(ch)]
        if opts:
            return random.choice([ch for ch in opts if len(self._answers(ch))>=2] or opts)
        if avoid:
            raise GameError("词库里暂时没有其他可换的字")
        if self.used_words:
            self.used_words.clear()
            self.room.add_log("词库已用完，开始新一轮")
            return self._pick_prompt()
        raise GameError("暂时没有适合的题目")

    def _voters(self):
        return {p.id for p in self.room.human_players() if p.id != self.last_submit_pid and self.lives.get(p.id, 0) > 0}

    def start(self) -> None:
        self.cleanup()
        if len(self.room.players) < self.min_players:
            raise GameError("至少需要 2 名玩家（可加 AI 机器人）")
        self.order = [p.id for p in self.room.players]
        random.shuffle(self.order)
        max_lives = max(1, min(5, int(self.options.get("lives", 3))))
        self.lives = {pid: max_lives for pid in self.order}
        self.turn_idx = 0
        self.used_words.clear()
        self.last_word = ""
        self.last_submitter = ""
        self.last_submit_pid = ""
        self.trail = []
        self.tally = dict.fromkeys(self.order,0)
        self.match_id = secrets.token_hex(6)
        self.tools = {pid: {"extend": True, "reroll": True} for pid in self.order}
        self.records = []
        self.loss = ""
        self.fuse_dur = 7.0 if self.options.get("blitz") else 12.0
        self.winner = None
        self.phase = "playing"
        self.prompt_char = self._pick_prompt()
        self._arm_fuse()

    def _arm_fuse(self) -> None:
        self.tasks[:] = [t for t in self.tasks if not t.done()]
        self.votes.clear()
        self.extra = 0
        self.last_tool = ""
        self.turn_seq += 1
        self.deadline = time.time() + self.fuse_dur
        self._set_timer()
        self._prompt_message()
        cur = self.room.get_player(self._cur_pid())
        if cur and cur.is_ai:
            self.spawn(self._ai_play(cur.id, self.turn_seq))

    def _prompt_message(self):
        cur = self.room.get_player(self._cur_pid())
        self.last_msg = f"💣 轮到 {cur.name if cur else ''}！" + (
            f"请打出含「{self.prompt_char}」的词" if self.options.get("mode") == "contains"
            else f"请用「{self.prompt_char}」开头的词接龙"
        )

    def _set_timer(self):
        if self._fuse_task and not self._fuse_task.done():
            self._fuse_task.cancel()
        self._fuse_task = self.spawn(self._fuse_loop(self.turn_seq, max(0, self.deadline-time.time())))

    async def _fuse_loop(self, seq: int, dur: float) -> None:
        await asyncio.sleep(dur)
        if self.phase != "playing" or self.turn_seq != seq:
            return
        victim = self._cur_pid()
        if victim:
            self._explode(victim, "超时炸弹引爆！")
        self.room.schedule_broadcast()

    async def _ai_play(self, ai_id: str, seq: int) -> None:
        await asyncio.sleep(random.uniform(1.6, min(4.0, self.fuse_dur * 0.6)))
        if self.phase != "playing" or self.turn_seq != seq or self._cur_pid() != ai_id:
            return
        options = self._answers(self.prompt_char)
        if not options and self.options["kit"] and self.tools[ai_id]["reroll"]:
            try:
                self.handle_action(ai_id, "reroll", {})
                self.room.schedule_broadcast()
                options = self._answers(self.prompt_char)
            except GameError:
                return
        word = random.choice(options) if options else None
        if word:
            try:
                self.handle_action(ai_id, "submit", {"word": word})
                self.room.schedule_broadcast()
            except GameError:
                pass

    def _explode(self, pid: str, reason: str) -> None:
        before = self._alive()
        current = self._cur_pid()
        next_player = before[(before.index(pid) + 1) % len(before)] if current == pid else current
        self.lives[pid] = max(0, self.lives.get(pid, 1) - 1)
        pl = self.room.get_player(pid)
        self.loss = f"{pl.name if pl else ''} · {reason} －1 心"
        self.last_submit_pid = ""
        self.last_submitter = ""
        self.last_word = ""
        self.room.add_log(f"💥 {pl.name if pl else ''} {reason}（剩余生命 {self.lives[pid]}）")
        alive = self._alive()
        if len(alive) <= 1:
            if self._fuse_task and not self._fuse_task.done():
                self._fuse_task.cancel()
            self.phase = "ended"
            if alive:
                wp = self.room.get_player(alive[0])
                if wp:
                    wp.score += 10
                self.winner = {"id": alive[0], "name": f"{wp.name if wp else ''} 活到最后获胜！"}
            else:
                self.winner = {"id": None, "name": "无人存活"}
            self.last_msg = f"🎉 {self.winner['name']}"
            self.freeze_seats()
            return
        # Reset fuse slightly and pick fresh char
        self.fuse_dur = (max(5.,min(7.,self.fuse_dur+1.)) if self.options.get("blitz")
                         else max(7.,min(12.,self.fuse_dur + 1.)))
        self.turn_idx = alive.index(next_player) if next_player in alive else 0
        self.prompt_char = self._pick_prompt()
        self.last_submit_pid = ""
        self._arm_fuse()

    def handle_action(self, pid: str, action: str, data: Dict[str, Any]) -> None:
        if self.phase != "playing":
            raise GameError("游戏未开始")
        if data.get("match_id",self.match_id)!=self.match_id or data.get("seq",self.turn_seq)!=self.turn_seq:
            raise GameError("已经换题")
        if time.time() >= self.deadline:
            self._explode(self._cur_pid(), "超时炸弹引爆！")
            return
        if action in {"reroll","extend"}:
            if pid!=self._cur_pid() or not self.options["kit"] or not self.tools[pid][action]:
                raise GameError("现在不能使用这件道具")
            if action == "reroll":
                self.prompt_char = self._pick_prompt(avoid=self.prompt_char)
                self.turn_seq += 1
                self._prompt_message()
                self.last_tool = "换了一个字"
            else:
                self.extra = 3
                self.deadline += self.extra
                self.last_tool = "续时 3 秒"
            self.tools[pid][action] = False
            # Changing a character does not reset the clock. Neither power
            # clears votes on the last word or changes whose turn it is.
            self._set_timer()
            return
        if action == "challenge":
            if self.options.get("strict"):
                raise GameError("严格词典模式无需质疑")
            if not self.last_submit_pid or self.last_submit_pid == pid:
                raise GameError("当前没有可质疑的上一词")
            voters = self._voters()
            if len(voters) < 2 or pid not in voters or pid in self.votes:
                raise GameError("至少需要两名其他在场玩家参与质疑，且每人限投一票")
            if self.last_word in BOMBPARTY_WORDS:
                raise GameError("词库已收录这个词")
            self.votes.add(pid)
            if len(self.votes) <= len(voters) // 2:
                return
            target = self.last_submit_pid
            bad_word = self.last_word
            tp = self.room.get_player(target)
            if tp:
                tp.score -= 1
            self.tally[target] -= 1
            self.records.pop()
            self.trail=[r[0] for r in self.records[-6:]]
            self.used_words.discard(bad_word)
            self.room.add_log(f"多数玩家质疑了「{bad_word}」")
            self._explode(target, f"词语「{bad_word}」被质疑不合法")
            return

        if action == "submit":
            if self._cur_pid() != pid:
                raise GameError("还没轮到你")
            word = str(data.get("word") or "").strip()
            if not CJK_RE.match(word):
                raise GameError("请输入 2–8 个纯汉字词语")
            if self.options.get("four") and len(word)!=4:
                raise GameError("这局只接四字词")
            if word in self.used_words:
                raise GameError(f"「{word}」已经用过了，换一个！")
            if self.options.get("mode") == "chain":
                if not word.startswith(self.prompt_char):
                    raise GameError(f"必须以「{self.prompt_char}」开头！")
            else:
                if self.prompt_char not in word:
                    raise GameError(f"词语必须包含「{self.prompt_char}」！")
            if self.options.get("strict") and word not in BOMBPARTY_WORDS:
                raise GameError(f"词典中暂未收录「{word}」")

            self.loss = ""
            self.tally[pid]+=1
            self.records = (self.records+[(word,pid)])[-60:]
            self.trail=(self.trail+[word])[-6:]
            self.used_words.add(word)
            self.last_word = word
            pl = self.room.get_player(pid)
            self.last_submitter = pl.name if pl else ""
            self.last_submit_pid = pid
            if pl:
                pl.score += 1
            alive = self._alive()
            self.turn_idx = (self.turn_idx + 1) % len(alive)
            self.fuse_dur = max(3.5 if self.options.get("blitz") else 6.,self.fuse_dur-.35)
            self.prompt_char = self._pick_prompt(word)
            self._arm_fuse()
            return
        raise GameError("未知操作")

    def view(self, pid: str) -> Dict[str, Any]:
        return {
            "phase": self.phase,
            "match_id": self.match_id,
            "seq": self.turn_seq,
            "extra": self.extra,
            "last_tool": self.last_tool,
            "tools": self.tools.get(pid) if self.options.get("kit") else None,
            "voted": pid in self.votes,
            "records": self.records,
            "recent": [w for w,_ in self.records if w in self.used_words],
            "dictionary_size": VOCAB_SIZE[bool(self.options.get("four"))],
            "options": self.options,
            "winner": self.winner,
            "prompt_char": self.prompt_char,
            "mode": self.options.get("mode", "contains"),
            "cur_pid": self._cur_pid() if self.phase == "playing" else None,
            "deadline": int(self.deadline * 1000) if self.phase == "playing" else 0,
            "fuse_dur": self.fuse_dur,
            "last_word": self.last_word,
            "last_submitter": self.last_submitter,
            "can_challenge": (
                self.phase == "playing"
                and not self.options.get("strict")
                and bool(self.last_submit_pid)
                and self.last_word not in BOMBPARTY_WORDS
                and len(self._voters()) >= 2 and pid in self._voters() and pid not in self.votes
            ),
            "votes": len(self.votes),
            "needed": len(self._voters()) // 2 + 1,
            "used_count": sum(self.tally.values()),
            "loss": self.loss,
            "trail": self.trail,
            "players": [
                {"id": p.id, "name": p.name, "color": p.color, "words": self.tally.get(p.id, 0),
                 "is_ai": p.is_ai, "lives": self.lives.get(p.id, 0)}
                for p in self.table_players(self.order)
            ],
            "last_msg": self.last_msg,
        }
