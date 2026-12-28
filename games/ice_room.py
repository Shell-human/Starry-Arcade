"""Ice board service. Grid grouping & root reachability adapted to Python from
Frozen-Bubble SDL3, src/bubblegame_board.cpp © 2000-2012 The Frozen-Bubble Team,
© 2026 dchau360. GPL version 2, see static/packs/arena/ice-COPYING.txt.
The artwork, trajectories, timing, scoring and room modes are original."""

import asyncio
import math
import random

from .arena_base import GameError, Match, now, num
from .participation import NO_CONTEST

HEIGHT = 12.72
D = 0.8660254


def neighbors(cell, offset):
    r, c = cell
    d = (r + offset) % 2
    yield r, c - 1
    yield r, c + 1
    for row in (r - 1, r + 1):
        yield row, c + d - 1
        yield row, c + d


def reach(board, offset, roots, color=None):
    group = set(roots)
    todo = list(group)
    while todo:
        for p in neighbors(todo.pop(), offset):
            if p in board and p not in group and (color is None or board[p] == color):
                group.add(p)
                todo.append(p)
    return group


def pos(r, c, offset):
    return c + 0.5 + ((r + offset) % 2) * 0.5, 0.5 + r * D


def trace(board, offset, angle, edges=None):
    x, y = 4.0, HEIGHT
    dx = math.sin(angle)
    dy = -math.cos(angle)
    path = [[x, y]]
    if edges is None:
        edges = [
            (*pos(*p, offset), p) for p in board if any(c not in board for c in neighbors(p, offset))
        ]
    for _ in range(9):
        t = (0.5 - y) / dy
        side = ((7.5 if dx > 0 else 0.5) - x) / dx if dx else 1e6
        best = min(t, side)
        hit = None
        for a, b, p in edges:
            d = (a - x) * dx + (b - y) * dy
            if d < 0 or d > best + 1:
                continue
            r2 = 0.975**2 - ((a - x) * dy - (b - y) * dx) ** 2
            if r2 < 0:
                continue
            dist = d - math.sqrt(r2)
            if 0 <= dist < best - 1e-9:
                best, hit = dist, p
        x += dx * best
        y += dy * best
        path.append([round(x, 3), round(y, 3)])
        if not hit and side < t:
            dx = -dx
            continue
        cells = neighbors(hit, offset) if hit else [(0, c) for c in range(8 - offset)]
        free = [
            p for p in cells if p[0] >= 0 and 0 <= p[1] < 8 - (p[0] + offset) % 2 and p not in board
        ]

        def dist(p):
            a, b = pos(*p, offset)
            return (x - a) ** 2 + (y - b) ** 2

        if free:
            # At a wall the path may be equidistant from two cells.
            # Keep the same stable neighbor order as the JS sight.
            best = free[0]
            for q in free[1:]:
                if dist(q) < dist(best) - 1e-9:
                    best = q
            return best, path
        break
    return None, path


CHARGE = 12
PRESSURE = 6
FLOOR = 13
STARS = 3


