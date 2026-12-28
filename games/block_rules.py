"""Falling blocks: the same queue, moves and landing rules for all seats.

The browser predicts a short queue of unacknowledged keys. Only the referee
can place blocks, count lines, send attacks, advance time and finish a game.
"""

from __future__ import annotations

import random
from collections import deque

MATRICES = {
    "I": ("0000", "1111", "0000", "0000"),
    "O": ("11", "11"),
    "T": ("010", "111", "000"),
    "S": ("011", "110", "000"),
    "Z": ("110", "011", "000"),
    "J": ("100", "111", "000"),
    "L": ("001", "111", "000"),
}
NAMES = list(MATRICES)
KEYS = ("L", "R", "D", "CW", "CC", "H", "P")
CLEAR = {1: 100, 2: 300, 3: 500, 4: 800}
ATTACK = (0, 0, 1, 2, 4)


def _rotations(rows):
    n = len(rows)
    points = [(x, y) for y, row in enumerate(rows) for x, v in enumerate(row) if v == "1"]
    result = []
    for _ in range(4):
        result.append(tuple(points))
        points = [(n - 1 - y, x) for x, y in points]
    return result


SHAPES = {name: _rotations(rows) for name, rows in MATRICES.items()}


def kicks(name, r, d):
    if name == "O":
        return ((0, 0),)
    # Small ledges and two-deep wells need different offsets for a long bar.
    side = 1 if (r in (1, 2)) == (d > 0) else -1
    push = (side, -side)
    result = [(0, 0)]
    if name == "I":
        result += [(s * 2, 0) for s in push]
    result += [(s, 0) for s in push]
    result += [(0, -1), (side, -1), (-side, -1)]
    if name == "I":
        result += [(0, -2), (side, -2), (-side, -2)]
    else:
        result += [(2 * side, 0), (-2 * side, 0)]
    return result


