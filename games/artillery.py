"""Turn-based artillery. A single snapshot carries a salvo and its result."""

from __future__ import annotations

import asyncio
import math
import random
import secrets
import time

from games.base import BaseGame, GameError
from games.participation import NO_CONTEST, begin_play, podium, report
from games.salvo import AMMO_INFO, GRAVITY, SHEAR, H, W, choose_shot, terrain, trace

TEAM_NAMES = {"red": "珊瑚队", "blue": "海蓝队"}
TURN_LIMIT = 16
TIDE_DAMAGE = 16


class ArtilleryGame(BaseGame):
    game_id = "artillery"
    name = "弹弹堂炮战"
    supports_ai = True
    min_players = 2
    max_players = 6
    choices = {
        "mode": ("classic", "lunar", "aurora", "tide"),
        "match": ("solo", "team"),
        "guide": ("full", "short"),
        "seconds": (45, 25, 0),
        "level": ("club", "easy", "pro"),
    }

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.options = {
            k: self.options[k] if self.valid(k, self.options.get(k)) else vals[0]
            for k, vals in self.choices.items()
        }
        self.gravity = GRAVITY
        self.lunar = False
        self.terrain = []
        self.initial = []
        self.order = []
        self.turn_idx = 0
        self.units = {}
        self.wind = self.upper = 0.0
        self.last_shots = []
        self.last_msg = ""
        self.fuel = 70
        self.shot_seq = self.turn = 0
        self.cycle = 1
        self.tide = None
        self.visited = set()
        self.last_flight = None
        self.round = ""
        self.deadline = self.ready = 0
        self.wait_task = None
        self.seats = {}

    @classmethod
    def valid(cls, k, v):
        values = cls.choices.get(k)
        return values and type(v) is type(values[0]) and v in values

    @property
    def team(self):
        return self.options["match"] == "team"

    def set_options(self, pid, opts):
        if self.phase != "lobby" or not all(self.valid(k, v) for k, v in opts.items()):
            raise GameError("请选择有效的对局设置")
        super().set_options(pid, opts)
        if self.team:
            self._balance()

    def _balance(self):
        current = {p.id for p in self.room.players}
        self.seats = {pid: k for pid, k in self.seats.items() if pid in current}
        for p in self.room.players:
            if p.id not in self.seats:
                self.seats[p.id] = min(TEAM_NAMES, key=lambda n: list(self.seats.values()).count(n))

    def on_player_join(self, pid):
        if self.team and self.phase == "lobby":
            self._balance()

    def on_player_leave(self, pid):
        self.seats.pop(pid, None)

    def _alive(self):
        return [k for k in self.order if self.units[k]["alive"]]

    def _cur_pid(self):
        ids = self._alive()
        return ids[self.turn_idx % len(ids)] if ids else None

    def _gen_terrain(self):
        self.terrain = terrain(self.options["mode"])
        self.initial = self.terrain.copy()

    def start(self):
        if len(self.room.players) < self.min_players:
            raise GameError("至少需要 2 名玩家（可加 AI 机器人）")
        ids = [p.id for p in self.room.players]
        if self.team:
            self._balance()
            sides = [[pid for pid in ids if self.seats[pid] == k] for k in TEAM_NAMES]
            if len(ids) < 4 or len(sides[0]) != len(sides[1]):
                raise GameError("组队需要 4 或 6 人，两队人数应相同")
            for side in sides:
                random.shuffle(side)
            ids = sides[0] + sides[1]
            random.shuffle(sides)
            self.order = [pid for pair in zip(*sides) for pid in pair]
        else:
            random.shuffle(ids)
            self.order = ids.copy()
        self.cleanup()
        self.round = secrets.token_hex(6)
        mode = self.options["mode"]
        self.lunar = mode == "lunar"
        self.gravity = 150.0 if self.lunar else GRAVITY
        self.tide = 393 if mode == "tide" else None
        self._gen_terrain()
        self.units = {}
        self.last_shots = []
        self.last_flight = self.winner = None
        begin_play(self)
        self.visited = set()
        self.cycle = 1
        self.turn_idx = self.shot_seq = 0
        self.last_msg = ""
        self.turn = 1
        for i, pid in enumerate(ids):
            pl = self.room.get_player(pid)
            x = round(75 + (W - 150) * i / (len(ids) - 1))
            self.units[pid] = dict(
                id=pid,
                name=pl.name,
                color=pl.color,
                is_ai=pl.is_ai,
                side=self.seats[pid] if self.team else pid,
                x=x,
                y=self.terrain[x],
                hp=100,
                alive=True,
                ammo={k: v["count"] for k, v in AMMO_INFO.items()},
                angle=45 if x < W / 2 else 135,
                # Begin with a mid-field ranging shot. At 36% the low-gravity
                # opening landed on the opposite spawn without any adjustment.
                power=30 if self.lunar else 44,
                damage=0,
                kills=0,
                fired=0,
                direct=0,
                timeouts=0,
                impact=None,
                last_ammo=None,
            )
        self._next_turn_setup(first=True)

    def _finish(self, limit=False):
        if self.phase == "ended":
            return
        alive = self._alive()
        sides = {self.units[pid]["side"] for pid in alive}
        if limit and len(sides) > 1:

            def metric(side):
                all_units = [u for u in self.units.values() if u["side"] == side]
                return (sum(u["hp"] for u in all_units), sum(u["damage"] for u in all_units))

            best = max(metric(t) for t in sides)
            sides = {t for t in sides if metric(t) == best}
        winners = [pid for pid, u in self.units.items() if u["side"] in sides]
        winners = podium(self, winners, team=self.team and len(sides) == 1)
        if self.no_contest:
            label = NO_CONTEST
            sides.clear()
        elif not sides:
            label = "同归于尽"
        elif len(sides) > 1:
            label = "回合结束 · 并列第一"
        else:
            side = next(iter(sides))
            name = TEAM_NAMES[side] if self.team else self.units[side]["name"]
            label = name + (" 领先获胜" if limit else " 获胜")
        for pid in winners:
            player = self.room.get_player(pid)
            if player:
                player.score += 10
        self.phase = "ended"
        self.deadline = 0
        self.winner = dict(
            id=winners[0] if len(winners) == 1 else None,
            ids=winners,
            name=label,
            team=next(iter(sides)) if self.team and len(sides) == 1 else None,
            limit=limit,
            **report(self),
        )
        self.room.add_log(label)

    def _next_turn_setup(self, first=False, delay=0.0):
        if (
            self.wait_task
            and not self.wait_task.done()
            and self.wait_task is not asyncio.current_task()
        ):
            self.wait_task.cancel()
        alive = self._alive()
        if len({self.units[k]["side"] for k in alive}) <= 1 or self.cycle > TURN_LIMIT:
            limit = self.cycle > TURN_LIMIT
            self.cycle = min(self.cycle, TURN_LIMIT)
            self._finish(limit)
            return
        self.phase = "playing"
        mode = self.options["mode"]
        if self.lunar:
            self.wind = 0.0
        elif mode == "aurora":
            self.wind = round(random.choice((-1, 1)) * random.uniform(24, 55), 1)
        else:
            self.wind = round(random.uniform(-55, 55), 1)
            if abs(self.wind) < 4:
                self.wind = 0.0
        self.upper = round(-1.25 * self.wind, 1) if mode == "aurora" else self.wind
        self.fuel = 70
        current = self.units[self._cur_pid()]
        if first:
            self.last_msg = (
                "每轮涨潮，水下扣 16 点生命"
                if self.tide
                else "虚线上方的风向相反"
                if mode == "aurora"
                else "拖动战场调整角度和力度"
            )
        seconds = self.options["seconds"]
        self.ready = time.time() + delay
        self.deadline = self.ready + seconds if seconds else 0
        if current["is_ai"] or seconds:
            self.wait_task = self.spawn(self._wait_turn(current["id"], self.round, self.turn))

    async def _wait_turn(self, pid, match, turn):
        ai = self.units[pid]["is_ai"]
        due = self.ready + 1.12 if ai else self.deadline
        await asyncio.sleep(max(0, due - time.time()))
        if (
            self.phase != "playing"
            or self.round != match
            or self.turn != turn
            or self._cur_pid() != pid
        ):
            return
        if ai:
            self._bot_move(pid)
            choice = choose_shot(self, pid, self.options["level"])
            self._fire(pid, choice)
        else:
            self._skip(pid, timeout=True)
        self.room.schedule_broadcast()

    def _bot_move(self, pid):
        u = self.units[pid]
        if self.tide is None and u["y"] < self.initial[u["x"]] + 18:
            return
        x = u["x"]
        safe = min(
            range(max(18, x - 55), min(W - 18, x + 55) + 1),
            key=lambda a: self.terrain[a] + abs(a - x) * 0.15,
        )
        while abs(safe - u["x"]) > 1 and self.fuel > 0:
            try:
                prev = u["x"]
                self._move(pid, safe - prev)
                if u["x"] == prev:
                    break
            except GameError:
                break

    def _wind_label(self, wind=None):
        if wind is None:
            wind = self.wind
        if wind == 0:
            return "无风"
        return ("→" if wind > 0 else "←") + f" {abs(wind):.0f}"

    def _simulate_projectile(self, sx, sy, angle_deg, power, ammo_key):
        return trace(
            self.terrain,
            self.units.values(),
            self.gravity,
            self.wind,
            self.upper,
            sx,
            sy,
            angle_deg,
            power,
            ammo_key,
        )

    def _hurt(self, u, damage, kind, attacker=None):
        deal = min(u["hp"], damage)
        u["hp"] -= deal
        u["alive"] = u["hp"] > 0
        if attacker and attacker["side"] != u["side"]:
            attacker["damage"] += deal
            attacker["kills"] += int(not u["alive"])
        return dict(x=u["x"], y=u["y"] - 28, dmg=deal, name=u["name"], pid=u["id"], kind=kind)

    def _apply_explosion(self, hx, hy, ammo_key, shooter=None, direct=None):
        info = AMMO_INFO[ammo_key]
        rad = info["radius"]
        hits = []
        for x in range(max(0, int(hx - rad)), min(W, int(hx + rad) + 1)):
            span = math.sqrt(max(0.0, rad**2 - (x - hx) ** 2))
            bottom = int(hy + span * 0.72)
            if bottom > self.terrain[x]:
                self.terrain[x] = min(H + 10, bottom)
        for u in self.units.values():
            if not u["alive"]:
                continue
            dist = math.hypot(u["x"] - hx, u["y"] - 10 - hy)
            if dist <= rad + 14:
                ratio = 1 if u["id"] == direct else max(0.28, 1 - dist / (rad + 24))
                hits.append(
                    self._hurt(
                        u, int(info["dmg"] * ratio), "direct" if u["id"] == direct else "blast", shooter
                    )
                )
            u["y"] = self.terrain[u["x"]]
            if u["y"] >= H and u["alive"]:
                hits.append(self._hurt(u, u["hp"], "fall", shooter))
        return hits

    def _advance(self, pid, delay, hits):
        self.visited.add(pid)
        alive = self._alive()
        if alive and set(alive) <= self.visited:
            self.visited.clear()
            if len({self.units[p]["side"] for p in alive}) > 1:
                self.cycle += 1
                if self.tide is not None:
                    self.tide = max(156, self.tide - 17)
                    for k in alive:
                        u = self.units[k]
                        if u["y"] >= self.tide:
                            hits.append(self._hurt(u, TIDE_DAMAGE, "tide"))
                    if any(h["kind"] == "tide" for h in hits):
                        self.last_msg += " · 涨潮扣血"
                    alive = self._alive()
        if alive:
            shooter = self.order.index(pid)
            following = self.order[shooter + 1 :] + self.order[: shooter + 1]
            self.turn_idx = alive.index(next(k for k in following if k in alive))
        self.turn += 1
        self._next_turn_setup(delay=delay)

    def _skip(self, pid, timeout=False):
        u = self.units[pid]
        u["timeouts"] += int(timeout)
        self.last_msg = u["name"] + (" 超时，跳过本回合" if timeout else " 跳过本回合")
        self.last_flight = None
        self._advance(pid, 0.0, [])

    @staticmethod
    def _bounded(v, low, high):
        if type(v) not in (int, float) or abs(v) > 1e6 or not math.isfinite(v):
            raise GameError("操作超出范围")
        return min(high, max(low, v))

    def _move(self, pid, dx):
        u = self.units[pid]
        dx = round(self._bounded(dx, -25, 25))
        if self.fuel <= 0:
            raise GameError("本回合移动体力已用完")
        dx = min(self.fuel, max(-self.fuel, dx))
        nx = max(18, min(W - 18, u["x"] + dx))
        a, b = sorted((nx, u["x"]))
        if any(self.terrain[i] >= H - 2 for i in range(a, b + 1)):
            raise GameError("前面是深坑，换个方向移动")
        if any(t["id"] != pid and t["alive"] and abs(t["x"] - nx) < 24 for t in self.units.values()):
            raise GameError("已经贴近另一辆炮车")
        self.fuel -= abs(nx - u["x"])
        if nx != u["x"]:
            self.entered.add(pid)
        u["x"] = nx
        u["y"] = self.terrain[nx]

    def _players(self, pid=None):
        return [
            {**u, "ammo": u["ammo"].copy() if u["id"] == pid else None} for u in self.units.values()
        ]

    def _fire(self, pid, data):
        u = self.units[pid]
        angle = round(self._bounded(data.get("angle", u["angle"]), 0.0, 180.0), 1)
        power = round(self._bounded(data.get("power", u["power"]), 10.0, 100.0), 1)
        ammo = data.get("ammo", "normal")
        if not isinstance(ammo, str) or ammo not in AMMO_INFO:
            raise GameError("没有这种炮弹")
        if u["ammo"].get(ammo, 0) <= 0:
            raise GameError("该弹药已用完")
        if ammo != "normal":
            u["ammo"][ammo] -= 1
        u.update(angle=angle, power=power, last_ammo=ammo, fired=u["fired"] + 1)
        self.entered.add(pid)
        before = dict(
            units=self._players(),
            terrain=self.terrain.copy(),
            wind_label=self._wind_label(),
            upper_label=self._wind_label(self.upper),
            fuel=self.fuel,
            wind=self.wind,
            upper=self.upper,
            tide=self.tide,
            cur_pid=pid,
            cycle=self.cycle,
        )
        angles = [angle - 7, angle, angle + 7] if ammo == "triple" else [angle]
        hits = []
        # All fragments fly against the same pre-impact terrain.
        shots = [self._simulate_projectile(u["x"], u["y"], a, power, ammo) for a in angles]
        for shot in sorted(shots, key=lambda item: len(item["pts"])):
            if not shot["exploded"]:
                continue
            target = self.units.get(shot.get("direct"))
            if target and target["side"] != u["side"] and target["alive"]:
                u["direct"] += 1
            hits.extend(self._apply_explosion(shot["hx"], shot["hy"], ammo, u, shot.get("direct")))
        main = shots[len(shots) // 2]
        u["impact"] = main["hx"] if main["exploded"] else None
        self.last_shots = shots
        self.shot_seq += 1
        self.last_msg = u["name"] + " · " + AMMO_INFO[ammo]["name"]
        dealt = sum(h["dmg"] for h in hits if self.units[h["pid"]]["side"] != u["side"])
        friendly = sum(h["dmg"] for h in hits) - dealt
        if dealt:
            self.last_msg += " · 命中 " + str(dealt)
        if friendly:
            self.last_msg += " · 误伤 " + str(friendly)
        if not hits:
            self.last_msg += " · 未命中"
        duration = min(1.18, max(0.24, max(len(r["pts"]) for r in shots) / 65))
        self.last_flight = dict(
            seq=self.shot_seq,
            before=before,
            shooter=pid,
            shots=shots,
            hits=hits,
            fired=int(time.time() * 1000),
            duration=round(duration, 4),
        )
        self._advance(pid, duration + 0.36, hits)

    def handle_action(self, pid, action, data):
        if self.phase == "lobby" and action == "art_side" and self.team:
            side = data.get("side")
            target = data.get("pid", pid)
            if not isinstance(side, str) or side not in TEAM_NAMES or not isinstance(target, str):
                raise GameError("请选择有效队伍")
            player = self.room.get_player(target)
            if not player or (pid != target and not (pid == self.room.host_id and player.is_ai)):
                raise GameError("只能调整自己，房主也可调整电脑")
            self.seats[target] = side
            return
        if self.phase != "playing":
            raise GameError("游戏未开始")
        if self._cur_pid() != pid:
            raise GameError("还没轮到你")
        if data.get("turn", self.turn) != self.turn or data.get("round", self.round) != self.round:
            raise GameError("回合已更新")
        if time.time() < self.ready - 0.015:
            raise GameError("请等上一炮落地")
        if self.deadline and time.time() >= self.deadline:
            raise GameError("本回合时间已到")
        if action == "move":
            self._move(pid, data.get("dx", 0))
        elif action == "fire":
            self._fire(pid, data)
        else:
            raise GameError("未知操作")

    def view(self, pid):
        # A seat change or a failed rematch can rebalance the next lineup.
        seats = {}
        if self.team:
            seats = (
                self.seats.copy()
                if self.phase == "lobby"
                else {p: u["side"] for p, u in self.units.items()}
            )
        flight = self.last_flight
        if flight and self.phase != "ended" and time.time() * 1000 - flight["fired"] > 3000:
            flight = None
        return dict(
            phase=self.phase,
            options=self.options,
            winner=self.winner,
            w=W,
            h=H,
            gravity=self.gravity,
            shot_seq=self.shot_seq,
            round=self.round,
            turn=self.turn,
            cycle=self.cycle,
            terrain=self.terrain,
            initial=self.initial,
            wind=self.wind,
            upper=self.upper,
            wind_label=self._wind_label(),
            upper_label=self._wind_label(self.upper),
            shear=SHEAR,
            tide=self.tide,
            tide_damage=TIDE_DAMAGE,
            turn_limit=TURN_LIMIT,
            deadline=int(self.deadline * 1000),
            ready=int(self.ready * 1000),
            flight=flight,
            fuel=self.fuel,
            cur_pid=self._cur_pid() if self.phase == "playing" else None,
            ammo_info=AMMO_INFO,
            units=self._players(pid),
            last_msg=self.last_msg,
            order=self.order,
            seats=seats,
            teams=TEAM_NAMES,
            my_team=seats.get(pid),
        )
