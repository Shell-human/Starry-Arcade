"""Bomberman (泡泡堂) 30Hz authoritative arena with corner-assist sliding, BFS smart AI, spiral sudden death & FX events."""
from __future__ import annotations
import asyncio
from collections import deque
import math
import random
import secrets
import time
import logging
from typing import Any, Dict, List, Optional, Set, Tuple

from games.base import BaseGame, GameError
from games.participation import NO_CONTEST, begin_play, podium, report

COLS = 13
ROWS = 11
SPAWNS = [(1, 1), (11, 9), (11, 1), (1, 9), (6, 1), (6, 9)]


# Fixed stone placements are mirrored across the horizontal centreline.
# Destructible crates use a fresh distribution for every round.
ARENAS = {
    "grove": ("青苔庭院", "棋盘石柱，绕角埋伏", ((), (2,4,6,8,10), (), (2,4,6,8,10), ()), .63),
    "ice": ("极光冰湾", "双环走廊，中路交锋", ((), (3,4,8,9), (3,9), (3,9), (5,7)), .52),
    "dune": ("赤金沙海", "短墙错落，侧翼包抄", ((), (2,6,10), (4,8), (2,5,7,10), (2,10)), .56),
    "port": ("珊瑚码头", "平行栈桥，纵向封路", ((), (4,8), (2,4,8,10), (4,8), (6,)), .55),
    "night": ("霓虹中枢", "十字通道，抢占中央", ((), (2,4,8,10), (3,4,8,9), (5,7), ()), .49),
    "petal": ("樱雨花街", "花巷深处，穿过两侧小门", ((), (2,10), (3,9), (3,5,7,9), (1,5,7,11)), .57),
    "honey": ("蜜糖工坊", "蜂巢拐角，留心斜向出口", ((), (3,6,9), (2,10), (4,8), (2,5,7,10)), .51),
    "koi": ("锦鲤浅池", "双列荷塘，抢先打开横路", ((), (2,3,9,10), (6,), (2,4,8,10), (4,6,8)), .58),
    "orbit": ("星环天台", "环抱平台，长射程封锁外圈", ((), (4,8), (2,4,6,8,10), (2,10), (4,8)), .56),
}
SKILLS = {
    "guard": ("护盾", "短暂抵挡爆炸，不能穿墙或穿弹", 13.0),
    "rush": ("疾跑", "短时提速抢位，依然受炸弹阻挡", 8.0),
    "remote": ("遥爆", "立即引爆自己最先放下的炸弹", 11.0),
    "pulse": ("强压", "下一颗水弹额外延伸两格，放下时开始冷却", 14.0),
    "pitch": ("投掷", "朝面向的空地投弹，遇人、墙或弹停下。升级后由 3 格增至 5 格", 12.0),
}
MODES = ("classic", "relay", "stars")
TEAMS = {"lagoon":"海蓝队", "coral":"珊瑚队"}
TRAP_SECONDS = 5.
STAR_TIME = 75.
STAR_GOAL = 8
RADIUS = .28
DIRS = ((1,0),(-1,0),(0,1),(0,-1))
DIRECTION = {"left": (0, -1), "right": (0, 1), "up": (-1, 0), "down": (1, 0)}


def _spiral_cells() -> List[Tuple[int, int]]:
    res: List[Tuple[int, int]] = []
    top, bottom, left, right = 1, ROWS - 2, 1, COLS - 2
    while top <= bottom and left <= right:
        for c in range(left, right + 1):
            res.append((top, c))
        top += 1
        for r in range(top, bottom + 1):
            res.append((r, right))
        right -= 1
        if top <= bottom:
            for c in range(right, left - 1, -1):
                res.append((bottom, c))
            bottom -= 1
        if left <= right:
            for r in range(bottom, top - 1, -1):
                res.append((r, left))
            left += 1
    return res


SPIRAL_ORDER = _spiral_cells()


