"""Public rule outcomes for team rescue, timed stars, new skills and maps."""
from unittest import IsolatedAsyncioTestCase
from collections import deque
from core.hub import Room
from games import get_factory
from games.base import GameError
from games.bomberman import ARENAS, SKILLS, SPAWNS, DIRS, STAR_TIME, STAR_GOAL, TRAP_SECONDS


class Water(IsolatedAsyncioTestCase):
    def room(self,n,**kw):
        r=Room('LOCAL','bomberman',get_factory('bomberman'),kw)
        self.addCleanup(r.cleanup)
        ids=[r.add_player(f'泳者{i}').id for i in range(n)]
        self.r=r
        self.g=r.game
        self.ids=ids
        return r.game

    def start(self,n,**kw):
        g=self.room(n,**kw)
        g.start()
        g.cleanup()
        return tuple(g.actors.values())

    def tick(self,n=1):
        for _ in range(n):
            self.g._step(1/30)
            self.g.events.clear()

    def swim_from_spawn(self, *actors):
        starts = {a["id"]: a["x"] for a in actors}
        for pid, x in starts.items():
            self.g.handle_raw(pid, dict(type="bm_input", dx=1 if x < 6 else -1))
        self.tick()
        for pid, x in starts.items():
            self.g.handle_raw(pid, dict(type="bm_input", dx=0))
            self.assertNotEqual(self.g.actors[pid]["x"], x)

    async def test_extra_arenas(self):
        g=self.room(6)
        self.assertGreaterEqual(len(ARENAS),9)
        self.assertEqual(len(ARENAS),len(set(arena[2] for arena in ARENAS.values())))
        for key in ARENAS:
            g.options["arena"]=key
            for _ in range(20):
                g._build_map()
                blocks={(r,c) for r,row in enumerate(g.grid) for c,v in enumerate(row) if v!=1}
                todo=deque([(1,1)])
                while todo:
                    r,c=todo.popleft()
                    if (r,c) in blocks:
                        blocks.remove((r,c))
                        todo.extend((r+dr,c+dc) for dr,dc in DIRS)
                self.assertFalse(blocks,key)
                for c,r in SPAWNS:
                    area=g._blast_cells(r,c,2)
                    step=g._bfs_next_step((r,c),lambda y,x:(y,x) not in area,set(),limit=6)
                    self.assertIsNotNone(step,key)

    async def test_team_swap_and_ready(self):
        g=self.room(3,mode="relay",skills="bad",close=34)
        self.assertEqual((g.options["skills"],g.options["close"],g.min_players),(True,70,4))
        self.assertRaises(GameError,g.start)
        fourth=self.r.add_ai().id
        a,b,c=self.ids
        self.assertEqual(g._team(a),g._team(c))
        self.assertRaises(GameError,g.handle_action,a,"swap",dict(a=a,b=c))
        self.assertRaises(GameError,g.handle_action,b,"swap",dict(a=b,b=c))
        g.handle_action(a,"swap",dict(a=b,b=c))
        self.assertEqual(g._team(a),g._team(b))
        fifth=self.r.add_ai().id
        self.assertEqual(g.min_players,6)
        self.assertRaises(GameError,g.start)
        self.r.remove_player(fifth)
        self.assertEqual(g.min_players,4)
        g.start()
        self.assertEqual(g.actors[b]["y"],g.actors[a]["y"])
        self.assertEqual(g.actors[fourth]["y"],g.actors[c]["y"])
        self.assertRaises(GameError,g.handle_action,a,"swap",dict(a=b,b=c))
        self.assertEqual(g.view(c)["teams"][c],g.view(c)["my_team"])

    async def test_shielded_rescue_and_tag(self):
        a,b,c,d=self.start(4,mode="relay")
        g=self.g
        self.swim_from_spawn(b, d)
        g._trap(a,b["id"])
        origin=a["x"]
        g.handle_raw(a["id"],dict(type="bm_input",dx=1,bomb=True,skill=True))
        self.tick(12)
        self.assertEqual((a["x"],a["guard"],a["placed"]),(origin,0,0))
        c.update(x=origin,y=a["y"])
        self.tick()
        self.assertEqual((c["rescues"],a["trap"],c["level"]),(1,0,2))
        self.assertGreater(a["guard"],1)
        self.tick(45)
        g._trap(a,b["id"])
        c["x"]=4.5
        d.update(x=origin,y=a["y"])
        self.tick(13)
        self.assertFalse(a["alive"])
        self.assertEqual((b["kills"],d["kills"]),(0,1))
        g._trap(c,d["id"])
        self.tick()
        self.assertEqual(g.phase,"ended")
        self.assertEqual(set(g.winner["ids"]),{d["id"],b["id"]})
        self.assertEqual([p.score for p in self.r.players],[0,10,0,10])
        self.tick()
        self.assertEqual([p.score for p in self.r.players],[0,10,0,10])

    async def test_trap_timeout_and_draw(self):
        a,b,c,d=self.start(4,mode="relay")
        g=self.g
        g._trap(a,b["id"])
        self.tick(int(TRAP_SECONDS*30)+1)
        self.assertEqual((a["alive"],b["kills"]),(False,1))
        for o in [b,c,d]:
            g._trap(o,o["id"])
        self.tick()
        self.assertEqual(g.winner["ids"],[])
        self.assertTrue(all(not p.score for p in self.r.players))

    async def test_multiple_release_and_protection(self):
        a,b,c=self.start(3,mode="stars")
        g=self.g
        g._place_bomb(a)
        g._die(a,b["id"])
        g._die(c,c["id"])
        self.assertEqual((a["points"],b["points"],c["points"]),(0,2,0))
        g.handle_raw(a["id"],dict(type="bm_input",dx=1,bomb=True))
        self.tick(68)
        self.assertTrue(a["alive"] and c["alive"] and a["guard"]>1)
        for p in [a,c]:
            self.assertNotIn((int(p["y"]),int(p["x"])),g._danger_cells())
        self.assertEqual(a["placed"],1)
        self.assertEqual(g.phase,"playing")
        self.assertEqual(a["deaths"],1)
        self.assertTrue(g.stars)
        r,col=next(iter(g.stars))
        a.update(x=col+.5,y=r+.5,points=STAR_GOAL-1)
        self.tick()
        self.assertEqual((a["stars"],a["points"],g.winner["id"]),(1,STAR_GOAL,a["id"]))

    async def test_shared_podium_and_clock(self):
        a,b,c=self.start(3,mode="stars",skills=False)
        g=self.g
        self.swim_from_spawn(a, b, c)
        a["points"]=b["points"]=4
        c["points"]=3
        g.elapsed=STAR_TIME-.02
        self.tick()
        self.assertEqual(g.shrink_idx,0)
        self.assertEqual(set(g.winner["ids"]),{a["id"],b["id"]})
        self.assertEqual([p.score for p in self.r.players],[10,10,0])

    async def test_select_skill_and_replay(self):
        g=self.room(2,arena="orbit")
        a,b=self.ids
        self.assertGreaterEqual(len(SKILLS),4)
        for key in list(SKILLS):
            g.handle_action(a,"pick_skill",dict(value=key))
            self.assertEqual(g.view(a)["my_pick"],key)
            self.assertEqual(g.view(b)["my_pick"],"guard")
        self.assertRaises(GameError,g.set_options,b,dict(arena="petal"))
        self.assertRaises(GameError,g.set_options,a,dict(skills=1))
        g.handle_action(a,"pick_skill",dict(value="pulse"))
        g.set_options(a,dict(close=45))
        g.start()
        before=g.round_id
        g.handle_raw(a,dict(type="bm_input",bomb=True,skill=True,round=before))
        self.tick()
        actor=g.actors[a]
        self.assertEqual(g.bombs[0]["range"],actor["flame"]+2)
        self.assertTrue(g._snapshot()["bombs"][0]["strong"])
        self.assertFalse(actor["charged"])
        self.assertGreater(actor["cd"],10)
        self.assertEqual(g._snapshot()["sudden_in"],45)
        g.start()
        g.handle_raw(a,dict(type="bm_input",dx=1,bomb=True,skill=True,round=before))
        self.tick()
        self.assertNotEqual(g.round_id,before)
        self.assertFalse(g.bombs)
        self.assertEqual(g.actors[a]["x"],1.5)

    async def test_charge_does_not_destroy_barrier(self):
        a,b=self.start(2)
        g=self.g
        a.update(skill="pulse")
        b.update(x=2.5,y=1.5)
        g._place_bomb(b)
        g._skill(a)
        g._walk(a,1,0,5)
        self.assertLess(a["x"],1.73)
        g._place_bomb(a)
        self.assertFalse(a["charged"])
        g._walk(a,1,0,4)
        self.assertLess(a["x"],1.73)
        self.assertEqual(g.bombs[-1]["range"],4)

    async def test_pitch_range_and_cancel(self):
        player, other = self.start(2, arena="grove")
        g = self.g
        player.update(skill="pitch", facing="right")
        for level in range(1, 4):
            player["level"] = level
            g._skill(player)
            self.assertEqual(g._snapshot()["actors"][0]["target"], (1, 3 + level))
            g._skill(player)
            self.assertNotIn("target", g._snapshot()["actors"][0])
            self.assertEqual((player["cd"], player["placed"]), (0, 0))
            g._skill(player)
            g._place_bomb(player)
            b = g.bombs[0]
            self.assertEqual((b["r"], b["c"], b["range"]), (1, 3 + level, 2))
            self.assertFalse(b["strong"])
            self.assertFalse(player["pass_bombs"])
            self.assertFalse(player["charged"])
            self.assertEqual(player["cd"], 12 - (level-1)*2)
            player["cd"] = 0
            g._skill(player)
            g._place_bomb(player)  # max bombs is still one
            self.assertTrue(player["charged"])
            self.assertEqual(player["cd"], 0)
            g._retire(b)
            player["charged"] = False
            player["placed"] = 0

    async def test_no_pitch_through_bodies_walls_or_bombs(self):
        a, b = self.start(2, arena="grove")
        g = self.g
        a.update(skill="pitch", facing="right")
        g._skill(a)
        for tile in (1, 2):
            g.grid[1][3] = tile
            self.assertEqual(g._landing(a), (1, 2))
        g.grid[1][3] = 0
        b.update(x=3.5, y=1.5)
        self.assertEqual(g._landing(a), (1, 2))
        b.update(x=3.11)  # Even a body straddling tile 2 blocks the throw.
        g._place_bomb(a)
        self.assertFalse(g.bombs)
        self.assertTrue(a["charged"])
        self.assertEqual(a["cd"], 0)
        b["x"] = 2.5
        g._place_bomb(b)
        b.update(x=5.5)
        self.assertIsNone(g._landing(a))
        g._place_bomb(a)
        self.assertEqual(a["placed"], 0)
        self.assertTrue(a["charged"])
        g.handle_raw(a["id"], dict(type="bm_input", dx=1))
        self.tick(8)
        self.assertEqual(g._snapshot()["actors"][0]["blocked"], (1, 2))
        self.assertLess(a["x"], 1.73)
        g._retire(g.bombs[0])
        self.assertNotIn("blocked", g._snapshot()["actors"][0])
        g._place_bomb(a)
        self.assertEqual(g.bombs[0]["c"], 4)
        g._walk(a, 1, 0, 4.)
        self.assertLess(a["x"], 3.73)
        self.assertGreater(a["x"], 3.63)

    async def test_tap_to_aim_and_chained_throw(self):
        a, b = self.start(2, arena="grove")
        g = self.g
        a.update(skill="pitch")
        g.handle_raw(a["id"], dict(type="bm_input", dx=1, skill=True))
        g.handle_raw(a["id"], dict(type="bm_input", dx=0))
        self.tick()
        self.assertEqual((a["x"], a["facing"], g._landing(a)), (1.5, "right", (1,4)))
        b.update(x=5.5, y=1.5)
        g._place_bomb(b)
        g.bombs[0]["t"] = .20
        g.handle_raw(a["id"], dict(type="bm_input", bomb=True))
        self.tick()
        self.assertEqual(g.bombs[-1]["c"], 4)
        self.assertEqual(len({bomb["t"] for bomb in g._fuses()}), 1)
        self.tick(7)
        self.assertFalse(g.bombs)
        self.assertTrue(a["alive"])
        self.assertEqual(g.phase, "ended")

    async def test_ranged_bot_never_traps_a_teammate(self):
        a, b, c, d = self.start(4, mode="relay", arena="grove")
        g = self.g
        a["skill"] = "pitch"
        b.update(x=6.5, y=1.5)
        friends = [(1, 5)]
        self.assertFalse(g._ai_pitch(a, (1, 1), [(1, 6)], friends, set()))
        self.assertTrue(g._ai_pitch(a, (1, 1), [(1, 6)], [], set()))
        self.assertEqual(g.bombs[0]["c"], 4)
        self.assertFalse(a["charged"])
