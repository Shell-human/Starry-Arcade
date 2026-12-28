"""Exercise the real Room, ClassicPartyGame and vendored Node bot. No network.
python -B qa/compare/desk/poker_stress.py
"""
import asyncio, logging, random, time, json, traceback
from collections import Counter
from itertools import combinations
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
from games import classic_party, get_factory
from games.desk import _worker
from core.hub import Room
from games.base import GameError

classic_party.POKER_DELAY=.001
class ErrorCount(logging.Handler):
    def __init__(self):
        super().__init__(level=logging.ERROR)
        self.seen=[]
    def emit(self,record):
        self.seen.append(self.format(record))
errors=ErrorCount()
logging.getLogger('party-hub').addHandler(errors)
root=Path(__file__).resolve().parents[3]/'qa-results'
root.mkdir(exist_ok=True)

def value(five):
    ranks=sorted([c[0] for c in five],reverse=True)
    mult=sorted([(ranks.count(x),x) for x in set(ranks)],reverse=True)
    freq=tuple(x for x,y in mult)
    order=tuple(y for x,y in mult)
    flush=len({c[1] for c in five})==1
    straight=5 if ranks==[14,5,4,3,2] else ranks[0] if len(mult)==5 and ranks[0]-ranks[-1]==4 else 0
    if straight:return (8 if flush else 4,straight)
    if flush:return (5,*ranks)
    return ({(4,1):7,(3,2):6,(3,1,1):3,(2,2,1):2,(2,1,1,1):1,(1,1,1,1,1):0}[freq],*order)

