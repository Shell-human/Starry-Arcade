"""30 Hz tank matches. Shared map definitions drive the lobby and simulation."""
from __future__ import annotations

import asyncio
from collections import deque
import logging
import math
import random
import secrets
import time

from games.base import BaseGame, GameError
from games.participation import NO_CONTEST, begin_play, podium, report

COLS, ROWS, TILE = 20, 14, 40
W, H = COLS*TILE, ROWS*TILE
CAPTURE_RADIUS = 85
POINT_TARGET = 60
SPAWNS = [(1.5,1.5),(18.5,12.5),(18.5,1.5),(1.5,12.5),(10,1.5),(10,12.5)]
LIMIT = 180
HULL = 13.5
RANGE = {
    "scout":  dict(name="游骑", speed=184, shot=374, reload=.46, bounce=1),
    "rover":  dict(name="先锋", speed=150, shot=410, reload=.36, bounce=1),
    "anvil":  dict(name="重锤", speed=121, shot=454, reload=.61, bounce=2),
}
FIELDS = {
    # Quarter of each battlefield, mirrored across the two main lanes.
    # 0 road, 1 steel, 2 breakable crate, 3 concealment.
    "grove": ("松林哨所", ("000000000","002033000","031100200","030201130","002300000","000000000")),
    "mesa":  ("日落矿场", ("000000000","000210300","021003100","000020200","031010020","000000000")),
    "port":  ("潮汐码头", ("000000000","003020300","001110220","020000000","003321310","000000000")),
    "frost": ("极光前哨", ("000000000","002001200","010231000","030002030","002100210","000000000")),
}


def field(key,mode):
    grid=[[1]*COLS for _ in range(ROWS)]
    for r,row in enumerate(FIELDS[key][1],1):
        for c,v in enumerate(row,1):
            for y in (r,ROWS-1-r):
                for x in (c,COLS-1-c):
                    grid[y][x]=int(v)
    if mode=="classic":
        for r in (6,7):
            for c in (9,10):
                grid[r][c]=1
    return grid


def norm(dx,dy):
    d=max(1,math.hypot(dx,dy))
    return dx/d,dy/d


