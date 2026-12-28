"""Classic Board Games Hall: Gomoku, Xiangqi, Connect4, Othello, Battleship (all in 1 switchable room) with AI."""
from __future__ import annotations
import asyncio
import copy
import random
import secrets
from typing import Any, Dict, List, Optional, Tuple

from games.base import BaseGame, GameError
from games import board_bots

SUBGAMES = {
    "gomoku": "五子棋 (15×15)",
    "xiangqi": "中国象棋 (9×10)",
    "connect4": "四子棋 (7×6)",
    "othello": "黑白棋 (8×8)",
    "battleship": "海战棋 (10×10)",
}

# ==================== XIANGQI HELPERS ====================
# Board: 10 rows (0=black top, 9=red bottom), 9 cols (0..8)
# Uppercase = Red, Lowercase = Black
# R/r=Chariot, N/n=Horse, B/b=Elephant, A/a=Advisor, K/k=King, C/c=Cannon, P/p=Pawn
XQ_START = [
    list("rnbakabnr"),
    list("........."),
    list(".c.....c."),
    list("p.p.p.p.p"),
    list("........."),
    list("........."),
    list("P.P.P.P.P"),
    list(".C.....C."),
    list("........."),
    list("RNBAKABNR"),
]
XQ_NAMES = {
    "K": "帥", "A": "仕", "B": "相", "N": "傌", "R": "俥", "C": "炮", "P": "兵",
    "k": "將", "a": "士", "b": "象", "n": "馬", "r": "車", "c": "砲", "p": "卒",
}


def xq_side(ch: str) -> Optional[int]:
    if ch == ".":
        return None
    return 0 if ch.isupper() else 1  # 0=Red, 1=Black


def xq_kings_facing(b: List[List[str]]) -> bool:
    rk = bk = None
    for r in range(10):
        for c in range(9):
            if b[r][c] == "K":
                rk = (r, c)
            elif b[r][c] == "k":
                bk = (r, c)
    if not rk or not bk or rk[1] != bk[1]:
        return False
    col = rk[1]
    for r in range(bk[0] + 1, rk[0]):
        if b[r][col] != ".":
            return False
    return True


def xq_pseudo_moves(b: List[List[str]], side: int) -> List[Tuple[int, int, int, int]]:
    moves: List[Tuple[int, int, int, int]] = []
    for r in range(10):
        for c in range(9):
            ch = b[r][c]
            if xq_side(ch) != side:
                continue
            t = ch.upper()
            if t == "R":
                for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nr, nc = r + dr, c + dc
                    while 0 <= nr < 10 and 0 <= nc < 9:
                        if b[nr][nc] == ".":
                            moves.append((r, c, nr, nc))
                        else:
                            if xq_side(b[nr][nc]) != side:
                                moves.append((r, c, nr, nc))
                            break
                        nr += dr; nc += dc
            elif t == "C":
                for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nr, nc = r + dr, c + dc
                    jumped = False
                    while 0 <= nr < 10 and 0 <= nc < 9:
                        if not jumped:
                            if b[nr][nc] == ".":
                                moves.append((r, c, nr, nc))
                            else:
                                jumped = True
                        else:
                            if b[nr][nc] != ".":
                                if xq_side(b[nr][nc]) != side:
                                    moves.append((r, c, nr, nc))
                                break
                        nr += dr; nc += dc
            elif t == "N":
                for (lr, lc), (dr, dc) in [
                    ((-1, 0), (-2, -1)), ((-1, 0), (-2, 1)),
                    ((1, 0), (2, -1)), ((1, 0), (2, 1)),
                    ((0, -1), (-1, -2)), ((0, -1), (1, -2)),
                    ((0, 1), (-1, 2)), ((0, 1), (1, 2)),
                ]:
                    br, bc = r + lr, c + lc
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < 10 and 0 <= nc < 9 and b[br][bc] == "." and xq_side(b[nr][nc]) != side:
                        moves.append((r, c, nr, nc))
            elif t == "B":
                for dr, dc in ((2, 2), (2, -2), (-2, 2), (-2, -2)):
                    nr, nc = r + dr, c + dc
                    er, ec = r + dr // 2, c + dc // 2
                    if not (0 <= nr < 10 and 0 <= nc < 9):
                        continue
                    if side == 0 and nr < 5:
                        continue
                    if side == 1 and nr > 4:
                        continue
                    if b[er][ec] == "." and xq_side(b[nr][nc]) != side:
                        moves.append((r, c, nr, nc))
            elif t == "A":
                for dr, dc in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
                    nr, nc = r + dr, c + dc
                    if 3 <= nc <= 5 and ((7 <= nr <= 9) if side == 0 else (0 <= nr <= 2)):
                        if xq_side(b[nr][nc]) != side:
                            moves.append((r, c, nr, nc))
            elif t == "K":
                for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nr, nc = r + dr, c + dc
                    if 3 <= nc <= 5 and ((7 <= nr <= 9) if side == 0 else (0 <= nr <= 2)):
                        if xq_side(b[nr][nc]) != side:
                            moves.append((r, c, nr, nc))
            elif t == "P":
                fwd = -1 if side == 0 else 1
                crossed = r <= 4 if side == 0 else r >= 5
                dirs = [(fwd, 0)] + ([(0, -1), (0, 1)] if crossed else [])
                for dr, dc in dirs:
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < 10 and 0 <= nc < 9 and xq_side(b[nr][nc]) != side:
                        moves.append((r, c, nr, nc))
    return moves


