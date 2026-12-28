"""Multiplayer Minesweeper (coop / race) with safe first click, flood fill, chord & stun."""
from __future__ import annotations
import asyncio
import random
import secrets
import time
from typing import Any, Dict, List, Tuple

from games.base import BaseGame, GameError

PRESETS = {
    "easy": (12, 12, 20),
    "medium": (16, 16, 40),
    "hard": (24, 16, 70),
}


# Starts on the first safe click, not while players are joining the lobby.
CHALLENGE_SECONDS = {"easy": 90, "medium": 180, "hard": 300}


class MinesweeperGame(BaseGame):
    game_id = "minesweeper"
    name = "多人联机扫雷"
    supports_ai = False
    min_players = 1
    max_players = 12
    allow_midgame_join = True

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.options = {
            "diff": self.options.get("diff") if self.options.get("diff") in tuple(PRESETS) else "medium",
            "mode": self.options.get("mode") if self.options.get("mode") in ("coop","race","challenge") else "coop",
        }
        self.match_id = ""
        self.time_limit = 0
        self.timed_out = False
        self.w = 16
        self.h = 16
        self.mine_count = 40
        self.mines: set[Tuple[int, int]] = set()
        self.generated = False
        self.state: List[List[int]] = []  # -1 hidden, -2 flag, -3 exploded, 0..8 revealed
        self.flags_by: Dict[str, str] = {}
        self.scores: Dict[str, int] = {}
        # One decision per successful click, even when it floods a region.
        # Values are [manual, followed a visible clue]. Neither leaves the
        # server during play. A flag may be changed until the board clears.
        self.diggers: dict[str, list[int]] = {}
        self._hint_flags: set[str] = set()
        self.stun_until: Dict[str, float] = {}
        self.started_at: float = 0.0
        self.final_time: float = 0.0
        self.last_click: Dict[str, Dict[str, Any]] = {}
        self.last_msg: str = ""

    def set_options(self, pid: str, opts: Dict[str, Any]) -> None:
        if self.is_playing():
            raise GameError("请在开局前设置玩法")
        if (set(opts) - {"mode", "diff"} or opts.get("diff", "medium") not in tuple(PRESETS)
                or opts.get("mode", "coop") not in ("coop", "race", "challenge")):
            raise GameError("未知扫雷设置")
        super().set_options(pid, opts)

    def start(self) -> None:
        self.cleanup()
        self.match_id = secrets.token_hex(6)
        diff = self.options.get("diff", "medium")
        if diff not in PRESETS:
            diff = "medium"
        self.w, self.h, self.mine_count = PRESETS[diff]
        self.time_limit = CHALLENGE_SECONDS[diff] if self.options.get("mode") == "challenge" else 0
        self.timed_out = False
        self.mines = set()
        self.generated = False
        self.state = [[-1] * self.w for _ in range(self.h)]
        self.flags_by = {}
        self.scores = {p.id: 0 for p in self.room.players}
        self.diggers.clear()
        self._hint_flags.clear()
        self.stun_until = {}
        self.last_click = {}
        self.started_at = 0.0
        self.final_time = 0.0
        self.winner = None
        self.phase = "playing"
        self.last_msg = f"{self.w}×{self.h}（{self.mine_count} 颗雷） · 首次点击必定安全"

    def _generate(self, safe_r: int, safe_c: int) -> None:
        forbidden = {
            (safe_r + dr, safe_c + dc)
            for dr in (-1, 0, 1) for dc in (-1, 0, 1)
            if 0 <= safe_r + dr < self.h and 0 <= safe_c + dc < self.w
        }
        pool = [(r, c) for r in range(self.h) for c in range(self.w) if (r, c) not in forbidden]
        self.mines = set(random.sample(pool, min(self.mine_count, len(pool))))
        self.started_at = time.time()
        self.generated = True
        if self.time_limit:
            self.spawn(self._countdown())

    async def _countdown(self) -> None:
        while self.phase == "playing":
            remaining = self.started_at + self.time_limit - time.time()
            if remaining <= 0:
                self._expire()
                self.room.schedule_broadcast()
                return
            await asyncio.sleep(remaining)

    def _expire(self) -> None:
        if self.phase != "playing":
            return
        self.timed_out = True
        self.phase = "ended"
        self.freeze_seats()
        self.final_time = self.time_limit
        opened = sum(v >= 0 for row in self.state for v in row)
        left = self.w * self.h - self.mine_count - opened
        self.last_msg = f"挑战超时 · 还差 {left} 格"
        self.winner = {"id": None, "name": self.last_msg, "timeout": True}
        self.room.add_log(self.last_msg)

    def _adj(self, r: int, c: int) -> int:
        cnt = 0
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                if (dr or dc) and (r + dr, c + dc) in self.mines:
                    cnt += 1
        return cnt

    def _reveal_cell(self, pid: str, r: int, c: int) -> int:
        if not (0 <= r < self.h and 0 <= c < self.w):
            return 0
        if self.state[r][c] != -1:
            return 0
        if (r, c) in self.mines:
            self.state[r][c] = -3
            self.scores[pid] = self.scores.get(pid, 0) - 10
            self.stun_until[pid] = time.time() + 3.0
            pl = self.room.get_player(pid)
            self.last_msg = f"💥 {pl.name if pl else ''} 踩雷了！扣10分并眩晕3秒"
            return -1
        # Flood fill
        revealed = 0
        stack = [(r, c)]
        while stack:
            cr, cc = stack.pop()
            if self.state[cr][cc] != -1:
                continue
            n = self._adj(cr, cc)
            self.state[cr][cc] = n
            revealed += 1
            if n == 0:
                for dr in (-1, 0, 1):
                    for dc in (-1, 0, 1):
                        nr, nc = cr + dr, cc + dc
                        if 0 <= nr < self.h and 0 <= nc < self.w and self.state[nr][nc] == -1:
                            stack.append((nr, nc))
        self.scores[pid] = self.scores.get(pid, 0) + revealed
        return revealed

    def _check_win(self) -> None:
        safe_total = self.w * self.h - len(self.mines)
        revealed_safe = sum(1 for row in self.state for v in row if v >= 0)
        if self.phase == 'playing' and revealed_safe >= safe_total and self.generated:
            self.phase = "ended"
            self.final_time = round(time.time() - self.started_at, 1)
            race = self.options["mode"] == "race"
            # Evaluate flags only after a clear. An in-progress response must
            # never signal whether another player's flag covers a real mine.
            choices = {pid: pair.copy() for pid, pair in self.diggers.items()}
            if not race:
                for r, c in self.mines:
                    key = f"{r},{c}"
                    marker = self.flags_by.get(key)
                    if marker:
                        choices.setdefault(marker, [0, 0])[int(key in self._hint_flags)] += 1
            assisted = {pid for pid, (manual, aided) in choices.items() if aided > manual}
            players = [p for p in self.room.players if p.id in choices and p.id not in assisted]
            best = max((self.scores.get(p.id, 0) for p in players), default=0)
            winners = [p for p in players if not race or self.scores.get(p.id, 0) == best]
            for player in winners:
                player.score += 10
            self.freeze_seats()
            title = ("限时挑战成功" if self.time_limit else "合作排雷成功") if not race else "、".join(p.name for p in winners) + f" 以 {best} 分夺冠"
            self.winner = {
                "id": winners[0].id if len(winners) == 1 else None,
                "ids": [player.id for player in winners],
                "name": f"{title} · 用时 {self.final_time} 秒",
            }
            if assisted:
                self.winner["assisted"] = [p.id for p in self.room.players if p.id in assisted]
            self.last_msg = self.winner["name"]
            self.room.add_log(self.last_msg)

    def handle_action(self, pid: str, action: str, data: Dict[str, Any]) -> None:
        if self.phase != "playing":
            raise GameError("游戏未开始")
        if data.get("match_id", self.match_id) != self.match_id:
            raise GameError("上一局已结束")
        if self.time_limit and self.started_at and time.time() >= self.started_at + self.time_limit:
            self._expire()
            return
        if time.time() < self.stun_until.get(pid, 0):
            raise GameError("踩雷眩晕中，请稍等...")
        if action not in ("reveal", "flag", "chord"):
            raise GameError("未知操作")
        r, c = data.get("r"), data.get("c")
        if type(r) is not int or type(c) is not int:
            raise GameError("无效坐标")
        if not (0 <= r < self.h and 0 <= c < self.w):
            raise GameError("坐标越界")
        # Two phones can flag the same square before seeing each other's
        # update. The second placement must not remove the first flag.
        if data.get("cell", self.state[r][c]) != self.state[r][c]:
            return
        if action == "chord" and "around" in data:
            around = [self.state[i][j] for i in range(max(0,r-1),min(self.h,r+2))
                      for j in range(max(0,c-1),min(self.w,c+2))]
            if data["around"] != around:
                return
        self.last_click[pid] = {"r": r, "c": c, "t": time.time()}
        # The client marks only the requested clue's highlighted cell and
        # action. Never infer adoption from a player's move or board state.
        adopted = (self.options["mode"] == "coop" and self.generated
                   and data.get("adopted") is True)

        if action == "reveal":
            if self.state[r][c] != -1:
                return
            if not self.generated:
                self._generate(r, c)
            # No choice remains if all other covered cells are flagged.
            forced = sum(row.count(-1) for row in self.state) == 1
            if self._reveal_cell(pid, r, c) > 0:
                counts = self.diggers.setdefault(pid, [0, 0])
                if not forced:
                    counts[int(adopted)] += 1
            self._check_win()
            return
        if action == "flag":
            key = f"{r},{c}"
            if self.state[r][c] == -1:
                self.state[r][c] = -2
                self.flags_by[key] = pid
                if adopted:
                    self._hint_flags.add(key)
            elif self.state[r][c] == -2:
                self.state[r][c] = -1
                self.flags_by.pop(key, None)
                self._hint_flags.discard(key)
            return
        if action == "chord":
            val = self.state[r][c]
            if val <= 0:
                return
            flag_cnt = 0
            hidden = []
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < self.h and 0 <= nc < self.w:
                        if self.state[nr][nc] in (-2, -3):
                            flag_cnt += 1
                        elif self.state[nr][nc] == -1:
                            hidden.append((nr, nc))
            if flag_cnt == val:
                uncovered = False
                for nr, nc in hidden:
                    if self._reveal_cell(pid, nr, nc) > 0:
                        uncovered = True
                if uncovered:
                    self.diggers.setdefault(pid, [0, 0])[0] += 1
                self._check_win()
            return

    def view(self, pid: str) -> Dict[str, Any]:
        flags = sum(1 for row in self.state for v in row if v in (-2, -3))
        now = time.time()
        players_info = [
            {
                "id": p.id, "name": p.name, "color": p.color,
                "points": self.scores.get(p.id, 0),
                "stun_ms": max(0, int((self.stun_until.get(p.id, 0) - now) * 1000)) if self.phase == "playing" else 0,
                "last": self.last_click.get(p.id),
            }
            for p in self.table_players()
        ]
        grid = self.state
        if self.phase == "ended":
            def final_cell(r, c, val):
                if val == -1 and (r, c) in self.mines:
                    return -4
                if val == -2 and (r, c) not in self.mines:
                    return -5
                return val
            grid = [[final_cell(r, c, val) for c, val in enumerate(row)] for r, row in enumerate(self.state)]
        return {
            "phase": self.phase,
            "match_id": self.match_id,
            "flag_owners": self.flags_by.copy(),
            "options": self.options,
            "winner": self.winner,
            "w": self.w,
            "h": self.h,
            "mines_left": self.mine_count - flags,
            "grid": grid,
            "safe_total": self.w * self.h - self.mine_count,
            "started_at": self.started_at,
            "time_limit": self.time_limit,
            "elapsed": self.final_time if self.phase == "ended" else (now - self.started_at if self.started_at else 0),
            "server_time": now,
            "players": players_info,
            "last_msg": self.last_msg,
        }
