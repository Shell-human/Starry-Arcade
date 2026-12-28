"""Party-mode tests separate from the original rules and end-to-end browser runs."""
import unittest

from core.hub import RoomManager
from games import _classic_engine as eng, get_factory
from games.base import GameError


class SocialRounds(unittest.TestCase):
    def table(self, gid, n, **settings):
        self.room, host = RoomManager().create_room(gid, get_factory(gid), "主角")
        for i in range(1, n):
            self.room.add_player(f"朋友{i}")
        self.game = self.room.game
        self.ids = [p.id for p in self.room.players]
        if settings:
            self.game.set_options(host.id, settings)
        self.game.start()

    def view(self, seat=0):
        return self.game.view(self.ids[seat])["classic"]

    def act(self, seat, cmd, **kwargs):
        self.game.handle_action(self.ids[seat], cmd, kwargs)

    def test_sync_blind_reveal_and_fair_cycle(self):
        self.table("truth", 3, mode="sync")
        ids = []
        for k in range(1, 5):
            self.act(0, "spin", round=k-1)
            ids.append(self.view()["current"])
            self.act(0, "answer", choice=1, round=k)
            self.assertIsNone(self.view(2)["sync"]["mine"])
            self.assertIsNone(self.view(2)["sync"]["result"])
            self.assertNotIn("choices", self.view(2))
            self.act(0, "answer", choice=0, round=k)
            for i in (1, 2):
                self.act(i, "answer", choice=0, round=k)
            reveal = self.view(2)["sync"]["result"]
            self.assertEqual(reveal["matched"], 2)
            self.assertEqual(reveal["counts"], [2, 0])
            self.assertRaises(GameError, self.act, 0, "answer", choice=1)
            self.assertRaises(GameError, self.act, 0, "spin", round=k-1)
        self.assertEqual(set(ids[:3]), set(self.ids))
        self.assertNotEqual(ids[2], ids[3])
        self.assertEqual(self.view()["sync"]["synced"], 8)

    def test_late_join_and_partial_reveal(self):
        self.table("truth", 3, mode="sync")
        self.act(0, "spin")
        self.ids.append(self.room.add_player("新朋友").id)
        self.assertFalse(self.view(3)["sync"]["can_answer"])
        self.assertRaises(GameError, self.act, 3, "answer", choice=0)
        cur = self.ids.index(self.view()["current"])
        for seat in range(3):
            if seat != cur:
                self.act(seat, "answer", choice=1)
        self.assertRaises(GameError, self.act, 0, "reveal_sync")
        self.act(0, "spin")
        self.assertTrue(self.view(3)["sync"]["can_answer"])
        cur = self.ids.index(self.view()["current"])
        self.act(cur, "answer", choice=0)
        self.act((cur + 1) % 4, "answer", choice=1)
        self.act(0, "reveal_sync")
        self.assertEqual(self.view()["sync"]["result"]["matched"], 0)
        self.assertEqual(self.view()["sync"]["result"]["total"], 1)

    def test_three_hits_reveal_replay_and_no_duplicates(self):
        for pack in eng.HEART_PACKS:
            self.table("heart", 15, pack=pack, mode="three")
            self.assertFalse(self.game.allow_midgame_join)
            for hit in range(3):
                cards = [p["card"] for p in self.game.croom["players"]]
                self.assertEqual(len(set(cards)), 15)
                self.assertTrue(set(cards).issubset(eng.HEART_PACKS[pack]))
                self.assertNotIn("card", self.view()["players"][0])
                self.act(0, "hit", score=hit)
                self.assertEqual(self.view()["last_hit"]["card"], cards[0])
            self.assertEqual(self.game.phase, "ended")
            self.assertTrue(all("card" in p for p in self.view()["players"]))
            self.game.start()
            self.assertNotIn("card", self.view()["players"][0])
            self.assertEqual(self.view()["settings"]["pack"], pack)
            self.assertTrue(all(not p.score for p in self.room.players))

    def test_heart_voice_late_join(self):
        self.table("heart", 3, pack="voice")
        self.ids.append(self.room.add_player("新玩家").id)
        self.assertIn(self.view()["players"][3]["card"], eng.VOICE_CARDS)
        self.assertNotIn("card", self.view(3)["players"][3])
        self.assertRaises(GameError, self.act, 1, "finish_scores")

    def test_undercover_clues_and_tie_do_not_leak_votes(self):
        self.table("undercover", 4, pack="close")
        previous = set(self.game.croom["data"]["pair"])
        secret = self.view()["players"][0]["word"]
        self.assertRaises(GameError, self.act, 0, "next_speaker", speaker=self.ids[0],
                          round=1, clue=" ".join(secret))
        self.act(0, "next_speaker", speaker=self.ids[0], round=1, clue="常见的事")
        self.assertEqual(self.view(1)["clues"][0], {"name": "主角", "text": "常见的事"})
        self.assertRaises(GameError, self.act, 0, "next_speaker", speaker=self.ids[1],
                          round=1, clue="冒名")
        self.act(0, "to_vote")
        for i in range(4):
            self.assertIsNone(self.view()["last_ballot"])
            self.act(i, "vote", target=self.ids[(i + 1) % 4])
        self.assertEqual(self.view()["round"], 2)
        self.assertTrue(self.view()["last_ballot"]["tied"])
        self.assertEqual(self.view()["clues"], [])
        self.game.start()
        self.assertNotEqual(previous, set(self.game.croom["data"]["pair"]))

    def test_lower_score_wins_undo_round_and_reset(self):
        self.table("score", 3, order="low")
        for _ in range(9):
            self.act(0, "add", target=self.ids[1], delta=-2)
            self.act(0, "next_round")
        self.assertEqual(len(self.view()["rounds"]), 8)
        self.assertEqual(self.view()["rounds"][-1]["deltas"][self.ids[1]], -2)
        self.assertEqual(self.view()["players"][1]["delta"], 0)
        self.act(0, "reset_scores")
        self.assertEqual(self.view()["rounds"], [])
        self.act(0, "undo_score")
        self.act(0, "undo_score")
        self.assertEqual(self.view()["players"][1]["delta"], -2)
        self.act(0, "finish_scores")
        self.assertIn("朋友1", self.view()["winner"])
        self.assertEqual(self.room.players[1].score, -18)
        self.game.start()
        self.assertEqual(self.view()["settings"]["order"], "low")
        self.assertEqual(self.view()["rounds"], [])

    def test_uncontested_returns_unmatched_chips_without_hole_reveal(self):
        self.table("poker", 2)
        self.act(0, "raise", amount=500)
        self.act(1, "fold")
        s = self.view(1)
        self.assertNotIn("hole", s["players"][0])
        self.assertEqual(s["poker"]["pot"], 20)
        self.assertEqual(s["poker"]["result"]["pots"][0]["amount"], 20)
        self.assertEqual([p["hand_delta"] for p in s["players"]], [10, -10])
        self.assertEqual(sum(p["chips"] for p in s["players"]), 2000)

    def test_kicker_selection(self):
        board = [[13, 2], [8, 0], [9, 3], [3, 0], [6, 0]]
        hand = [[13, 3], [11, 2]]
        five = eng.pk_best_five(board + hand)
        self.assertEqual([r for r, s in five], [13, 13, 11, 9, 8])
        self.assertEqual(eng.pk_eval5(five), eng.pk_eval(board + hand)[0])

    def test_avalon_failed_team_and_fifth_rejection(self):
        self.table("avalon", 5)
        for i in range(5):
            self.act(i, "ready")
        for _ in range(5):
            leader = next(i for i, p in enumerate(self.view()["players"]) if p["is_leader"])
            self.act(leader, "propose", team=self.ids[:2])
            for i in range(5):
                self.act(i, "vote", approve=False)
        self.assertIn("邪恶", self.view()["winner"])
        self.assertEqual(self.view()["phase"], "ended")
        self.game.start()
        self.assertEqual(self.view()["avalon"]["reject_count"], 0)

    def test_seer_history_is_private(self):
        self.table("werewolf", 7)
        roles = [p["role"] for p in self.game.croom["players"]]
        seer, guard = roles.index("seer"), roles.index("guard")
        self.act(0, "begin_night")
        for night in range(2):
            while self.game.phase != "night_seer":
                self.act(0, "force_next")
            self.act(seer, "night_act", target=self.ids[guard])
            self.assertEqual(len(self.view(seer)["checks"]), night + 1)
            self.assertNotIn("checks", self.view(guard))
            self.act(0, "force_next")
