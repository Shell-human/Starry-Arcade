"""One deterministic Battle Drones worker per room. No shared fog of war."""

import asyncio
import json
import random
import secrets
import time

from .arena_base import NODE, VENDOR, GameError, Match, logger, num


class DronesGame(Match):
    game_id = "drones"
    name = "无人机前线"
    max_players = 4
    choices = {
        "mode": ("relay", "classic"),
        "terrain": (
            "random",
            "riverlands",
            "dune-sea",
            "ashlands",
            "frostbite",
            "proving-grounds",
            "wild",
            "compass-rose",
        ),
        "opener": ("blitz", "airwing", "industry"),
        "level": ("easy", "normal", "hard"),
        "tempo": ("rapid", "standard"),
        "sight": ("open", "fog"),
        "limit": (300, 120, 600),
    }
    live = 0

    def start(self):
        if DronesGame.live >= 12:
            raise GameError("战场繁忙，请稍后再试")
        self.begin()
        self.no_contest = False
        self.opponent()
        mode = self.options["terrain"]
        if mode == "random":
            mode = random.choice(self.choices["terrain"][1:-2])
        if len(self.seats) > 2:
            mode = "compass-rose"
        if mode == "compass-rose":
            while len(self.seats) < 4:
                self.labels.append("电脑" + str(len(self.seats) + 1))
                self.seats.append("bot" + str(len(self.seats)))
                self.bots.append(True)
        self.solo = self.bots.count(False) == 1
        self.info = {
            **self.options,
            "mapId": mode,
            "seed": secrets.randbelow(2147483646) + 1,
            "limit": int(self.options["limit"]) * 10,
            "bots": self.bots,
            "goal": 75,
            "solo": self.solo,
        }
        self.cmd = []
        self.paused = False
        self.field = None
        self.views = [None for _ in self.seats]
        self.spawn(self.run(self.rid))

    def on_disconnect(self, pid):
        if self.phase == "playing" and self.solo and pid in self.seats:
            self.paused = True

    async def run(self, rid):
        proc = None
        DronesGame.live += 1
        try:
            proc = await asyncio.create_subprocess_exec(
                NODE,
                "--max-old-space-size=96",
                str(VENDOR / "drones.cjs"),
                stdin=-1,
                stdout=-1,
                limit=2**20,
            )
            empty_since = None
            due = time.monotonic()
            while self.phase == "playing" and rid == self.rid:
                if self.field and not any(p.connected for p in self.room.human_players()):
                    empty_since = empty_since or time.monotonic()
                    if time.monotonic() - empty_since >= 90:
                        self.end(None, "无人在线，本局已休战")
                        return
                    await asyncio.sleep(0.5)
                    due = time.monotonic() + 0.1
                    continue
                empty_since = None
                if self.field and self.paused:
                    await asyncio.sleep(0.1)
                    due = time.monotonic() + 0.1
                    continue
                if self.field:
                    await asyncio.sleep(max(0.0, due - time.monotonic()))
                    if self.paused or rid != self.rid:
                        continue
                    send, self.cmd = self.cmd, []
                else:
                    send = self.info
                proc.stdin.write(json.dumps(send).encode() + b"\n")
                async with asyncio.timeout(6):
                    await proc.stdin.drain()
                    frame = json.loads(await proc.stdout.readline())
                if rid != self.rid or self.phase != "playing":
                    return
                self.views = frame["views"]
                if "init" in frame:
                    self.field = frame["init"]
                    due = time.monotonic()
                    self.room.schedule_broadcast()
                else:
                    for pid, view in zip(self.seats, self.views):
                        if view is not None:
                            self.room.push_frame(
                                {"type": "battle", "rid": rid, "frame": view}, only=pid
                            )
                if frame["winner"] is not None:
                    if frame["reason"] == "idle":
                        self.no_contest = True
                        self.end(None, "未下达有效指令 · 本局不计分")
                        break
                    reason = {
                        "time": "到时按存活、占点分、基地血量和击毁数依次决胜",
                        "hq": "总部被摧毁",
                        "relay": "前线得分达到目标",
                        "resign": "对手已撤离战场",
                    }[frame["reason"]]
                    self.end(frame["winner"], "势均力敌，本局平局" if frame["winner"] == -1 else reason)
                    break
                # Simulation time is 10 Hz. Never make the clock run faster on a fast CPU.
                # Bound catch-up after a stall so a single room cannot monopolise the event loop.
                due = max(time.monotonic() - 0.2, due + 0.1)
        except Exception:
            logger.exception("battle")
            if rid == self.rid:
                self.end(None, "战场加载失败，请重新开局")
        finally:
            DronesGame.live -= 1
            if proc and proc.returncode is None:
                try:
                    proc.kill()
                except ProcessLookupError:
                    pass
                await proc.wait()

    def handle_action(self, pid, action, d):
        i = self.check(pid)
        if d.get("rid", self.rid) != self.rid or self.bots[i]:
            raise GameError("战局已更新")
        if action == "pause" and self.solo and type(d.get("paused")) is bool:
            self.paused = d["paused"]
            return
        if not self.field or self.paused or not self.views[i]["side"][i][0]:
            raise GameError("当前不能下达指令")
        if sum(c[0] == i for c in self.cmd) >= 10:
            raise GameError("指令过多，请稍后重试")

        def point():
            return [num(d, "x", 0, self.field["w"] - 0.001), num(d, "y", 0, self.field["h"] - 0.001)]

        key = d.get("key")
        if action == "giveup":
            self.cmd.append([i, action])
        elif (
            action in ("order", "cancel")
            and isinstance(key, str)
            and (key in self.field["units"] or key in self.field["bases"])
        ):
            a = [i, action, key]
            if action == "order" and key in self.field["bases"] and ("x" in d or "y" in d):
                a.extend(point())
            self.cmd.append(a)
        elif action == "support" and any(p[0] == key for p in self.field["powers"]):
            self.cmd.append([i, action, key, *point()])
        elif action == "rally":
            self.cmd.append([i, action, 0, *point()])
        elif action in ("cmd", "stop"):
            group = d.get("group", "all")
            if group not in ("air", "land", "all", "pick"):
                raise GameError("请重新选择编队")
            ids = d.get("ids", []) if group == "pick" else []
            if (
                type(ids) is not list
                or len(ids) > 256
                or any(type(n) is not int or not 0 < n <= 10**7 for n in ids)
            ):
                raise GameError("无效编队")
            target = int(num(d, "target", 0, 10**7)) if "target" in d else 0
            self.cmd.append([i, action, target, *(point() if action == "cmd" else [0, 0]), group, ids])
        else:
            raise GameError("无效指令")

    def view(self, pid):
        v = super().view(pid)
        if self.rid:
            seat = self.seats.index(pid) if pid in self.seats else -1
            v.update(
                battle=self.views[seat] if seat >= 0 else None,
                field=self.field,
                info=self.info,
                paused=self.paused,
            )
        return v
