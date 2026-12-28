"""Shared arcade sports. Physics, scores and victories run on the local referee.

The WebSocket carries one packed command per 1/30s (two simulation ticks).
There is one lazily started, bounded worker for all active sports rooms. No
client can submit a score, a simulation snapshot or another player's seat.
"""

from __future__ import annotations

import asyncio
import json
import logging
import platform
import secrets
import shutil
import sys
import time
from array import array
from collections import deque
from pathlib import Path

from games.base import BaseGame, GameError

ROOT = Path(__file__).resolve().parents[1]
MAX_ROOMS = 24
LOG = logging.getLogger(__name__)
DIFFICULTY = ("easy", "normal", "hard")
THROTTLE = 1 / 30


class _Referee:
    def __init__(self):
        self.matches = {}
        self.task = None

    def register(self, game):
        if len(self.matches) >= MAX_ROOMS:
            raise GameError("运动场已满，请稍后再开局")
        self.matches[game.token] = game
        if not self.task or self.task.done():
            self.task = asyncio.create_task(self._run())

    async def _run(self):
        if not self.matches:
            self.task = None
            return
        proc = None
        try:
            binary = ROOT / "vendors/node/bin/node"
            proc = await asyncio.create_subprocess_exec(
                str(binary)
                if (
                    sys.platform == "linux"
                    and binary.is_file()
                    and platform.machine() in ("aarch64", "arm64")
                )
                else (shutil.which("node") or "node"),
                "--max-old-space-size=128",
                str(ROOT / "vendors/sports/referee.mjs"),
                cwd=str(ROOT),
                env={},
                stdin=asyncio.subprocess.PIPE,
                stdout=asyncio.subprocess.PIPE,
                limit=2 * 1024 * 1024,
            )
            deadline = time.monotonic()
            while self.matches:
                now = time.monotonic()
                batch = [g.command(now) for g in list(self.matches.values())]
                if not batch:
                    break
                # Only one outstanding request. Slow clients cannot hold the
                # referee open or grow a write queue.
                proc.stdin.write((json.dumps(batch, separators=(",", ":")) + "\n").encode())
                async with asyncio.timeout(3):
                    await proc.stdin.drain()
                    line = await proc.stdout.readline()
                commands = {row[0]: row[1] for row in batch}
                for key, n, *data in json.loads(line):
                    g = self.matches.get(key)
                    if g is None:
                        continue
                    if n < 0 or (data and n != g.frame + 1):
                        g.end("裁判连接中断，请再开一局")
                    elif data:
                        g.accept(n, commands[key], *data)
                deadline = max(deadline + THROTTLE, time.monotonic() - THROTTLE)
                await asyncio.sleep(max(0, deadline - time.monotonic()))
        except Exception:
            LOG.exception("Sports referee stopped")
            for game in list(self.matches.values()):
                game.end("裁判暂时离线，请再开一局")
        finally:
            self.task = None
            if proc:
                proc.stdin.close()
                try:
                    async with asyncio.timeout(1):
                        await proc.wait()
                except asyncio.TimeoutError:
                    if proc.returncode is None:
                        proc.kill()
                    await proc.wait()


_REFEREE = _Referee()


