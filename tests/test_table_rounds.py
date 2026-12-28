"""Post-game playback, room isolation, challenge timers and card regression cases."""
import asyncio
import unittest
from unittest.mock import patch

from core.hub import RoomManager
from games import get_factory
from desk_patterns import hints
from games.minesweeper import CHALLENGE_SECONDS


def make_table(game_id, count=2, **options):
    room, _ = RoomManager().create_room(game_id, get_factory(game_id), "一", options=options)
    for n in range(1, count):
        room.add_player(str(n + 1))
    room.game.start()
    return room.game


class ReplayTest(unittest.TestCase):
    def test_undo_editing_and_restart(self):
        for game in ("gomoku", "connect4"):
            board = make_table("board", subgame=game)
            pid = board._cur_pid()
            board.handle_action(pid, "move", {"c": 2, "r": 4})
            board.handle_action(pid, "undo", {})
            self.assertEqual(board.view(pid)["move_count"], 0)
            self.assertFalse(board.moves)
            for i in range(9 if game == "gomoku" else 7):
                self.assertNotIn("replay", board.view(pid))
                board.handle_action(board._cur_pid(), "move", {"c": i // 2, "r": 7 + i % 2})
            self.assertEqual(board.phase, "ended")
            review = board.view(pid)["replay"]
            self.assertEqual(len(review["moves"]), i + 1)
            for m in review["moves"]:
                r, c = m["coords"]
                self.assertEqual(review["opening"][r][c], -1)
                self.assertEqual(board.board[r][c], m["side"])
            board.start()
            self.assertFalse(board.moves)
            self.assertNotIn("replay", board.view(pid))

    def test_xiangqi_recorded_capture(self):
        g = make_table("board", subgame="xiangqi")
        for y, x, r, c in ((7,1,7,4),(2,7,3,7),(7,4,3,4),(2,1,3,1),(7,7,5,7),
                           (0,2,2,0),(5,7,4,7),(0,6,2,8),(4,7,4,4)):
            g.handle_action(g._cur_pid(), "move", {"r1": y, "c1": x, "r2": r, "c2": c})
        self.assertEqual(g.phase, "ended")
        record = g.view(g.order[0])["replay"]
        self.assertEqual(record["moves"][2]["capture"], "p")
        self.assertEqual(record["opening"][3][4], "p")
        self.assertEqual(g.board[3][4], "C")

    def test_othello_log_rebuilds_the_exact_final_board(self):
        g = make_table("board", subgame="othello")
        while g.phase != "ended":
            pid = g._cur_pid()
            r, c = g.view(pid)["valid_moves"][0]
            g.handle_action(pid, "move", {"r": r, "c": c})
        log = g.view(pid)["replay"]
        board = [row[:] for row in log["opening"]]
        for m in log["moves"]:
            self.assertTrue(m["flips"])
            for r, c in [m["coords"]] + m["flips"]:
                board[r][c] = m["side"]
        self.assertEqual(board, g.board)

    def test_ship_locations_stay_hidden_during_play(self):
        g = make_table("board", subgame="battleship")
        for pid in g.order:
            g.handle_action(pid, "ready", {})
        first, other = g.order
        for ship in g.bs_ships[other]:
            for r, c in ship["cells"]:
                state = g.view(first)
                self.assertNotIn("opp_ships", state)
                self.assertNotIn("replay", state)
                g.handle_action(first, "fire", {"r":r,"c":c})
        final = g.view(first)
        self.assertEqual(len(final["replay"]["moves"]), 17)
        self.assertIsNone(final["replay"]["opening"])
        self.assertEqual(final["opp_remaining"], 0)


class TimedMinesTest(unittest.IsolatedAsyncioTestCase):
    async def test_no_clock_before_first_dig_and_timer_expiry(self):
        with patch.dict(CHALLENGE_SECONDS, {"easy": 0.02}):
            g = make_table("minesweeper", mode="challenge", diff="easy")
        p = g.room.players[0].id
        g.handle_action(p,"flag",{"r":1,"c":1})
        self.assertFalse(g.tasks)
        g.handle_action(p,"reveal",{"r":0,"c":0})
        self.assertNotIn(-4, sum(g.view(p)["grid"], []))
        await asyncio.wait_for(g.tasks[0], timeout=1)
        self.assertEqual(g.phase,"ended")
        self.assertTrue(g.winner["timeout"])
        self.assertEqual(g.view(p)["grid"][1][1],-5)
        self.assertEqual(sum(row.count(-4) for row in g.view(p)["grid"]),20)
        self.assertEqual(sum(person.score for person in g.room.players),0)
        g.start()
        self.assertFalse(g.timed_out)
        self.assertFalse(g.started_at)
        self.assertFalse(g.tasks)
        g.room.cleanup()

    async def test_deadline_precedes_click_and_cannot_award_twice(self):
        g=make_table("minesweeper",mode="challenge",diff="medium")
        pid=g.room.players[0].id
        g.handle_action(pid,"reveal",{"r": 1,"c": 3})
        g.started_at -= g.time_limit + 1
        g.handle_action(pid,"flag",{"r": 2,"c": 2})
        self.assertTrue(g.timed_out)
        before=len(g.room.chat)
        g._expire()
        self.assertEqual(len(g.room.chat),before)
        g.room.cleanup()

    async def test_classic_modes_have_no_timer(self):
        for mode in ("coop","race"):
            g=make_table("minesweeper",mode=mode)
            g.handle_action(g.room.players[0].id,"reveal",{"r": 3,"c": 3})
            self.assertEqual(g.time_limit,0)
            self.assertFalse(g.tasks)


class CardsTest(unittest.TestCase):
    def test_varied_hint_cycles(self):
        ranks=[3,3,4,4,5,5,6,6,7,7,8,9,10,10,10,10,16,17]
        for prev in ([], [3,3], [3,4,5,6,7]):
            choices,last = hints(ranks,prev)
            self.assertGreater(len(choices),2)
            seen=set()
            for cards,pattern in choices:
                self.assertNotIn(cards,seen)
                seen.add(cards)
                if last and pattern["kind"] not in ("bomb", "rocket"):
                    self.assertEqual(pattern["kind"],last["pattern"]["kind"])
                    self.assertGreater(pattern["main"],last["pattern"]["main"])
                    self.assertEqual(pattern["size"],last["pattern"]["size"])

    def test_score_deltas_reset_each_round(self):
        from test_extended import ddz_round
        asyncio.run(ddz_round())

    def test_repeat_uses_pre_double_stake(self):
        g=make_table("blackjack",1)
        p=g.room.players[0].id
        g.shoe=[{"r":"6","s":"♠"}]*40
        g.handle_action(p,"bet",{"amount":50})
        g.handle_action(p,"double",{})
        self.assertEqual(g.bets[p],100)
        g.start()
        self.assertEqual(g.view(p)["last_bet"],50)


if __name__=="__main__":
    unittest.main()
