"""Ink history, private prompts, stale turns and bounded public replays."""
import json
import unittest
import zlib
from unittest.mock import AsyncMock, patch

from core.hub import Room
from games import get_factory
from games.base import GameError


class DrawingTest(unittest.IsolatedAsyncioTestCase):
    def game(self,key="draw_guess"):
        room=Room("TEST",key,get_factory(key),{})
        self.addCleanup(room.cleanup)
        for i in range(3):
            p=room.add_player(str(i))
            p.connected=True
        room.broadcast_event=AsyncMock()
        room.send_event=AsyncMock()
        g=room.game
        g.start()
        if key=="draw_guess":
            g._start_drawing(g.word_choices[0])
            self.pen=g._cur_drawer()
            self.others=[p.id for p in room.players if p.id!=self.pen]
            self.raw=lambda kind,**kw:g.handle_raw(self.pen,{"type":kind,**kw})
        return g

    async def test_history_across_clear(self):
        g=self.game()
        self.raw("strokes",items=[{"gid":4},{"gid":4},{"gid":5}])
        self.raw("draw_clear")
        self.assertTrue(g.view(self.pen)["undo"])
        self.assertEqual(g.strokes,[])
        self.raw("stroke",gid=6)
        self.raw("draw_undo")
        self.raw("draw_undo")
        self.assertEqual([s["gid"] for s in g.strokes],[4,4,5])
        self.raw("draw_undo")
        self.assertEqual([s["gid"] for s in g.strokes],[4,4])
        for i in range(3):
            self.raw("draw_redo")
        self.assertEqual([s["gid"] for s in g.strokes],[6])
        self.raw("draw_clear")
        self.raw("draw_undo")
        self.raw("draw_undo")
        self.raw("draw_undo")
        self.assertEqual(g.strokes,[])
        self.raw("stroke",gid=7)
        self.assertFalse(g.view(self.pen)["redo"])

    async def test_limits_and_shape(self):
        g=self.game()
        for i in range(149):
            self.raw("strokes",items=[{"gid":i}]*40)
        self.raw("strokes",items=[{"gid":149}]*39)
        self.raw("strokes",items=[{"gid":150,"x2":1020,"y2":-4,"shape":"oval","solid":True,
                                    "c":"arbitrary text","w":478},{"gid":151}])
        self.assertEqual(len(g.strokes),6000)
        self.assertEqual(g.strokes[-1],{"x1":0,"y1":0,"x2":1000,"y2":0,"shape":"oval",
                                        "solid":True,"w":32,"c":"#111","gid":150})
        self.assertEqual(g.room.broadcast_event.call_args.args[0]["items"],[g.strokes[-1]])
        self.raw("stroke",gid=201)
        self.assertEqual(g.revision,151)
        self.assertEqual(g.room.broadcast_event.call_count,151)
        self.raw("draw_undo")
        self.assertEqual(len(g.strokes),5999)
        self.raw("stroke",gid=202)
        self.assertEqual(g.view(self.others[0])["strokes"][-1]["gid"],202)

    async def test_consistent_and_confidential(self):
        g=self.game()
        for invalid in [None,[],[False],[{"x1":"nan"}],[{"y2":float("inf")}],[{}]*41]:
            with self.assertRaises(GameError):
                self.raw("strokes",items=invalid)
        self.raw("stroke",turn="old")
        g.handle_raw(self.others[0],{"type":"stroke","gid":123})
        self.assertFalse(g.strokes)
        self.raw("stroke",gid=74,shape="rect")
        before=list(g.strokes)
        self.raw("draw_clear",turn="old")
        self.assertEqual(g.strokes,before)
        self.assertFalse(g.view(self.others[0])["album"])
        self.assertFalse(g.view(self.others[0])["word"])
        g.handle_action(self.others[0],"guess",{"text":"我猜是"+g.word})
        self.assertNotIn(g.word,json.dumps(g.room.chat,ensure_ascii=False))
        g.handle_action(self.others[0],"guess",{"text":g.word})
        self.assertEqual(g.phase,"drawing")
        self.assertFalse(g.view(self.others[1])["word"])
        g.handle_action(self.others[1],"guess",{"text":g.word})
        self.assertEqual(g.phase,"reveal")
        self.raw("draw_album",turn=g.turn)
        self.assertEqual(g.room.send_event.call_count,1) # prior note only
        g.phase="ended"
        self.assertIsNone(g.view(self.pen)["drawer_id"])
        self.assertEqual(g.view(self.others[1])["album"][0]["hits"],2)
        self.assertEqual(json.loads(zlib.decompress(g.originals[g.turn])),before)
        self.raw("draw_album",turn=g.turn)
        self.assertEqual(g.room.send_event.call_args.args[1]["strokes"],before)
        turn=g.turn
        g.start()
        self.assertNotEqual(g.turn,turn)
        self.assertFalse(g.originals)
        self.assertFalse(g.album)
        with self.assertRaises(GameError):
            g.handle_action(g._cur_drawer(),"choose_word",{"turn":turn,"word":g.word_choices[0]})

    async def test_relay_step_owns_its_prompt(self):
        g=self.game("gartic")
        previous=g.book
        g.start()
        with self.assertRaises(GameError):
            g.handle_action(g.order[0],"submit",{"book":previous,"content":"第二本"})
        for s in range(g.total_steps):
            for pid in g.order:
                if s:
                    self.assertEqual(set(g.view(pid)["prompt_item"]),{"kind","content"})
                self.assertNotIn('all_chains',g.view(pid))
                image='data:image/png;base64,YWJj'
                g.handle_action(pid,'submit',{'step':s+1,'content':image if s==1 else "向日葵"})
        self.assertEqual(g.phase,"showcase")
        host=g.room.host_id
        for i in range(2):
            g.handle_action(host,"next_reveal",{"book":g.book,"page":[0,0]})
        self.assertEqual(len(g.view(host)["show_items"]),2)
        self.assertNotIn("all_chains",g.view(host))

    async def test_no_guess_has_no_winning_seats(self):
        g = self.game()
        g.round_num, g.drawer_idx = g.total_rounds, len(g.order) - 1
        g._cancel_timer()
        g.phase = "reveal"
        with patch("asyncio.sleep", new=AsyncMock()):
            await g._next_after_delay(g.round_num, g.drawer_idx)
        self.assertEqual(g.phase, "ended")
        self.assertEqual(g.winner, {"name": "本局无人猜中", "id": None, "ids": []})
        self.assertTrue(all(not p.score for p in g.room.players))

    async def test_story_photos_are_requested_by_current_page(self):
        g = self.game("gartic")
        for i in range(3, 12):
            g.room.add_player(str(i))
        g.start()
        self.assertEqual(g.total_steps, 6)
        seat, host = g.order[1], g.room.host_id
        image = "data:image/png;base64," + "a" * 590_000

        def request(chain, page, book=g.book, player=seat):
            self.assertTrue(g.handle_raw(player, {
                "type": "gartic_picture", "book": book, "chain": chain, "page": page
            }))

        for step in range(g.total_steps):
            for pid in g.order:
                request(0, 1)
                g.handle_action(pid, "submit", {"step": step + 1, "content": image if step % 2 else "一朵云"})
                if g.step == step and g.phase in ("guess", "draw"):
                    self.assertNotIn("prompt_item", g.view(pid))
        self.assertEqual(g.phase, "showcase")
        request(0, 1)
        g.handle_action(host, "next_reveal", {})
        for arguments in [(0, 3), (1, 1), (0, -1), (0, 0), (0, True), (0, []), (-1, 1), (99, 1)]:
            request(*arguments)
        request(0, 1, book="stale")
        request(0, 1, player="outside")
        self.assertEqual(g.room.send_event.call_count, 0)
        visible = g.view(seat)["show_items"]
        self.assertEqual(len(visible), 2)
        self.assertTrue(visible[-1]["has_image"])
        self.assertNotIn("data:image/", json.dumps(visible))
        request(0, 1)
        g.room.send_event.assert_called_once_with(seat, {
            "type": "gartic_picture", "book": g.book, "chain": 0, "page": 1, "content": image
        })
        g.handle_action(host, "select_chain", {"index": 11})
        request(0, 1)
        self.assertEqual(g.room.send_event.call_count, 1)
        g.handle_action(host, "next_reveal", {})
        self.assertEqual(g.phase, "ended")
        snapshot = g.view(seat)
        self.assertEqual(len(snapshot["all_chains"]), 12)
        self.assertLess(len(json.dumps(snapshot).encode()), 16 * 1024)
        request(11, 5)
        self.assertEqual(g.room.send_event.call_count, 2)
        self.assertEqual(g.room.send_event.call_args.args[1]["content"], image)
        previous = g.book
        g.start()
        request(11, 5, previous)
        self.assertEqual(g.room.send_event.call_count, 2)
