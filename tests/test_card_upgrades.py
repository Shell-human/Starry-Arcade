"""Match scoring, private +4 validity, and the nine-seat bot integration."""
import asyncio
import unittest
from unittest.mock import patch
from core.hub import RoomManager
from games import get_factory
from games.base import GameError

def setup(gid="uno", n=2, bots=False):
    r,h=RoomManager().create_room(gid,get_factory(gid),"云朵")
    h.connected=True
    for i in range(1,n):
        if bots:r.add_ai()
        else:r.add_player(f"同伴{i}")
    return r,h,r.game

def card(k,v="4",color="R"):
    return dict(id=k,v=v,c=color)

class Challenge(unittest.TestCase):
    def stack(self,enabled=True):
        r,h,g=setup(n=3)
        self.addCleanup(r.cleanup)
        g.set_options(h.id,dict(challenge=1,goal=250,stack=int(enabled)))
        g.start()
        a,b,c=g.turn_order
        g.cur_color="R"
        g.hands[a]=[card("A","+2"),card("rest","5")]
        g.hands[b]=[card("B","+2","B"),card("W","+4","W"),card("red","8")]
        g.hands[c]=[card("Y","8","Y")]
        g.handle_action(a,"play",{"card_id":"A"})
        return g,a,b,c

    def test_optional_chain_and_call(self):
        g,a,b,c=self.stack()
        self.assertEqual(g.view(b)["playable_ids"],["B"])
        for illegal in ["W","red"]:
            with self.assertRaises(GameError):
                g.handle_action(b,"play",{"card_id":illegal})
        g.handle_action(b,"play",{"card_id":"B"})
        self.assertEqual((g.debt,g.cur_color,g._cur_pid()),(4,"B",c))
        g.handle_action(c,"call_uno",{})
        g.handle_action(c,"draw",{})
        self.assertEqual((g.debt,len(g.hands[c]),g._cur_pid()),(0,5,a))
        self.assertNotIn(c,g.uno_called)
        self.assertEqual(g.stats[c]["drawn"],4)
        self.assertFalse(g.view(a)["round_stats"])
        self.assertTrue(all("card_id" not in m for m in g.view(c)["history"]))

    def test_default_skip_and_stale_turn(self):
        g,a,b,c=self.stack(False)
        self.assertEqual((g.debt,len(g.hands[b]),g._cur_pid()),(0,5,c))
        old=g.round_id
        with self.assertRaises(GameError):g.handle_action(c,"draw",{"step":0})
        g.start()
        with self.assertRaises(GameError):g.handle_action(g._cur_pid(),"draw",{"round_id":old})

    def test_stack_finish(self):
        g,a,b,c=self.stack()
        g.hands[b]=[g.hands[b][0]]
        g.deck=[card(i,"1") for i in range(4)]
        g.handle_action(b,"play",{"card_id":"B"})
        self.assertEqual((g.phase,g.debt,len(g.hands[c]),g.points),("ended",0,5,17))
        self.assertEqual(g.view(c)["round_stats"][b]["special"],1)

    def duel(self, bluff=False):
        r,h,g=setup(n=3)
        self.addCleanup(r.cleanup)
        g.set_options(h.id,dict(challenge=1,goal=250))
        g.start()
        a,b,c=g.turn_order
        g.cur_color="R"
        g.hands[a]=[card("W","+4","W"),card("X","4","R" if bluff else "B")]
        g.handle_action(a,"play",{"card_id":"W","color":"Y"})
        self.assertEqual(g.view(b)["challenge"],{"from":a,"to":b,"color":"R"})
        self.assertEqual(g.view(b)["playable_ids"],[])
        self.assertNotIn("_had_color",g.view(c))
        for pid,act in [(c,"challenge_four"),(b,"draw"),(b,"pass"),(a,"play")]:
            with self.assertRaises(GameError):g.handle_action(pid,act,{})
        return g,a,b,c

    def test_legal_plus_four(self):
        g,a,b,c=self.duel()
        g.handle_action(b,"challenge_four",{})
        self.assertEqual((len(g.hands[b]),g._cur_pid(),g.cur_color),(13,c,"Y"))
        self.assertIsNone(g.challenge)

    def test_caught_bluff(self):
        g,a,b,c=self.duel(True)
        g.handle_action(b,"challenge_four",{})
        self.assertEqual((len(g.hands[a]),g._cur_pid(),g.cur_color),(5,b,"Y"))
        self.assertEqual(len(g.hands[b]),7)

    def test_accept_four(self):
        g,a,b,c=self.duel(True)
        g.handle_action(b,"accept_four",{})
        self.assertEqual((len(g.hands[b]),g._cur_pid()),(11,c))

    def test_last_card_penalty_and_match_reset(self):
        r,h,g=setup()
        self.addCleanup(r.cleanup)
        g.set_options(h.id,{"goal":250,"challenge":1})
        g.start()
        a,b=g.turn_order
        g.hands[a]=[card("W","+4","W")]
        g.hands[b]=[card("A","9"),card("B","skip"),card("C","wild","W")]
        g.deck=[card(i,"1") for i in range(4)]
        g.handle_action(a,"play",{"card_id":"W","color":"G"})
        self.assertEqual((g.phase,g.points,g.totals[a],g.match_over),("ended",83,83,False))
        self.assertIsNone(g.challenge)
        g.start()
        self.assertEqual((g.totals[a],g.points),(83,0))
        g.turn_idx=g.turn_order.index(a)
        g.hands[a]=[card("W","wild","W")]
        g.hands[b]=[card(i,"wild","W") for i in range(4)]
        g.handle_action(a,"play",{"card_id":"W","color":"G"})
        self.assertEqual((g.totals[a],g.match_over),(283,True))
        g.start()
        self.assertEqual((g.totals[a],g.match_over),(0,False))

    def test_ten_players_and_permissions(self):
        r,h,g=setup(n=10)
        self.addCleanup(r.cleanup)
        with self.assertRaises(GameError):g.set_options(r.players[1].id,{"goal":250})
        with self.assertRaises(GameError):g.set_options(h.id,{"goal":42})
        g.start()
        self.assertEqual(len(g.hands),10)
        self.assertTrue(all(len(k)==7 for k in g.hands.values()))

