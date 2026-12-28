"""Room coordinator for the shared, server-judged falling block game."""

from __future__ import annotations

import asyncio
import logging
import random
import secrets
import time
from datetime import datetime, timedelta, timezone

from games.base import BaseGame, GameError
from games.participation import NO_CONTEST, begin_play, podium, report
from games.block_rules import KEYS, Stack, plan

LOGGER = logging.getLogger("party-hub")
LIMIT = 300


class TetrisGame(BaseGame):
    game_id = "tetris"
    name = "俄罗斯方块大逃杀"
    supports_ai = True
    min_players = 1
    max_players = 8
    choices = {
        "mode": ("classic", "sprint", "dig"),
        "lines": (10, 20, 40),
        "layers": (6, 10, 14),
        "queue": ("shuffle", "today"),
        "level": ("club", "easy", "pro"),
    }

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.options = {
            k: self.options.get(k) if self.valid(k, self.options.get(k)) else values[0]
            for k, values in self.choices.items()
        }
        self.seed = 0
        self.round = ""
        self.stacks = {}
        self.final_players = None
        self.kos = {}
        self.positions = []
        self.targets = {}
        self.elapsed = 0.0
        self.paused = False
        self.last_msg = ""
        self.frame_count = 0
        self.goal = 0
        self.ai = {}

    @classmethod
    def valid(cls, k, v):
        values = cls.choices.get(k)
        return values and type(v) is type(values[0]) and v in values

    def set_options(self, pid, opts):
        if self.phase != "lobby" or not all(self.valid(k, v) for k, v in opts.items()):
            raise GameError("请选择有效的挑战设置")
        super().set_options(pid, opts)

    @staticmethod
    def today():
        return int(datetime.now(timezone(timedelta(hours=8))).strftime("%Y%m%d"))

    def start(self):
        self.cleanup()
        if not self.room.players:
            raise GameError("请先入座")
        self.round = secrets.token_hex(6)
        self.seed = self.today() if self.options["queue"] == "today" else random.randrange(1, 2**31)
        mode = self.options["mode"]
        self.goal = (
            self.options["lines"]
            if mode == "sprint"
            else self.options["layers"]
            if mode == "dig"
            else 0
        )
        self.rng = random.Random(self.seed + 731)
        self.final_players = None
        holes = []
        if mode == "dig":
            for n in range(self.goal):
                if n % 2 == 0:
                    hole = self.rng.choice([i for i in range(10) if not holes or i != holes[-1]])
                holes.append(hole)
        self.stacks = {p.id: Stack(self.seed, holes) for p in self.room.players}
        self.kos = {p.id: 0 for p in self.room.players}
        self.positions = []
        self.targets = {}
        self.ai = {
            p.id: dict(keys=[], in_time=0.46 + 0.08 * i, serial=0)
            for i, p in enumerate(self.room.players)
            if p.is_ai
        }
        self.ai_rng = {pid: random.Random(self.seed + 131 * i + 819) for i, pid in enumerate(self.ai)}
        self.elapsed = self.since_broadcast = 0.0
        self.paused = False
        self.winner = None
        begin_play(self)
        self.frame_count = 0
        self.phase = "playing"
        self.dirty = True
        self.last_msg = {
            "classic": "单人挑战消行纪录，多人可以用连消反击。",
            "sprint": f"先消除 {self.goal} 行获胜。",
            "dig": f"清掉底部 {self.goal} 层石块。",
        }[mode]
        self.spawn(self._loop())

    @property
    def versus(self):
        return self.options["mode"] == "classic" and len(self.stacks) > 1

    def _attack(self, pid, amount):
        if not self.versus or amount <= 0:
            return
        targets = [k for k, s in self.stacks.items() if k != pid and not s.dead]
        if not targets:
            return
        focus = self.targets.get(pid)
        victim = focus if focus in targets else self.rng.choice(targets)
        other = self.stacks[victim]
        count = other.received
        other.receive(amount, self.rng.randrange(10), pid)
        self.stacks[pid].sent += other.received - count

    def _step_player(self, pid, dt=0, key=None):
        s = self.stacks[pid]
        if self.phase != "playing" or self.paused or s.dead:
            return
        rev = s.rev
        attack = s.key(key) if key else s.tick(dt)
        if rev == s.rev:
            return
        # Gravity and an uninterrupted soft drop do not decide where to play.
        if key and key != "D":
            self.entered.add(pid)
        self.dirty = True
        if s.dead:
            self._lost(pid)
            return
        if attack:
            self._attack(pid, attack)
        mode = self.options["mode"]
        if (mode == "dig" and s.to_dig == 0) or (mode == "sprint" and s.lines >= self.goal):
            self._finish([pid], "goal")

    def _lost(self, pid):
        if pid in self.positions:
            return
        s = self.stacks[pid]
        self.positions.append(pid)
        s.dead = True
        s.rev += 1
        if s.last_hit:
            attacker, at = s.last_hit
            if s.pieces - at <= 3 and attacker in self.kos:
                self.kos[attacker] += 1
        name = self.room.get_player(pid).name
        self.room.add_log(name + " 本局已结束")
        for k, v in list(self.targets.items()):
            if v == pid or k == pid:
                self.targets.pop(k)
        remaining = [k for k, t in self.stacks.items() if not t.dead]
        if not remaining:
            self._finish([], "out")
        elif len(remaining) == 1 and self.versus:
            self._finish(remaining, "last")
        else:
            self.room.schedule_broadcast()

    def _finish(self, leaders, reason):
        if self.phase != "playing":
            return
        self.phase = "ended"
        self.paused = False
        leaders = podium(self, leaders)
        pid = leaders[0] if len(leaders) == 1 else None
        solo = len(self.stacks) == 1
        if self.no_contest and reason != "error":
            label = NO_CONTEST
        elif reason == "out":
            if solo:
                s = next(iter(self.stacks.values()))
                label = (
                    "本局结束" if self.versus or not self.goal else "挑战未完成"
                ) + f" · {s.lines} 行 · {s.score} 分"
            else:
                label = "无人完成挑战"
        elif reason == "error":
            label = "本局意外中止，请重新开始"
        elif pid:
            player = self.room.get_player(pid)
            if not solo:
                player.score += 10
            if reason == "goal":
                label = (
                    "挑战完成" if solo else player.name + " 率先完成"
                ) + f" · {self.elapsed:.1f} 秒"
            elif reason == "last":
                label = player.name + " 坚持到了最后"
            else:
                label = "时间到 · " + player.name + " 领先"
        else:
            label = f"时间到 · {len(leaders)} 人并列"
        self.winner = {"id": pid, "ids": leaders, "name": label, "reason": reason, **report(self)}
        # This report belongs to the participants in the finished round.
        # Later arrivals have no stack, and vacated seats still affect ranks.
        self.final_players = [self._player(p, False) for p in self.room.players]
        self.last_msg = label
        self.room.add_log(label)
        self.room.schedule_broadcast()

    def _ai_key(self, pid, state, dt):
        s = self.stacks[pid]
        state["in_time"] -= dt
        if state["in_time"] > 0 or s.dead:
            return
        level = self.options["level"]
        if not state["keys"] or state["serial"] != s.pieces:
            state.update(keys=plan(s, level, self.ai_rng[pid]), serial=s.pieces)
        key = state["keys"].pop(0)
        interval = {"pro": 0.085, "club": 0.124, "easy": 0.17}[level]
        delay = {"pro": 0.31, "club": 0.56, "easy": 0.82}[level] if key == "P" else 0.0
        state["in_time"] = interval + delay
        self._step_player(pid, key=key)

    def _advance(self, dt):
        if self.phase != "playing" or self.paused:
            return
        self.elapsed += dt
        for pid, s in self.stacks.items():
            if self.phase != "playing":
                break
            if pid in self.ai:
                self._ai_key(pid, self.ai[pid], dt)
            self._step_player(pid, dt)
        if self.elapsed >= LIMIT and len(self.stacks) > 1:

            def metric(s):
                return (int(not s.dead), -s.to_dig, s.lines, s.score)

            top = max(map(metric, self.stacks.values()))
            self._finish([k for k, s in self.stacks.items() if metric(s) == top], "time")

    async def _loop(self):
        prev = time.monotonic()
        try:
            while self.phase == "playing":
                now = time.monotonic()
                dt = min(0.2, now - prev)
                prev = now
                self._advance(dt)
                self.since_broadcast += dt
                if self.phase == "playing" and (self.dirty or self.since_broadcast >= (5 if self.paused else 0.55)):
                    self.frame_count += 1
                    self.room.push_frame({"type": "tetris_frame", "state": self._scene(True)})
                    self.dirty = False
                    self.since_broadcast = 0.0
                await asyncio.sleep(max(0.005, 1 / 30 - time.monotonic() + now))
        except Exception:
            LOGGER.exception("Block game stopped")
            self._finish([], "error")

    def on_disconnect(self, pid):
        if self.phase == "playing" and len(self.stacks) == 1:
            self.paused = True
            self.dirty = True

    def handle_action(self, pid, action, data):
        if self.phase != "playing" or data.get("round") != self.round:
            return
        stack = self.stacks.get(pid)
        if not stack or stack.dead:
            return
        if action == "block_pause" and len(self.stacks) == 1 and type(data.get("pause")) is bool:
            self.paused = data["pause"]
        elif action == "block_target" and self.versus:
            target = data.get("target")
            if target is None:
                self.targets.pop(pid, None)
            elif (
                target != pid
                and isinstance(target, str)
                and target in self.stacks
                and not self.stacks[target].dead
            ):
                self.targets[pid] = target
            else:
                raise GameError("请选择还在场上的对手")
        else:
            raise GameError("现在无法使用该操作")
        self.dirty = True

    def handle_raw(self, pid, msg):
        if msg.get("type") != "block_keys":
            return False
        if self.phase != "playing" or msg.get("round") != self.round or pid not in self.stacks:
            return True
        s = self.stacks[pid]
        seq = msg.get("seq")
        ops = msg.get("ops")
        if (
            type(seq) is not int
            or seq != s.seq + 1
            or not isinstance(ops, list)
            or not 1 <= len(ops) <= 48
            or any(k not in KEYS for k in ops)
        ):
            return True
        for key in ops:
            s.seq += 1
            self._step_player(pid, key=key)
        self.dirty = True
        return True

    def _player(self, p, compact):
        s = self.stacks.get(p.id)
        grid = [v for row in s.grid for v in row] if s else [0] * 200
        return dict(
            id=p.id,
            name=p.name,
            color=p.color,
            is_ai=p.is_ai,
            alive=not s or not s.dead,
            lines=s.lines if s else 0,
            score=s.score if s else 0,
            kos=self.kos.get(p.id, 0),
            grid="".join(map(str, grid)) if compact else grid,
            stats=s.checkpoint() if s else None,
            target=self.targets.get(p.id),
        )

    def _scene(self, compact=False):
        return {
            "seed": self.seed,
            "round": self.round,
            "goal": self.goal,
            "elapsed": round(self.elapsed, 2),
            "paused": self.paused,
            "frame": self.frame_count,
            "limit": LIMIT if len(self.stacks) > 1 else 0,
            "players": self.final_players
            if self.phase == "ended"
            else [self._player(p, compact) for p in self.room.players],
        }

    def view(self, pid):
        scene = self._scene()
        seat = next((a for a in scene["players"] if a["id"] == pid), None)
        return {
            **scene,
            "phase": self.phase,
            "options": self.options,
            "winner": self.winner,
            "progress": seat["stats"] if seat else None,
            "last_msg": self.last_msg,
        }
