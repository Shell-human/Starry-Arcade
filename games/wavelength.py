"""Wavelength (波长): Semicircle spectrum dial guessing party game with psychic target isolation."""
from __future__ import annotations
import asyncio
import random
import secrets
import time
import math
from typing import Any, Dict, List, Optional, Tuple

from core.wordbanks import WAVELENGTH_PROMPTS
from games import english_words as en
from games.base import BaseGame, GameError


class WavelengthGame(BaseGame):
    game_id = "wavelength"
    name = "波长"
    supports_ai = False
    min_players = 2
    max_players = 12

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.options.setdefault("mode", "coop")  # coop / versus
        self.options.setdefault("target_score", 10)
        self.options.setdefault("risk", False)
        self.options.setdefault("intercept", False)
        self.options.setdefault("rounds", 7)
        self.match_id = ""
        self.counter_deadline = 0
        self.counter_task = None
        self.tuner = None
        self.doubled = False
        self.history = []
        self.teams: Dict[str, str] = {}
        self.order: List[str] = []
        self.psychic_idx: int = 0
        self.spectra = en.SPECTRA if getattr(room, "content_lang", "zh") == "en" else WAVELENGTH_PROMPTS
        self.prompt: Tuple[str, str] = self.spectra[0]
        self.target: int = 50  # 0..100 center of 4-pt bullseye
        self.clue: str = ""
        self.dial: int = 50    # current team pointer 0..100
        self.opp_guess: Optional[str] = None  # "left" / "right" in versus mode
        self.scores: Dict[str, int] = {"red": 0, "blue": 0, "coop": 0}
        self.round_num: int = 0
        self.max_rounds: int = 7
        self.last_points: int = 0
        self.last_msg: str = ""
        self.used_prompts: set[int] = set()

    def _round_count(self) -> int:
        rounds = self.options.get("rounds", 7)
        return max(4, min(10, rounds)) if type(rounds) is int else 7

    @property
    def coop_goal(self) -> int:
        """Two points per round on average earns the cooperative badge."""
        return 2 * (self._round_count() if self.phase == "lobby" else self.max_rounds)

    def _seated_teams(self) -> Dict[str, str]:
        # Keep chosen sides. A replacement fills the smaller side, even if
        # they joined last and the vacant seat used to be first in the list.
        teams = {p.id: self.teams[p.id] for p in self.room.players if p.id in self.teams}
        for p in self.room.players:
            if p.id not in teams:
                red = sum(t == "red" for t in teams.values())
                teams[p.id] = "red" if red * 2 <= len(teams) else "blue"
        return teams

    def on_player_join(self, pid: str) -> None:
        if self.phase == "lobby":
            self.teams = self._seated_teams()

    def on_player_leave(self, pid: str) -> None:
        if self.phase == "lobby":
            self.teams.pop(pid, None)

    def _psychic_id(self) -> Optional[str]:
        if not self.order:
            return None
        return self.order[self.psychic_idx % len(self.order)]

    def _new_round(self) -> None:
        avail = [i for i in range(len(self.spectra)) if i not in self.used_prompts]
        if not avail:
            self.used_prompts.clear()
            avail = list(range(len(self.spectra)))
        idx = random.choice(avail)
        self.used_prompts.add(idx)
        self.prompt = self.spectra[idx]
        self.target = random.randint(12, 88)
        self.clue = ""
        self.dial = 50
        self.opp_guess = None
        self.counter_deadline = 0
        self.tuner = None
        self.last_points = 0
        self.round_num += 1
        self.phase = "clue"
        pp = self.room.get_player(self._psychic_id())
        self.last_msg = f"第 {self.round_num} 回合 · 出题官 {pp.name if pp else ''} 正在看光谱并给线索"

    def start(self) -> None:
        self.cleanup()
        if len(self.room.players) < self.min_players:
            raise GameError("至少需要 2 名玩家")
        # A failed rematch must not replace the last round's clue-giver.
        teams = self._seated_teams()
        order = [p.id for p in self.room.players]
        if self.options.get("mode") == "versus":
            groups = [[pid for pid in order if teams[pid] == side] for side in ("red", "blue")]
            if any(len(group) < 2 for group in groups):
                raise GameError("红蓝两队各至少需要 2 人，人少可选合作模式")
            for group in groups:
                random.shuffle(group)
            random.shuffle(groups)
            # Alternate sides even when their sizes differ, rotating each team's clue-giver.
            order = [group[i % len(group)] for i in range(math.lcm(*map(len, groups))) for group in groups]
        else:
            random.shuffle(order)
        self.order, self.teams = order, teams
        self.psychic_idx = 0
        self.scores = {"red": 0, "blue": 0, "coop": 0}
        self.match_id = secrets.token_hex(6)
        self.max_rounds = self._round_count()
        self.options["target_score"] = max(6,min(30,int(self.options.get("target_score",10))))
        self.round_num = 0
        self.used_prompts.clear()
        self.winner = None
        self.doubled = False
        self.history = []
        self._new_round()

    def handle_action(self, pid: str, action: str, data: Dict[str, Any]) -> None:
        if data.get("match_id",self.match_id)!=self.match_id or data.get("round",self.round_num)!=self.round_num:
            raise GameError("回合已更新")
        if action == "join_team":
            if self.phase != "lobby":
                raise GameError("开局后不能换队")
            t = data.get("team")
            if t in ("red", "blue"):
                self.teams[pid] = t
            return
        if self.phase == "clue":
            if action != "give_clue":
                raise GameError("等待出题官给出线索")
            if pid != self._psychic_id():
                raise GameError("只有本回合出题官可以给线索")
            clue = str(data.get("clue") or "").strip()[:32]
            if not clue:
                raise GameError("请输入线索词")
            self.clue = clue
            self.phase = "guess"
            self.last_msg = f"线索：【{clue}】！大家一起拖动半圆指针并锁定"
            return

        if self.phase == "guess":
            if self.options.get("mode") == "versus" and self.teams.get(pid) != self.teams.get(self._psychic_id()):
                raise GameError("请等待本队的猜测回合")
            if action == "move_dial":
                if pid == self._psychic_id():
                    return
                val = data.get("value")
                if type(val) is not int or not 0 <= val <= 100:
                    raise GameError("请选择 0 到 100 之间的整数位置")
                self.dial = val
                self.tuner = pid
                return
            if action == "lock_guess":
                if pid == self._psychic_id():
                    raise GameError("出题官不能猜哦")
                # The untouched midpoint is a placeholder. A deliberate pick
                # at exactly 50 remains a valid answer, also after reconnect.
                if self.tuner is None:
                    raise GameError("请先点选刻度或拖动滑杆")
                # Only commit the publicly synced position. A teammate may
                # have moved it during the click or while a sheet was open.
                if data.get("expected",self.dial)!=self.dial:
                    raise GameError("队友刚移动了指针，请确认新位置")
                if self.options["mode"]=="versus" and self.options["intercept"]:
                    self.phase = "intercept"
                    self.last_msg = "指针已锁定，另一队猜靶心在指针的左边还是右边"
                    self.counter_deadline = time.time()+12
                    self.tasks = [t for t in self.tasks if not t.done()]
                    self.counter_task = self.spawn(self._expire(self.match_id,self.round_num))
                    return
                risk = bool(data.get("double")) and self.options.get("mode")=="coop" and self.options.get("risk") and not self.doubled
                self._reveal(risk)
                return

        if self.phase == "intercept":
            if time.time() >= self.counter_deadline:
                self._reveal()
                return
            side = data.get("side")
            if action!="intercept" or side not in ("left","right","skip"):
                raise GameError("请先完成左右竞猜")
            if self.teams.get(pid)==self.teams.get(self._psychic_id()):
                raise GameError("本次由另一队猜方向")
            self.opp_guess = side
            self._reveal()
            return

        if self.phase == "reveal":
            if action == "next_round":
                if pid != self.room.host_id and pid != self._psychic_id():
                    raise GameError("只有房主或出题官可以进入下一回合")
                if self._check_end():
                    self.freeze_seats()
                    return
                self.psychic_idx += 1
                self._new_round()
                return
        raise GameError("当前无法操作")

    async def _expire(self, match_id, num):
        await asyncio.sleep(max(0,self.counter_deadline-time.time()))
        if self.match_id==match_id and self.round_num==num and self.phase=="intercept":
            self._reveal()
            self.room.schedule_broadcast()

    def _reveal(self, risk=False) -> None:
        if self.counter_task and not self.counter_task.done() and self.counter_task is not asyncio.current_task():
            self.counter_task.cancel()
        self.counter_task = None
        self.counter_deadline = 0
        diff = abs(self.dial - self.target)
        if diff <= 5:
            pts = 4
            txt = "🎯 正中红心！+4 分！"
        elif diff <= 11:
            pts = 3
            txt = "✨ 非常接近！+3 分！"
        elif diff <= 17:
            pts = 2
            txt = "👍 擦边得分！+2 分！"
        else:
            pts = 0
            txt = "💨 偏离太远，0 分"
        if risk:
            self.doubled = True
            pts = pts*2 if diff <= 11 else 0
            txt = f"双倍挑战 · +{pts} 分" if pts else "双倍挑战未命中 · 0 分"
        result = "left" if self.target<self.dial else "right"
        bonus = int(diff>5 and self.opp_guess==result)
        self.history.append({"round":self.round_num,"clue":self.clue,"diff":diff,
                             "pts":pts,"double":bool(risk),"team":self.teams.get(self._psychic_id()),
                             "dial":self.dial, "target":self.target,"pair":list(self.prompt),
                             "counter": self.opp_guess, "bonus":bonus})
        del self.history[:-24]
        self.last_points = pts
        psy_team = self.teams.get(self._psychic_id() or "", "red")
        if self.options.get("mode") == "versus":
            self.scores[psy_team] = self.scores.get(psy_team, 0) + pts
            other = "blue" if psy_team=="red" else "red"
            self.scores[other] += bonus
            self.last_msg = f"{'红队' if psy_team == 'red' else '蓝队'} {txt}（目标 {self.target}，你们选了 {self.dial}）"
            if self.options["intercept"]:
                self.last_msg += f" · 对手竞猜 +{bonus}"
        else:
            self.scores["coop"] = self.scores.get("coop", 0) + pts
            self.last_msg = f"合作得分 {txt}（目标 {self.target}，指针 {self.dial}）"
        self.phase = "reveal"
        self.room.add_log(self.last_msg)

    def _check_end(self) -> bool:
        if self.options.get("mode") == "versus":
            tgt = max(6, int(self.options.get("target_score", 10)))
            if max(self.scores["red"],self.scores["blue"])>=tgt and self.scores["red"]!=self.scores["blue"]:
                win = "红队" if self.scores["red"] >= self.scores["blue"] else "蓝队"
                self.phase = "ended"
                self.winner = {"team": "red" if win=="红队" else "blue", "name": f"{win}获胜！（红 {self.scores['red']} : {self.scores['blue']} 蓝）"}
                self.last_msg = f"🎉 {self.winner['name']}"
                return True
        else:
            if self.round_num >= self.max_rounds:
                sc = self.scores["coop"]
                adjusted = sc*7/self.max_rounds
                rank = "心有灵犀大师" if adjusted >= 20 else ("默契搭档" if sc >= self.coop_goal else ("还需要多聊聊天" if adjusted >= 8 else "脑电波完全错频"))
                self.phase = "ended"
                self.winner = {"name": f"合作总分 {sc} / {self.coop_goal} 分 · {rank}"}
                self.last_msg = f"🎉 {self.winner['name']}"
                return True
        return False

    def view(self, pid: str) -> Dict[str, Any]:
        is_psy = pid == self._psychic_id()
        show_target = is_psy or self.phase in ("reveal", "ended")
        return {
            "phase": self.phase,
            "options": self.options,
            "winner": self.winner,
            "mode": self.options.get("mode", "coop"),
            "match_id": self.match_id,
            "tuner": self.tuner,
            "deadline": int(self.counter_deadline*1000),
            "can_intercept": self.phase=="intercept" and self.teams.get(pid)!=self.teams.get(self._psychic_id()),
            "round": self.round_num,
            "max_rounds": self.max_rounds,
            "coop_goal": self.coop_goal,
            "psychic_id": self._psychic_id(),
            "is_psychic": is_psy,
            "can_guess": self.phase == "guess" and not is_psy and (
                self.options.get("mode") != "versus" or self.teams.get(pid) == self.teams.get(self._psychic_id())
            ),
            "left_label": self.prompt[0],
            "right_label": self.prompt[1],
            "target": self.target if show_target else None,
            "clue": self.clue,
            "dial": self.dial,
            "scores": self.scores,
            "last_points": self.last_points,
            "history": self.history[-24:],
            "can_double": self.options.get("mode")=="coop" and self.options.get("risk") and not self.doubled,
            "players": [
                {"id": p.id, "name": p.name, "color": p.color, "team": self.teams.get(p.id, "red"),
                 "is_psychic": p.id == self._psychic_id()}
                for p in self.table_players()
            ],
            "last_msg": self.last_msg,
        }
