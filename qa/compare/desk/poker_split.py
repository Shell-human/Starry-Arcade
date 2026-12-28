"""Standalone tied hand. Uses only legal scripted actions, without any UI or sockets."""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
from games import _classic_engine as e
import random
for seed in range(500):
    random.seed(seed)
    c=dict(code='TEST',game='poker',phase='lobby',players=[dict(id=i+10,name=str(i),chips=0) for i in range(9)],data={},log=[],host=10)
    e.start_game(c)
    ps=c['players'];d=c['data']
    def act(n,a,to=None):
        assert d['turn']==ps[n]['id']
        e.pk_action(c,ps[n],a,dict(amount=to))
    act(3,'raise',25)
    act(4,'call')
    act(5,'call')
    for i in (6,7,8,0,1,2):act(i,'fold')
    act(3,'raise',25)
    act(4,'call')
    act(5,'fold')
    for i in (3,4,3,4):act(i,'check')
    if len(d['result']['pots'][0]['winners'])==2:
        print('Seed',seed,'board',d['board'],'seat 3',ps[3]['hole'],'seat 4',ps[4]['hole'])
        print('Bets',[p['total_bet'] for p in ps])
        print('Pots',[p['amount'] for p in d['result']['pots']])
        print('Final chips',[p['chips'] for p in ps])
        print('Hands won',[p['hands_won'] for p in ps])
        assert [p['amount'] for p in d['result']['pots']]==[140]
        assert ps[3]['chips']==ps[4]['chips']==1020
        assert ps[3]['hands_won']==ps[4]['hands_won']==1
        break
else: raise AssertionError('no split')