def build(rows, colors, formation, seed, rescue=False):
    rng = random.Random(seed)
    grid = {}
    for r in range(rows):
        for c in range(8 - r % 2):
            x = c + 0.5 + (r % 2) * 0.5
            depth = rows
            if formation == "arch":
                depth -= round((1 - abs(x - 4) / 4) * min(rows - 1, 3))
            elif formation == "peaks":
                depth -= round(min(abs(x - 2), abs(x - 6)) * min(rows - 1, 3) / 2)
            if r < max(1, depth):
                grid[r, c] = rng.randint(1, colors)
    # Keep all starting pieces anchored to the ceiling, even in a narrow arch.
    connected = reach(grid, 0, [p for p in grid if p[0] == 0])
    grid = {p: v for p, v in grid.items() if p in connected}
    stars = set()
    if rescue:
        for x in (1.5, 4, 6.5):
            stars.add(
                min(
                    (p for p in grid if p not in stars),
                    key=lambda p: abs(pos(*p, 0)[0] - x) + 0.7 * abs(p[0] - max(0, rows // 2 - 1)),
                )
            )
    pool = sorted(set(grid.values()))
    return dict(
        grid=grid,
        offset=0,
        ball=rng.choice(pool),
        reserve=rng.choice(pool),
        rng=rng,
        score=0,
        shots=0,
        miss=0,
        chain=0,
        charge=0,
        dead=False,
        ready=0,
        fx=None,
        energy=0,
        stars=stars,
        freed=0,
        max_chain=0,
        sent=0,
        blocked=0,
        popped=0,
        falls=0,
        banks=0,
        used=0,
        swaps=0,
        last_push=0,
    )


def match_group(grid, off, p, color, crystal):
    if not crystal:
        return color, reach(grid, off, [p], color)
    choices = sorted({grid[q] for q in neighbors(p, off) if q in grid})
    if not choices:
        return color, {p}
    return max(((v, reach(grid, off, [p], v)) for v in choices), key=lambda item: len(item[1]))


def plan(a, level, chooser=random):
    """Search reachable, unique landing cells, considering swap and prism."""
    grid = a["grid"]
    off = a["offset"]
    edges = [(*pos(*p, off), p) for p in grid if any(c not in grid for c in neighbors(p, off))]
    paths = {}
    step = {"easy": 0.13, "club": 0.075, "pro": 0.04}[level]
    for i in range(int(1.17 / step) + 1):
        for sign in (1, -1):
            angle = sign * i * step
            p, line = trace(grid, off, angle, edges)
            if p is not None:
                paths.setdefault(p, (angle, len(line) - 2))
    if not paths:
        return (0.0, False, False)
    choices = []
    colors = [a["ball"]]
    if a["reserve"] != a["ball"] and (level != "easy" or chooser.random() < 0.28):
        colors.append(a["reserve"])
    for p, (angle, banks) in paths.items():
        for j, color in enumerate(colors):
            group = reach(grid, off, [p], color)
            success = len(group) >= 3
            value = len(group) * 1.9 - p[0] * 0.19 - abs(angle) * 0.2 - j * 0.35
            if success:
                value += 4 + len(group & a["stars"]) * 6
                if level == "pro":
                    remaining = {k: v for k, v in grid.items() if k not in group}
                    fallen = set(remaining) - reach(remaining, off, [k for k in remaining if not k[0]])
                    value += len(fallen) * 2.5 + len(fallen & a["stars"]) * 6
            choices.append((value + chooser.random() * 0.72, angle, bool(j), False))
        if a["energy"] == CHARGE:
            _, group = match_group(grid, off, p, a["ball"], True)
            choices.append(
                (5 + len(group) * 1.2 + len(group & a["stars"]) * 6 - p[0] * 0.2, angle, False, True)
            )
    choices.sort(reverse=True)
    if level == "easy" and chooser.random() < 0.36:
        return chooser.choice(choices[:9])[1:]
    if level == "club" and chooser.random() < 0.25:
        return chooser.choice(choices[:4])[1:]
    return choices[0][1:]


class IceGame(Match):
    game_id = "icepop"
    name = "冰泡对决"
    max_players = 20
    choices = {
        "mode": ("attack", "race", "rescue"),
        "rows": (5, 3, 7),
        "colors": (4, 3, 5),
        "formation": ("full", "arch", "peaks", "random"),
        "level": ("club", "easy", "pro"),
        "duration": (150, 90, 240),
    }

    def __init__(self, room, options=None):
        super().__init__(room, options)
        for k, vals in self.choices.items():
            if type(self.options[k]) != type(vals[0]):
                self.options[k] = vals[0]
        self.paused_at = 0

    def set_options(self, pid, opts):
        if self.phase != "lobby" or any(
            k not in self.choices or type(v) != type(self.choices[k][0]) or v not in self.choices[k]
            for k, v in opts.items()
        ):
            raise GameError("请重新选择挑战条件")
        super().set_options(pid, opts)

    def start(self):
        self.begin()
        self.no_contest = False
        o = self.options
        self.formation = (
            random.choice(["full", "arch", "peaks"]) if o["formation"] == "random" else o["formation"]
        )
        self.serial = self.paused_at = 0
        seed = random.randint(1, 2**30)
        self.boards = [
            build(o["rows"], o["colors"], self.formation, seed, o["mode"] == "rescue")
            for _ in self.seats
        ]
        self.until = now() + o["duration"] * 1000
        self.elapsed = 0.0
        self.nextmove = [now() + random.randint(1300, 2700) for _ in self.boards]
        self.spawn(self.loop())

    @property
    def battling(self):
        return len(self.seats) > 1 and self.options["mode"] == "attack"

    def end(self, i, reason):
        if self.phase != "playing":
            return
        self.elapsed = round(max(0, self.options["duration"] - max(0, self.until - now()) / 1000), 2)
        self.paused_at = 0
        # An untouched board can outlive a playing opponent. Require a shot
        # before awarding survival, and don't turn an empty round into a tie.
        if i is not None and (not any(b["shots"] for b in self.boards)
                              or (i >= 0 and not self.boards[i]["shots"])):
            self.no_contest = True
            i, reason = None, NO_CONTEST
        super().end(i, reason)
        if len(self.seats) == 1 and i == 0:
            self.winner["name"] = reason + " · " + str(self.boards[i]["score"]) + " 分"

    def _timeout(self):
        def rank(b):
            return (not b["dead"], b["freed"], b["score"], -len(b["grid"]))

        if len(self.seats) == 1:
            self.end(-1, "时间到，挑战结束")
            return
        top = max(map(rank, self.boards))
        leaders = [i for i, b in enumerate(self.boards) if rank(b) == top]
        ids = [i for i in leaders if self.boards[i]["shots"]]
        # Removing an idle seat cannot turn a tie into an outright win.
        if not ids or (len(leaders) > 1 and len(ids) == 1):
            self.no_contest = True
            self.end(None, NO_CONTEST)
            return
        if len(ids) == 1:
            self.end(
                ids[0],
                "时间到，按救援数、积分和剩余冰泡结算"
                if self.options["mode"] == "rescue"
                else "时间到，按积分和剩余冰泡结算",
            )
        else:
            self.end(-1, f"时间到 · {len(ids)} 人并列")
            self.winner["ids"] = [self.seats[i] for i in ids]

    async def loop(self):
        while self.phase == "playing":
            await asyncio.sleep(0.1)
            if self.paused_at:
                continue
            at = now()
            if at >= self.until:
                self._timeout()
                break
            if not any(p.connected for p in self.room.human_players()):
                continue
            for i, a in enumerate(self.boards):
                if not self.bots[i] or a["dead"] or self.nextmove[i] > at:
                    continue
                level = self.options["level"]
                angle, swap, crystal = plan(a, level)
                if swap:
                    self._swap(a)
                self.shoot(i, angle, crystal)
                self.room.schedule_broadcast()
                gap = {"easy": (2120, 3630), "club": (1480, 2460), "pro": (970, 1750)}[level]
                self.nextmove[i] = at + random.randint(*gap)
                if self.phase != "playing":
                    break
                await asyncio.sleep(0)

    @staticmethod
    def _swap(a):
        a["ball"], a["reserve"] = a["reserve"], a["ball"]
        a["swaps"] += 1

    def _pressure(self, i, amount):
        a = self.boards[i]
        blocked = min(a["charge"], amount)
        a["charge"] -= blocked
        a["blocked"] += blocked
        available = amount - blocked
        sent = 0
        if available > 0:
            viable = [
                b for j, b in enumerate(self.boards) if j != i and not b["dead"] and b["charge"] < 12
            ]
            if viable:
                target = min(viable, key=lambda b: (len(b["grid"]), b["charge"]))
                sent = min(available, 12 - target["charge"])
                target["charge"] += sent
                target["last_push"] = now()
                a["sent"] += sent
        return blocked, sent

    def _push(self, a):
        off = a["offset"]
        a["offset"] = 1 - off
        grid = a["grid"] = {(r + 1, c): v for (r, c), v in a["grid"].items()}
        a["stars"] = {(r + 1, c) for r, c in a["stars"]}
        for c in range(7 + off):
            grid[0, c] = a["rng"].randint(1, self.options["colors"])
        if a["charge"] >= PRESSURE:
            a["charge"] -= PRESSURE
        a["miss"] = 0

    def shoot(self, i, angle, crystal=False):
        if self.phase != "playing" or self.paused_at:
            return
        a = self.boards[i]
        if a["dead"]:
            return
        if crystal and a["energy"] < CHARGE:
            raise GameError("晶能还没有充满")
        grid = a["grid"]
        rng = a["rng"]
        off = a["offset"]
        p, line = trace(grid, off, angle)
        color = a["ball"]
        pops = []
        a["shots"] += 1
        a["banks"] += int(len(line) > 2)
        before = a["score"]
        rises = False
        total = freed = blocked = sent = 0
        if crystal:
            a["energy"] = 0
            a["used"] += 1
        if p is None:
            a["dead"] = True
        else:
            color, group = match_group(grid, off, p, color, crystal)
            grid[p] = color
            if len(group) >= (2 if crystal else 3):
                total = len(group)
                for q in sorted(group):
                    pops.append([*pos(*q, off), grid.pop(q)])
                anchored = reach(grid, off, [q for q in grid if not q[0]])
                falling = set(grid) - anchored
                for q in sorted(falling):
                    pops.append([*pos(*q, off), grid.pop(q)])
                rescued = (group | falling) & a["stars"]
                freed = len(rescued)
                a["stars"] -= rescued
                a["freed"] += freed
                a["chain"] += 1
                a["miss"] = 0
                a["max_chain"] = max(a["chain"], a["max_chain"])
                a["popped"] += total
                a["falls"] += len(falling)
                a["score"] += total * 10 + len(falling) * 25 + (a["chain"] - 1) * 15 + freed * 80
                if not crystal:
                    a["energy"] = min(CHARGE, a["energy"] + len(pops))
                if self.battling:
                    blocked, sent = self._pressure(i, max(0, len(pops) - 3) + a["chain"] - 1)
            else:
                a["miss"] += 1
                a["chain"] = 0
            solved = not grid or (self.options["mode"] == "rescue" and a["freed"] >= STARS)
            if not solved and (a["miss"] >= 5 or a["charge"] >= PRESSURE):
                rises = True
                self._push(a)
                grid = a["grid"]
            if grid:
                pool = sorted(set(grid.values()))
                a["ball"] = a["reserve"] if a["reserve"] in pool else rng.choice(pool)
                a["reserve"] = rng.choice(pool)
            if any(r >= FLOOR for r, c in grid):
                a["dead"] = True
        self.serial += 1
        distance = sum(math.dist(v, w) for v, w in zip(line, line[1:]))
        ms = round(min(470, 144 + distance * 10))
        a["fx"] = dict(
            serial=self.serial,
            line=line,
            color=color,
            pops=pops,
            total=total,
            freed=freed,
            gain=a["score"] - before,
            rises=rises,
            blocked=blocked,
            sent=sent,
            crystal=crystal,
            target=p,
            ms=ms,
        )
        a["ready"] = now() + ms + 180
        if self.options["mode"] == "rescue" and a["freed"] >= STARS:
            self.end(i, "三颗星星全部获救")
        elif not grid:
            self.end(i, "冰泡全部消除")
        elif a["dead"]:
            alive = [j for j, b in enumerate(self.boards) if not b["dead"]]
            if len(alive) < 2:
                self.end(
                    alive[0] if alive else -1, "守住了最后一道防线" if alive else "越过警戒线，挑战结束"
                )

    def _pause(self, paused):
        if paused and not self.paused_at:
            self.paused_at = now()
        elif not paused and self.paused_at:
            delta = now() - self.paused_at
            self.until += delta
            self.paused_at = 0

    def on_disconnect(self, pid):
        if self.phase == "playing" and len(self.seats) == 1:
            self._pause(True)

    def handle_action(self, pid, action, d):
        i = self.check(pid)
        if d.get("rid", self.rid) != self.rid:
            return
        if not self.paused_at and now() >= self.until:
            self._timeout()
            return
        if action == "ice_pause" and len(self.seats) == 1 and type(d.get("paused")) is bool:
            self._pause(d["paused"])
            return
        a = self.boards[i]
        if self.paused_at or a["dead"] or a["ready"] > now():
            return
        # A swap does not increment shots. A delayed second swap or release
        # must not quietly replace the ball the player had just lined up.
        for key in ("shots", "swaps"):
            seen = d.get(key, a[key])
            if type(seen) is not int or seen != a[key]:
                return
        if action == "swap":
            self._swap(a)
        elif action == "bubble":
            self.shoot(i, num(d, "angle", -1.17, 1.17), d.get("crystal") is True)
        else:
            raise GameError("未知操作")

    def view(self, pid):
        v = super().view(pid)
        if self.rid:
            who = self.seats.index(pid) if pid in self.seats else 0
            a = self.boards[who]
            pack = {k: t for k, t in a.items() if k not in ["grid", "rng", "stars"]}
            pack.update(
                grid=[[r, c, color] for (r, c), color in a["grid"].items()], stars=sorted(a["stars"])
            )
            peers = [
                dict(
                    seat=i,
                    score=b["score"],
                    shots=b["shots"],
                    dead=b["dead"],
                    left=len(b["grid"]),
                    freed=b["freed"],
                    chain=b["chain"],
                    best=b["max_chain"],
                    pressure=b["charge"],
                )
                for i, b in enumerate(self.boards)
            ]
            v.update(
                me=pack,
                peers=peers,
                until=self.until,
                paused_at=self.paused_at,
                formation=self.formation,
                energy_goal=CHARGE,
                star_goal=STARS,
                elapsed=self.elapsed,
            )
        return v
