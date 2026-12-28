"""Cross-check the client sight and server projectile on every board and kit."""
import asyncio
import json
import math
from pathlib import Path
import random
import subprocess
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from core.hub import Room
from games import get_factory
from games.tank import FIELDS,RANGE,TILE,field


async def main():
    random.seed(5102)
    room=Room("LOCAL","tank",get_factory("tank"))
    for i in range(2):
        room.add_player('试车'+str(i))
    g=room.game
    g.start()
    g.cleanup()
    a,b=g.tanks.values()
    b["alive"]=False
    a["shield"]=20.
    count=bends=pierced=0
    try:
        for key in FIELDS:
            for mode in ("classic","control"):
                grid=field(key,mode)
                rows=[]
                results=[]
                for kit,spec in RANGE.items():
                    for i in range(128):
                        while True:
                            x,y=random.randint(54,746),random.randint(54,506)
                            if i<8:
                                x,y=60,60
                            g.map=[r.copy() for r in grid]
                            if g._clear(a,x,y):
                                break
                        angle=i*math.pi/4 if i<8 else random.uniform(-math.pi,math.pi)
                        rows.append([spec,x,y,angle,2.5*spec["shot"]])
                        a.update(x=x,y=y,kit=kit,angle=angle,cd=0.)
                        g._fire(a)
                        shell=g.bullets.pop()
                        g.events.clear()
                        for _ in range(75):
                            if not g._advance(shell,1/30):
                                break
                        events=g.events[:]
                        results.append(events)
                        g.events.clear()
                arg='const {trace}=require("./static/js/tank_path.js"),fs=require("fs");const [g,a]=JSON.parse(fs.readFileSync(0));console.log(JSON.stringify(a.map(v=>trace(g,40,...v))))'
                choices=json.loads(subprocess.check_output(["node","-e",arg],input=json.dumps([grid,rows]).encode()))
                for data,real,guide in zip(rows,results,choices,strict=True):
                    trace=[p for p in guide if p["type"] not in ("start","end")]
                    assert [p["type"] for p in trace]==[e["k"] for e in real],(key,data,guide,real)
                    for p,e in zip(trace,real,strict=True):
                        distance=math.hypot(p["x"]-e["x"],p["y"]-e["y"])
                        if p["type"]!="brick":
                            assert distance<=.072,(guide,e)
                        else:
                            assert distance<=math.sqrt(2)*TILE*.5+.01
                        if p["type"]=="ricochet":
                            bends+=1
                    count+=1
                    if any(e["k"]=="brick" for e in real[:-1]):
                        pierced+=1
        print(count,"confirmed trajectories",bends,"reflections",pierced,"penetrations")
    finally:
        room.cleanup()


if __name__=="__main__":
    asyncio.run(main())
