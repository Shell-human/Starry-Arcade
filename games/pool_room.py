"""Pool rooms. A deterministic offline worker resolves each shot before display."""

import asyncio
import copy
import json
import math

from .arena_base import NODE, VENDOR, GameError, Match, logger, now, num
from .participation import NO_CONTEST
from .pool_plan import aim_info, free, layout, plan, respot, setup_hand, white

POOL_SLOTS = None
FPS = 38
TURN_CAP = 120


def sparse(frames):
    """Transmit only changed coordinates. Missing balls disappear once."""
    last = {}
    for frame in frames:
        state = {n: (x, y) for n, x, y in frame}
        yield [[n, x, y] for n, x, y in frame if last.get(n) != (x, y)] + [
            [n] for n in last if n not in state
        ]
        last = state


async def calculate(data):
    global POOL_SLOTS
    if POOL_SLOTS is None:
        POOL_SLOTS = asyncio.Semaphore(4)
    async with POOL_SLOTS:
        proc = await asyncio.create_subprocess_exec(
            NODE,
            "--max-old-space-size=64",
            str(VENDOR / "pool.cjs"),
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
        )
        try:
            async with asyncio.timeout(5):
                result, _ = await proc.communicate(json.dumps(data).encode())
            if proc.returncode:
                raise ValueError("worker rejected shot")
            shot = json.loads(result)
            if not shot.get("frames") or len(shot["frames"]) > 302:
                raise ValueError("invalid trajectory")
            return shot
        finally:
            if proc.returncode is None:
                try:
                    proc.kill()
                except ProcessLookupError:
                    pass
                await proc.wait()


def points(n):
    return max(1, n - 14) if n > 0 else 0


def family(n):
    if not n or n == 8:
        return 0
    return 1 if n < 8 else 2