class Poker(unittest.IsolatedAsyncioTestCase):
    async def test_private_five_and_late_action(self):
        from games import _classic_engine as engine
        r,h,g=setup("poker")
        self.addCleanup(r.cleanup)
        g.start()
        def cur():
            return g.view(h.id)["classic"]["poker"]
        old={k:cur()[k] for k in ("hand_id","step")}
        g.handle_action(cur()["turn"],"call",old)
        g.handle_action(cur()["turn"],"check",{})
        self.assertEqual(cur()["street"],"flop")
        for seat in r.players:
            v=g.view(seat.id)["classic"]
            mine=next(p for p in v["players"] if p["is_me"])
            self.assertEqual(mine["private_best"],engine.pk_best_five(mine["hole"]+cur()["board"]))
            self.assertEqual([p["id"] for p in v["players"] if "private_best" in p],[seat.id])
        g.handle_action(cur()["turn"],"check",{})
        with self.assertRaises(GameError):
            g.handle_action(cur()["turn"],"check",old)
        self.assertEqual(cur()["street"],"flop")
        g.handle_action(cur()["turn"],"fold",{})
        g.handle_action(h.id,"next_hand",{})
        self.assertNotEqual(cur()["hand_id"],old["hand_id"])
        with self.assertRaises(GameError):
            g.handle_action(cur()["turn"],"call",old)
        self.assertEqual(cur()["step"],0)

    async def test_blinds(self):
        for interval in (0,5,10):
            r,h,g=setup("poker")
            g.handle_action(h.id,"poker_settings",{"rise":interval})
            g.start()
            for i in range(11):
                s=g.view(h.id)["classic"]["poker"]
                fac=2**(i//interval) if interval else 1
                self.assertEqual((s["settings"]["sb"],s["settings"]["bb"]),(5*fac,10*fac))
                g.handle_action(s["turn"],"fold",{})
                if i<10:g.handle_action(h.id,"next_hand",{})
            r.cleanup()

    async def test_nine_seat_bot_privacy(self):
        r,h,g=setup("poker",9,True)
        self.addCleanup(r.cleanup)
        g.start()
        bot=r.ai_players()[0]
        req=g._bot_request(bot.id)
        self.assertEqual([i for i,p in enumerate(req["options"]["players"]) if "hole" in p],[1])
        self.assertEqual(len(req["options"]["players"]),9)
        self.assertNotIn("deck",req["options"])
        self.assertEqual(len([p for p in g.view(h.id)["classic"]["players"] if p.get("hole")]),1)

    async def test_actual_bot_and_pause(self):
        from games.desk import _worker
        with patch("games.classic_party.POKER_DELAY",.005):
            r,h,g=setup("poker",2,True)
            try:
                g.start()
                g.handle_action(h.id,"call",{})
                g.handle_action(h.id,"pause",{})
                await asyncio.sleep(.03)
                self.assertEqual(g.croom["data"]["turn"],r.players[1].id)
                g.handle_action(h.id,"pause",{})
                for _ in range(320):
                    st=g.view(h.id)["classic"]["poker"]
                    if not st["hand_active"]:break
                    if st["turn"]==h.id:
                        g.handle_action(h.id,"call" if st["to_call"] else "check",{})
                    await asyncio.sleep(.015)
                self.assertFalse(g.croom["data"]["hand_active"])
                self.assertIsNotNone(_worker.proc)
                self.assertEqual(sum(p.score for p in r.players),2000)
            finally:
                r.cleanup()
                proc=_worker.proc
                _worker.close()
                if proc is not None:await proc.wait()

    async def test_dead_money_does_not_create_side_pots(self):
        from games import _classic_engine as engine
        r,host,g=setup("poker",5)
        self.addCleanup(r.cleanup)
        g.start()
        seats=g.croom["players"]
        d=g.croom["data"]
        d["board"]=[[v,0] for v in range(10,15)]
        for k,p in enumerate(seats):
            p.update(chips=0, folded=k<3, total_bet=min(4,k+1), hole=[[k+2,1],[k+2,2]])
        engine.pk_showdown(g.croom)
        self.assertEqual([p["amount"] for p in d["result"]["pots"]],[14])
        self.assertEqual([p["chips"] for p in seats],[0,0,0,7,7])
        self.assertEqual([p["hands_won"] for p in seats],[0,0,0,1,1])

    async def test_win_two_pots_counts_once(self):
        from games import _classic_engine as engine
        r,host,g=setup("poker",3)
        self.addCleanup(r.cleanup)
        g.start()
        seats=g.croom["players"]
        d=g.croom["data"]
        d["board"]=[[2,0],[5,1],[6,2],[7,3],[10,2]]
        for k,p in enumerate(seats):
            p.update(chips=0, folded=False, total_bet=[30,60,60][k],
                     hole=[[11+k,1],[11+k,2]])
        engine.pk_showdown(g.croom)
        self.assertEqual([p["amount"] for p in d["result"]["pots"]],[90,60])
        self.assertEqual([p["chips"] for p in seats],[0,0,150])
        self.assertEqual([p["hands_won"] for p in seats],[0,0,1])