def start_piece(name):
    return {"type": name, "x": (10 - len(MATRICES[name])) // 2, "y": 0, "r": 0}


def collision(grid, name, x, y, r):
    for dx, dy in SHAPES[name][r]:
        u, v = dx + x, dy + y
        if not 0 <= u < 10 or v >= 20 or v < -2 or (v >= 0 and grid[v][u]):
            return True
    return False


def transform(grid, p, key):
    x, y, r, name = p["x"], p["y"], p["r"], p["type"]
    if key in ("CW", "CC"):
        d = 1 if key == "CW" else -1
        turn = (r + d) % 4
        for i, j in kicks(name, r, d):
            if not collision(grid, name, x + i, y + j, turn):
                return {"type": name, "x": x + i, "y": y + j, "r": turn}
    elif key in ("L", "R", "D"):
        x += int(key == "R") - int(key == "L")
        y += int(key == "D")
        if not collision(grid, name, x, y, r):
            return {"type": name, "x": x, "y": y, "r": r}
    return None


def landing(grid, p):
    x, y, r, name = p["x"], p["y"], p["r"], p["type"]
    while not collision(grid, name, x, y + 1, r):
        y += 1
    return y


def placed(grid, p):
    """Pure placement for the search and the actual lock."""
    out = grid.copy()
    touched = set()
    name = p["type"]
    value = NAMES.index(name) + 1
    for dx, dy in SHAPES[name][p["r"]]:
        y = p["y"] + dy
        if y < 0:
            return None, []
        if y not in touched:
            out[y] = grid[y].copy()
            touched.add(y)
        out[y][p["x"] + dx] = value
    cleared = sorted(i for i in touched if all(out[i]))
    if cleared:
        out = [[0] * 10 for _ in cleared] + [row for i, row in enumerate(out) if i not in cleared]
    return out, cleared


class Stack:
    def __init__(self, seed, holes=()):
        self.random = random.Random(seed)
        self.grid = [[0] * 10 for _ in range(20 - len(holes))]
        self.grid.extend([[8 if x != hole else 0 for x in range(10)] for hole in holes])
        self.to_dig = len(holes)
        self.queue = deque()
        self.pending = deque()
        self.hold = None
        self.held = self.dead = self.rotated = self.streak = False
        self.combo = self.max_combo = self.score = self.lines = self.draws = 0
        self.pieces = self.sent = self.quads = self.spins = self.cancelled = self.received = 0
        self.resets = self.seq = self.rev = 0
        self.gravity = self.ground = 0.0
        self.last = None
        self.last_hit = None
        self._spawn()

    @property
    def level(self):
        return 1 + self.lines // 10

    @property
    def period(self):
        return max(0.095, 0.76 - (self.level - 1) * 0.062)

    def _spawn(self, swap=None):
        if swap is None:
            while len(self.queue) < 10:
                bag = NAMES.copy()
                self.random.shuffle(bag)
                self.queue.extend(bag)
            name = self.queue.popleft()
            self.draws += 1
        else:
            name = swap
        self.cur = start_piece(name)
        self.dead = collision(self.grid, name, self.cur["x"], 0, 0)
        self.gravity = self.ground = 0.0
        self.resets = 0
        self.held = self.rotated = False
        self.rev += 1

    def _spin(self):
        if not self.rotated or self.cur["type"] != "T":
            return False

        def filled(x, y):
            return not 0 <= x < 10 or y >= 20 or (y >= 0 and self.grid[y][x] > 0)

        p = self.cur
        return sum(filled(p["x"] + i, p["y"] + j) for i in (0, 2) for j in (0, 2)) >= 3

    def grounded(self):
        p = self.cur
        return collision(self.grid, p["type"], p["x"], p["y"] + 1, p["r"])

    def receive(self, n, hole, attacker):
        count = min(n, 12 - len(self.pending))
        if self.dead or count <= 0:
            return
        self.rev += 1
        self.received += count
        self.pending.extend([(hole, attacker)] * count)

    def _lock(self, distance=0):
        board, rows = placed(self.grid, self.cur)
        self.rev += 1
        if board is None:
            self.dead = True
            return 0
        self.pieces += 1
        spin = self._spin()
        total = len(rows)
        if self.to_dig:
            self.to_dig -= sum(8 in self.grid[i] for i in rows)
        self.grid = board
        self.combo = self.combo + 1 if total else 0
        self.max_combo = max(self.max_combo, self.combo)
        self.quads += int(total == 4)
        self.spins += int(spin)
        perfect = total > 0 and not any(any(row) for row in board)
        difficult = total == 4 or (spin and total > 0)
        chain = difficult and self.streak
        if total:
            self.streak = difficult
        base = 400 * (total + 1) if spin else CLEAR.get(total, 0)
        bonus = (base // 2 if chain else 0) + (700 if perfect else 0) + 50 * max(0, self.combo - 1)
        points = (base + bonus) * self.level
        self.score += points
        self.lines += total
        attack = (
            (2 * total if spin else ATTACK[total])
            + int(chain)
            + 3 * int(perfect)
            + min(3, max(0, self.combo - 1))
        )
        cancelled = min(attack, len(self.pending))
        for _ in range(cancelled):
            self.pending.popleft()
        self.cancelled += cancelled
        attack -= cancelled
        applied = 0
        if not total:
            for _ in range(min(8, len(self.pending))):
                hole, attacker = self.pending.popleft()
                applied += 1
                self.last_hit = (attacker, self.pieces)
                if any(self.grid[0]):
                    self.dead = True
                    break
                self.grid.pop(0)
                self.grid.append([8 if x != hole else 0 for x in range(10)])
        self.last = {
            "rows": rows,
            "spin": spin,
            "chain": chain,
            "perfect": perfect,
            "points": points,
            "cancel": cancelled,
            "applied": applied,
            "fall": distance,
        }
        if not self.dead:
            self._spawn()
        return attack

    def key(self, key):
        if self.dead:
            return 0
        if key == "H":
            if not self.held:
                old, self.hold = self.hold, self.cur["type"]
                self._spawn(old)
                self.held = True
            return 0
        if key == "P":
            y = landing(self.grid, self.cur)
            distance = y - self.cur["y"]
            if distance:
                self.rotated = False
            self.cur["y"] = y
            self.score += 2 * distance
            return self._lock(distance)
        before = self.grounded()
        p = transform(self.grid, self.cur, key)
        if p:
            self.cur = p
            self.rev += 1
            self.rotated = key in ("CW", "CC")
            if key == "D":
                self.score += 1
                self.gravity = 0.0
            elif before and self.resets < 15:
                self.resets += 1
                self.ground = 0.0
        return 0

    def tick(self, dt):
        if self.dead:
            return 0
        if self.grounded():
            self.ground += dt
            if self.ground >= 0.5:
                return self._lock()
        else:
            self.gravity += dt
            if self.gravity >= self.period:
                self.gravity -= self.period
                self.cur = transform(self.grid, self.cur, "D")
                self.rotated = False
                self.rev += 1
        return 0

    def checkpoint(self):
        return {
            "draws": self.draws,
            "cur": dict(self.cur),
            "hold": self.hold,
            "held": self.held,
            "next": list(self.queue)[:9],
            "pending": [p[0] for p in self.pending],
            "seq": self.seq,
            "rev": self.rev,
            "pieces": self.pieces,
            "combo": self.combo,
            "max_combo": self.max_combo,
            "sent": self.sent,
            "cancelled": self.cancelled,
            "received": self.received,
            "quads": self.quads,
            "spins": self.spins,
            "streak": self.streak,
            "rotated": self.rotated,
            "dig": self.to_dig,
            "last": self.last,
        }


def _cost(grid, rows):
    heights = [0] * 10
    holes = covered = 0
    for r, row in enumerate(grid):
        for c, v in enumerate(row):
            if v and heights[c] == 0:
                heights[c] = 20 - r
            elif not v and heights[c]:
                holes += 1
                covered += heights[c] + r - 20
    uneven = sum(abs(a - b) for a, b in zip(heights, heights[1:]))
    peak = max(heights)
    return (
        sum(heights) * 0.48
        + peak * 0.88
        + max(0, peak - 13) * 3.2
        + holes * 7.4
        + covered * 0.15
        + uneven * 0.45
        - (0, 1.5, 3, 5, 9)[rows]
    )


def _choices(grid, piece, prefix):
    known = set()
    turns = {"I": 2, "O": 1, "Z": 2, "S": 2}.get(piece["type"], 4)
    for i in range(turns):
        if i:
            piece = transform(grid, piece, "CW")
            if not piece:
                break
        for key in ("L", "R"):
            trial = piece
            steps = prefix + ["CW"] * i
            while trial:
                y = landing(grid, trial)
                marker = (trial["x"], y, trial["r"])
                if marker not in known:
                    known.add(marker)
                    candidate, rows = placed(grid, {**trial, "y": y})
                    if candidate:
                        excavated = sum(8 in grid[row] for row in rows)
                        cost = _cost(candidate, len(rows)) - excavated * 3.5
                        yield (cost + 0.45 * len(prefix), steps + ["P"])
                trial = transform(grid, trial, key)
                steps.append(key)


def plan(stack, difficulty, chooser):
    """Compare reachable landings, including one legal swap. Execute the
    selected path with ordinary keys, one step at a time.
    """
    choices = list(_choices(stack.grid, stack.cur, []))
    alt = stack.hold or stack.queue[0]
    if not stack.held and alt != stack.cur["type"]:
        piece = start_piece(alt)
        if not collision(stack.grid, alt, piece["x"], 0, 0):
            choices.extend(_choices(stack.grid, piece, ["H"]))
    if not choices:
        return ["P"]
    choices.sort(key=lambda z: z[0])
    if difficulty == "easy":
        k = chooser.choices((0, 1, 2, 4), weights=(60, 23, 12, 5))[0]
    elif difficulty == "club":
        k = chooser.choices((0, 1, 2, 3), weights=(78, 14, 6, 2))[0]
    else:
        k = chooser.choices((0, 1), weights=(94, 6))[0]
    return choices[min(k, len(choices) - 1)][1]
