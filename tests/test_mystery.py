"""State transitions and data boundaries in the three deduction games."""
import unittest
from core.hub import Room
from games import get_factory
from games.base import GameError


class MysteryTests(unittest.TestCase):
    def setup_game(self, game="undercover", n=4, **options):
        r = Room("TEST", game, get_factory(game), options)
        self.addCleanup(r.cleanup)
        self.ids = [r.add_player("座位"+str(i)).id for i in range(n)]
        self.game = r.game
        self.game.start()
        self.data = self.game.croom["data"]

    def view(self, i=0):
        return self.game.view(self.ids[i])["classic"]

    def do(self, i, op, **kw):
        self.game.handle_action(self.ids[i], op, kw)

    def test_random_start_not_blank_and_privacy(self):
        for n in range(4,16):
            self.setup_game(n=n, blank="on", pack="places")
            players = self.game.croom["players"]
            blank = next(i for i,p in enumerate(players) if p["role"] == "blank")
            self.assertNotEqual(self.ids[blank], self.view()["speaker"])
            self.assertEqual(self.view(blank)["players"][blank]["word"], "")
            seen = set()
            for j in range(n):
                v = self.view(j)
                self.assertFalse(any(p.get("role") for p in v["players"]))
                self.assertEqual(len([p for p in v["players"] if "word" in p]),1)
                who = self.ids.index(v["speaker"])
                seen.add(who)
                self.do(who, "next_speaker", speaker=v["speaker"], round=1, clue="有空的时候去")
            self.assertEqual(len(seen),n)
            for i in range(n):
                self.do(i, "vote", target=self.ids[blank if i != blank else (i+1)%n])
            v = self.view()
            self.assertEqual(v["phase"], "last_guess")
            self.assertEqual(len(v["ballots"][0]["clues"]),n)
            self.assertNotIn("pair",v)
            self.assertRaises(GameError, self.do, (blank+1)%n, "guess_word", word=self.data["pair"][0])
            self.assertRaises(GameError, self.do, blank, "guess_word", word="")
            self.do(blank, "guess_word", word=self.data["pair"][0])
            self.assertEqual(self.view()["winner_key"],"spy")
            self.assertRaises(GameError, self.do, blank, "guess_word", word=self.data["pair"][0])

    def test_runoff_and_stale_controls(self):
        self.setup_game(tie="revote")
        initial=self.view()
        self.do(0,"to_vote")
        first=self.view()
        votes = [1,0,0,1]
        for i,target in enumerate(votes):
            self.do(i, "vote", target=self.ids[target], epoch=first["epoch"])
        runoff = self.view()
        self.assertEqual(runoff["runoff"],self.ids[:2])
        self.assertTrue(runoff["last_ballot"]["again"])
        self.assertRaises(GameError, self.do, 0, "vote", target=self.ids[1], epoch=first["epoch"])
        self.assertRaises(GameError, self.do, 0, "vote", target=self.ids[2])
        self.assertFalse(self.data["votes"])
        for i,target in enumerate(votes):
            self.do(i,"vote", target=self.ids[target], epoch=runoff["epoch"])
        self.assertEqual(self.view()["phase"],"describe")
        self.assertFalse(self.view()["runoff"])
        self.assertTrue(self.view()["last_ballot"]["revote"])
        self.assertEqual(self.view()["round"],2)
        self.game.start()
        self.assertRaises(GameError, self.do, 0, "to_vote", stamp=initial["stamp"])
        self.assertFalse(self.view()["ballots"])

    def test_anonymous_tallies_bounded(self):
        self.setup_game("werewolf",tie="revote",n=6)
        self.do(0, "begin_night")
        for j in range(28):
            while self.view()["phase"]!="day_vote":
                self.do(0,"force_next")
            for i in range(6):
                self.do(i,"vote",target=self.ids[(i+1)%6])
            self.assertEqual(len(self.view()["runoff"]),6)
            for i in range(6):
                self.do(i,"vote",target=None)
                self.assertNotIn("votes", self.view())
        self.assertEqual(len(self.view()["ballots"]),24)
        self.assertEqual(self.view()["last_ballot"]["skip"],6)
        self.assertNotIn("voters",self.view()["last_ballot"])

    def test_proposal_public_after_last_vote_only(self):
        self.setup_game("avalon",5)
        self.do(0,"force_propose")
        captain = self.data["leader_idx"]
        self.do(captain,"propose",team=self.ids[:2])
        for i in range(5):
            self.assertEqual(self.view()["avalon"]["decisions"],[])
            self.do(i,"vote",approve=i!=0)
        self.assertEqual(self.view()["avalon"]["decisions"],
                         [{"quest":1, "captain":captain+1,"crew":[1,2],"yes":[2,3,4,5],"approved":True}])
        for i in range(2):
            self.do(i,"quest",success=True)
            self.assertNotIn("quest_votes",self.view()["avalon"])

    def test_host_action_cannot_skip_new_phase(self):
        self.setup_game("werewolf",8)
        self.do(0,"begin_night")
        key=self.view()["epoch"]
        self.do(0,"force_next",epoch=key)
        self.assertRaises(GameError,self.do,0,"force_next",epoch=key)
        self.assertEqual(self.view()["phase"],"night_wolf")
