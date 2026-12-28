"""Regression scenarios for the unified party game adapters."""
import unittest

from core.hub import RoomManager
from games import get_factory
from games.base import GameError
from games import _classic_engine as eng


class ClassicScenarios(unittest.TestCase):
    def start_room(self, gid, count):
        r, _ = RoomManager().create_room(gid, get_factory(gid), "玩家1")
        for i in range(2, count + 1):
            r.add_player("玩家" + str(i))
        r.game.start()
        self.room = r
        self.players = r.game.croom["players"]
        self.data = r.game.croom["data"]
        self.ids = [p.id for p in r.players]

    def state(self, i=0):
        return self.room.game.view(self.ids[i])["classic"]

    def act(self, i, action, **params):
        self.room.game.handle_action(self.ids[i], action, params)

    def test_avalon_private_knowledge_and_team(self):
        self.start_room("avalon", 5)
        for i in range(5):
            self.assertEqual([p["id"] for p in self.state(i)["players"] if "role" in p], [self.ids[i]])
            self.act(i, "ready")
        leader = self.data["leader_idx"]
        self.act(leader, "propose", team=self.ids[:2])
        for i in range(5):
            self.act(i, "vote", approve=True)
        for i in range(2):
            self.act(i, "quest", success=True)
        self.assertEqual(self.state()["avalon"]["quest_results"][0]["team"], ["玩家1", "玩家2"])
        self.assertEqual(self.state()["phase"], "propose")
        self.act(0, "back_lobby")
        self.assertEqual(self.state()["avalon"]["knowledge"], [])
        self.assertFalse(any(p["ready"] for p in self.state()["players"]))

    def test_werewolf_night_and_ballot_privacy(self):
        self.start_room("werewolf", 8)
        roles = [p["role"] for p in self.players]
        guard, witch, seer = map(roles.index, ["guard", "witch", "seer"])
        wolves = [i for i, r in enumerate(roles) if r == "wolf"]
        self.act(0, "begin_night")
        self.act(guard, "night_act", target=self.ids[guard])
        self.assertRaises(GameError, self.act, wolves[0], "night_act", target=self.ids[wolves[1]])
        for i in wolves:
            self.act(i, "night_act", target=self.ids[guard])
        self.assertEqual(self.state(witch)["witch"]["tonight_target"], self.players[guard]["name"])
        self.assertNotIn("witch", self.state(guard))
        self.act(witch, "night_act", choice="pass")
        self.act(seer, "night_act", target=self.ids[wolves[0]])
        self.assertTrue(self.state(seer)["seer_result"]["is_wolf"])
        self.assertNotIn("seer_result", self.state(guard))
        self.assertEqual(self.state()["phase"], "day_vote")
        self.act(0, "vote", target=None)
        self.assertIsNone(self.state()["my_vote"])
        self.act(0, "vote", target=self.ids[1])
        self.assertEqual(self.state()["my_vote"], self.ids[1])
        self.assertNotIn("my_vote", self.state(1))
        self.assertRaises(GameError, self.act, 1, "vote", target="absent")

    def test_undercover_hidden_words_and_speaker(self):
        self.start_room("undercover", 5)
        for i in range(5):
            s = self.state(i)
            self.assertEqual(s["speaker"], self.ids[i])
            self.act(i, "next_speaker", speaker=self.ids[i], round=1)
        self.assertEqual(self.state()["phase"], "vote")
        out = next(i for i, p in enumerate(self.players) if p["role"] == "civilian")
        for i in range(5):
            self.act(i, "vote", target=self.ids[out if i != out else (i + 1) % 5])
        s = self.state((out + 1) % 5)
        self.assertEqual(s["round"], 2)
        self.assertNotIn("word", s["players"][out])
        self.assertNotIn(self.players[out]["word"], " ".join(s["log"]))
        self.assertEqual(s["spoken"], 0)
        self.assertNotEqual(s["speaker"], self.ids[out])

    def test_heart_cannot_double_hit(self):
        self.start_room("heart", 3)
        old_card = self.state(1)["players"][0]["card"]
        self.act(0, "hit", score=0)
        self.assertNotIn("card", self.state()["players"][0])
        self.assertNotEqual(self.state(1)["players"][0]["card"], old_card)
        self.assertRaises(GameError, self.act, 0, "hit", score=0)
        self.assertEqual(self.room.players[0].score, 1)

    def test_truth_redraw_until_deck_runs_out(self):
        self.start_room("truth", 3)
        self.assertRaises(GameError, self.act, 0, "draw", kind="truth")
        self.act(0, "spin")
        first = self.state()["current"]
        self.act(0, "draw", kind="truth")
        cards = [self.state()["card"]]
        for _ in range(len(eng.TRUTHS) - 1):
            self.act(0, "redraw")
            cards.append(self.state()["card"])
        self.assertEqual(len(set(cards)), len(eng.TRUTHS))
        self.act(0, "spin")
        self.assertNotEqual(self.state()["current"], first)
        self.assertIsNone(self.state()["card"])
        self.assertRaises(GameError, self.act, 0, "draw", kind="dare", round=1)

    def test_score_undo_reset_and_late_join(self):
        self.start_room("score", 2)
        self.act(0, "add", target=self.ids[1], delta=-7)
        self.act(0, "next_round")
        self.act(0, "reset_scores")
        self.assertRaises(GameError, self.act, 1, "undo_score")
        self.room.add_player("新朋友")
        self.act(0, "undo_score")
        self.assertEqual([p.score for p in self.room.players], [0, -7, 0])
        self.assertEqual(self.state()["round"], 2)
        self.act(0, "undo_score")
        self.act(0, "undo_score")
        self.assertEqual(self.state()["round"], 1)
        self.assertEqual(self.room.players[1].score, 0)

    def test_poker_private_hand_and_automatic_showdown(self):
        self.start_room("poker", 2)
        self.assertEqual([p.score for p in self.room.players], [995, 990])
        self.act(0, "call")
        self.act(1, "check")
        self.assertIn("private_hand", self.state()["players"][0])
        self.assertNotIn("private_hand", self.state(1)["players"][0])
        self.assertNotIn("hole", self.state(1)["players"][0])
        self.act(1, "allin")
        self.assertFalse(self.state()["poker"]["can_raise"])
        self.act(0, "call")
        self.assertFalse(self.state()["poker"]["hand_active"])
        self.assertEqual(sum(p.score for p in self.room.players), 2000)
        self.assertIn("hand_name", self.state(1)["players"][0])

    def test_poker_short_raise_and_uncalled_chips(self):
        self.start_room("poker", 3)
        self.players[1]["chips"] = 20  # small blind stack is 25
        self.act(0, "raise", amount=20)
        self.act(1, "allin")
        self.act(2, "call")
        self.assertFalse(self.state()["poker"]["can_raise"])
        self.assertRaises(GameError, self.act, 0, "raise", amount=100)
        self.act(0, "call")
        self.act(2, "allin")
        self.act(0, "fold")
        self.assertEqual(sum(p.score for p in self.room.players), 2025)
        self.assertEqual(self.state()["poker"]["pot"], 75)
        self.assertEqual(len(self.state()["poker"]["result"]["pots"]), 1)


if __name__ == "__main__":
    unittest.main()