def xq_in_check(b: List[List[str]], side: int) -> bool:
    king_ch = "K" if side == 0 else "k"
    kp = None
    for r in range(10):
        for c in range(9):
            if b[r][c] == king_ch:
                kp = (r, c)
    if kp is None:
        return True
    if xq_kings_facing(b):
        return True
    for _, _, nr, nc in xq_pseudo_moves(b, 1 - side):
        if (nr, nc) == kp:
            return True
    return False


def xq_legal_moves(b: List[List[str]], side: int) -> List[Tuple[int, int, int, int]]:
    legal = []
    for m in xq_pseudo_moves(b, side):
        r1, c1, r2, c2 = m
        orig = b[r2][c2]
        b[r2][c2] = b[r1][c1]
        b[r1][c1] = "."
        if not xq_in_check(b, side):
            legal.append(m)
        b[r1][c1] = b[r2][c2]
        b[r2][c2] = orig
    return legal


_XQ_TEXT = dict(zip("KABNRCPkabnrcp", "帅仕相马车炮兵将士象马车炮卒"))
_XQ_NUM = ("一二三四五六七八九", "123456789")
_XQ_VALUE = {".": 0, "K": 10000, "R": 100, "C": 51, "N": 46, "B": 23, "A": 22, "P": 12}


def xq_notation(board, move):
    """Name the move before applying it. Files count from each player's right."""
    r, c, y, x = move
    ch = board[r][c]
    side = xq_side(ch)
    numbers = _XQ_NUM[side]
    def file_name(col):
        return numbers[col if side else 8-col]

    label = _XQ_TEXT[ch] + file_name(c)
    rows = [i for i in range(10) if board[i][c] == ch]
    if len(rows) > 1 and ch.upper() in "RNCP":
        rows.sort(reverse=bool(side))
        pos = rows.index(r)
        marker = "前" if pos == 0 else "后" if pos == len(rows)-1 else (
            "中" if len(rows) == 3 else numbers[pos])
        # If two files both have doubled pawns, use the origin file in
        # place of 兵/卒 so that the same 前兵 label cannot mean two men.
        another = ch.upper() == "P" and any(
            j != c and sum(row[j] == ch for row in board) >= 2 for j in range(9))
        label = marker + (file_name(c) if another else _XQ_TEXT[ch])
    if r == y:
        return label + "平" + file_name(x)
    verb = "进" if (y > r) == bool(side) else "退"
    return label + verb + (file_name(x) if c != x else numbers[abs(r-y)-1])


def xq_repetition(history, moves, board, side):
    """Room rule: third identical position and side to move. Look at both cycles."""
    seen = [i for i, past in enumerate(history) if past[1] == side and past[0] == board]
    if len(seen) < 2:
        return None
    sequence = moves[seen[-2]:]
    checks = [[m.get("check", False) for m in sequence if m["side"] == s] for s in (0, 1)]
    forcing = [i for i, flags in enumerate(checks) if flags and all(flags)]
    return forcing[0] if len(forcing) == 1 else -1


def xq_ai(board, side, previous=None, level="normal"):
    """Two-ply material safety, forcing moves, development and pawn progress."""
    moves = xq_legal_moves(board, side)
    if level == "easy" and moves:
        captures = [m for m in moves if board[m[2]][m[3]] != "."]
        return random.choice(captures if captures and random.random()<.65 else moves)
    def value(ch, r):
        if ch.upper() == "P" and (r <= 4 if ch == "P" else r >= 5):
            return 26
        return _XQ_VALUE[ch.upper()]

    def score(move):
        r, c, y, x = move
        piece, taken = board[r][c], board[y][x]
        board[y][x], board[r][c] = piece, "."
        try:
            replies = xq_legal_moves(board, 1-side)
            if not replies:
                return 50000
            risk = 0.0
            for a, b, i, j in replies:
                if board[i][j] == ".":
                    continue
                # Minimise our opponent's best immediate capture; recapturing
                # a cheaper piece is often better than avoiding a trade.
                target, attacker = board[i][j], board[a][b]
                loss = value(target, i)
                if loss <= risk:
                    continue
                board[i][j], board[a][b] = attacker, "."
                try:
                    if any((ty, tx) == (i,j) for _, _, ty, tx in xq_pseudo_moves(board,side)):
                        loss -= .8*value(attacker, i)
                finally:
                    board[a][b], board[i][j] = attacker, target
                risk = max(risk, loss)
            result = value(taken,y) - risk
            result += value(piece,y) - value(piece,r)
            if xq_in_check(board,1-side):
                result += 5
            if level == "hard":
                # Reward development and coordination without extending the
                # search unboundedly or reading any other room state.
                activity=xq_pseudo_moves(board,side)
                pressure=max((value(board[i][j],i) for _,_,i,j in activity
                              if board[i][j]!="."), default=0)
                result += min(75,pressure)*.08 + (len(activity)-len(replies))*.24
                if risk>0:
                    result -= risk*.13
            if previous and list(move) == previous[2:] + previous[:2]:
                result -= 7
            if piece.upper() in "NRCP":
                result += (abs(c-4)-abs(x-4))*.65
                toward = (y-r) if side else (r-y)
                result += min(2, toward)*.8
            return result + random.random()*(.5 if level=="hard" else 1.65)
        finally:
            board[y][x], board[r][c] = taken, piece
    return max(moves, key=score) if moves else None