class Audit:
    def __init__(self,tag,start,sb,bb,rise):
        self.tag=tag; self.initial=start; self.sb=sb; self.bb=bb; self.rise=rise
        self.chips=9*start
        self.r=Room('QA'+tag,'poker',get_factory('poker'))
        self.g=self.r.game
        self.user=self.r.add_player('手动测试')
        self.user.connected=True
        self.pid=self.user.id
        for _ in range(8):self.r.add_ai()
        self.c=self.g.croom
        self.stats=Counter()
        self.hands=[]
        self.orig=self.g.handle_action
        self.g.handle_action=self.trace
        self.exceptions=[]
        self.dealer=-1
        self.overcount=[]
        self._last_action=time.monotonic()
        self.orig(self.pid,'poker_settings',dict(start_chips=start,sb=sb,bb=bb,rise=rise))
        self.old_wins=[0]*9

    def check(self):
        c=self.c;ps=c['players'];d=c['data'];s=d['settings']
        pot=sum(p['total_bet'] for p in ps)
        assert len(ps)==9
        assert sum(p['buyin'] for p in ps)==self.chips
        assert sum(p['chips'] for p in ps)+(pot if d['hand_active'] else 0)==self.chips
        assert all(p['chips']>=0 and p['bet']>=0 and p['total_bet']>=0 for p in ps)
        assert [q.score for q in self.r.players]==[p['chips'] for p in ps]
        v=self.g.view(self.pid)['classic']
        assert v['poker']['pot']==pot
        cards=d['deck']+d['board']+[k for p in ps for k in p['hole']]
        assert len(cards)==len(set(map(tuple,cards)))==52
        if d['hand_active']:
            assert all('hole' not in p for p in v['players'][1:])
            p=next(p for p in ps if p['id']==d['turn'])
            assert p['in_hand'] and p['chips']>0 and not p['allin'] and not p['folded']
            assert p['id'] not in d['acted'] or p['bet']<d['current_bet']
            assert len(d['board'])==dict(preflop=0,flop=3,turn=4,river=5)[d['street']]

    def trace(self,pid,action,data):
        d=self.c['data']
        if action=='rebuy':
            self.orig(pid,action,data)
            self.chips+=data['amount']
            self.stats['manual_rebuy']+=1
            self.check()
            return
        assert pid==d['turn']
        idx=next(i for i,p in enumerate(self.c['players']) if p['id']==pid)
        old_street=d['street']
        if idx:
            req=self.g._bot_request(pid)
            assert [j for j,p in enumerate(req['options']['players']) if p.get('hole')]==[idx]
        self.orig(pid,action,data)
        self._last_action=time.monotonic()
        try:
            self.stats[('bot_' if idx else 'owner_')+action]+=1
            self.check()
            if d['hand_active']:
                prev=idx if d['street']==old_street else d['dealer_idx']
                for step in range(1,10):
                    p=self.c['players'][(prev+step)%9]
                    if (p['in_hand'] and not p['folded'] and p['chips']>0 and
                            (p['id'] not in d['acted'] or p['bet']<d['current_bet'])):
                        assert p['id']==d['turn']
                        break
                else:raise AssertionError('active round has no eligible next seat')
        except Exception:
            self.exceptions.append(traceback.format_exc())

    def begin(self,n):
        ps=self.c['players'];stack=[p['chips'] for p in ps]
        if n==1:
            stack=[self.initial]*9
            self.g.start()
        else:
            for i in range(1,9):
                if not stack[i]:
                    stack[i]=self.initial
                    self.stats['auto_rebuy']+=1
                    self.chips+=self.initial
            self.orig(self.pid,'next_hand',{})
        d=self.c['data'];s=d['settings']
        assert s['bb']==self.bb and s['sb']==self.sb
        assert d['hand_no']==n
        seats=[(self.dealer+i)%9 for i in range(1,10) if stack[(self.dealer+i)%9]>0]
        self.dealer=seats[0]
        assert d['dealer_idx']==self.dealer
        assert [ps[i]['id'] for i in seats[1:3]]==[d['sb_id'],d['bb_id']]
        self.check()
        if d['hand_active']:
            assert d['turn']==ps[seats[3]]['id']
        if not stack[0]:self.stats['no_human_in_hand']+=1
        return stack

    def settle(self,n,stack):
        self.check()
        d=self.c['data'];ps=self.c['players'];res=d['result'];pots=res['pots']
        bets=[p['total_bet'] for p in ps]
        assert sum(bets)==sum(pot['amount'] for pot in pots)
        expected=[a-b for a,b in zip(stack,bets)]
        active=[i for i,p in enumerate(ps) if p['in_hand'] and not p['folded']]
        assert d['street']=='showdown' and not d['turn'] and active
        if len(active)>1:
            self.stats['showdown']+=1
            assert len(d['board'])==5
            scores={i:max(value(group) for group in combinations(ps[i]['hole']+d['board'],5)) for i in active}
            # Only a change of eligibility creates a new pot. A player who
            # folded still adds all paid chips, capped at each active level.
            prev=0;split=[]
            for level in sorted({bets[i] for i in active if bets[i]>0}):
                survivors=[i for i in active if bets[i]>=level]
                assert survivors
                amt=sum(max(0,min(b,level)-prev) for b in bets);prev=level
                high=max(scores[i] for i in survivors)
                winners=[i for i in survivors if scores[i]==high]
                split.append((amt,winners))
            assert sum(a for a,_ in split)==sum(bets)
            assert len(split)==len(pots),(bets,active,split,pots)
            if len({bets[i] for i in active})>1:self.stats['true_sidepot_hands']+=1
        else:
            self.stats['uncontested']+=1
            split=[(sum(bets),active)]
        for pot,(amount,winners) in zip(pots,split):
            assert pot['amount']==amount
            assert set(pot['winner_ids'])=={ps[i]['id'] for i in winners}
            if len(active)>1:
                assert value(pot['best'])==scores[winners[0]]
            if len(winners)>1:self.stats['ties']+=1
            if amount%len(winners):self.stats['odd_chip_splits']+=1
            winners.sort(key=lambda i:(i-self.dealer-1)%9)
            for j,i in enumerate(winners):
                expected[i]+=amount//len(winners)+(j<amount%len(winners))
        for i,p in enumerate(ps):
            delta=p['hands_won']-self.old_wins[i]
            if delta>1:self.overcount.append(dict(hand=n,seat=i,increment=delta,pots=[p['amount'] for p in pots]))
            assert delta==int(any(i in wins for _,wins in split)),(delta,i,bets,split)
            self.old_wins[i]=p['hands_won']
        assert expected==[p['chips'] for p in ps]
        assert sum(p.get('hand_delta',0) for p in self.g.view(self.pid)['classic']['players'])==0
        self.stats['pots']+=len(pots)
        assert not self.exceptions,self.exceptions
        self.hands.append(dict(hand=n,btn=self.dealer,sb=self.sb,bb=self.bb,pots=len(pots),total=self.chips,stack=expected,active=active))

    async def run(self,count):
        try:
            for n in range(1,count+1):
                me=self.c['players'][0]
                if n>1 and (n%7==0 or me['chips']==0 and n%3):
                    self.trace(self.pid,'rebuy',dict(amount=47 if n%7==0 else self.initial))
                if n>1 and self.rise and (n-1)%self.rise==0 and self.bb<1_000_000:
                    self.sb*=2;self.bb*=2;self.stats['raises_of_blinds']+=1
                stack=self.begin(n)
                d=self.c['data'];self._last_action=time.monotonic()
                if n%13==1 and d['hand_active'] and self.g._poker_actor():
                    turn=d['turn'];self.orig(self.pid,'pause',{})
                    await asyncio.sleep(.01)
                    assert d['turn']==turn
                    self.orig(self.pid,'pause',{});self.stats['pause_resume']+=1
                while d['hand_active']:
                    assert time.monotonic()-self._last_action<3,('stuck',self.g._poker_actor(),self.g._bot_loop)
                    if d['turn']==self.pid:
                        me=self.c['players'][0]
                        if n%6==1:
                            self.trace(self.pid,'fold',{})
                            if n%2:
                                self.trace(self.pid,'rebuy',dict(amount=17))
                                stack[0]+=17
                        elif n%4==0 and (self.g._bot_request(self.pid)['options']['me']['canRaise'] or d['current_bet']>=me['chips']+me['bet']):
                            self.trace(self.pid,'allin',{})
                        else:
                            self.trace(self.pid,'check' if me['bet']==d['current_bet'] else 'call',{})
                    else:await asyncio.sleep(.0009)
                self.settle(n,stack)
            return 'ok'
        except Exception:
            self.exceptions.append(traceback.format_exc())
            print(self.tag, self.exceptions[-1])
            return 'failed'
        finally:
            print(self.tag,len(self.hands),self.stats, 'overcount',len(self.overcount),self.overcount[:1],flush=True)
            self.r.cleanup()

async def main():
    random.seed(80074)
    tables=[Audit('A',1000,5,10,0),Audit('B',200,5,10,5),Audit('C',253,7,17,10),Audit('D',100,10,20,5)]
    result=await asyncio.gather(*(a.run(100) for a in tables))
    print('Totals',sum((a.stats for a in tables),Counter()))
    data={a.tag:dict(stats=a.stats,done=len(a.hands),exceptions=a.exceptions,overcount=a.overcount,hands=a.hands) for a in tables}
    data['errors']=errors.seen
    (root/'poker_stress.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding="utf-8")
    print(result, 'errors/fallbacks',len(errors.seen),errors.seen[:1])
    p=_worker.proc
    _worker.close()
    if p:await p.wait()
    assert all(x=='ok' for x in result) and not errors.seen

if __name__=='__main__':asyncio.run(main())
