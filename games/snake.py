"""Multiplayer Snake Arena (30Hz authoritative) — Smooth Slither battle with spawn shield, smart AI, kill feed & FX."""
from __future__ import annotations
import asyncio
import logging
import math
import random
import secrets
import time
from typing import Any, Dict, List, Optional

from games.base import BaseGame, GameError
from games.participation import NO_CONTEST, begin_play, podium, report

WORLD_W = 1100
WORLD_H = 700
SEG_DIST = 6.5
PALETTE = ["#ffd166", "#4ecdc4", "#ff6b6b", "#a29bfe", "#1dd1a1", "#ff9f43", "#54a0ff"]
MAX_LOAD = 10
TICK = 1/30


class SnakeGame(BaseGame):
    game_id = "snake"
    name = "贪吃蛇竞技场"
    supports_ai = True
    min_players = 2
    max_players = 8

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.options = {"mode": "classic", "duration": 90, "pace": 100, "cpu":1,
                        **{k:v for k,v in self.options.items() if self.valid(k,v)}}
        self.round_id = ""
        self.looks = {}
        self.depots = []
        self.ticks = 0
        self.comet: Optional[Dict[str, float]] = None
        self.comet_wait = 0.0
        self.elapsed = 0.0
        self.snakes: Dict[str, Dict[str, Any]] = {}
        self.foods: List[Dict[str, Any]] = []
        self.inputs: Dict[str, Dict[str, Any]] = {}
        self.events: List[Dict[str, Any]] = []
        self.kill_feed: List[str] = []
        self.time_left: float = 90.0
        self.last_msg: str = ""
        self._loop_task: Optional[asyncio.Task] = None

    @staticmethod
    def valid(k, v):
        if k=="mode":
            return v in ("classic","comet","bank")
        return type(v) is int and ((k=="duration" and 10<=v<=300) or
                                   (k=="pace" and v in (80,100)) or
                                   (k=="cpu" and v in (0,1)))

    def set_options(self,pid,opts):
        if self.phase!="lobby" or not all(self.valid(k,v) for k,v in opts.items()):
            raise GameError("请在准备区选择有效规则")
        super().set_options(pid,opts)

    def _spawn_food(self, x=None, y=None, val=1, color=None) -> None:
        if x is None:
            x = random.uniform(45, WORLD_W - 45)
        if y is None:
            y = random.uniform(45, WORLD_H - 45)
        self.foods.append({
            "x": round(max(23,min(WORLD_W-23,x)), 1), "y": round(max(23,min(WORLD_H-23,y)), 1), "v": val,
            "c": color or random.choice(PALETTE),
        })

    def _init_snake_segs(self, cx: float, cy: float, ang: float, count: int) -> List[List[float]]:
        return [[cx - math.cos(ang) * k * SEG_DIST, cy - math.sin(ang) * k * SEG_DIST] for k in range(count)]

    def start(self) -> None:
        self.cleanup()
        if len(self.room.players) < self.min_players:
            raise GameError("至少需要 2 名玩家（可加 AI 机器人）")
        self.snakes = {}
        self.foods = []
        self.inputs = {}
        self.events = []
        self.kill_feed = []
        self.round_id=secrets.token_hex(6)
        self.ticks=0
        self.depots=[]
        self.time_left = float(self.options["duration"])
        self.comet = None
        self.comet_wait = self.elapsed = 0.0
        if self.options["mode"] == "comet":
            self._move_comet(0.0)
        if self.options["mode"] == "bank":
            self._move_depots()
        self.winner = None
        begin_play(self)
        for _ in range(65):
            self._spawn_food()
        n = len(self.room.players)
        for i, p in enumerate(self.room.players):
            ang = (2 * math.pi * i) / n
            cx = WORLD_W / 2 + math.cos(ang) * 280
            cy = WORLD_H / 2 + math.sin(ang) * 190
            dir_ang = ang + math.pi
            self.snakes[p.id] = {
                "id": p.id, "name": p.name, "color": p.color, "is_ai": p.is_ai,
                "angle": dir_ang, "segs": self._init_snake_segs(cx, cy, dir_ang, 16),
                "target_len": 16, "alive": True, "shield": 2.2,
                "steered": p.is_ai,
                "stars": 0, "surge": 0.0, "slot": i, "deaths": 0, "food": 0, "look":self.looks.get(p.id,i%4),
                "longest": 16, "load": 0, "delivered": 0, "trips": 0,
                "score": 0, "kills": 0, "boost": False, "respawn": 0.0, "boost_acc": 0.0,
            }
            self.inputs[p.id] = {"angle": dir_ang, "boost": False, "until": 0}
        self.phase = "playing"
        self.last_msg = "吃光点，抢路线。按住加速能抢先拦住对手。"
        self._loop_task = self.spawn(self._tick_loop())

    async def _tick_loop(self) -> None:
        dt = TICK
        while self.phase == "playing":
            t0 = time.monotonic()
            try:
                self._step(dt)
                snap = self._frame()
                self.events.clear()
                self.room.push_frame({"type": "sn_tick", "state": snap})
            except Exception:
                logging.getLogger("party-hub").exception("Snake tick failed")
                self.phase = "ended"
                self.winner = {"id":None,"ids":[],"name":"本局意外中止，请重新开始"}
                self.room.schedule_broadcast()
            await asyncio.sleep(max(0.008, dt - (time.monotonic() - t0)))

    def _move_depots(self):
        # Two opposite hubs; every player can deliver here at the same time.
        theta = self.elapsed*.145
        x,y = 329*math.cos(theta),202*math.sin(theta)
        self.depots = [(round(WORLD_W*.5 + d*x,1),round(WORLD_H*.5 + d*y,1)) for d in (-1,1)]

    def _deposit(self):
        for s in self.snakes.values():
            if not s["alive"] or not s["steered"] or s["load"]==0:
                continue
            x,y=s["segs"][0]
            if all((x-u)**2+(y-v)**2 > 46**2 for u,v in self.depots):
                continue
            n=s["load"]
            gain=n*10+(50 if n==MAX_LOAD else 0)
            s["load"]=0
            s["delivered"]+=n
            s["trips"]+=1
            s["score"]+=gain
            if n==MAX_LOAD:
                s["surge"]=3.0
            self.events.append({"k":"bank","pid":s["id"],"x":round(x),"y":round(y),"v":gain})
            self.kill_feed=(self.kill_feed+[f"{s['name']} 交付 {n} 颗 · +{gain}"])[-4:]

    def _move_comet(self, dt: float) -> None:
        # A continuously moving objective. Its path stays clear of the border.
        self.comet_wait = max(0.0, self.comet_wait - dt)
        if self.comet_wait > 0:
            return
        t = self.elapsed
        self.comet = {
            "x": round(WORLD_W / 2 + math.sin(t * 0.36) * 290, 1),
            "y": round(WORLD_H / 2 + math.sin(t * 0.72) * 130, 1),
        }

    def _take_comet(self) -> None:
        if not self.comet:
            return
        x, y = self.comet["x"], self.comet["y"]
        near = []
        for s in self.snakes.values():
            if s["alive"] and s["steered"]:
                sx, sy = s["segs"][0]
                d = (x - sx)**2 + (y - sy)**2
                if d < 31**2:
                    near.append((d, s))
        if near:
            _, s = min(near, key=lambda pair: pair[0])
            s["stars"] += 1
            s["surge"] = 3.0
            s["score"] += 100
            self.events.append({"k": "star", "x": x, "y": y, "pid": s["id"]})
            self.kill_feed = (self.kill_feed + [f"★ {s['name']} 抢到星核，+100 分"])[-4:]
            self.comet = None
            self.comet_wait = 4.0

    def _ai_steer(self, s: Dict[str, Any]) -> None:
        # Pick a reachable food or an objective, not necessarily the closest
        # dot. Circling a fruit with a turning radius larger than its distance
        # used to trap a bot indefinitely.
        gentle=self.options["cpu"]==0
        interval=6 if gentle else 3
        if self.ticks>1 and (self.ticks+s["slot"])%interval:
            return
        inp=self.inputs[s["id"]]
        hx,hy=s["segs"][0]
        ux,uy=math.cos(s["angle"]),math.sin(s["angle"])
        def value(f):
            dx,dy=f["x"]-hx,f["y"]-hy
            r=math.hypot(dx,dy)
            forward=(ux*dx+uy*dy)/max(r,1)
            extra=(1-forward)*33 + (126 if r<52 and forward<.45 else 0)
            edge=min(f["x"],WORLD_W-f["x"],f["y"],WORLD_H-f["y"])
            return (r+extra+max(0,54-edge)*1.7)/f["v"]
        tx,ty=550,350
        boost=False
        if self.foods:
            # The casual pilot notices fewer dots, reacts later, and goes
            # for nearby items. Both tiers obey the same speed and turn limits.
            seen=self.foods[s["slot"]%4::4] if gentle else self.foods
            item=min(seen,key=value)
            tx,ty=item["x"],item["y"]
            boost=item["v"]>=2 and 58<math.hypot(hx-tx,hy-ty)<195
        if self.comet and math.hypot(self.comet["x"]-hx,self.comet["y"]-hy)<(206 if gentle else 380):
            # Aim a little ahead of a moving star.
            t=self.elapsed+(.0 if gentle else .19)
            tx,ty=550+math.sin(t*.36)*290,350+math.sin(t*.72)*130
            boost=math.hypot(hx-tx,hy-ty)>67
        elif self.depots:
            def d(pt):
                return math.hypot(hx-pt[0],hy-pt[1])
            near=min(self.depots,key=d)
            if s["load"]>=8+s["slot"]%3 or (s["load"]>=3 and d(near)<101):
                tx,ty=near
                boost=s["load"]>=9 and d(near)>105

        threats=[]
        # Some pilots look for a cut when approaching from the flank. End
        # the commitment early enough to give a human time to counter-steer.
        for o in self.snakes.values():
            if o is s or not o["alive"] or o["shield"]>.35:
                continue
            ox,oy=o["segs"][0]
            r=math.hypot(ox-hx,oy-hy)
            if (not gentle and r<194 and r>66 and not s["shield"] and s["slot"]%3!=1 and
                not boost and (self.ticks//45+s["slot"])%3==0 and s["target_len"]>17):
                px,py=ox+math.cos(o["angle"])*102,oy+math.sin(o["angle"])*102
                if (hx-px)**2+(hy-py)**2<150**2 and (px-hx)*ux+(py-hy)*uy>18:
                    tx,ty,boost=px,py,True
            for x,y in o["segs"][::2]:
                if abs(x-hx)<108 and abs(y-hy)<108:
                    threats.append((x,y))
        angle=math.atan2(ty-hy,tx-hx)
        edge=min(hx,hy,WORLD_W-hx,WORLD_H-hy)
        if edge<88 or threats:
            # Compare the swept turns, including continuing straight. This
            # avoids oscillations when two bodies are parallel.
            def cost(delta):
                turn=s["angle"]+delta
                loss=(1-math.cos(turn-angle))*32+.75*abs(delta)
                for reach in (22,45,72):
                    direction=s["angle"]+max(-reach*.018,min(reach*.018,delta))
                    x,y=hx+math.cos(direction)*reach,hy+math.sin(direction)*reach
                    gap=min(x,y,WORLD_W-x,WORLD_H-y)
                    loss+=max(0,44-gap)*3
                    if threats:
                        z=min((x-qx)**2+(y-qy)**2 for qx,qy in threats)
                        loss+=max(0,34-math.sqrt(z))*2.8
                return loss
            direct=(angle-s["angle"]+math.pi)%(2*math.pi)-math.pi
            angle=s["angle"]+min([direct,0,.64,-.64,1.4,-1.4,2.45,-2.45],key=cost)
            boost=False
        inp["angle"]=angle
        inp["boost"]=bool(boost and (not gentle or s["surge"]>0) and (s["target_len"]>17 or s["surge"]>0)
                          and math.cos(s["angle"]-angle)>.8)

    def _kill_snake(self, s: Dict[str, Any], killer: Optional[Dict[str, Any]] = None, clash=False) -> None:
        if not s["alive"]:
            return
        s["alive"] = False
        s["respawn"] = 2.2
        s["surge"] = 0.0
        s["load"] = 0
        s["deaths"] += 1
        s["boost"] = False
        self.inputs[s["id"]]["boost"] = False
        if not self.depots:
            s["score"] = (s["score"]*7)//10
        hx, hy = s["segs"][0]
        self.events.append({"k": "die", "x": round(hx, 1), "y": round(hy, 1),
                            "pid":s["id"],"color": s["color"]})
        if killer and killer["steered"]:
            killer["score"] += 80
            killer["kills"] += 1
            self.kill_feed.append(f"🔥 {killer['name']} 击杀 {s['name']} (+80)")
        elif clash:
            self.kill_feed.append(f"{s['name']} 迎面相撞")
        elif killer:
            self.kill_feed.append(f"💥 {s['name']} 撞到了蛇身")
        else:
            self.kill_feed.append(f"💥 {s['name']} 撞墙了")
        self.kill_feed = self.kill_feed[-4:]
        for idx, (sx, sy) in enumerate(s["segs"]):
            if idx % 2 == 0 and len(self.foods) < 160:
                self._spawn_food(sx + random.uniform(-8, 8), sy + random.uniform(-8, 8), val=2, color=s["color"])

    def _respawn(self, s: Dict[str, Any]) -> None:
        # Pick a clear re-entry point. Aim toward the open middle, away
        # from the closest wall, never toward a stale pre-death pointer.
        occupied=[p for other in self.snakes.values() if other["alive"] for p in other["segs"][::4]]
        positions=[(random.uniform(160,WORLD_W-160),random.uniform(140,WORLD_H-140)) for _ in range(12)]
        cx,cy=max(positions,key=lambda p:min(((q[0]-p[0])**2+(q[1]-p[1])**2 for q in occupied),default=1))
        ang=math.atan2(350-cy,550-cx)+random.uniform(-.51,.51)
        self.inputs[s["id"]].update(angle=ang,boost=False,until=0)
        s["angle"] = ang
        s["steered"] = s["is_ai"]
        s["target_len"] = 16
        s["segs"] = self._init_snake_segs(cx, cy, ang, 16)
        s["alive"] = True
        s["respawn"] = 0.0
        s["shield"] = 2.4
        s["boost_acc"] = 0.0
        s["boost"] = False

    def _step(self, dt: float) -> None:
        if self.phase!="playing":
            return
        self.ticks+=1
        self.time_left -= dt
        if self.time_left <= 1e-8:
            self.time_left=0
            self.phase = "ended"
            ranked = sorted(self.snakes.values(), key=lambda x: -x["score"])
            w = ranked[0]
            leaders = [s for s in ranked if s["score"] == w["score"]]
            ids = podium(self, [a["id"] for a in leaders])
            if self.no_contest:
                self.winner = {"id": None, "name": NO_CONTEST, **report(self)}
            elif len(ids) > 1:
                self.winner = {"id": None, "name": f"{len(ids)} 人并列第一 · {w['score']} 分"}
            else:
                pl = self.room.get_player(w["id"])
                if pl:
                    pl.score += 10
                self.winner = {"id": w["id"], "name": f"{w['name']} 夺冠 · {w['score']} 分"}
            self.winner["ids"]=ids
            self.last_msg = self.winner["name"]
            self.room.add_log(self.last_msg)
            self.room.schedule_broadcast()
            return

        pace=self.options["pace"]*.01
        self.elapsed+=dt*pace
        if self.options["mode"] == "comet":
            self._move_comet(dt)
        if self.depots:
            self._move_depots()
        for s in self.snakes.values():
            if not s["alive"]:
                s["respawn"] -= dt
                if s["respawn"] <= 0:
                    self._respawn(s)
                continue
            s["shield"] = max(0.0, s["shield"] - dt)
            if s["is_ai"]:
                self._ai_steer(s)
            inp = self.inputs.get(s["id"], {})
            if not s["is_ai"] and inp.get("until",0)<self.ticks:
                inp["boost"]=False
            target_ang = float(inp.get("angle", s["angle"]))
            diff = (target_ang - s["angle"] + math.pi) % (2 * math.pi) - math.pi
            max_turn = 6.2 * dt
            s["angle"] = math.remainder(s["angle"]+max(-max_turn, min(max_turn, diff)),math.tau)
            s["surge"] = max(0.0, s["surge"] - dt)
            boosting = bool(inp.get("boost")) and (s["target_len"] > 12 or s["surge"] > 0)
            s["boost"] = boosting
            speed = (275.0 if boosting else 155.0)*pace
            hx, hy = s["segs"][0]
            nx = hx + math.cos(s["angle"]) * speed * dt
            ny = hy + math.sin(s["angle"]) * speed * dt

            if boosting and not s["surge"]:
                s["boost_acc"] += dt*pace
                if s["boost_acc"] >= 0.22:
                    s["boost_acc"] -= 0.22
                    s["target_len"] = max(12, s["target_len"] - 1)
                    tx, ty = s["segs"][-1]
                    if len(self.foods) < 150:
                        self._spawn_food(tx, ty, val=1, color=s["color"])

            if nx < 14 or nx > WORLD_W - 14 or ny < 14 or ny > WORLD_H - 14:
                if s["shield"] > 0:
                    # Bounce gently off wall during spawn shield
                    if nx < 14 or nx > WORLD_W - 14:
                        s["angle"] = math.pi - s["angle"]
                    else:
                        s["angle"] = -s["angle"]
                    nx = max(16, min(WORLD_W - 16, nx))
                    ny = max(16, min(WORLD_H - 16, ny))
                else:
                    self._kill_snake(s, None)
                    continue

            # Uniform spine follow (smooth continuous body regardless of speed!)
            segs = s["segs"]
            segs[0] = [nx, ny]
            for i in range(1, len(segs)):
                px, py = segs[i - 1]
                cx, cy = segs[i]
                dx, dy = cx - px, cy - py
                dist = (dx * dx + dy * dy) ** 0.5
                if dist > SEG_DIST:
                    scale = SEG_DIST / dist
                    segs[i] = [px + dx * scale, py + dy * scale]
            while len(segs) < s["target_len"]:
                segs.append(list(segs[-1]))
            while len(segs) > s["target_len"]:
                segs.pop()

        self._collisions()
        self._collect()
        if self.comet:
            self._take_comet()
        if self.depots:
            self._deposit()

    def _collect(self):
        # Resolve every dot against the new positions of all heads. No
        # priority for the host when two players reach it on the same tick.
        heads=[(*a["segs"][0],a) for a in self.snakes.values() if a["alive"] and a["steered"]]
        remaining=[]
        for f in self.foods:
            best=None
            distance=24*24
            for x,y,a in heads:
                dx=f["x"]-x
                if abs(dx)>=24:
                    continue
                dy=f["y"]-y
                d=dx*dx+dy*dy
                if d<distance:
                    best,distance=a,d
                elif d==distance:
                    best=None
            if not best:
                remaining.append(f)
                continue
            n=f["v"]
            best["food"]+=n
            best["score"]+=n*10
            best["target_len"]=min(90,best["target_len"]+n)
            best["longest"]=max(best["longest"],best["target_len"])
            if self.depots:
                best["load"]=min(MAX_LOAD,best["load"]+n)
        self.foods=remaining
        while len(self.foods)<60:
            self._spawn_food()

    def _collisions(self):
        # Resolve all impacts before removing any body. In particular a
        # head-to-head contact cannot depend on which player created the room.
        live=[a for a in self.snakes.values() if a["alive"] and not a["shield"]]
        crashes={}
        for a in live:
            x,y=a["segs"][0]
            closest=13**2
            for b in live:
                if b is a:
                    continue
                u,v=b["segs"][0]
                if (x-u)**2+(y-v)**2<19**2:
                    crashes[a["id"]]=None
                    break
                for u,v in b["segs"][1:]:
                    dx=x-u
                    if abs(dx)>=13:
                        continue
                    dy=y-v
                    d=dx*dx+dy*dy
                    if d<closest:
                        closest=d
                        crashes[a["id"]]=b
        for pid,killer in crashes.items():
            mutual=killer is None or killer["id"] in crashes
            self._kill_snake(self.snakes[pid],None if mutual else killer,mutual)

    def on_disconnect(self, pid: str) -> None:
        if pid in self.inputs:
            self.inputs[pid]["boost"] = False

    def handle_raw(self, pid: str, msg: Dict[str, Any]) -> bool:
        if self.phase=="playing" and pid in self.inputs and msg.get("type") == "sn_input":
            if msg.get("round",self.round_id)!=self.round_id or not self.snakes[pid]["alive"]:
                return True
            if "angle" in msg:
                angle = msg["angle"]
                if type(angle) in (int,float) and -1e5<angle<1e5 and math.isfinite(angle):
                    # Spawning and shield bounces are automatic. A real turn
                    # (beyond snapshot rounding) starts scoring for this life.
                    snake = self.snakes[pid]
                    if abs(math.remainder(angle - snake["angle"], math.tau)) > .001:
                        snake["steered"] = True
                        self.entered.add(pid)
                    self.inputs[pid]["angle"] = math.remainder(angle,math.tau)
            if type(msg.get("boost")) is bool:
                self.inputs[pid]["boost"] = msg["boost"]
                self.inputs[pid]["until"]=self.ticks+19
            return True
        return False

    def handle_action(self, pid: str, action: str, data: Dict[str, Any]) -> None:
        if action=="look" and self.phase=="lobby":
            n=data.get("n")
            if type(n) is not int or not 0<=n<4:
                raise GameError("请选择存在的外观")
            self.looks[pid]=n
            return
        raise GameError("请用鼠标/WASD/摇杆控制")

    def on_player_leave(self,pid):
        self.looks.pop(pid,None)

    @staticmethod
    def _spine(s):
        # Independent frames tolerate packet coalescing and reconnection.
        # Quantize positions before differencing (<= .25 px absolute error).
        # Adjacent joints are at most 6.5 units apart: one printable ASCII
        # character per delta, without a predictor shared between frames.
        if not s["alive"]:
            return []
        pairs=iter(s["segs"])
        x,y=next(pairs)
        u,v=int(x*2+.5),int(y*2+.5)
        base=[u,v]
        out=[]
        for x,y in pairs:
            i,j=int(x*2+.5),int(y*2+.5)
            out.append(chr(65+i-u))
            out.append(chr(65+j-v))
            u,v=i,j
        base.append(''.join(out))
        return base

    def _snapshot(self, compact=False) -> Dict[str, Any]:
        state={
            "w": WORLD_W, "h": WORLD_H, "round":self.round_id, "tick":self.ticks,
            "time_left": max(0, math.ceil(self.time_left)), "depots":self.depots,
            "comet": self.comet, "comet_wait": math.ceil(self.comet_wait),
            "kill_feed": list(self.kill_feed),
            "events": list(self.events),
            "snakes": [
                {
                    "id": s["id"], "name": s["name"], "color": s["color"],
                    "stars": s["stars"], "surge": round(s["surge"], 1),
                    "alive": s["alive"], "score": s["score"], "kills": s["kills"],
                    "steered": s["steered"],
                    "food":s["food"],"deaths":s["deaths"],"longest":s["longest"],"look":s["look"],
                    "trips":s["trips"],"load":s["load"],"delivered":s["delivered"],
                    "respawn": max(0, round(s["respawn"], 1)), "length": s["target_len"],
                    "boost": s["boost"], "shield": round(s["shield"],2), "angle": round(s["angle"], 3),
                    "segs": self._spine(s) if compact else (
                        [[round(x, 1), round(y, 1)] for x, y in s["segs"]] if s["alive"] else []),
                }
                for s in self.snakes.values()
            ],
        }
        if compact:
            colors=list(dict.fromkeys(PALETTE+[s["color"] for s in self.snakes.values()]))
            lookup={c:i for i,c in enumerate(colors)}
            state["palette"]=colors
            state["foods"]=[(int(f["x"]*2+.5)<<16)+(int(f["y"]*2+.5)<<5)+
                            (16 if f["v"]>1 else 0)+lookup.get(f.get("c"),0) for f in self.foods]
        else:
            state["foods"]=list(self.foods)
        return state

    def _frame(self):
        return self._snapshot(compact=True)

    def view(self, pid: str) -> Dict[str, Any]:
        return {
            "phase": self.phase, "round":self.round_id, "looks":self.looks,
            "options": self.options,
            "winner": self.winner,
            "w": WORLD_W, "h": WORLD_H,
            "snap": self._snapshot() if self.snakes else None,
            "last_msg": self.last_msg,
        }
