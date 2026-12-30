from .arena_base import Match,GameError
import asyncio,heapq,random

class HexGame(Match):
    game_id='hex';name='六贯棋';min_players=2
    choices={'size':(7,5,9,11,13),'pie':(1,0),'level':('normal','easy','hard')}

    def start(self):
        self.begin()
        self.shuffle_seats()
        self.n=int(self.options['size']);self.grid=[0]*(self.n*self.n)
        self.moves=[];self.turn=0;self.path=[];self.swapped=False
        self.near=[]
        for i in range(self.n*self.n):
            y,x=divmod(i,self.n)
            self.near.append([r*self.n+c for r,c in [(y-1,x),(y-1,x+1),(y,x+1),(y+1,x),(y+1,x-1),(y,x-1)] if 0<=r<self.n and 0<=c<self.n])
        self.auto()

    @staticmethod
    def _path(n, grid, near, t):
        frontier=[];dist={};prev={}
        for i in range(n):
            j=i if not t else i*n
            if grid[j]==2-t:continue
            dist[j]=int(not grid[j]);heapq.heappush(frontier,(dist[j],j))
        while frontier:
            cost,j=heapq.heappop(frontier)
            if cost!=dist[j]:continue
            if (j%n if t else j//n)==n-1:
                path=[j]
                while j in prev:j=prev[j];path.append(j)
                return cost,path
            for nb in near[j]:
                if grid[nb]==2-t:continue
                d=cost+int(not grid[nb])
                if dist.get(nb,999)>d:
                    prev[nb]=j;dist[nb]=d;heapq.heappush(frontier,(d,nb))
        return 999,[]

    def route(self,t):
        return self._path(self.n,self.grid,self.near,t)

    def play(self,j):
        if self.grid[j]:raise GameError('这里已有棋子')
        t=self.turn;self.grid[j]=t+1;self.moves.append([j,t+1])
        d,path=self.route(t)
        if not d:
            self.path=path;self.end(t,'红方贯通上下' if not t else '蓝方贯通左右');return
        self.turn=1-t;self.auto()

    def auto(self):
        if self.bots[self.turn]:self.spawn(self.think())

    @classmethod
    def _pick(cls,n,grid,near,t,level):
        """Score only public cells on a detached snapshot, off the event loop."""
        free=[i for i,v in enumerate(grid) if not v]
        if level=='easy':
            return random.choice(free)
        def path(side):
            return cls._path(n,grid,near,side)
        own,op=path(t),path(1-t)
        candidates=[i for i in set(own[1]+op[1]) if not grid[i]]
        hard=level=='hard'
        if hard:
            # Try useful bridges as well as the two cheapest routes. Keep the
            # search bounded for larger boards with many live games.
            center=(n-1)/2
            def contact(i):
                y,x=divmod(i,n)
                places=sum(grid[k]!=0 for k in near[i])
                return places*4-abs(y-center)-abs(x-center)
            candidates=list(dict.fromkeys(candidates+sorted(free,key=contact,reverse=True)[:15]))
        def score(i):
            grid[i]=1+t
            a=path(t)[0];b=path(1-t)[0]
            grid[i]=0
            extra=random.random()*.12
            if hard:
                empty={k for k in near[i] if not grid[k]}
                bridges=sum(len(empty.intersection(near[k]))>=2 for k,v in enumerate(grid)
                            if v==1+t and k not in near[i])
                extra=extra*.35-min(bridges,3)*.09
            return (-int(a==0),int(b==1),a-min(b,15)*.84+extra)
        return min(candidates or free,key=score)

    async def think(self):
        stamp=(self.rid,len(self.moves),self.turn,self.swapped)
        def valid():
            return (self.phase=='playing' and self.bots[self.turn] and not self.room.closed
                    and self.room.game is self and stamp==(self.rid,len(self.moves),self.turn,self.swapped))
        await asyncio.sleep(.48)
        if not valid():return
        level=self.options['level']
        if (level=='hard' and len(self.moves)==1 and not self.swapped and self.options['pie']
                and self.moves[0][0]==self.n*self.n//2):
            self.handle_action(self.seats[self.turn],'swap',{})
        else:
            j=await asyncio.to_thread(self._pick,self.n,self.grid[:],self.near,self.turn,level)
            if not valid():return
            self.play(j)
        self.room.schedule_broadcast()

    def handle_action(self,pid,action,d):
        i=self.check(pid)
        if (d.get("rid",self.rid)!=self.rid or d.get("ply",len(self.moves))!=len(self.moves)
                or d.get("swapped",self.swapped)!=self.swapped):
            raise GameError("棋局已更新，请重新选择")
        if action=='resign':self.end(1-i,'对手认输');return
        if self.turn!=i:raise GameError('还未轮到你')
        if action=='swap' and len(self.moves)==1 and not self.swapped and self.options['pie']:
            self.swapped=True
            self.seats.reverse();self.labels.reverse();self.bots.reverse()
            self.auto();return
        if action=='place':
            cell=d.get('cell')
            if type(cell) is not int or not 0<=cell<len(self.grid):
                raise GameError("请选择棋盘内的格子")
            self.play(cell)
            return
        raise GameError("当前不能执行这项操作")

    def view(self,pid):
        v=super().view(pid)
        if self.rid:v.update(n=self.n,grid=self.grid,turn=self.turn,path=self.path,moves=self.moves,swapped=self.swapped)
        return v

from .drones_room import DronesGame
from .ice_room import IceGame
from .pool_room import PoolGame
