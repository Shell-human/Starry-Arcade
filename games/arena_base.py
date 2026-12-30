"""Native room adapters for the new strategy games. No downstream sockets."""
import asyncio
import collections
import heapq
import json
import logging
import math
import platform
import random
import time
import secrets
from pathlib import Path
from .base import BaseGame, GameError

VENDOR=Path(__file__).resolve().parents[1]/'vendors'
NODE=str(VENDOR/'node/bin/node') if platform.system()=='Linux' and platform.machine() in ('aarch64','arm64') and (VENDOR/'node/bin/node').is_file() else 'node'
logger=logging.getLogger("arena")
def now():return int(time.time()*1000)
def num(d,k,a,b):
    try:x=float(d[k])
    except (TypeError,ValueError,KeyError,OverflowError):raise GameError('请重新选择位置')
    if not a<=x<=b:raise GameError('超出操作区域')
    return x

class Match(BaseGame):
    supports_ai=True
    choices={}
    min_players=1
    max_players=2
    def __init__(self,room,options=None):
        super().__init__(room,options)
        self.options={k:self.options[k] if self.options.get(k) in v else v[0] for k,v in self.choices.items()}
        self.rid=''
    def set_options(self,pid,opts):
        if pid!=self.room.host_id:raise GameError('由房主选择规则')
        for k,v in self.choices.items():
            if k in opts and opts[k] in v:self.options[k]=opts[k]
    def begin(self):
        self.cleanup()
        self.rid=secrets.token_hex(5)
        self.seats=[p.id for p in self.room.players]
        self.labels=[p.name for p in self.room.players]
        self.bots=[p.is_ai for p in self.room.players]
        self.phase='playing';self.winner=None;self.message=''
    def opponent(self):
        if len(self.seats)==1:self.seats.append('bot');self.labels.append('电脑');self.bots.append(True)
    def shuffle_seats(self):
        if len(self.seats)==2 and random.random()<0.5:
            self.seats.reverse();self.labels.reverse();self.bots.reverse()
    def end(self,i,reason):
        if self.phase!='playing':return
        self.phase='ended'
        self.message=reason
        self.winner={'id':self.seats[i],'name':self.labels[i]+' 获胜'} if i is not None and i>=0 else {'name':reason}
        # None interrupts the match. A negative seat is a completed game
        # without a single winner, such as a draw or a failed solo attempt.
        if i is None:self.winner['cancelled']=True
        p=self.room.get_player(self.winner.get('id'))
        if p:p.score+=1
        self.room.add_log(self.winner['name'])
        self.room.schedule_broadcast()
    def view(self,pid):
        v={**super().view(pid),'rid':self.rid}
        if self.rid:v.update(seats=self.seats,labels=self.labels,message=self.message)
        return v
    def check(self,pid):
        if self.phase!='playing' or pid not in self.seats:raise GameError('本局已结束')
        return self.seats.index(pid)