class BombermanGame(BaseGame):
    game_id = "bomberman"
    name = "泡泡堂 / 炸弹人"
    supports_ai = True
    min_players = 2
    max_players = 6

    def __init__(self, room, options=None):
        super().__init__(room, dict(arena="random", skills=True, mode="classic", close=70))
        for k,v in (options or {}).items():
            if k in self.options and self.valid(k,v):
                self.options[k]=v
        self.lineup = []
        self._seats()
        self.round_id = ""
        self.stars = set()
        self.next_star = 0.
        self.news = []
        self.map_id = ""
        self.map_bag = []
        self.picks = {}
        self.pending = {}
        self.grid: List[List[int]] = []   # 0 empty, 1 solid wall, 2 brick
        self.items: Dict[str, str] = {}   # "r,c": "flame"/"bomb"/"speed"
        self.bombs: List[Dict[str, Any]] = []
        self.flames: List[Dict[str, Any]] = []
        self.actors: Dict[str, Dict[str, Any]] = {}
        self.inputs: Dict[str, Dict[str, Any]] = {}
        self.events: List[Dict[str, Any]] = []
        self.started_at: float = 0.0
        self.elapsed: float = 0.0
        self.shrink_idx: int = 0
        self.next_shrink: float = 70.0
        self.bomb_seq: int = 0
        self.last_msg: str = ""
        self._loop_task: Optional[asyncio.Task] = None

    @staticmethod
    def valid(key,value):
        return ((key=="arena" and value in ("random",*ARENAS))
                or (key=="mode" and value in MODES)
                or (key=="skills" and isinstance(value,bool))
                or (key=="close" and type(value) is int and value in (45,70,100)))

    def _seats(self):
        current=[p.id for p in self.room.players]
        self.lineup=[p for p in self.lineup if p in current]
        self.lineup.extend(p for p in current if p not in self.lineup)
        self.min_players=(6 if len(current)>4 else 4) if self.options["mode"]=="relay" else 2

    def on_player_join(self, pid):
        self._seats()

    def on_player_leave(self, pid):
        self._seats()
        self.picks.pop(pid,None)

    def set_options(self, pid, opts):
        if self.phase!="lobby" or not all(self.valid(k,v) for k,v in opts.items()):
            raise GameError("请在准备区选择有效规则")
        super().set_options(pid, opts)
        self._seats()

    def _team(self, pid):
        if self.options["mode"]=="relay" and pid in self.lineup:
            return ("lagoon","coral")[self.lineup.index(pid)%2]
        return ""

    def _build_map(self) -> None:
        choice = self.options.get("arena")
        if not isinstance(choice,str) or choice not in ARENAS:
            if not self.map_bag:
                self.map_bag = list(ARENAS)
                random.shuffle(self.map_bag)
            if self.map_bag[-1] == self.map_id and len(self.map_bag)>1:
                self.map_bag[0], self.map_bag[-1] = self.map_bag[-1], self.map_bag[0]
            choice = self.map_bag.pop()
        self.map_id = choice
        _, _, posts, density = ARENAS[choice]
        self.grid = [[1] * COLS for _ in range(ROWS)]
        self.items = {}
        self.pending = {}
        for r in range(1, ROWS - 1):
            for c in range(1, COLS - 1):
                if c not in posts[min(r, ROWS-1-r)-1]:
                    self.grid[r][c] = 2 if random.random() < density else 0

        # Both horizontal corner exits lead beyond the starting blast.
        # The two middle spawns also have L-shaped refuges via columns 5 and 7.
        for c, r in SPAWNS:
            for dc,dr in ((0,0), *DIRS, (2,0),(-2,0),(3,0),(-3,0),(0,2),(0,-2)):
                if 0 < r+dr < ROWS-1 and 0 < c+dc < COLS-1 and self.grid[r+dr][c+dc] == 2:
                    self.grid[r+dr][c+dc] = 0
        for r in (2,8):
            for c in (5,7):
                self.grid[r][c] = 0
        # Always provide some accessible crates to start levelling up.
        for r,c in ((4,1),(6,11),(4,11),(6,1),(3,5),(7,7)):
            if self.grid[r][c] != 1:
                self.grid[r][c] = 2

    def _gain(self, a, xp):
        if not a or not self.options.get("skills") or not a["alive"]:
            return
        a["xp"] = min(6, a["xp"] + xp)
        level = 1 + int(a["xp"] >= 2) + int(a["xp"] >= 6)
        if a["level"] < level:
            a["level"] = level
            a["cd"] = max(0., a["cd"]-2)
            self.events.append({"k":"level", "x":a["x"], "y":a["y"], "level":level, "pid":a["id"]})

    def _skill(self, a):
        if not self.options.get("skills") or not a["alive"] or a["trap"] or a["cd"]>0:
            return
        key, level = a["skill"], a["level"]
        if a["charged"]:
            # A throw can be cancelled without wasting the player's next bomb.
            if key == "pitch":
                a["charged"] = False
            return
        if key == "remote":
            oldest = next((b for b in self.bombs if b["owner"] == a["id"]), None)
            if oldest is None:
                return
            oldest["t"] = 0
        elif key in ("pulse", "pitch"):
            a["charged"]=True
        elif key == "guard":
            a["guard"] = 1 + (level-1)*.25
        else:
            a["rush"] = 1.6 + (level-1)*.35
        if not a["charged"]:
            a["cd"] = SKILLS[key][2] - (level-1)*2
        self.entered.add(a["id"])
        self.events.append({"k":"skill", "skill":key, "x":a["x"], "y":a["y"], "pid":a["id"]})

    def start(self) -> None:
        self._seats()
        if self.options["mode"]=="relay" and len(self.lineup) not in (4,6):
            raise GameError("救援战需要 4 或 6 名玩家，可添加电脑")
        if len(self.room.players) < self.min_players:
            raise GameError("至少需要 2 名玩家（可加 AI 机器人）")
        self.cleanup()
        self.round_id=secrets.token_hex(6)
        self._build_map()
        self.bombs = []
        self.flames = []
        self.events = []
        self.actors = {}
        self.inputs = {}
        self.elapsed = 0.0
        self.shrink_idx = 0
        self.next_shrink = self.options["close"] if self.options["mode"]!="stars" else 1e5
        self.stars=set()
        self.next_star=0.
        self.news=[]
        self.bomb_seq = 0
        self.winner = None
        begin_play(self)
        for idx, p in enumerate(self.room.players):
            slot=self.lineup.index(p.id) if self.options["mode"]=="relay" else idx
            sx, sy = SPAWNS[slot % len(SPAWNS)]
            self.actors[p.id] = {
                "id": p.id, "name": p.name, "color": p.color, "is_ai": p.is_ai,
                "x": sx + 0.5, "y": sy + 0.5, "facing": "down", "moving": False,
                "alive": True, "max_bombs": 1, "active_bombs": 0, "flame": 2, "speed": 3.8,
                "pass_bombs": set(),
                "level": 1, "xp": 0, "crates": 0, "taken": 0, "cd": 0., "rush": 0., "guard": 0.,
                "skill": self.picks.get(p.id, "guard" if not p.is_ai else ("guard","remote","pulse","rush","pitch")[idx%5]),
                "team":self._team(p.id), "trap":0., "tagger":None, "rescues":0, "charged":False,
                "spawn":(sy,sx), "revive":0., "points":0, "stars":0, "deaths":0, "placed":0,
                "kills": 0, "ai_cd": 0.0, "ai_target": None,
            }
            self.inputs[p.id] = {"dx": 0.0, "dy": 0.0, "bomb": False}
        self.phase = "playing"
        self.started_at = time.time()
        if self.options["mode"]=="stars":
            self._spawn_stars()
            rule=f"争夺星星，先拿 {STAR_GOAL} 分"
        else:
            rule=f"{self.options['close']} 秒后缩圈"
        self.last_msg = ARENAS[self.map_id][0] + " · " + rule
        self._loop_task = self.spawn(self._tick_loop())

    async def _tick_loop(self) -> None:
        dt = 1.0 / 30.0
        while self.phase == "playing":
            t0 = time.time()
            try:
                self._step(dt)
                snap = self._snapshot()
                self.events.clear()
                self.room.push_frame({"type": "bm_tick", "state": snap})
            except Exception:
                logging.getLogger("party-hub").exception("Arena tick failed")
                self.phase = "ended"
                self.winner = {"id": None, "name": "本局意外中止，请再开一局"}
                self.room.schedule_broadcast()
            await asyncio.sleep(max(0.008, dt - (time.time() - t0)))

    def _tile_blocked(self, r: int, c: int, pass_bombs: Set[int]) -> bool:
        if not (0 <= r < ROWS and 0 <= c < COLS):
            return True
        if self.grid[r][c] != 0:
            return True
        for b in self.bombs:
            if b["r"] == r and b["c"] == c and b["id"] not in pass_bombs:
                return True
        return False

    @staticmethod
    def _inside(a, b):
        return int(a["y"]) == b["r"] and int(a["x"]) == b["c"]

    def _box_blocked(self, x, y, passes, rad=RADIUS, source=None):
        for r in (int(y-rad), int(y+rad)):
            for c in (int(x-rad), int(x+rad)):
                if not (0 <= r < ROWS and 0 <= c < COLS) or self.grid[r][c]:
                    return True
        for b in self.bombs:
            if b["id"] in passes:
                continue
            cx, cy = b["c"]+.5, b["r"]+.5
            nx, ny = abs(x-cx), abs(y-cy)
            if max(nx,ny) >= .5 + rad - 1e-8:
                continue
            # A neighbour may already touch the bomb's tile as it appears.
            # They can move out or along the edge, never deeper into the tile.
            if source:
                ox, oy = abs(source["x"]-cx), abs(source["y"]-cy)
                if max(ox,oy) < .5+rad and max(nx,ny) >= max(ox,oy) and (
                    (ox >= .5 and nx >= ox and (x-cx)*(source["x"]-cx)>=0)
                    or (oy >= .5 and ny >= oy and (y-cy)*(source["y"]-cy)>=0)
                ):
                    continue
                source["blocked"] = (b["r"], b["c"])
            return True
        return False

    def _move_axis(self, a, axis, delta):
        x = a["x"] + (delta if axis == "x" else 0)
        y = a["y"] + (delta if axis == "y" else 0)
        if self._box_blocked(x, y, a["pass_bombs"], source=a):
            return False
        a["x"], a["y"] = x, y
        if a["pass_bombs"]:
            a["pass_bombs"].intersection_update(b["id"] for b in self.bombs if self._inside(a, b))
        return True

    def _walk(self, a, dx, dy, step):
        # Substeps keep both fast skills and diagonal corner assist collision-safe.
        n = max(1, math.ceil(step/.08))
        for _ in range(n):
            for axis, other, d in (("x","y",dx),("y","x",dy)):
                if abs(d) < .01 or self._move_axis(a,axis,d*step/n):
                    continue
                # A diagonal input already controls both axes. Never steer
                # against it, nor auto-centre when a solid tile is straight ahead.
                if abs(dy if axis=="x" else dx)>.01:
                    continue
                sign=1 if d>0 else -1
                front=(int(a["y"])+(sign if axis=="y" else 0),
                       int(a["x"])+(sign if axis=="x" else 0))
                if self._tile_blocked(*front,a["pass_bombs"]):
                    continue
                offset = int(a[other])+.5-a[other]
                if .02 < abs(offset) <= .5:
                    self._move_axis(a,other,math.copysign(min(abs(offset),step*.85/n),offset))

    @staticmethod
    def _facing(dx, dy):
        if abs(dx) >= abs(dy):
            return "right" if dx > 0 else "left"
        return "down" if dy > 0 else "up"

    def _landing(self, a):
        """Find the last unobstructed landing tile on this swimmer's ray.

        A throw cannot travel through another swimmer (including a teammate
        waiting to be rescued) or through any bomb, even a bomb for which the
        swimmer still has an exit pass. The UI uses this exact projection.
        """
        row, col = int(a["y"]), int(a["x"])
        dr, dc = DIRECTION[a["facing"]]
        target = None
        for step in range(1, a["level"] + 3):
            r, c = row + step * dr, col + step * dc
            if self._tile_blocked(r, c, set()):
                break
            if any(
                other is not a and other["alive"] and
                max(abs(other["x"] - c - .5), abs(other["y"] - r - .5)) < .5 + RADIUS - 1e-8
                for other in self.actors.values()
            ):
                break
            target = (r, c)
        return target

    def _place_bomb(self, a: Dict[str, Any]) -> None:
        if not a["alive"] or a["trap"] or a["active_bombs"] >= a["max_bombs"]:
            return
        pitch = a["charged"] and a["skill"] == "pitch"
        strong = a["charged"] and a["skill"] == "pulse"
        if pitch:
            target = self._landing(a)
            if target is None:
                return
            r, c = target
        else:
            r, c = int(a["y"]), int(a["x"])
            if self._tile_blocked(r, c, set()):
                return
        self.bomb_seq += 1
        bid = self.bomb_seq
        a["active_bombs"] += 1
        a["placed"] += 1
        self.entered.add(a["id"])
        power = a["flame"] + (2 if strong else 0)
        if a["charged"]:
            a["charged"] = False
            a["cd"] = SKILLS[a["skill"]][2] - 2 * (a["level"] - 1)
        if pitch:
            self.events.append(dict(k="pitch", pid=a["id"], x=c+.5, y=r+.5, sx=a["x"], sy=a["y"]))
        # Allow any actor currently standing on this cell to smoothly walk off the bomb
        for other in self.actors.values():
            if other["alive"] and int(other["x"]) == c and int(other["y"]) == r:
                other["pass_bombs"].add(bid)
        self.bombs.append({
            "id": bid, "owner": a["id"], "r": r, "c": c, "range": power, "t": 2.35, "max_t": 2.35,
            "strong":power>a["flame"],
        })
        self.events.append({"k": "place", "x": c + 0.5, "y": r + 0.5})

    def _retire(self, bomb):
        self.bombs.remove(bomb)
        for actor in self.actors.values():
            actor["pass_bombs"].discard(bomb["id"])
            if actor.get("blocked") == (bomb["r"], bomb["c"]):
                actor.pop("blocked", None)
        owner = self.actors.get(bomb["owner"])
        if owner:
            owner["active_bombs"] = max(0, owner["active_bombs"] - 1)

    def _detonate(self, bomb, boxes=None):
        if boxes is None:
            boxes = set()
        owner = self.actors.get(bomb["owner"])
        cells: List[Tuple[int, int, str]] = [(bomb["r"], bomb["c"], "c")]
        for dr, dc, tag in ((1, 0, "v"), (-1, 0, "v"), (0, 1, "h"), (0, -1, "h")):
            for i in range(1, bomb["range"] + 1):
                nr, nc = bomb["r"] + dr * i, bomb["c"] + dc * i
                if not (0 <= nr < ROWS and 0 <= nc < COLS):
                    break
                if self.grid[nr][nc] == 1:
                    break
                cells.append((nr, nc, tag))
                if (nr,nc) in boxes:
                    break
                if self.grid[nr][nc] == 2:
                    self.grid[nr][nc] = 0
                    boxes.add((nr,nc))
                    if owner:
                        owner["crates"] += 1
                        self._gain(owner,1)
                    self.events.append({"k": "brick", "x": nc + 0.5, "y": nr + 0.5})
                    if (owner and owner["crates"] == 1) or random.random() < .55:
                        self.pending[f"{nr},{nc}"] = random.choice(["flame", "bomb", "speed"])
                    break
                for ob in list(self.bombs):
                    if ob is not bomb and ob["r"] == nr and ob["c"] == nc:
                        ob["t"] = 0
        self.events.append({"k": "boom", "x": bomb["c"] + 0.5, "y": bomb["r"] + 0.5, "r": bomb["range"]})
        for cr, cc, tag in cells:
            self.flames.append({"r": cr, "c": cc, "tag": tag, "t": 0.48, "max_t": 0.48, "owner": bomb["owner"]})
            self.items.pop(f"{cr},{cc}", None)

    def _danger_cells(self, extra_bomb: Optional[Tuple[int, int, int]] = None) -> Set[Tuple[int, int]]:
        danger: Set[Tuple[int, int]] = set()
        for f in self.flames:
            danger.add((f["r"], f["c"]))
        blist = [(b["r"], b["c"], b["range"]) for b in self.bombs]
        if extra_bomb:
            blist.append(extra_bomb)
        for br, bc, rng in blist:
            danger.add((br, bc))
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                for i in range(1, rng + 1):
                    nr, nc = br + dr * i, bc + dc * i
                    if not (0 <= nr < ROWS and 0 <= nc < COLS) or self.grid[nr][nc] == 1:
                        break
                    danger.add((nr, nc))
                    if self.grid[nr][nc] == 2:
                        break
        return danger

    def _bfs_next_step(self, start: Tuple[int, int], goal_fn, pass_bombs: Set[int],
                       avoid: Optional[Set[Tuple[int, int]]] = None, limit=100) -> Optional[Tuple[int, int]]:
        q = deque([(start, None, 0)])
        seen = {start}
        while q:
            (r, c), first, distance = q.popleft()
            if goal_fn(r, c):
                return first
            if distance>=limit:
                continue
            dirs = [(1, 0), (-1, 0), (0, 1), (0, -1)]
            random.shuffle(dirs)
            for dr, dc in dirs:
                nr, nc = r + dr, c + dc
                if (nr, nc) in seen or self._tile_blocked(nr, nc, pass_bombs):
                    continue
                if avoid and (nr, nc) in avoid:
                    continue
                seen.add((nr, nc))
                q.append(((nr, nc), first or (nr, nc), distance+1))
        return None

    def _hazards(self):
        # The same chain-corrected timers drive the human warning and AI. Distant
        # blasts can be crossed on the way out. Never walk into a live jet.
        hot={(f["r"],f["c"]) for f in self.flames}
        danger=set(hot)
        for b in self._fuses():
            cells=self._blast_cells(b["r"],b["c"],b["range"])
            danger.update(cells)
            if b["t"]<.52:
                hot.update(cells)
        if self.next_shrink-self.elapsed<1.7:
            danger.update(SPIRAL_ORDER[self.shrink_idx:self.shrink_idx+2])
            if self.next_shrink-self.elapsed<.48:
                hot.update(SPIRAL_ORDER[self.shrink_idx:self.shrink_idx+1])
        return danger, hot

    def _blast_cells(self,r,c,power):
        cells={(r,c)}
        for dr,dc in DIRS:
            for i in range(1,power+1):
                y,x=r+i*dr,c+i*dc
                if self.grid[y][x]==1:
                    break
                cells.add((y,x))
                if self.grid[y][x]==2:
                    break
        return cells

    def _update_ai(self, a: Dict[str, Any], dt: float) -> None:
        pos=(int(a["y"]),int(a["x"]))
        r,c=pos
        a["ai_cd"]-=dt
        target=a["ai_target"]
        centered=target and math.hypot(target[1]+.5-a["x"],target[0]+.5-a["y"])<.077
        if a["ai_cd"]<=0 or centered:
            danger,hot=self._hazards()
            if a["skill"]=="remote" and a["active_bombs"] and not a["cd"] and pos not in danger:
                first=next((b for b in self.bombs if b["owner"]==a["id"]),None)
                if first and first["t"]<1.85:
                    path=self._blast_cells(first["r"],first["c"],first["range"])
                    hit=[o for o in self.actors.values() if o is not a and o["alive"] and not o["guard"]
                         and (int(o["y"]),int(o["x"])) in path]
                    if hit and (not a["team"] or all(o["team"]!=a["team"] for o in hit)):
                        self._skill(a)
                        hot.update(path)
            # Never change target halfway to a square merely because our centre
            # crossed its edge. Replanning there used to pin bots against corners.
            if (not centered and target and target not in hot and
                (target not in danger or pos in danger) and
                not self._tile_blocked(*target,a["pass_bombs"]) and
                self.elapsed<a.get("ai_until",0.)):
                a["ai_cd"]=.11
            else:
                target=self._plan(a,pos,danger,hot)
                a["ai_target"]=target
                a["ai_cd"]=.13 if target else .095
                a["ai_until"]=self.elapsed+.57
            if not a["cd"] and ((pos in hot and a["skill"]=="guard")
                    or (pos in danger and a["skill"]=="rush")):
                self._skill(a)
        dx=dy=0.
        if target:
            y,x=target
            dx=x+.5-a["x"]
            dy=y+.5-a["y"]
            step=a["speed"]*dt*(1.52 if a["rush"] else 1.)
            m=max(step,math.hypot(dx,dy),.001)
            dx,dy=dx/m,dy/m
        self.inputs[a["id"]]={"dx":dx,"dy":dy}

    def _ai_pitch(self, a, pos, foes, allies, danger):
        """Take a safe ranged shot, preferring a cut-off to clearing crates."""
        facing = a["facing"]
        best = None
        score = 0
        for direction in DIRECTION:
            a["facing"] = direction
            landing = self._landing(a)
            if not landing or landing in danger:
                continue
            wave = self._blast_cells(*landing, a["flame"])
            if pos in wave or wave.intersection(allies):
                continue
            value = 6 * len(wave.intersection(foes)) + sum(self.grid[r][c] == 2 for r, c in wave)
            if value > score:
                score, best = value, direction
        a["facing"] = best or facing
        if not best:
            return False
        self._skill(a)
        self._place_bomb(a)
        return True

    def _plan(self,a,pos,danger,hot):
        r,c=pos
        def seek(test,avoid=danger,limit=100):
            return self._bfs_next_step(pos,test,a["pass_bombs"],avoid,limit)
        if pos in danger:
            def safe(y,x):
                return (y,x) not in danger
            return seek(safe,hot) or seek(safe,set()) or seek(lambda y,x:(y,x) not in hot,set())

        friends=[]
        foes=[]
        transit=[]
        allies=[]
        for other in self.actors.values():
            if other is a or not other["alive"]:
                continue
            cell=(int(other["y"]),int(other["x"]))
            if a["team"] and a["team"]==other["team"]:
                allies.append(cell)
                if other["trap"]>.42:
                    friends.append(cell)
            else:
                foes.append(cell)
                dy,dx=DIRECTION[other["facing"]]
                if other["moving"] and not self._tile_blocked(cell[0]+dy,cell[1]+dx,set()):
                    transit.append((cell[0]+dy,cell[1]+dx))
        if friends:
            rescue=seek(lambda y,x:(y,x) in friends,limit=10)
            if rescue or pos in friends:
                return rescue
        if self.stars:
            prize=seek(lambda y,x:(y,x) in self.stars,limit=7)
            if prize or pos in self.stars:
                return prize
        if self.items:
            item=seek(lambda y,x:f"{y},{x}" in self.items,limit=3)
            if item:
                return item

        if a["active_bombs"]<a["max_bombs"]:
            if (a["skill"] == "pitch" and not a["cd"] and self.options["skills"]
                    and self._ai_pitch(a, pos, foes + transit, allies, danger)):
                return None
            brick=any(self.grid[r+dr][c+dc]==2 for dr,dc in DIRS)
            charge=a["skill"]=="pulse" and not a["cd"] and self.options["skills"]
            strength=a["flame"]+(2 if charge else 0)
            area=self._blast_cells(r,c,strength)
            opponent=any(q in area for q in foes+transit)
            if (brick or opponent) and not any(q in area for q in allies):
                future=danger|area
                escape=seek(lambda y,x:(y,x) not in future,hot,limit=int(a["speed"]*1.75))
                if escape is not None:
                    if charge:
                        self._skill(a)
                    self._place_bomb(a)
                    return escape

        def attack(y,x):
            if (y,x)==pos:
                return False
            return (any(self.grid[y+dr][x+dc]==2 for dr,dc in DIRS)
                    or any(abs(y-fy)+abs(x-fx)<=1 for fy,fx in foes))
        return (seek(attack) or seek(lambda y,x:(y,x) in foes)
                or seek(lambda y,x:f"{y},{x}" in self.items,limit=8))

    def _call(self,kind,a,other=None):
        self.news.append({"what":kind,"actor":a["id"],"other":other["id"] if other else "",
                          "at":round(self.elapsed,2)})
        self.news=self.news[-6:]

    def _die(self,a,owner=None,crushed=False):
        if not a["alive"]:
            return
        a.update(alive=False, trap=0., moving=False, guard=0., rush=0., revive=0., tagger=None)
        a["pass_bombs"].clear()
        a["deaths"]+=1
        self.inputs[a["id"]]={"dx":0.,"dy":0.}
        rival=self.actors.get(owner)
        if rival and rival is not a and (not a["team"] or rival["team"]!=a["team"]):
            rival["kills"]+=1
            self._gain(rival,2)
            if self.options["mode"]=="stars":
                rival["points"]+=2
            self._call("kill",rival,a)
        else:
            self._call("crush" if crushed else "out",a)
        if self.options["mode"]=="stars":
            a["revive"]=2.2
        self.events.append(dict(k="die",x=a["x"],y=a["y"],pid=a["id"],color=a["color"]))

    def _trap(self,a,owner):
        a.update(trap=TRAP_SECONDS,tagger=owner,moving=False,rush=0.,ai_target=None)
        self.inputs[a["id"]]={"dx":0.,"dy":0.}
        self.events.append(dict(k="trap",x=a["x"],y=a["y"],pid=a["id"]))
        self._call("trap",a)

    def _relay(self,dt):
        # Resolve from one snapshot. A rescue never lets a freed player chain
        # through multiple teammates inside a single frame.
        free=[a for a in self.actors.values() if a["alive"] and not a["trap"]]
        for a in self.actors.values():
            if not a["alive"] or not a["trap"]:
                continue
            a["trap"]-=dt
            if a["trap"]<=0.:
                self._die(a,a["tagger"])
                continue
            if a["trap"]>TRAP_SECONDS-.35:
                continue
            def distance(b):
                return (a["x"]-b["x"])**2+(a["y"]-b["y"])**2
            touching=[b for b in free if distance(b)<.83**2]
            if not touching:
                continue
            # At equal distance give the person making a rescue the tie.
            b=min(touching,key=lambda o:(distance(o),o["team"]!=a["team"]))
            if b["team"]==a["team"]:
                a.update(trap=0.,guard=1.25,tagger=None)
                b["rescues"]+=1
                self._gain(b,2)
                self._call("rescue",b,a)
                self.events.append(dict(k="rescue",x=a["x"],y=a["y"],pid=a["id"],helper=b["id"]))
            else:
                self._die(a,b["id"])

    def _spawn_stars(self):
        target=3 if len(self.actors)<=4 else 4
        if len(self.stars)>=target or self.elapsed<self.next_star:
            return
        danger=self._danger_cells()
        # Only consider ground reachable by a player, even before the maze is
        # opened. The candidates form the union of every accessible component.
        q=deque((int(a["y"]),int(a["x"])) for a in self.actors.values() if a["alive"])
        seen=set()
        options=[]
        while q:
            cell=q.popleft()
            if cell in seen:
                continue
            seen.add(cell)
            y,x=cell
            if self.grid[y][x]:
                continue
            if cell not in danger and f"{y},{x}" not in self.items and cell not in self.stars:
                dist=min(math.hypot(a["x"]-x-.5,a["y"]-y-.5) for a in self.actors.values())
                if dist>=1.85:
                    options.append(cell)
            q.extend((y+dy,x+dx) for dy,dx in DIRS)
        while len(self.stars)<target and options:
            y,x=random.choice(options)
            self.stars.add((y,x))
            options=[(r,c) for r,c in options if abs(r-y)+abs(c-x)>=3]
        self.next_star=self.elapsed+.9

    def _collect_stars(self):
        for r,c in tuple(self.stars):
            eligible=[a for a in self.actors.values() if a["alive"] and
                      (int(a["y"]),int(a["x"]))==(r,c)]
            if not eligible:
                continue
            random.shuffle(eligible)
            a=min(eligible,key=lambda a:(a["x"]-c-.5)**2+(a["y"]-r-.5)**2)
            a["stars"]+=1
            a["points"]+=1
            self._gain(a,1)
            self.events.append(dict(k="star",pid=a["id"],x=a["x"],y=a["y"]))
            self.stars.remove((r,c))
            self.next_star=max(self.next_star,self.elapsed+1.45)
        self._spawn_stars()

    def _revive(self,a):
        danger=self._danger_cells()
        row,col=a["spawn"]
        options=[]
        for r in range(1,ROWS-1):
            for c in range(1,COLS-1):
                if self._tile_blocked(r,c,set()) or (r,c) in self.stars:
                    continue
                if all(self._tile_blocked(r+dr,c+dc,set()) for dr,dc in DIRS):
                    continue
                gaps=[math.hypot(p["x"]-c-.5,p["y"]-r-.5) for p in self.actors.values() if p["alive"]]
                cost=(100 if (r,c) in danger else 0)+abs(r-row)+abs(c-col)
                cost+=max(0.,3.-min(gaps,default=4))*6
                options.append((cost,r,c))
        if not options:
            a["revive"]=.25
            return
        _,r,c=min(options)
        a.update(x=c+.5,y=r+.5,alive=True,guard=1.3,revive=0.,ai_target=None,ai_cd=0.)
        self.inputs[a["id"]]={"dx":0.,"dy":0.}
        self.events.append(dict(k="revive",pid=a["id"],x=a["x"],y=a["y"]))

    def _finish(self,mode):
        living=[a for a in self.actors.values() if a["alive"]]
        team=""
        if mode=="stars":
            best=max(a["points"] for a in self.actors.values())
            if best<STAR_GOAL and self.elapsed<STAR_TIME:
                return
            victors=[a for a in self.actors.values() if best and a["points"]==best]
            label=("、".join(a["name"] for a in victors)+
                   (" 并列第一" if len(victors)>1 else " 夺冠")+f" · {best} 分") if victors else "无人得分 · 平局"
        elif mode=="relay":
            teams={a["team"] for a in living if not a["trap"]}
            if len(teams)>1:
                return
            team=next(iter(teams),"")
            for a in living:
                if a["trap"] and a["team"]!=team:
                    self._die(a,a["tagger"])
            victors=[a for a in self.actors.values() if a["team"]==team]
            label=TEAMS[team]+" 守住了阵地" if team else "两队同时被困 · 平局"
        else:
            if len(living)>1:
                return
            victors=living
            label=victors[0]["name"]+" 赢得泡泡堂胜利！" if victors else "同归于尽！平局！"
        self.phase="ended"
        ids=podium(self,[a["id"] for a in victors],team=bool(team))
        if self.no_contest:
            label=NO_CONTEST
            team=""
        for pid in ids:
            p=self.room.get_player(pid)
            if p:
                p.score+=10
        self.winner=dict(id=ids[0] if len(ids)==1 else None,ids=ids,name=label,team=team,**report(self))
        self.last_msg=label
        self.room.add_log(label)
        self.room.schedule_broadcast()


    def _step(self, dt: float) -> None:
        if self.phase!="playing":
            return
        mode=self.options["mode"]
        self.elapsed += dt
        # Spiral sudden death
        if self.elapsed >= self.next_shrink and self.shrink_idx < len(SPIRAL_ORDER):
            self.next_shrink += .91 if self.shrink_idx < 60 else .48
            r, c = SPIRAL_ORDER[self.shrink_idx]
            self.shrink_idx += 1
            while self.shrink_idx<len(SPIRAL_ORDER):
                ny,nx=SPIRAL_ORDER[self.shrink_idx]
                if self.grid[ny][nx]!=1:
                    break
                self.shrink_idx+=1
            if self.grid[r][c] != 1:
                self.grid[r][c] = 1
                self.items.pop(f"{r},{c}", None)
                self.pending.pop(f"{r},{c}", None)
                for b in list(self.bombs):
                    if (b["r"],b["c"]) == (r,c):
                        self._retire(b)
                self.events.append({"k": "crush", "x": c + 0.5, "y": r + 0.5})
                for a in self.actors.values():
                    if a["alive"] and int(a["y"]) == r and int(a["x"]) == c:
                        self._die(a,crushed=True)

                    elif a["alive"] and max(abs(a["x"]-c-.5), abs(a["y"]-r-.5)) < .5+RADIUS:
                        # Nudge a surviving neighbour fully onto their current tile.
                        axis = "x" if int(a["x"]) != c else "y"
                        edge = c if axis == "x" else r
                        a[axis] = edge-RADIUS-.001 if a[axis]<edge else edge+1+RADIUS+.001

        # Resolve all placements before motion. A skill and a placement may
        # arrive in the same tick. Pressure arms before, remote fires after.
        for a in self.actors.values():
            a.pop("blocked", None)
            for field in ("guard","rush","cd"):
                a[field] = max(0.,a[field]-dt)
            if not a["alive"]:
                if mode=="stars":
                    a["revive"]-=dt
                    if a["revive"]<=0:
                        self._revive(a)
                continue
            if a["trap"]:
                continue
            if a["is_ai"]:
                self._update_ai(a,dt)
            inp = self.inputs[a["id"]]
            if inp.get("until",math.inf) < self.elapsed:
                inp["dx"]=inp["dy"]=0.0
            # A quick tap can start and end within one 33 ms tick. Keep
            # the turn needed for aiming, without inventing movement.
            a["facing"] = inp.pop("face", a["facing"])
            if math.hypot(inp["dx"], inp["dy"]) > .08:
                a["facing"] = self._facing(inp["dx"], inp["dy"])
            use=inp.pop("skill",False)
            if use and a["skill"]!="remote":
                self._skill(a)
            if inp.pop("bomb",False):
                self._place_bomb(a)
            if use and a["skill"]=="remote":
                self._skill(a)

        for a in self.actors.values():
            if not a["alive"] or a["trap"]:
                continue
            inp = self.inputs[a["id"]]
            dx,dy = inp["dx"],inp["dy"]
            mag = math.hypot(dx,dy)
            old = (a["x"],a["y"])
            if mag > .08:
                self._walk(a, dx/max(mag,1), dy/max(mag,1), a["speed"]*dt*(1.52 if a["rush"] else 1))
            a["moving"] = old != (a["x"],a["y"])
            if a["moving"]:
                self.entered.add(a["id"])

            # Collect powerup
            key = f"{int(a['y'])},{int(a['x'])}"
            if key in self.items:
                it = self.items.pop(key)
                a["taken"] += 1
                self._gain(a,1)
                if it == "flame":
                    a["flame"] = min(6, a["flame"] + 1)
                elif it == "bomb":
                    a["max_bombs"] = min(5, a["max_bombs"] + 1)
                elif it == "speed":
                    a["speed"] = min(5.8, a["speed"] + 0.45)
                self.events.append({"k": "pickup", "x": a["x"], "y": a["y"], "item": it, "pid":a["id"]})

        # Resolve all chain reactions before testing survival or declaring a winner.
        hot = {(f["r"], f["c"]) for f in self.flames}
        for b in self.bombs:
            b["t"] = 0 if (b["r"],b["c"]) in hot else b["t"]-dt
        boxes = set()
        while True:
            b = next((b for b in self.bombs if b["t"] <= 0), None)
            if b is None:
                break
            self._retire(b)
            self._detonate(b, boxes)
        for f in self.flames:
            f["t"] -= dt
        self.flames = [f for f in self.flames if f["t"] > 0]
        burns = {(f["r"],f["c"]):f["owner"] for f in self.flames}
        for k in list(self.pending):
            r,c=map(int,k.split(","))
            if (r,c) not in burns:
                self.items[k] = self.pending.pop(k)
        for a in self.actors.values():
            owner = burns.get((int(a["y"]),int(a["x"])))
            if a["alive"] and owner and not a["guard"] and not a["trap"]:
                if mode=="relay":
                    self._trap(a,owner)
                else:
                    self._die(a,owner)

        if mode=="relay":
            self._relay(dt)
        elif mode=="stars":
            self._collect_stars()
        self._finish(mode)

    def on_disconnect(self, pid: str) -> None:
        if pid in self.inputs:
            self.inputs[pid] = {"dx": 0.0, "dy": 0.0}

    def handle_raw(self, pid: str, msg: Dict[str, Any]) -> bool:
        if self.phase == "playing" and pid in self.inputs and isinstance(msg,dict) and msg.get("type") == "bm_input":
            a=self.actors[pid]
            if msg.get("round",self.round_id)!=self.round_id or not a["alive"] or a["trap"]:
                return True
            inp = self.inputs[pid]
            inp["until"]=self.elapsed+.8
            for key in ("dx","dy"):
                val = msg.get(key,0)
                inp[key] = max(-1.,min(1.,val)) if type(val) in (float,int) and -1e6<=val<=1e6 else 0.
            if math.hypot(inp["dx"], inp["dy"]) > .08:
                inp["face"] = self._facing(inp["dx"], inp["dy"])
            for key in ("bomb","skill"):
                if msg.get(key) is True:
                    inp[key]=True
            return True
        return False

    def handle_action(self, pid, action, data):
        if action=="swap" and self.phase=="lobby" and pid==self.room.host_id and self.options["mode"]=="relay":
            left,right=data.get("a"),data.get("b")
            if left not in self.lineup or right not in self.lineup or self._team(left)==self._team(right):
                raise GameError("请各选一名队员换队")
            i,j=self.lineup.index(left),self.lineup.index(right)
            self.lineup[i],self.lineup[j]=right,left
            self.room.clear_ready()
            return
        if action == "pick_skill" and self.phase=="lobby" and isinstance(data.get("value"),str) and data["value"] in SKILLS:
            self.picks[pid] = data["value"]
            return
        if action in ("bomb","skill") and self.phase=="playing" and pid in self.inputs:
            if self.actors[pid]["alive"] and not self.actors[pid]["trap"]:
                self.inputs[pid][action]=True
            return
        raise GameError("当前无法操作")

    def _fuses(self):
        # A long fuse can be cut short by another blast. Propagate earliest
        # ignition over the current unobstructed rays, including multi-hop chains.
        at = {(b["r"],b["c"]):b for b in self.bombs}
        times = {b["id"]:b["t"] for b in self.bombs}
        if len(at) > 1:
            for src in sorted(self.bombs, key=lambda b:b["t"]):
                q = [src]
                while q:
                    b=q.pop()
                    t=times[b["id"]]
                    for dr,dc in DIRS:
                        for i in range(1,b["range"]+1):
                            r,c=b["r"]+i*dr,b["c"]+i*dc
                            if self.grid[r][c]:
                                break
                            dest=at.get((r,c))
                            if dest and times[dest["id"]]>t:
                                times[dest["id"]]=t
                                q.append(dest)
        return [{"r":b["r"],"c":b["c"],"range":b["range"],"owner":b["owner"],"strong":b.get("strong",False),
                 "t":round(times[b["id"]],2),
                 "p":round(1-times[b["id"]]/b["max_t"],2)} for b in self.bombs]

    def _snapshot(self) -> Dict[str, Any]:
        return {
            "grid": self.grid, "map_id": self.map_id, "round":self.round_id,
            "mode":self.options["mode"],"news":list(self.news),
            "stars":sorted(self.stars), "star_time":max(0,math.ceil(STAR_TIME-self.elapsed)),
            "items": self.items,
            "bombs": self._fuses(),
            "flames": [{"r": f["r"], "c": f["c"], "tag": f["tag"], "p": round(f["t"] / f["max_t"], 2)} for f in self.flames],
            "actors": [
                {"id": a["id"], "name": a["name"], "color": a["color"],
                 "x": round(a["x"], 3), "y": round(a["y"], 3), "facing": a["facing"], "moving": a["moving"],
                 "alive": a["alive"], "flame": a["flame"], "max_bombs": a["max_bombs"],
                 "skill":a["skill"] if self.options.get("skills") else "",
                 "cd":round(a["cd"],2),"guard":round(a["guard"],2),"rush":round(a["rush"],2),
                 **({"blocked": a["blocked"]} if a.get("blocked") and a["alive"] and not a["moving"] else {}),
                 **({"target": self._landing(a)} if a["charged"] and a["skill"] == "pitch" else {}),
                 "team":a["team"], "trap":round(a["trap"],2),"rescues":a["rescues"],"charged":a["charged"],
                 "revive":round(a["revive"],2),"points":a["points"],"stars":a["stars"],"deaths":a["deaths"],"placed":a["placed"],
                 "level":a["level"],"xp":a["xp"],"crates":a["crates"],"taken":a["taken"],"kills":a["kills"],
                 "speed": round(a["speed"], 1), "available": a["max_bombs"] - a["active_bombs"]}
                for a in self.actors.values()
            ],
            "events": list(self.events),
            "elapsed": round(self.elapsed, 1),
            "sudden_in": max(0, math.ceil(self.options["close"] - self.elapsed)),
            "closing": (SPIRAL_ORDER[self.shrink_idx]
                        if self.shrink_idx < len(SPIRAL_ORDER) and self.next_shrink - self.elapsed <= 1.6 else None),
            "upcoming": (SPIRAL_ORDER[self.shrink_idx:self.shrink_idx+3]
                         if self.next_shrink-self.elapsed<=1.6 else []),
        }

    def view(self, pid: str) -> Dict[str, Any]:
        # The lineup may already contain substitutions for the next round.
        teams = (
            {p: self._team(p) for p in self.lineup}
            if self.phase == "lobby"
            else {p: actor["team"] for p, actor in self.actors.items()}
        )
        return {
            "phase": self.phase,
            "options": self.options,
            "winner": self.winner,
            "maps": {k:v[:2] for k,v in ARENAS.items()},
            "terrains":{k:v[2] for k,v in ARENAS.items()} if self.phase=="lobby" else {},
            "teams": teams, "my_team": teams.get(pid, ""),
            "star_goal":STAR_GOAL, "star_time":STAR_TIME,"trap_time":TRAP_SECONDS,"round":self.round_id,
            "skills": SKILLS, "my_pick": self.picks.get(pid,"guard"),
            "cols": COLS,
            "rows": ROWS,
            "snap": self._snapshot() if self.grid else None,
            "last_msg": self.last_msg,
        }