class PoolGame(Match):
    game_id = "billiards"
    name = "3D 台球"
    choices = {
        "rules": ("short", "eight", "nine", "snooker", "practice"),
        "clock": (0, 30, 60),
        "fouls": ("auto", "place"),
        "guide": ("full", "short", "off"),
        "level": ("club", "easy", "pro"),
        "drill": ("rack", "straight", "line", "rail"),
    }

    def __init__(self, room, options=None):
        super().__init__(room, options)
        for k, vals in self.choices.items():
            if type(self.options[k]) is not type(vals[0]):
                self.options[k] = vals[0]

    def set_options(self, pid, opts):
        if self.phase != "lobby" or any(
            k not in self.choices or type(v) is not type(self.choices[k][0]) or v not in self.choices[k]
            for k, v in opts.items()
        ):
            raise GameError("请重新选择球局")
        if opts.get("rules") == "practice" and len(self.room.players) > 1:
            raise GameError("练球仅限单人")
        super().set_options(pid, opts)

    def on_player_join(self, pid):
        if self.phase == "lobby" and len(self.room.players) > 1 and self.options["rules"] == "practice":
            self.options["rules"] = "short"

    def start(self):
        mode = self.options["rules"]
        if mode == "practice" and len(self.room.players) > 1:
            if self.phase != "ended" or len(self.seats) != 1 or len(self.room.players) != 2:
                raise GameError("练球限单人，请切换为对战模式")
            # A friend can sit down while the host reviews a solo drill.
            # Keep its report intact until the host actually starts again.
            mode = self.options["rules"] = "short"
            self.room.add_log("对手已入座，练习结束，切换为三球抢二")
        self.begin()
        self.no_contest = False
        self.mode = mode
        if mode != "practice":
            self.opponent()
            self.shuffle_seats()
        self.turn = 0
        self.shots = self.serial = self.deadline = 0
        self.moving = self.hand = False
        self.motion = self.backup = None
        self.scores = [0, 0]
        self.group = [0, 0]
        self.target = "red"
        self.last = []
        self.log = []
        self.stats = [dict(shots=0, pots=0, fouls=0, break_run=0, best=0, stalls=0) for _ in range(2)]
        self.balls = layout(mode, self.options["drill"])
        self.message = "瞄准后按击球"
        self.next_turn()
        if mode != "practice" and self.options["clock"]:
            self.spawn(self.timer(self.rid))

    def allowed(self):
        ids = [b[0] for b in self.balls if b[0]]
        if not ids:
            return []
        if self.mode == "nine":
            return [min(ids)]
        if self.mode == "snooker":
            if self.target == "color":
                return [x for x in ids if x > 15]
            reds = [x for x in ids if x <= 15]
            return reds or [min(ids)]
        if self.mode != "eight":
            return ids
        g = self.group[self.turn]
        return [x for x in ids if x != 8 and (not g or family(x) == g)] or ([8] if 8 in ids else [])

    def line(self):
        self.aim = aim_info(self.balls, self.allowed(), not self.shots, self.mode)

    def next_turn(self):
        self.serial += 1
        self.moving = False
        self.motion = None
        self.deadline = 0
        self.tasks[:] = [t for t in self.tasks if not t.done()]
        if self.phase != "playing":
            return
        self.line()
        duration = self.options["clock"]
        if self.mode != "practice" and duration:
            self.deadline = now() + duration * 1000
        if self.bots[self.turn]:
            self.spawn(self.robot(self.rid, self.serial))

    def end(self, i, reason):
        if self.phase != "playing":
            return
        self.deadline = 0
        self.hand = False
        super().end(i, reason)
        if self.mode == "practice" and i == 0:
            self.winner["name"] = "球桌已清空 · " + str(self.shots) + " 杆"

    async def timer(self, rid):
        while self.phase == "playing" and rid == self.rid:
            await asyncio.sleep(0.15)
            if rid != self.rid or self.phase != "playing":
                return
            self.expire()

    def log_event(self, i, foul, delta, first=-1, pots=None):
        self.log.append(
            dict(
                seat=i,
                shot=self.shots,
                foul=foul,
                delta=delta,
                first=first,
                pots=pots or [],
                message=self.message,
            )
        )
        self.log = self.log[-10:]

    def expire(self):
        if self.moving or not self.deadline or now() < self.deadline:
            return False
        t = self.turn
        self.shots += 1
        stats = self.stats[t]
        stats["stalls"] += 1
        stats["fouls"] += 1
        stats["break_run"] = 0
        self.last = []
        self.message = "出杆超时，换手"
        delta = [0, 0]
        final_black = False
        if self.mode == "snooker":
            allowed = self.allowed()
            final_black = allowed == [21] and self.target != "color"
            penalty = max(4, min(map(points, allowed)))
            delta[1 - t] = penalty
            self.scores[1 - t] += penalty
            self.target = "red"
            self.message = f"出杆超时，对方加 {penalty} 分"
        self.log_event(t, True, delta)
        self.turn = 1 - t
        self.hand = self.mode != "snooker" and self.options["fouls"] == "place"
        if stats["stalls"] >= 2:
            # The shot clock counts misses as turns, not actual strokes.
            # Two absent players must not hand a win to the second seat.
            if self.stats[1 - t]["shots"]:
                self.end(1 - t, "连续两次未出杆")
            else:
                self.no_contest = True
                self.end(None, NO_CONTEST)
        elif final_black:
            self.settle_black()
        if self.phase == "playing" and self.shots >= TURN_CAP:
            self.cap()
        self.next_turn()
        self.room.schedule_broadcast()
        return True

    def place(self, x, y):
        if not free(self.balls, x, y):
            raise GameError("请避开其他球和袋口")
        self.balls = [[0, x, y] if n == 0 else [n, u, v] for n, u, v in self.balls]
        self.hand = False
        self.serial += 1
        self.line()
        self.message = "白球已放好"

    def robot_plan(self, rng=None):
        misses = 0
        for row in reversed(self.log):
            if not row["foul"]:
                break
            misses += 1
        return plan(
            self.balls,
            self.allowed(),
            self.options["level"],
            not self.shots and (self.mode != "practice" or self.options["drill"] == "rack"),
            fouls=misses,
            **({"rng": rng} if rng else {}),
        )

    async def robot(self, rid, serial):
        await asyncio.sleep(0.92)
        if self.phase != "playing" or self.moving or self.rid != rid or serial != self.serial:
            return
        if self.hand:
            point = setup_hand(self.balls, self.allowed())
            if point != white(self.balls):
                self.place(*point)
        angle, power = self.robot_plan()
        self.fire(angle, power, [0, 0])

    def snapshot(self):
        return copy.deepcopy((self.balls, self.scores, self.stats, self.shots, self.last, self.log))

    def fire(self, angle, power, offset):
        self.moving = True
        self.motion = None
        self.deadline = 0
        self.message = self.labels[self.turn] + " 击球中"
        self.spawn(
            self.roll(
                dict(balls=self.balls, angle=angle, power=power, offset=offset), self.rid, self.serial
            )
        )
        self.room.schedule_broadcast()

    async def roll(self, data, rid, serial):
        def current():
            return rid == self.rid and serial == self.serial and self.phase == "playing"

        try:
            shot = await calculate(data)
            if not current():
                return
            self.motion = dict(
                serial=serial,
                seat=self.turn,
                at=now() + 90,
                fps=FPS,
                angle=data["angle"],
                power=data["power"],
                offset=data["offset"],
                frames=list(sparse(shot["frames"])),
                interval=shot["interval"],
                hits=shot["hits"],
                rails=shot["rails"],
                drops=shot["drops"],
            )
            # The same replayable stroke is included in a reconnect snapshot.
            self.room.schedule_broadcast()
            await asyncio.sleep(0.27 + (len(shot["frames"]) - 1) / FPS)
            if not current():
                return
            self.resolve(shot)
        except Exception:
            if not current():
                return
            logger.exception("pool evaluation")
            self.message = "未能完成本杆，请重新击球"
        if rid == self.rid and serial == self.serial:
            self.next_turn()
            self.room.schedule_broadcast()

    def cap(self):
        a, b = self.scores
        self.end(-1 if a == b else int(b > a), "杆数上限 · " + ("平局" if a == b else "按比分结算"))

    def settle_black(self):
        if self.scores[0] == self.scores[1]:
            self.balls = [b for b in self.balls if b[0] != 21]
            respot(self.balls, 21)
            self.message = "平分，加赛黑球"
        else:
            self.end(int(self.scores[1] > self.scores[0]), "黑球结算")

    def snooker(self, s, ok, pocket, problem):
        t = self.turn
        if not problem and any(n not in ok for n in pocket):
            problem = "打入非目标球"
        if not problem and len(pocket) > 1 and ok[0] > 15:
            problem = "一次打入多颗彩球"
        was_red = ok[0] <= 15
        final = ok == [21] and self.target != "color"
        for n in pocket:
            if n > 15 and (was_red or self.target == "color" or problem):
                respot(self.balls, n)
        value = sum(points(n) for n in pocket)
        keep = bool(pocket and not problem)
        if problem:
            penalty = max(
                4, min(map(points, ok)), points(s["first"]), max(map(points, pocket), default=0)
            )
            self.scores[1 - t] += penalty
            self.message = f"{problem}，对方加 {penalty} 分"
        elif keep:
            self.scores[t] += value
            self.message = f"得 {value} 分，继续击球"
        self.target = "color" if keep and was_red else "red"
        if len(self.balls) == 1 or (final and problem):
            self.settle_black()
            keep = False
        return problem, keep, value

    def eight(self, t, ok, pocket, problem):
        other = 1 - t
        if 8 in pocket:
            success = not problem and ok == [8]
            self.end(t if success else other, "黑八入袋" if success else "提前打入黑八或犯规")
            return False
        keep = bool(pocket and not problem)
        if keep and not self.group[t]:
            self.group[t] = family(pocket[0])
            self.group[other] = 3 - self.group[t]
        for i in range(2):
            if self.group[i]:
                self.scores[i] = 7 - sum(family(n) == self.group[i] for n, _, _ in self.balls)
        if keep and not any(n in ok for n in pocket):
            keep = False
            self.message = "打入对方球，换手"
        return keep

    def resolve(self, s):
        if self.phase != "playing":
            return
        t = self.turn
        other = 1 - t
        before = self.scores[:]
        if self.mode == "practice":
            self.backup = self.snapshot()
        self.shots += 1
        dropped = [x[0] for x in s["drops"]]
        self.last = dropped
        ok = self.allowed()
        problem = ""
        if 0 in dropped:
            problem = "白球落袋"
        elif s["first"] <= 0:
            problem = "未碰到球"
        elif s["first"] not in ok:
            problem = "首碰错误"
        elif self.mode != "snooker" and not dropped and not s["rail"]:
            problem = "碰球后未碰库"
        self.balls = [list(v) for v in s["frames"][-1]]
        if 0 in dropped:
            respot(self.balls, 0, (132, 150) if self.mode == "snooker" else (207, 210))
        pocket = [n for n in dropped if n]
        value = len(pocket)
        keep = bool(pocket and not problem)
        self.message = problem + "，换手" if problem else "进球，继续击球" if keep else "未进球，换手"
        if self.mode == "practice":
            self.scores[0] += value
            keep = True
            problem = "白球落袋" if 0 in dropped else ""
            self.message = (
                "白球已复位" if problem else f"本杆进 {value} 球" if value else "可以重新摆放白球"
            )
            if len(self.balls) == 1:
                self.end(0, "球桌已清空")
        elif self.mode == "nine":
            if not problem:
                self.scores[t] += value
            if 9 in pocket:
                if problem:
                    respot(self.balls, 9, (608, 210))
                else:
                    self.end(t, "合法打进 9 号")
        elif self.mode == "eight":
            keep = self.eight(t, ok, pocket, problem)
            value = sum(n in ok and (n == 8 or family(n) == self.group[t]) for n in pocket)
        elif self.mode == "snooker":
            problem, keep, value = self.snooker(s, ok, pocket, problem)
        else:
            self.scores[other if problem else t] += value
            if max(self.scores) >= 2:
                self.end(int(self.scores[1] > self.scores[0]), "抢先拿下两球")
        stats = self.stats[t]
        stats["shots"] += 1
        stats["stalls"] = 0
        stats["fouls"] += int(bool(problem))
        stats["pots"] += len(pocket)
        stats["break_run"] = (
            stats["break_run"] + value
            if pocket
            and not problem
            and (keep or self.winner and self.winner.get("id") == self.seats[t])
            else 0
        )
        stats["best"] = max(stats["best"], stats["break_run"])
        self.log_event(
            t, bool(problem), [self.scores[k] - before[k] for k in range(2)], s["first"], pocket
        )
        self.hand = False
        if self.phase != "playing":
            return
        if not keep:
            self.turn = other
        if problem and self.mode not in ("snooker", "practice") and self.options["fouls"] == "place":
            self.hand = True
        if self.shots >= TURN_CAP and self.mode != "practice":
            self.cap()

    def handle_action(self, pid, action, d):
        i = self.check(pid)
        serial = d.get("serial", self.serial)
        if d.get("rid", self.rid) != self.rid or type(serial) is not int or serial != self.serial:
            return
        if self.moving:
            raise GameError("请等球停稳")
        if self.expire():
            return
        if action == "resign":
            self.end(
                1 - i if len(self.seats) > 1 else -1, "主动认输" if len(self.seats) > 1 else "结束练习"
            )
            return
        if self.turn != i:
            raise GameError("请等待对手击球")
        if action == "pool_place":
            if not self.hand and self.mode != "practice":
                raise GameError("当前不能摆放白球")
            self.place(num(d, "x", 10, 830), num(d, "y", 10, 410))
            return
        if action == "pool_undo" and self.mode == "practice" and self.backup:
            self.balls, self.scores, self.stats, self.shots, self.last, self.log = self.backup
            self.backup = None
            self.message = "回到上一杆"
            self.next_turn()
            return
        if action == "strike":
            offset = [num(d, k, -0.45, 0.45) for k in ("sx", "sy")]
            if math.hypot(*offset) > 0.450001:
                raise GameError("击球点超出白球范围")
            self.fire(num(d, "angle", -7, 7), num(d, "power", 0.01, 1), offset)
            return
        raise GameError("未知操作")

    def view(self, pid):
        v = super().view(pid)
        if self.rid:
            v.update(
                turn=self.turn,
                allowed=self.allowed(),
                shots=self.shots,
                group=self.group,
                scores=self.scores,
                balls=self.balls,
                moving=self.moving,
                last=self.last,
                serial=self.serial,
                aim=self.aim,
                hand=self.hand,
                undo=bool(self.backup),
                motion=self.motion,
                deadline=self.deadline,
                stats=self.stats,
                log=self.log,
            )
        return v