# ==================== OTHELLO HELPERS ====================
OT_DIRS = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def ot_flips(b: List[List[int]], r: int, c: int, side: int) -> List[Tuple[int, int]]:
    if b[r][c] != -1:
        return []
    opp = 1 - side
    all_flips = []
    for dr, dc in OT_DIRS:
        nr, nc = r + dr, c + dc
        line = []
        while 0 <= nr < 8 and 0 <= nc < 8 and b[nr][nc] == opp:
            line.append((nr, nc))
            nr += dr; nc += dc
        if line and 0 <= nr < 8 and 0 <= nc < 8 and b[nr][nc] == side:
            all_flips.extend(line)
    return all_flips


def ot_valid_moves(b: List[List[int]], side: int) -> List[Tuple[int, int]]:
    return [(r, c) for r in range(8) for c in range(8) if ot_flips(b, r, c, side)]


# ==================== BATTLESHIP HELPERS ====================
SHIP_SIZES = [5, 4, 3, 3, 2]


def bs_random_ships() -> List[Dict[str, Any]]:
    grid = set()
    ships = []
    for idx, size in enumerate(SHIP_SIZES):
        placed = False
        for _ in range(300):
            horiz = random.choice([True, False])
            r = random.randint(0, 9 if horiz else 10 - size)
            c = random.randint(0, 10 - size if horiz else 9)
            cells = [(r, c + i) if horiz else (r + i, c) for i in range(size)]
            if any(x in grid for x in cells):
                continue
            grid.update(cells)
            ships.append({"id": idx, "size": size, "cells": cells, "hits": []})
            placed = True
            break
        if not placed:
            return bs_random_ships()
    return ships