class _Sport(BaseGame):
    min_players = 1
    max_players = 2
    choices = {}

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.options = self._options(self.options)
        self.token = None
        self.seats = []
        self.frame = 0
        self.paused = False
        self.result = None
        self.params = {}

    def _options(self, opts):
        return {
            key: next(
                (v for v in allowed if type(opts.get(key)) is type(v) and opts[key] == v), allowed[0]
            )
            for key, allowed in self.choices.items()
        }

    def set_options(self, pid, opts):
        if self.is_playing():
            raise GameError("请回到准备区再修改规则")
        super().set_options(pid, opts)
        self.options = self._options(self.options)

    def cleanup(self):
        _REFEREE.matches.pop(self.token, None)
        super().cleanup()

    def start(self):
        if self.is_playing() or not 1 <= len(self.room.players) <= self.max_players:
            raise GameError("当前人数不符合开局条件")
        self.cleanup()
        self.token = secrets.token_hex(8)
        self.seats = [{"id": p.id, "name": p.name} for p in self.room.players]
        self.frame = 0
        self.paused = False
        self.result = self.winner = self.checkpoint = None
        self.params = {**self.options, "seed": secrets.randbits(30), "humans": [True] * len(self.seats)}
        if self.game_id == "webracing":
            self.params["cars"] = 4
            self.params["manual"] = 2
        self.born = time.monotonic()
        self.empty_since = None
        self.ready = set()
        self.queues = [deque(maxlen=5) for _ in self.seats]
        self.input_at = [0.0 for _ in self.seats]
        self.current = [0 for _ in self.seats]
        self.sync_at = {}
        self.history = []
        # Retain this match alone, at most 21,600 packed inputs. Send it
        # only to a seated player who requests a replay after reconnecting.
        self.tape = array("I")
        self.replay_at = {}
        self.recent = deque(maxlen=10)
        _REFEREE.register(self)
        self.phase = "playing"

    def command(self, now):
        live = 0
        mask = 0
        race = self.game_id == "webracing"
        for i, seat in enumerate(self.seats):
            p = self.room.get_player(seat["id"])
            if p and p.connected:
                live += 1
            fresh = p and p.connected and now - self.input_at[i] <= (0.65 if race else 1.1)
            if not fresh:
                self.queues[i].clear()
                self.current[i] = 0
            if self.queues[i]:
                self.current[i] = self.queues[i].popleft()
            mask |= (self.current[i] & 63) << (6 * i)
            if self.current[i] & 64:
                mask |= 1 << (28 + i)
            # Seat identity is fixed by params.humans. For the court and
            # pitch this flag says the controls are still connected. Without
            # it cancel a charged action rather than firing it on disconnect.
            if race or fresh:
                mask |= 1 << (24 + i)
        if live:
            self.empty_since = None
        elif self.empty_since is None:
            self.empty_since = now
        elif now - self.empty_since > 90:
            self.end("所有玩家已离线，本局结束")
        loading = (
            self.frame == 0
            and now - self.born < 7
            and any(p.connected and p.id not in self.ready for p in self.room.human_players())
        )
        if self.paused or not live or loading:
            mask = -1
        row = [self.token, mask]
        if self.frame == 0:
            row.extend([self.game_id, self.params])
        return row

    def accept(self, n, command, checksum, state, result):
        self.frame = n
        self.tape.append(command)
        self.history.append(command)
        self.recent.append(command)
        if state:
            self.checkpoint = state
            self.history.clear()
        if result:
            self.result = {**result, "n": n, "cmd": list(self.recent)}
            winner = -1 if result.get("noContest") else result["winner"]
            p = self.seats[winner] if 0 <= winner < len(self.seats) else None
            if p:
                player = self.room.get_player(p["id"])
                if player:
                    player.score += 10
            label = (p["name"] if p else "电脑") + " 获胜" if winner >= 0 else "双方战平"
            if result.get("duet"):
                if result["cleared"] and not result.get("noContest"):
                    for seat in self.seats:
                        player = self.room.get_player(seat["id"])
                        if player:
                            player.score += 10
                label = (
                    "协作达标" if result["cleared"] else "挑战结束"
                ) + f" · 最长 {result['bestRun']} 拍"
            if self.game_id == "webracing" and result.get("noContest"):
                label = "无人参赛 · 试试自己转向"
            elif result.get("noContest"):
                label = "未实际参赛 · 本局不计分"
            if result["timeout"]:
                if self.game_id == "webracing" and winner < 0:
                    label = "无人完赛"
                label += " · 达到时间上限"
            self.end(label, p["id"] if p else None)
            if result.get("duet") and result["cleared"] and not result.get("noContest"):
                self.winner["ids"] = [seat["id"] for seat in self.seats]
            return
        self.room.push_frame(
            {
                "type": "sport_frame",
                "round": self.token,
                "n": n,
                "cmd": list(self.recent),
                "hash": checksum,
            }
        )

    def end(self, label, winner=None):
        self.phase = "ended"
        self.paused = False
        self.winner = {"name": label, "id": winner}
        self.cleanup()
        self.room.add_log(label)
        self.room.schedule_broadcast()

    def on_player_leave(self, pid):
        if self.is_playing() and any(s["id"] == pid for s in self.seats):
            if not self.room.players:
                self.end("玩家已离开")
            else:
                self.on_disconnect(pid)
                self.room.add_log(
                    "车手已离开，赛车将滑行至停下"
                    if self.game_id == "webracing"
                    else "玩家已离开，电脑不会接管"
                )

    def handle_action(self, pid, action, data):
        if not self.is_playing() or data.get("round") != self.token:
            return
        if action != "sport_pause" or len(self.seats) != 1 or self.seats[0]["id"] != pid:
            raise GameError("仅单人局可暂停")
        if type(data.get("paused")) is not bool:
            raise GameError("暂停状态无效")
        self.paused = data["paused"]
        self.current[0] = 0
        self.queues[0].clear()

    def on_disconnect(self, pid):
        if self.is_playing():
            for i, seat in enumerate(self.seats):
                if seat["id"] == pid:
                    self.queues[i].clear()
                    self.current[i] = 0
                    self.input_at[i] = 0.0
                    self.ready.discard(pid)
                    if len(self.seats) == 1:
                        self.paused = True

    def handle_raw(self, pid, msg):
        kind = msg.get("type")
        if kind not in ("sport_input", "sport_sync", "sport_replay"):
            return False
        if not self.token or msg.get("round") != self.token:
            return True
        i = next((i for i, p in enumerate(self.seats) if p["id"] == pid), -1)
        if i < 0:
            return True
        now = time.monotonic()
        if kind == "sport_replay":
            if self.phase == "ended" and self.result and now - self.replay_at.get(pid, -10) > 2:
                self.replay_at[pid] = now
                # Run boundaries keep a long key press down to two integers.
                runs = []
                for n, mask in enumerate(self.tape, 1):
                    if runs and runs[-1] == mask:
                        runs[-2] = n
                    else:
                        runs.extend((n, mask))
                self.spawn(
                    self.room.send_event(
                        pid,
                        {
                            "type": "sport_replay",
                            "round": self.token,
                            "runs": runs,
                        },
                    )
                )
            return True
        if not self.is_playing():
            return True
        if kind == "sport_sync":
            if now - self.sync_at.get(pid, 0) >= 0.65:
                self.sync_at[pid] = now
                asyncio.create_task(
                    self.room.send_event(
                        pid,
                        {
                            "type": "sport_sync",
                            "round": self.token,
                            "state": self.checkpoint,
                            "n": self.frame,
                            "cmd": self.history.copy(),
                        },
                    )
                )
            return True
        val = msg.get("mask")
        if type(val) is int and 0 <= val < (64 if self.game_id == "websoccer" else 128):
            if self.game_id == "webracing" and val != 3:
                # Old clients sent a guidance level in bits 0–1. Never turn
                # those into a pedal or a driving instruction. Bit 6 means
                # half-lock only when the driver selected exactly one side.
                val &= 124
                if (val & 12) in (0, 12):
                    val &= 48
            self.ready.add(pid)
            self.input_at[i] = now
            queue = self.queues[i]
            if not self.paused and (queue[-1] if queue else self.current[i]) != val:
                if self.game_id == "webracing" and queue:
                    # A two-thumb gesture can produce several intermediate
                    # masks within one 30 Hz frame. Steer from the latest
                    # position, not a backlog of positions the thumb passed.
                    first, last = queue[0], queue[-1]
                    queue.clear()
                    if first == 3 and val != 3:
                        queue.append(first)
                    elif val == self.current[i] and (last & ~val & 60):
                        queue.append(last)  # keep one frame of a short tap
                queue.append(val)
        return True

    def view(self, pid):
        return {
            **super().view(pid),
            "round": self.token,
            "seats": self.seats,
            "frame": self.frame,
            "params": self.params,
            "paused": self.paused,
            "result": self.result,
        }


class WebRacingGame(_Sport):
    game_id = "webracing"
    name = "桌面飞车"
    max_players = 4
    choices = {
        "track": ("breakfast", "garden", "desk", "pool", "neon", "studio"),
        "laps": (1, 3, 5),
        "difficulty": DIFFICULTY,
        "mode": ("classic", "survival", "collect"),
        "direction": ("forward", "reverse"),
    }


class WebTennisGame(_Sport):
    game_id = "webtennis"
    name = "街机网球"
    choices = {
        "gamesToWin": (1, 2, 3),
        "difficulty": DIFFICULTY,
        "mode": ("match", "rally"),
        "court": ("hard", "clay", "grass"),
        "goal": (8, 16, 24),
    }


class WebSoccerGame(_Sport):
    game_id = "websoccer"
    name = "像素足球"
    formations = ("433", "442", "352", "532", "442diamond")
    choices = {
        "halfSeconds": (30, 60, 120),
        "offside": (True, False),
        "difficulty": DIFFICULTY,
        "blue": formations,
        "red": formations,
        "mode": ("classic", "golden", "penalties"),
        "stadium": ("day", "night", "dusk"),
        "limit": (60, 45, 90),
        "tie": ("draw", "shoot"),
    }