class TankGame(BaseGame):
    game_id = "tank"
    name = "联机坦克大战"
    supports_ai = True
    min_players = 2
    max_players = 6

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.options={"target_kills":7,"mode":"classic","arena":"random","level":"club",
                      **{k:v for k,v in self.options.items() if self.valid(k,v)}}
        self.control=False
        self.core=None
        self.zone_owner=None
        self.contested=False
        self.ticks=self.bullet_seq=0
        self.map_id=self.round_id=self.last_msg=""
        self.map=[]
        self.bag=[]
        self.tanks={}
        self.inputs={}
        self.bullets=[]
        self.items=[]
        self.events=[]
        self.kill_feed=[]
        self.kits={}

    @staticmethod
    def valid(k,v):
        if k=="mode":
            return v in ("classic","control","core")
        if k=="level":
            return v in ("club","pro")
        if k=="arena":
            return isinstance(v,str) and (v=="random" or v in FIELDS)
        return k=="target_kills" and type(v) is int and 3<=v<=30

    def set_options(self,pid,opts):
        if self.phase!="lobby" or not all(self.valid(k,v) for k,v in opts.items()):
            raise GameError("请选择有效的玩法和地图")
        super().set_options(pid,opts)

    def on_player_leave(self,pid):
        self.kits.pop(pid,None)

    def _build_map(self):
        key=self.options["arena"]
        if key=="random":
            if not self.bag:
                self.bag=list(FIELDS)
                random.shuffle(self.bag)
                if self.bag[-1]==self.map_id:
                    self.bag[0],self.bag[-1]=self.bag[-1],self.bag[0]
            key=self.bag.pop()
        self.map_id=key
        self.map=field(key,self.options["mode"])

    def start(self):
        self.cleanup()
        if len(self.room.players)<self.min_players:
            raise GameError("至少需要 2 名玩家，可添加电脑")
        self.round_id=secrets.token_hex(6)
        self.control=self.options["mode"]=="control"
        self.core=None
        self.zone_owner=None
        self.contested=False
        self.ticks=self.bullet_seq=0
        self._build_map()
        self.tanks={}
        self.bullets=[]
        self.items=[]
        self.inputs={}
        self.events=[]
        self.kill_feed=[]
        self.item_timer=2.7
        self.winner=None
        begin_play(self)
        if self.options["mode"]=="core":
            self._reset_core(random.randrange(2))
        for idx,p in enumerate(self.room.players):
            sx,sy=SPAWNS[idx]
            ang=(0. if sx<10 else math.pi) if sx!=10 else math.copysign(math.pi/2,7-sy)
            kit=random.choice(tuple(RANGE)) if p.is_ai else self.kits.get(p.id,"rover")
            self.tanks[p.id]={
                "id":p.id,"name":p.name,"color":p.color,"is_ai":p.is_ai,"kit":kit,"slot":idx,
                "x":sx*TILE,"y":sy*TILE,"hull_angle":ang,"angle":ang,
                "alive":True,"points":0,"kills":0,"deaths":0,"shots":0,"banked":0,"runs":0,"boxes":0,
                "cd":0.,"recoil":0.,"respawn":0.,"shield":1.8,"triple":0.,"speed_buff":0.,"flash":0.,
                "ai_t":0.,"wander":None,"goal":None,"goal_key":None,"vx":0.,"vy":0.,
            }
            self.inputs[p.id]={"dx":0.,"dy":0.,"aim":ang,"fire":False,"held":False,"until":0}
        self.phase="playing"
        self.last_msg={"classic":f"率先击毁 {self.options['target_kills']} 辆坦克获胜。",
                       "control":"独占据点每秒 6 分，击毁对手加 10 分，先得 60 分获胜。",
                       "core":"把能量核送到一座亮起的接收站得 20 分，击毁加 4 分，先得 60 分获胜。"}[self.options["mode"]]
        self._loop_task=self.spawn(self._tick_loop())

    async def _tick_loop(self):
        dt=1/30
        while self.phase=="playing":
            t0=time.monotonic()
            try:
                self._step(dt)
                snap=self._snapshot()
                self.events.clear()
                if any(t["alive"] and t["in_bush"] for t in snap["tanks"]):
                    for player in self.room.human_players():
                        self.room.push_frame({"type":"tk_tick","state":self._visible(snap,player.id)},only=player.id)
                else:
                    self.room.push_frame({"type":"tk_tick","state":snap})
            except Exception:
                logging.getLogger("party-hub").exception("Tank tick failed")
                self.phase="ended"
                self.winner={"id":None,"ids":[],"name":"本局意外中止，请重新开始"}
                self.room.schedule_broadcast()
            await asyncio.sleep(max(.008,dt-(time.monotonic()-t0)))

    def _reset_core(self,axis):
        self.core={"x":W/2,"y":H/2,"axis":axis,"carrier":None,"return_in":0.,"delay":0.,
                   "pads":[(2.5*TILE,H/2),(W-2.5*TILE,H/2)] if axis==0 else
                          [(W/2,2.5*TILE),(W/2,H-2.5*TILE)]}

    def _carry(self,t):
        return bool(self.core and self.core["carrier"]==t["id"])

    def _hidden(self,t):
        return self._tile_at(t["x"],t["y"])==3 and not self._carry(t) and t["flash"]<=0

    def _news(self,msg):
        self.kill_feed=(self.kill_feed+[msg])[-4:]

    def _action(self,kind,tk,**kw):
        self.events.append(dict(k=kind,x=round(tk["x"],1),y=round(tk["y"],1),pid=tk["id"],**kw))

    def _run_core(self,dt):
        flag=self.core
        flag["delay"]=max(0.,flag["delay"]-dt)
        if flag["delay"]:
            return
        if not flag["carrier"]:
            if flag["return_in"]:
                flag["return_in"]=max(0.,flag["return_in"]-dt)
                if not flag["return_in"]:
                    flag["x"],flag["y"]=W/2,H/2
            dist=lambda a:math.hypot(a["x"]-flag["x"],a["y"]-flag["y"])
            choices=sorted([a for a in self.tanks.values() if a["alive"] and dist(a)<=30],key=dist)
            if not choices or len(choices)>1 and dist(choices[0])==dist(choices[1]):
                return
            a=choices[0]
            flag.update(carrier=a["id"],return_in=0.)
            a["shield"]=max(a["shield"],1.15)
            self._action("carry",a)
            self._news(a["name"]+" 拿到了能量核")
        t=self.tanks[flag["carrier"]]
        flag.update(x=round(t["x"],1),y=round(t["y"],1))
        if all(math.hypot(x-t["x"],y-t["y"])>35 for x,y in flag["pads"]):
            return
        t["runs"]+=1
        t["points"]=min(POINT_TARGET,t["points"]+20)
        self._action("deliver",t)
        self._news(t["name"]+" 完成交付 +20")
        self._reset_core(1-flag["axis"])
        self.core["delay"]=2.45

    def _tile_at(self,x,y):
        r,c=int(y//TILE),int(x//TILE)
        return self.map[r][c] if 0<=r<ROWS and 0<=c<COLS else 1

    def _has_los(self,x1,y1,x2,y2):
        steps=max(1,math.ceil(math.hypot(x2-x1,y2-y1)/8))
        for i in range(1,steps):
            f=i/steps
            if self._tile_at(x1+(x2-x1)*f,y1+(y2-y1)*f)==1:
                return False
        return True

    def _fire(self,tk):
        if not tk["alive"] or tk["cd"]>0 or self.phase!="playing":
            return
        spec=RANGE[tk["kit"]]
        self.entered.add(tk["id"])
        tk.update(cd=spec["reload"],recoil=1.,flash=.5,shots=tk["shots"]+1)
        for da in ((-.16,0,.16) if tk["triple"]>0 else (0,)):
            a=tk["angle"]+da
            # Start *inside* the collision hull, then sweep to the muzzle.
            # A tank pressed against cover must not shoot from inside the wall.
            x,y=tk["x"]+math.cos(a)*12,tk["y"]+math.sin(a)*12
            self.bullet_seq+=1
            self.bullets.append({
                "id":self.bullet_seq,"owner":tk["id"],"x":x,"y":y,"px":x,"py":y,
                "vx":math.cos(a)*spec["shot"],"vy":math.sin(a)*spec["shot"],
                "bounces":spec["bounce"],"life":3.,"c":tk["color"],
                "pierce":tk["kit"]=="anvil","reflected":False,
            })
        self.events.append({"k":"shoot","pid":tk["id"],"x":round(tk["x"]+math.cos(tk["angle"])*22,1),
                            "y":round(tk["y"]+math.sin(tk["angle"])*22,1),"a":round(tk["angle"],3)})


    def _routes(self,tk,point):
        # Only drive over open ground. Destroy an obstructing crate if the
        # target has no open route, e.g. in an exposed corner after a drop.
        x,y=tk["x"],tk["y"]
        origin=(int(y//TILE),int(x//TILE))
        target=(int(point[1]//TILE),int(point[0]//TILE))
        def search(allow_brick):
            q=deque([(origin,None)])
            seen={origin}
            while q:
                (r,c),first=q.popleft()
                if (r,c)==target:
                    return first
                for n in ((r,c+1),(r,c-1),(r+1,c),(r-1,c)):
                    if n in seen:
                        continue
                    k=self.map[n[0]][n[1]]
                    if k==1 or (k==2 and not allow_brick):
                        continue
                    seen.add(n)
                    q.append((n,first or n))
            return None
        if target==origin:
            return point
        cell=search(False) or search(True)
        if not cell:
            return point
        r,c=cell
        midx,midy=(origin[1]+.5)*TILE,(origin[0]+.5)*TILE
        if c!=origin[1] and abs(midy-y)>4:
            return midx,midy
        if r!=origin[0] and abs(midx-x)>4:
            return midx,midy
        return (c+.5)*TILE,(r+.5)*TILE

    def _update_ai(self,t,dt):
        x,y=t["x"],t["y"]
        pro=self.options["level"]=="pro"
        d=lambda pt:math.hypot(pt[0]-x,pt[1]-y)
        foes=[o for o in self.tanks.values() if o is not t and o["alive"] and not self._hidden(o)]
        foe=min(foes,key=lambda a:d((a["x"],a["y"]))-110*self._carry(a),default=None)
        aim=None
        if foe:
            travel=d((foe["x"],foe["y"]))/RANGE[t["kit"]]["shot"]
            ahead=min(.33,travel*.68) if pro else 0.
            aim=(foe["x"]+foe["vx"]*ahead,foe["y"]+foe["vy"]*ahead)
        t["ai_t"]-=dt
        if t["ai_t"]<=0:
            t["ai_t"]=random.uniform(.92,2.2)
            t["wander"]=(random.randrange(2,COLS-2)*TILE+20,random.choice([1,6,7,12])*TILE+20)
        if self.control:
            theta=t["slot"]*2.39+self.ticks*.009
            goal=(W*.5+math.cos(theta)*42,H*.5+math.sin(theta)*42)
        elif self.core:
            if self._carry(t):
                goal=min(self.core["pads"],key=d)
            else:
                goal=(self.core["x"],self.core["y"])
        elif self.items and t["slot"]%3!=2:
            goal=min([(it["x"],it["y"]) for it in self.items],key=d)
        elif foe and d((foe["x"],foe["y"]))>178:
            goal=(foe["x"],foe["y"])
        else:
            goal=t["wander"]
        if self.items and not self._carry(t) and t["slot"]%3!=1:
            close=min([(it["x"],it["y"]) for it in self.items],key=d)
            if d(close)<=117 and d(goal)>42:
                goal=close
        key=(int(goal[0]/TILE),int(goal[1]/TILE))
        turn=t["goal"]
        if turn is None or t["goal_key"]!=key or d(turn)<5 or (self.ticks+t["slot"])%12==0:
            turn=self._routes(t,goal)
            t.update(goal=turn,goal_key=key)
        blocked=self._tile_at(*turn)==2
        if blocked:
            aim=turn
        if aim:
            a=math.atan2(aim[1]-y,aim[0]-x)
            diff=math.remainder(a-t["angle"],math.tau)
            turn_rate=(4.35 if pro else 2.85)*dt
            t["angle"]=math.remainder(t["angle"]+max(-turn_rate,min(turn_rate,diff)),math.tau)
            if (abs(diff)<.16 and self._has_los(x,y,*aim) and
                    (blocked or random.random()<(.105 if pro else .051))):
                self._fire(t)
        dx,dy=norm(turn[0]-x,turn[1]-y)
        if d(goal)<7:
            dx=dy=0.
        self.inputs[t["id"]].update(dx=dx,dy=dy)

    def _victory(self,winner=None):
        if self.phase!="playing":
            return
        self.phase="ended"
        score="points" if self.control or self.core else "kills"
        best=max(t[score] for t in self.tanks.values())
        high=[a for a in self.tanks.values() if a[score]==best] if winner is None else [winner]
        ids=podium(self,[a["id"] for a in high])
        unit=" 分" if score=="points" else " 次击毁"
        if self.no_contest:
            label=NO_CONTEST
        elif len(ids)==1:
            pl=self.room.get_player(ids[0])
            if pl:
                pl.score+=10
            label=f"{high[0]['name']} 获胜 · {best}{unit}"
        else:
            label=f"{len(ids)} 人并列 · {best}{unit}"
        if self.ticks>=30*LIMIT and not self.no_contest:
            label="时间到 · "+label
        self.winner={"id":ids[0] if len(ids)==1 else None,"ids":ids,"name":label,**report(self)}
        self.last_msg=label
        self.room.add_log(label)
        self.room.schedule_broadcast()

    def _update_zone(self,dt,resolve=True):
        inside=[t for t in self.tanks.values() if t["alive"] and
                math.hypot(t["x"]-W/2,t["y"]-H/2)<=CAPTURE_RADIUS]
        self.contested=len(inside)>1
        self.zone_owner=inside[0]["id"] if len(inside)==1 else None
        if self.zone_owner:
            holder=inside[0]
            holder["points"]=min(POINT_TARGET,round(holder["points"]+6*dt,5))
            if resolve and holder["points"]>=POINT_TARGET:
                self._victory(holder)

    def _clear(self,tk,x,y):
        for ox in (-HULL,HULL):
            for oy in (-HULL,HULL):
                if self._tile_at(x+ox,y+oy) in (1,2):
                    return False
        return all(not other["alive"] or tk is other or (x-other["x"])**2+(y-other["y"])**2>=27**2
                   for other in self.tanks.values())

    def _move(self,tk,dx,dy,step):
        x,y=tk["x"],tk["y"]
        if self._clear(tk,x+step*dx,y):
            x+=step*dx
        if self._clear(tk,x,y+step*dy):
            y+=step*dy
        # Pull a slightly off-axis stick into a one-tile passage. Never
        # slide through a corner, a parked tank or an intact crate.
        if x==tk["x"] and y==tk["y"]:
            if abs(dx)>.68 and abs(dy)<.4:
                offset=(int(y/TILE)+.5)*TILE-y
                n=y+max(-step,min(step,offset))
                if abs(offset)<18 and self._clear(tk,x,n) and self._clear(tk,x+step*dx,y+offset):
                    y=n
            elif abs(dy)>.68 and abs(dx)<.4:
                offset=(int(x/TILE)+.5)*TILE-x
                n=x+max(-step,min(step,offset))
                if abs(offset)<18 and self._clear(tk,n,y) and self._clear(tk,x+offset,y+step*dy):
                    x=n
        if (x,y)!=(tk["x"],tk["y"]):
            self.entered.add(tk["id"])
        tk["x"],tk["y"]=x,y

    def _revive(self,t):
        points=[(x*TILE,y*TILE) for x,y in SPAWNS]
        random.shuffle(points)
        def distance(pt):
            return min((math.hypot(pt[0]-o["x"],pt[1]-o["y"])
                        for o in self.tanks.values() if o["alive"]),default=W)
        x,y=max(points,key=distance)
        ang=math.atan2(H/2-y,W/2-x)
        t.update(x=x,y=y,vx=0.,vy=0.,alive=True,respawn=0.,angle=ang,hull_angle=ang,shield=2.,goal=None,ai_t=0.)
        self.inputs[t["id"]].update(dx=0.,dy=0.,aim=ang,fire=False,held=False,until=0)
        self._action("revive",t)

    def _damage(self,t,b):
        t.update(alive=False,respawn=2.,deaths=t["deaths"]+1,triple=0.,speed_buff=0.,flash=0.,cd=0.)
        if self._carry(t):
            self.core.update(carrier=None,x=round(t["x"],1),y=round(t["y"],1),return_in=8.,delay=.35)
            self._action("drop",t)
        ricochet=b.get("reflected",False)
        self._action("boom",t,color=t["color"],owner=b["owner"],reflected=ricochet)
        killer=self.tanks.get(b["owner"])
        if killer is not None and t is not killer:
            killer["kills"]+=1
            killer["banked"]+=int(ricochet)
            how=" 反弹击毁 " if ricochet else " 击毁 "
            self._news(killer["name"]+how+t["name"])
            if self.control or self.core:
                killer["points"]=min(POINT_TARGET,killer["points"]+(10 if self.control else 4))
        else:
            self._news(t["name"]+" 被自己的反弹炮弹击中")

    def _impact(self,b,u,v,x,y):
        dx,dy=x-u,y-v
        length2=dx*dx+dy*dy
        # Fire through shields. Avoid the owner's barrel during the first
        # quarter second but allow hits by their own reflected shell later.
        nearest=None
        best=2.
        for t in self.tanks.values():
            if not t["alive"] or t["shield"] or (t["id"]==b["owner"] and b["life"]>2.75):
                continue
            ax,ay=t["x"]-u,t["y"]-v
            if abs(ax)>40 or abs(ay)>40:
                continue
            f=min(1.,max(0.,(ax*dx+ay*dy)/length2)) if length2>0 else 0.
            if (ax-f*dx)**2+(ay-f*dy)**2<16**2 and f<best:
                nearest,best=t,f
        if nearest:
            self._damage(nearest,b)
            return True
        return False


    def _advance(self,b,dt):
        """Walk a segment to each tile boundary. The client uses the same
        geometry for its sight, including a tied crossing at a steel corner."""
        b["life"]-=dt
        if b["life"]<=0:
            return False
        u,v=b["px"],b["py"]=b["x"],b["y"]
        steps=0
        while dt>1e-9 and steps<8:
            steps+=1
            vx,vy=b["vx"],b["vy"]
            c,r=int(u//TILE),int(v//TILE)
            sx,sy=(1 if vx>0 else -1),(1 if vy>0 else -1)
            tx=((c+(vx>0))*TILE-u)/vx if abs(vx)>1e-6 else math.inf
            ty=((r+(vy>0))*TILE-v)/vy if abs(vy)>1e-6 else math.inf
            step=min(dt,tx,ty)
            x,y=u+vx*step,v+vy*step
            if self._impact(b,u,v,x,y):
                return False
            if min(tx,ty)>dt:
                u,v=x,y
                break
            dt-=step
            on_x,on_y=tx<=ty+1e-9,ty<=tx+1e-9
            hit_x=on_x and self.map[r][c+sx] in (1,2)
            hit_y=on_y and self.map[r+sy][c] in (1,2)
            walls=[]
            if hit_x:
                walls.append((r,c+sx))
            if hit_y:
                walls.append((r+sy,c))
            if not walls and on_x and on_y and self.map[r+sy][c+sx] in (1,2):
                hit_x=hit_y=True
                walls.append((r+sy,c+sx))
            if walls:
                for row,col in walls:
                    if self.map[row][col]!=2:
                        continue
                    self.map[row][col]=0
                    scorer=self.tanks.get(b["owner"])
                    if scorer:
                        scorer["boxes"]+=1
                    self.events.append(dict(k="brick",x=(col+.5)*TILE,y=(row+.5)*TILE))
                    if not b.get("pierce") or len(walls)>1:
                        return False
                    b["pierce"]=False
                    hit_x=hit_y=False
                if hit_x or hit_y:
                    event="ricochet" if b["bounces"] else "spark"
                    self.events.append(dict(k=event,x=round(x,1),y=round(y,1)))
                    if not b["bounces"]:
                        return False
                    b["bounces"]-=1
                    b["reflected"]=True
                    if hit_x:
                        b["vx"]=-vx
                    if hit_y:
                        b["vy"]=-vy
                    b["px"],b["py"]=x,y
            # Advance just inside the new cell before the next boundary.
            u=x+(math.copysign(.0001,b["vx"]) if on_x else 0.)
            v=y+(math.copysign(.0001,b["vy"]) if on_y else 0.)
        b["x"],b["y"]=u,v
        return True

    def _supply(self,dt):
        self.item_timer-=dt
        if self.item_timer>0 or len(self.items)>=4:
            return
        self.item_timer=4.8
        for i in range(25):
            c,r=random.randint(2,COLS-3),random.randint(2,ROWS-3)
            if i<3 and (self.control or self.core):
                if random.randrange(2):
                    c=random.choice((9,10))
                else:
                    r=random.choice((6,7))
            x,y=(c+.5)*TILE,(r+.5)*TILE
            if self.map[r][c] or any(math.hypot(x-it["x"],y-it["y"])<52 for it in self.items):
                continue
            if self.core and (math.hypot(x-W*.5,y-H*.5)<50 or
                              any(math.hypot(x-u,y-v)<50 for u,v in self.core["pads"])):
                continue
            self.items.append(dict(x=x,y=y,k=random.choice(["shield","triple","speed"])))
            break

    def _drive(self,t,dt):
        for k in ("cd","shield","triple","speed_buff","flash"):
            t[k]=max(0.,t[k]-dt)
        t["recoil"]=max(0.,t["recoil"]-dt*5.)
        if not t["alive"]:
            t["respawn"]-=dt
            if t["respawn"]<=0:
                self._revive(t)
            return
        inp=self.inputs[t["id"]]
        if t["is_ai"]:
            self._update_ai(t,dt)
        else:
            t["angle"]=inp["aim"]
            if self.ticks>inp["until"]:
                inp.update(dx=0.,dy=0.,held=False,fire=False)
        dx,dy=norm(inp["dx"],inp["dy"])
        x,y=t["x"],t["y"]
        if math.hypot(dx,dy)>.05:
            desired=math.atan2(dy,dx)
            diff=math.remainder(desired-t["hull_angle"],math.tau)
            t["hull_angle"]=math.remainder(t["hull_angle"]+max(-9.*dt,min(9.*dt,diff)),math.tau)
            speed=RANGE[t["kit"]]["speed"]*(1.4 if t["speed_buff"] else 1.)
            self._move(t,dx,dy,speed*dt)
        t["vx"],t["vy"]=(t["x"]-x)/dt,(t["y"]-y)/dt
        if inp["fire"] or inp["held"]:
            inp["fire"]=False
            self._fire(t)
        for it in list(self.items):
            if (it["x"]-t["x"])**2+(it["y"]-t["y"])**2>=26**2:
                continue
            self.items.remove(it)
            k=it["k"]
            t["speed_buff" if k=="speed" else k]=5.5 if k=="shield" else 9.
            self._action("pickup",t,item=k)

    def _step(self,dt):
        if self.phase!="playing" or dt<=0:
            return
        self.ticks+=1
        self._supply(dt)
        for tk in self.tanks.values():
            self._drive(tk,dt)
        self.bullets=[b for b in self.bullets if self._advance(b,dt)]
        if self.control:
            self._update_zone(dt,resolve=False)
        if self.core:
            self._run_core(dt)
        objective=self.control or self.core
        goal=POINT_TARGET if objective else self.options["target_kills"]
        if self.ticks>=30*LIMIT or any(t["points" if objective else "kills"]>=goal for t in self.tanks.values()):
            self._victory()

    def on_disconnect(self,pid):
        if pid in self.inputs:
            state=self.inputs[pid]
            state.update(dx=0.,dy=0.,fire=False)
            if "held" in state:
                state["held"]=False

    def handle_raw(self,pid,msg):
        if self.phase!="playing" or pid not in self.tanks or msg.get("type")!="tk_input":
            return False
        if msg.get("round",self.round_id)!=self.round_id or not self.tanks[pid]["alive"]:
            return True
        state=self.inputs[pid]
        for key in ("dx","dy","aim"):
            value=msg.get(key)
            if type(value) in (float,int) and -1e5<value<1e5 and math.isfinite(value):
                state[key]=math.remainder(value,math.tau) if key=="aim" else max(-1.,min(1.,value))
        if msg.get("fire") is True:
            state["fire"]=True
        if type(msg.get("held")) is bool:
            state["held"]=msg["held"]
        state["until"]=self.ticks+17
        return True

    def handle_action(self,pid,action,data):
        if action=="fire" and self.phase=="playing" and pid in self.tanks:
            self._fire(self.tanks[pid])
            return
        if action=="kit" and self.phase=="lobby":
            key=data.get("key")
            if not isinstance(key,str) or key not in RANGE:
                raise GameError("请选择现有的战车")
            self.kits[pid]=key
            return
        raise GameError("该操作现在不可用")

    def _snapshot(self):
        return {
            "w":W,"h":H,"tile":TILE,"arena":self.map_id,"round":self.round_id,
            "tick":self.ticks,"left":max(0,LIMIT-self.ticks//30),
            "map":[row.copy() for row in self.map],
            "zone":{"x":W//2,"y":H//2,"r":CAPTURE_RADIUS,"target":POINT_TARGET,
                    "owner":self.zone_owner,"contested":self.contested} if self.control else None,
            "core":({**self.core,"target":POINT_TARGET,"delay":round(self.core["delay"],2),
                     "return_in":round(self.core["return_in"],2)} if self.core else None),
            "items":list(self.items),"kill_feed":list(self.kill_feed),"events":list(self.events),
            "bullets":[dict(id=b["id"],x=round(b["x"],1),y=round(b["y"],1),px=round(b["px"],1),
                            py=round(b["py"],1),c=b["c"],ric=b["reflected"]) for b in self.bullets],
            "tanks":[
                {
                    "id":t["id"],"name":t["name"],"color":t["color"],"kit":t["kit"],
                    "x":round(t["x"],1),"y":round(t["y"],1),"driving":abs(t["vx"])+abs(t["vy"])>4,
                    "hull":round(t["hull_angle"],3),"angle":round(t["angle"],3),
                    "recoil":round(t["recoil"],2),"alive":t["alive"],
                    "respawn":max(0,round(t["respawn"],1)),"cd":round(t["cd"],2),
                    "kills":t["kills"],"deaths":t["deaths"],"shots":t["shots"],
                    "boxes":t["boxes"],"runs":t["runs"],"banked":t["banked"],
                    "shield":t["shield"]>0,"points":int(t["points"]),
                    "buff_time":[math.ceil(t[k]) for k in ("shield","triple","speed_buff")],
                    "triple":t["triple"]>0,"speed":t["speed_buff"]>0,"in_bush":self._hidden(t),
                } for t in self.tanks.values()
            ],
        }

    @staticmethod
    def _visible(snap,pid):
        # Concealment applies on the wire too. Never send a rival's hidden
        # trajectory, aim, supply flashes or precise motion on a reconnect.
        hidden={t["id"] for t in snap["tanks"] if t["id"]!=pid and t["in_bush"] and t["alive"]}
        if not hidden:
            return snap
        omit={"x","y","angle","hull","recoil","driving"}
        return {**snap,
                "tanks":[{k:v for k,v in t.items() if k not in omit} if t["id"] in hidden else t
                         for t in snap["tanks"]],
                "events":[e for e in snap["events"] if e.get("pid") not in hidden]}

    def view(self,pid):
        view={
            "phase":self.phase,"round":self.round_id,"options":self.options,"kits":self.kits,
            "winner":self.winner,"w":W,"h":H,"spec":RANGE,"limit":LIMIT,
            "snap":self._visible(self._snapshot(),pid) if self.map else None,"last_msg":self.last_msg,
        }
        if self.phase=="lobby":
            view["fields"]={k:[v[0],field(k,self.options["mode"])] for k,v in FIELDS.items()}
        return view