class BoardHallGame(BaseGame):
    game_id = "board"
    name = "经典棋类大厅"
    supports_ai = True
    min_players = 2
    max_players = 2

    def __init__(self, room, options=None):
        super().__init__(room, options)
        sub = (options or {}).get("subgame", "gomoku")
        self.subgame: str = sub if isinstance(sub, str) and sub in SUBGAMES else "gomoku"
        self.name = SUBGAMES[self.subgame].split()[0]
        level = self.options.get("level", "normal")
        self.options = {"subgame": self.subgame,
                        "level":level if level in ("easy","normal","hard") else "normal",
                        "ask_undo":self.options.get("ask_undo") is True}
        self.undo_pending = None
        self.match_id = None
        self.branch = 0
        self.order: List[str] = []
        self.turn: int = 0
        self.board: Any = None
        self.history: List[Any] = []
        self.moves: List[Dict[str, Any]] = []
        self.opening = None
        self.win_line: List[List[int]] = []
        self.last_move: Any = None
        self.last_msg: str = ""
        self.in_check: bool = False
        # Battleship specific
        self.bs_ships: Dict[str, List[Dict[str, Any]]] = {}
        self.bs_ready: set[str] = set()
        self.bs_revision: Dict[str, int] = {}
        self.bs_shots: Dict[str, Dict[str, str]] = {}  # shooter -> {"r,c": "hit"/"miss"/"sunk"}

    def set_options(self, pid: str, opts: Dict[str, Any]) -> None:
        if self.is_playing():
            raise GameError("对局中请使用切换棋种")
        sub = opts.get("subgame", self.subgame)
        if not isinstance(sub,str) or sub not in SUBGAMES:
            raise GameError("未知棋种")
        level = opts.get("level", self.options["level"])
        if level not in ("easy","normal","hard"):
            raise GameError("请选择有效的陪练难度")
        super().set_options(pid, {"level":level, "subgame":sub,
                                  "ask_undo":opts.get("ask_undo",self.options["ask_undo"]) is True})
        if sub != self.subgame:
            self.subgame = sub
            self.name = SUBGAMES[sub].split()[0]
            self.room.clear_ready()
            self.room.add_log(f"棋类已切换为：{SUBGAMES[sub]}")

    def _cur_pid(self) -> str:
        return self.order[self.turn % 2]

    def _side_of(self, pid: str) -> int:
        return self.order.index(pid)

    def start(self) -> None:
        self.cleanup()
        if len(self.room.players) != 2:
            raise GameError("经典棋类需要刚好 2 名玩家（可点 +AI 对战机器人）")
        self.order = [p.id for p in self.room.players]
        self._result_seats.clear()
        random.shuffle(self.order)
        self.turn = 0
        self.history = []
        self.moves = []
        self.match_id = secrets.token_hex(6)
        self.branch = 0
        self.undo_pending = None
        self.board = None
        self.win_line = []
        self.last_move = None
        self.winner = None
        self.in_check = False

        if self.subgame == "gomoku":
            self.board = [[-1] * 15 for _ in range(15)]
            self.phase = "playing"
            self.last_msg = "五子棋开始！黑棋先手"
        elif self.subgame == "connect4":
            self.board = [[-1] * 7 for _ in range(6)]
            self.phase = "playing"
            self.last_msg = "四子棋开始！红方先手"
        elif self.subgame == "othello":
            self.board = [[-1] * 8 for _ in range(8)]
            self.board[3][3] = 1; self.board[4][4] = 1
            self.board[3][4] = 0; self.board[4][3] = 0
            self.phase = "playing"
            self.last_msg = "黑白棋开始！黑棋先手"
        elif self.subgame == "xiangqi":
            self.board = [row[:] for row in XQ_START]
            self.phase = "playing"
            self.last_msg = "中国象棋开始！红方先手"
        elif self.subgame == "battleship":
            self.bs_ships = {pid: bs_random_ships() for pid in self.order}
            self.bs_shots = {pid: {} for pid in self.order}
            self.bs_ready = set()
            self.bs_revision = dict.fromkeys(self.order, 0)
            for pid in self.order:
                pl = self.room.get_player(pid)
                if pl and pl.is_ai:
                    self.bs_ready.add(pid)
            self.phase = "setup"
            self.last_msg = "海战棋布舰阶段：可随机调整舰队，然后点击「确认布舰」"
            if len(self.bs_ready) == 2:
                self.phase = "playing"
        self.opening = copy.deepcopy(self.board)
        self._maybe_ai()

    def _record_move(self, side, coords, **extra) -> None:
        self.undo_pending = None
        self.last_move = coords
        self.moves.append({"side": side, "coords": coords, **extra})

    def _maybe_ai(self) -> None:
        if self.phase != "playing":
            return
        cur = self.room.get_player(self._cur_pid())
        if cur and cur.is_ai:
            self.spawn(self._ai_move(cur.id))

    async def _ai_move(self, ai_id: str) -> None:
        await asyncio.sleep(0.55)
        if self.phase != "playing" or self._cur_pid() != ai_id:
            return
        side = self._side_of(ai_id)
        level = self.options["level"]
        stamp = (self.match_id,len(self.moves),self.subgame)
        def valid():
            return (self.phase=="playing" and self.room.game is self and not self.room.closed
                    and stamp==(self.match_id,len(self.moves),self.subgame) and self._cur_pid()==ai_id)
        try:
            if self.subgame == "gomoku":
                if level=="normal":
                    r,c=self._ai_gomoku(side)
                else:
                    r,c=await asyncio.to_thread(board_bots.gomoku,[row[:] for row in self.board],side,level=="easy")
                    if not valid():
                        return
                self.handle_action(ai_id, "move", {"r": r, "c": c})
            elif self.subgame == "connect4":
                if level=="easy":
                    c=random.choice([k for k,x in enumerate(self.board[0]) if x==-1])
                elif level=="hard":
                    c=await asyncio.to_thread(board_bots.connect_four,[row[:] for row in self.board],side)
                    if not valid():
                        return
                else:
                    c=self._ai_connect4(side)
                self.handle_action(ai_id, "move", {"c": c})
            elif self.subgame == "othello":
                moves = ot_valid_moves(self.board, side)
                if moves:
                    # Prefer corners, then edges, then max flips
                    def score_ot(m):
                        r, c = m
                        bonus = 0
                        if (r, c) in ((0, 0), (0, 7), (7, 0), (7, 7)):
                            bonus = 100
                        elif r in (0, 7) or c in (0, 7):
                            bonus = 10
                        return bonus + len(ot_flips(self.board, r, c, side))
                    if level=="hard":
                        r,c=await asyncio.to_thread(board_bots.othello,[row[:] for row in self.board],side)
                        if not valid():
                            return
                    elif level=="easy":
                        r,c=random.choice(moves)
                    else:
                        r,c=max(moves, key=score_ot)
                    self.handle_action(ai_id, "move", {"r": r, "c": c})
            elif self.subgame == "xiangqi":
                previous = self.moves[-2]["coords"] if len(self.moves) >= 2 else None
                snapshot = [row[:] for row in self.board]
                best = await asyncio.to_thread(xq_ai, snapshot, side, previous, level)
                if best and valid() and self.board == snapshot:
                    self.handle_action(ai_id, "move", {"r1": best[0], "c1": best[1], "r2": best[2], "c2": best[3]})
            elif self.subgame == "battleship":
                shots = self.bs_shots[ai_id]
                # Target adjacent to existing hits first
                targets = []
                for k, v in shots.items():
                    if v == "hit":
                        hr, hc = map(int, k.split(","))
                        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                            nr, nc = hr + dr, hc + dc
                            if 0 <= nr < 10 and 0 <= nc < 10 and f"{nr},{nc}" not in shots:
                                targets.append((nr, nc))
                if not targets or level=="easy":
                    targets = [(r, c) for r in range(10) for c in range(10) if f"{r},{c}" not in shots]
                if targets:
                    r, c = (board_bots.sonar(shots,SHIP_SIZES) if level=="hard" else random.choice(targets))
                    self.handle_action(ai_id, "fire", {"r": r, "c": c})
        except GameError:
            pass
        self.room.schedule_broadcast()

    def _ai_gomoku(self, side: int) -> Tuple[int, int]:
        opp = 1 - side
        def eval_cell(r: int, c: int, who: int) -> int:
            best = 0
            for dr, dc in ((1, 0), (0, 1), (1, 1), (1, -1)):
                cnt = 1
                open_ends = 0
                for sgn in (1, -1):
                    nr, nc = r + dr * sgn, c + dc * sgn
                    while 0 <= nr < 15 and 0 <= nc < 15 and self.board[nr][nc] == who:
                        cnt += 1
                        nr += dr * sgn; nc += dc * sgn
                    if 0 <= nr < 15 and 0 <= nc < 15 and self.board[nr][nc] == -1:
                        open_ends += 1
                if cnt >= 5:
                    best += 100000
                elif cnt == 4:
                    best += 10000 if open_ends == 2 else 2000
                elif cnt == 3:
                    best += 1000 if open_ends == 2 else 150
                elif cnt == 2:
                    best += 50 if open_ends == 2 else 10
            return best
        best_pos = (7, 7)
        best_sc = -1
        for r in range(15):
            for c in range(15):
                if self.board[r][c] != -1:
                    continue
                sc = eval_cell(r, c, side) * 1.1 + eval_cell(r, c, opp) - (abs(r - 7) + abs(c - 7)) * 0.2
                if sc > best_sc:
                    best_sc = sc
                    best_pos = (r, c)
        return best_pos

    def _ai_connect4(self, side: int) -> int:
        valid = [c for c in range(7) if self.board[0][c] == -1]
        for c in valid:
            r = max(rr for rr in range(6) if self.board[rr][c] == -1)
            self.board[r][c] = side
            win = self._c4_check(r, c, side)
            self.board[r][c] = -1
            if win:
                return c
        opp = 1 - side
        for c in valid:
            r = max(rr for rr in range(6) if self.board[rr][c] == -1)
            self.board[r][c] = opp
            win = self._c4_check(r, c, opp)
            self.board[r][c] = -1
            if win:
                return c
        return min(valid, key=lambda c: abs(c - 3) + random.random() * 1.5)

    def _gomoku_check(self, r: int, c: int, side: int) -> Optional[List[List[int]]]:
        for dr, dc in ((1, 0), (0, 1), (1, 1), (1, -1)):
            line = [[r, c]]
            for sgn in (1, -1):
                nr, nc = r + dr * sgn, c + dc * sgn
                while 0 <= nr < 15 and 0 <= nc < 15 and self.board[nr][nc] == side:
                    line.append([nr, nc])
                    nr += dr * sgn; nc += dc * sgn
            if len(line) >= 5:
                return line
        return None

    def _c4_check(self, r: int, c: int, side: int) -> Optional[List[List[int]]]:
        for dr, dc in ((1, 0), (0, 1), (1, 1), (1, -1)):
            line = [[r, c]]
            for sgn in (1, -1):
                nr, nc = r + dr * sgn, c + dc * sgn
                while 0 <= nr < 6 and 0 <= nc < 7 and self.board[nr][nc] == side:
                    line.append([nr, nc])
                    nr += dr * sgn; nc += dc * sgn
            if len(line) >= 4:
                return line
        return None

    def _finish_win(self, winner_pid: str, msg: str) -> None:
        self.phase = "ended"
        pl = self.room.get_player(winner_pid)
        if pl:
            pl.score += 1
        self.winner = {"id": winner_pid, "name": pl.name if pl else ""}
        self.freeze_seats()
        self.last_msg = msg
        self.room.add_log(msg)

    def _finish_draw(self, msg: str) -> None:
        self.phase = "ended"
        self.winner = {"id": None, "name": "平局"}
        self.freeze_seats()
        self.last_msg = msg
        self.room.add_log(msg)

    def handle_action(self, pid: str, action: str, data: Dict[str, Any]) -> None:
        if (data.get("match_id", self.match_id) != self.match_id
                or data.get("ply", len(self.moves)) != len(self.moves)
                or data.get("branch", self.branch) != self.branch):
            raise GameError("棋局已更新，请按当前局面操作")
        if action == "switch_subgame":
            if pid != self.room.host_id:
                raise GameError("只有房主可以切换棋种")
            sub = str(data.get("subgame") or "")
            if sub not in SUBGAMES:
                raise GameError("未知棋种")
            if self.subgame == sub:
                return
            if self.phase!="lobby" and len(self.room.players)!=2:
                raise GameError("需要两位玩家才能切换并开始新棋局")
            self.subgame = sub
            self.name = SUBGAMES[sub].split()[0]
            self.options["subgame"] = sub
            self.room.clear_ready()
            self.room.add_log(f"棋类已切换为：{self.name}")
            if self.phase != "lobby":
                self.start()
            return

        if self.subgame == "battleship" and self.phase == "setup":
            if pid in self.bs_ready:
                raise GameError("舰队已锁定，等待对手确认")
            if data.get("layout", self.bs_revision[pid]) != self.bs_revision[pid]:
                raise GameError("布舰已更新，请核对位置后再操作")
            if action == "randomize":
                self.bs_ships[pid] = bs_random_ships()
                self.bs_revision[pid] += 1
                return
            if action == "place_ships":
                ships = data.get("ships")
                if not isinstance(ships, list) or len(ships) != 5:
                    raise GameError("舰队数量不正确")
                seen = set()
                new_ships = []
                for idx, s in enumerate(ships):
                    points = s.get("cells") if isinstance(s, dict) else None
                    if not isinstance(points, list) or len(points) != SHIP_SIZES[idx]:
                        raise GameError("舰船长度不正确")
                    if any(not isinstance(point, (list, tuple)) or len(point) != 2 or
                           any(type(n) is not int for n in point) for point in points):
                        raise GameError("舰船坐标必须是两个整数")
                    cells = [(r, c) for r, c in points]
                    cells.sort()
                    rr, cc = cells[0]
                    if not any(cells == [(rr + dr * i, cc + dc * i) for i in range(len(cells))]
                               for dr, dc in ((1, 0), (0, 1))):
                        raise GameError("舰船必须横向或纵向连续排列")
                    for r, c in cells:
                        if not (0 <= r < 10 and 0 <= c < 10) or (r, c) in seen:
                            raise GameError("舰船位置越界或重叠")
                        seen.add((r, c))
                    new_ships.append({"id": idx, "size": SHIP_SIZES[idx], "cells": cells, "hits": []})
                self.bs_ships[pid] = new_ships
                self.bs_revision[pid] += 1
                return
            if action == "ready":
                self.bs_ready.add(pid)
                if len(self.bs_ready) >= 2:
                    self.phase = "playing"
                    p0 = self.room.get_player(self._cur_pid())
                    self.last_msg = f"全部布舰完成！{p0.name if p0 else ''} 先开火"
                    self._maybe_ai()
                else:
                    self.last_msg = "等待对手确认布舰..."
                return
            raise GameError("当前处于布舰阶段")

        if self.phase != "playing":
            raise GameError("游戏未开始")
        if action in ("undo","undo_reply") and self.subgame in ("gomoku", "connect4", "xiangqi"):
            if not self.history:
                raise GameError("没有可悔的棋")
            if action=="undo_reply":
                pending=self.undo_pending
                if not pending or pending["id"]!=data.get("id"):
                    raise GameError("悔棋申请已失效")
                if pid==pending["from"] and data.get("accept") is True:
                    raise GameError("请等待对方确认")
                self.undo_pending=None
                if data.get("accept") is not True:
                    self.room.add_log("已撤回悔棋申请" if pid==pending["from"] else "对方未同意悔棋")
                    return
            elif self.options["ask_undo"] and not self.room.ai_players():
                if self.undo_pending:
                    raise GameError("已有待处理的悔棋申请")
                self.undo_pending={"from":pid,"id":secrets.token_hex(4)}
                return
            # Rewind the bot reply as well. A lone bot opening cannot be undone.
            steps = 1
            if self.room.ai_players() and self.history[-1][1] != self._side_of(pid):
                if len(self.history) < 2:
                    raise GameError("请先走一步棋")
                steps = 2
            self.cleanup()
            self.board, self.turn, self.last_move, self.in_check = self.history[-steps]
            del self.history[-steps:]
            del self.moves[-steps:]
            # The same half-move number can now refer to a different position.
            self.branch += 1
            self.last_msg = "已回到你落子前" if self.room.ai_players() else "已悔棋一步"
            return

        if action == "resign":
            opp = self.order[1 - self._side_of(pid)]
            pl = self.room.get_player(pid)
            self._finish_win(opp, f"{pl.name if pl else ''} 认输")
            return

        if self._cur_pid() != pid:
            raise GameError("还没轮到你")
        if self.subgame!="battleship" and action!="move":
            raise GameError("请按当前棋种操作")
        side = self._side_of(pid)
        fields = {"connect4": ("c",), "xiangqi": ("r1", "c1", "r2", "c2")}.get(self.subgame, ("r", "c"))
        if any(type(data.get(key)) is not int for key in fields):
            raise GameError("请选择棋盘上的有效位置")

        if self.subgame == "gomoku":
            r, c = data["r"], data["c"]
            if not (0 <= r < 15 and 0 <= c < 15) or self.board[r][c] != -1:
                raise GameError("此处不可落子")
            self.history.append((copy.deepcopy(self.board), self.turn, self.last_move, self.in_check))
            self.board[r][c] = side
            self._record_move(side, [r, c])
            line = self._gomoku_check(r, c, side)
            if line:
                self.win_line = line
                pl = self.room.get_player(pid)
                self._finish_win(pid, f"🎉 {pl.name if pl else ''} 五子连珠获胜！")
                return
            if all(cell != -1 for row in self.board for cell in row):
                self._finish_draw("棋盘已满，平局！")
                return
            self.turn = 1 - self.turn
            self.last_msg = "落子完成"
            self._maybe_ai()
            return

        if self.subgame == "connect4":
            c = data["c"]
            if not (0 <= c < 7) or self.board[0][c] != -1:
                raise GameError("该列已满")
            r = max(rr for rr in range(6) if self.board[rr][c] == -1)
            self.history.append((copy.deepcopy(self.board), self.turn, self.last_move, self.in_check))
            self.board[r][c] = side
            self._record_move(side, [r, c])
            line = self._c4_check(r, c, side)
            if line:
                self.win_line = line
                pl = self.room.get_player(pid)
                self._finish_win(pid, f"🎉 {pl.name if pl else ''} 四子连珠获胜！")
                return
            if all(cell != -1 for cell in self.board[0]):
                self._finish_draw("平局！")
                return
            self.turn = 1 - self.turn
            self.last_msg = "落子完成"
            self._maybe_ai()
            return

        if self.subgame == "othello":
            r, c = data["r"], data["c"]
            if not (0 <= r < 8 and 0 <= c < 8):
                raise GameError("位置越界")
            flips = ot_flips(self.board, r, c, side)
            if not flips:
                raise GameError("此处无法翻转对手棋子")
            self.board[r][c] = side
            for fr, fc in flips:
                self.board[fr][fc] = side
            self._record_move(side, [r, c], flips=flips)
            nxt = 1 - side
            if ot_valid_moves(self.board, nxt):
                self.turn = nxt
                self.last_msg = f"翻转了 {len(flips)} 枚棋子"
            elif ot_valid_moves(self.board, side):
                self.last_msg = "白方无合法步，黑方继续" if side == 0 else "黑方无合法步，白方继续"
            else:
                c0 = sum(1 for row in self.board for x in row if x == 0)
                c1 = sum(1 for row in self.board for x in row if x == 1)
                if c0 > c1:
                    self._finish_win(self.order[0], f"终局黑棋 {c0} : {c1} 白棋，黑棋胜！")
                elif c1 > c0:
                    self._finish_win(self.order[1], f"终局黑棋 {c0} : {c1} 白棋，白棋胜！")
                else:
                    self._finish_draw(f"终局 {c0} : {c1} 平局！")
                return
            self._maybe_ai()
            return

        if self.subgame == "xiangqi":
            r1, c1, r2, c2 = data["r1"], data["c1"], data["r2"], data["c2"]
            legal = xq_legal_moves(self.board, side)
            if (r1, c1, r2, c2) not in legal:
                raise GameError("走法不合法")
            self.history.append((copy.deepcopy(self.board), self.turn, self.last_move, self.in_check))
            notation = xq_notation(self.board, (r1, c1, r2, c2))
            piece = self.board[r1][c1]
            cap = self.board[r2][c2]
            self.board[r2][c2] = piece
            self.board[r1][c1] = "."
            self._record_move(side, [r1, c1, r2, c2], capture=cap, notation=notation)
            nxt = 1 - side
            if cap.upper() == "K":
                pl = self.room.get_player(pid)
                self._finish_win(pid, f"🎉 {pl.name if pl else ''} 擒获对方主帅！")
                return
            nxt_legal = xq_legal_moves(self.board, nxt)
            self.in_check = xq_in_check(self.board, nxt)
            self.moves[-1]["check"] = self.in_check
            if not nxt_legal:
                pl = self.room.get_player(pid)
                result = "将死" if self.in_check else "困毙"
                self._finish_win(pid, f"🎉 {pl.name if pl else ''} {result}获胜！")
                return
            self.turn = nxt
            offender = xq_repetition(self.history, self.moves, self.board, nxt)
            if offender is not None:
                if offender == -1:
                    self._finish_draw("相同局面第三次出现，和棋")
                else:
                    label = "红方" if offender == 0 else "黑方"
                    self._finish_win(self.order[1-offender], label + "长将，判负")
                return
            if len(self.moves) >= 120 and all(m["capture"] == "." for m in self.moves[-120:]):
                self._finish_draw("连续 120 手未吃子，和棋")
                return
            capture = f" 吃{_XQ_TEXT[cap]}" if cap != "." else ""
            self.last_msg = f"第 {len(self.moves)} 手 · {notation}{capture}" + (" · 将军" if self.in_check else "")
            self._maybe_ai()
            return

        if self.subgame == "battleship":
            if action != "fire":
                raise GameError("请点击敌方海域开火")
            r, c = data["r"], data["c"]
            if not (0 <= r < 10 and 0 <= c < 10):
                raise GameError("坐标越界")
            key = f"{r},{c}"
            shots = self.bs_shots[pid]
            if key in shots:
                raise GameError("这个格子已经轰炸过了")
            opp = self.order[1 - side]
            self._record_move(side, [side, r, c])
            hit_ship = None
            for s in self.bs_ships[opp]:
                if (r, c) in s["cells"]:
                    hit_ship = s
                    if (r, c) not in s["hits"]:
                        s["hits"].append((r, c))
                    break
            if hit_ship:
                if len(hit_ship["hits"]) >= hit_ship["size"]:
                    for sr, sc in hit_ship["cells"]:
                        shots[f"{sr},{sc}"] = "sunk"
                    self.last_msg = f"💥 击沉敌方 {hit_ship['size']} 格战舰！继续开火！"
                else:
                    shots[key] = "hit"
                    self.last_msg = "🔥 命中！奖励再开一炮！"
                if all(len(s["hits"]) >= s["size"] for s in self.bs_ships[opp]):
                    pl = self.room.get_player(pid)
                    self._finish_win(pid, f"🎉 {pl.name if pl else ''} 击沉了对方全部舰队！")
                    return
                self._maybe_ai()
            else:
                shots[key] = "miss"
                self.last_msg = "💦 落空，换对方开火"
                self.turn = 1 - self.turn
                self._maybe_ai()
            return

        raise GameError("未知操作")

    def view(self, pid: str) -> Dict[str, Any]:
        players_info = []
        for idx, pl in enumerate(self.table_players(self.order)):
            oid = pl.id
            players_info.append({
                "id": oid, "name": pl.name, "color": pl.color, "is_ai": pl.is_ai,
                "side": idx, "score": pl.score,
                "ready": oid in self.bs_ready if self.subgame == "battleship" else True,
            })
        out: Dict[str, Any] = {
            "phase": self.phase,
            "options": self.options,
            "winner": self.winner,
            "subgame": self.subgame,
            "subgames": SUBGAMES,
            "players": players_info,
            "cur_pid": self._cur_pid() if (self.phase == "playing" and len(self.order) == 2) else None,
            "my_side": self.order.index(pid) if pid in self.order else -1,
            "last_move": self.last_move,
            "move_count": len(self.moves),
            "match_id": self.match_id,
            "branch": self.branch,
            "undo_pending": self.undo_pending if self.phase=="playing" else None,
            "last_detail": self.moves[-1] if self.moves else None,
            "can_undo": bool(self.history and (
                not self.room.ai_players() or len(self.history) > 1 or self.history[-1][1] == self._side_of(pid)
            )) if pid in self.order else False,
            "win_line": self.win_line,
            "last_msg": self.last_msg,
        }
        # Keep full replay data for the end. Optional numbers on a live
        # Gomoku board use a compact list of public occupied intersections.
        if self.subgame=="gomoku":
            out["marks"]=[r*15+c for r,c in (m["coords"] for m in self.moves)]
        if self.subgame in ("gomoku", "connect4", "othello") and self.phase == "playing":
            out["recent"] = [[m["side"],*m["coords"],len(m.get("flips",()))] for m in self.moves[-6:]]
        if self.phase == "ended" and self.moves:
            out["replay"] = {"opening": self.opening, "moves": self.moves}
        if self.subgame in ("gomoku", "connect4", "othello", "xiangqi"):
            out["board"] = self.board
        if self.subgame == "othello" and self.board and pid in self.order:
            side = self.order.index(pid)
            moves = ot_valid_moves(self.board, side) if self.phase == "playing" and self.turn == side else []
            out["valid_moves"] = [[r, c] for r, c in moves]
            out["flip_counts"] = {f"{r},{c}": len(ot_flips(self.board, r, c, side)) for r, c in moves}
            out["counts"] = [
                sum(1 for row in self.board for x in row if x == 0),
                sum(1 for row in self.board for x in row if x == 1),
            ]
        if self.subgame == "xiangqi" and self.moves:
            out["notation"] = [m["notation"] for m in self.moves]
        if self.subgame == "xiangqi" and self.phase == "playing" and pid in self.order:
            side = self.order.index(pid)
            out["in_check"] = self.in_check
            legal = xq_legal_moves(self.board, side) if self.turn == side else []
            out["legal_moves"] = [list(m) for m in legal]
            out["legal_labels"] = [xq_notation(self.board, move) for move in legal]
        if self.subgame == "battleship" and pid in self.order:
            opp = self.order[1 - self.order.index(pid)]
            out["my_ships"] = self.bs_ships.get(pid, [])
            if self.phase == "setup":
                out["layout"] = self.bs_revision.get(pid, 0)
            out["my_shots"] = self.bs_shots.get(pid, {})
            out["opp_shots"] = self.bs_shots.get(opp, {})
            out["opp_remaining"] = sum(1 for s in self.bs_ships.get(opp, []) if len(s["hits"]) < s["size"])
            out["my_remaining"] = sum(1 for s in self.bs_ships.get(pid, []) if len(s["hits"]) < s["size"])
            # Only reveal enemy ships once game ended
            if self.phase == "ended":
                out["opp_ships"] = self.bs_ships.get(opp, [])
        return out
