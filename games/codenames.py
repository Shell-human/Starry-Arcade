"""Codenames (行动代号) 2-12 player red vs blue team word game with spymaster privacy isolation."""
from __future__ import annotations
import random
import secrets
from typing import Any, Dict, List, Optional

from core.wordbanks import CODENAMES_WORDS
from games import english_words as en
from games.base import BaseGame, GameError


class CodenamesGame(BaseGame):
    game_id = "codenames"
    name = "行动代号"
    supports_ai = False
    min_players = 2
    max_players = 12

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.options.setdefault("custom_words", "")
        self.english = getattr(room, "content_lang", "zh") == "en"
        self.options.setdefault("double_agent",False)
        self.options.setdefault("quick",False)
        self.side = 5
        self.match_id = ""
        self.step = 0
        self.history=[]
        self.coop = False
        self.teams: Dict[str, str] = {}   # pid -> "red" / "blue"
        self.spymasters: Dict[str, str] = {}  # "red": pid, "blue": pid
        self.cards: List[Dict[str, Any]] = []  # {word, role: red/blue/neutral/assassin, revealed: bool, marks: list}
        self.turn_team: str = "red"
        self.subphase: str = "clue"  # clue / guess
        self.clue: Optional[Dict[str, Any]] = None  # {word, num, rem}
        self.last_msg: str = ""

    def _ensure_teams(self) -> None:
        pids = [p.id for p in self.room.players]
        for pid in list(self.teams.keys()):
            if pid not in pids:
                del self.teams[pid]
        for pid in pids:
            if pid not in self.teams:
                rc = sum(1 for v in self.teams.values() if v == "red")
                bc = sum(1 for v in self.teams.values() if v == "blue")
                self.teams[pid] = "red" if rc <= bc else "blue"
        for team in ("red", "blue"):
            sm = self.spymasters.get(team)
            if not sm or sm not in pids or self.teams.get(sm) != team:
                cands = [pid for pid, t in self.teams.items() if t == team]
                self.spymasters[team] = cands[0] if cands else ""

    def on_player_join(self, pid: str) -> None:
        if self.phase == "lobby":
            self._ensure_teams()

    def on_player_leave(self, pid: str) -> None:
        if self.phase == "lobby":
            self._ensure_teams()

    def start(self) -> None:
        self.match_id = secrets.token_hex(6)
        self.step = 0
        self._ensure_teams()
        reds = [pid for pid, t in self.teams.items() if t == "red"]
        blues = [pid for pid, t in self.teams.items() if t == "blue"]
        self.coop = len(self.room.players) < 4
        if self.coop:
            # A single clue-giver and one or two guessers race a virtual rival.
            self.teams = {p.id: "red" for p in self.room.players}
            self._ensure_teams()
        elif min(len(reds), len(blues)) < 2:
            # Auto balance
            for idx, p in enumerate(self.room.players):
                self.teams[p.id] = "red" if idx % 2 == 0 else "blue"
            self._ensure_teams()

        raw = str(self.options.get("custom_words") or "")
        limit = 12 if self.english else 4
        custom = [w.strip() for w in raw[:4000].replace("，", ",").replace("\n", ",").split(",") if 1 <= len(w.strip()) <= limit]
        pool = en.unique(custom + en.AGENTS) if self.english else list(dict.fromkeys(custom + CODENAMES_WORDS))
        self.side = 4 if self.options.get("quick") else 5
        quota = 6 if self.side == 4 else 9
        words = random.sample(pool, self.side**2)
        first = "red" if self.coop else random.choice(["red", "blue"])
        second = "blue" if first == "red" else "red"
        self.history=[]
        agents = 2 if self.options.get("double_agent") else 1
        roles = [first] * quota + [second] * (quota-1)
        roles += ["neutral"] * (len(words)-len(roles)-agents) + ["assassin"] * agents
        random.shuffle(roles)
        self.cards = [
            {"word": w, "role": r, "revealed": False, "marks": []}
            for w, r in zip(words, roles)
        ]
        self.turn_team = first
        self.subphase = "clue"
        self.clue = None
        self.winner = None
        self.phase = "playing"
        self.last_msg = f"游戏开始！{'红队' if first == 'red' else '蓝队'}先手，请队长给出线索"

    def handle_action(self, pid: str, action: str, data: Dict[str, Any]) -> None:
        if action in {"join_team", "become_spy", "randomize_teams"} and self.phase != "lobby":
            raise GameError("开局后不能更换队伍或队长")
        if action == "join_team":
            team = data.get("team")
            if team not in ("red", "blue"):
                raise GameError("无效队伍")
            self.teams[pid] = team
            if data.get("spymaster"):
                self.spymasters[team] = pid
            self._ensure_teams()
            return
        if action == "become_spy":
            team = self.teams.get(pid, "red")
            if len(self.room.players) < 4:
                self.teams[pid] = team = "red"
            self.spymasters[team] = pid
            self._ensure_teams()
            return
        if action == "randomize_teams":
            if pid != self.room.host_id:
                raise GameError("只有房主可以随机分队")
            pids = [p.id for p in self.room.players]
            random.shuffle(pids)
            for i, x in enumerate(pids):
                self.teams[x] = "red" if i % 2 == 0 else "blue"
            self.spymasters = {}
            self._ensure_teams()
            return

        if self.phase != "playing":
            raise GameError("游戏未开始")
        if data.get("match_id",self.match_id)!=self.match_id or data.get("step",self.step)!=self.step:
            raise GameError("牌面有变化，请重新点选")
        team = self.teams.get(pid)
        is_spy = self.spymasters.get(self.turn_team) == pid

        if action == "give_clue":
            if team != self.turn_team or not is_spy:
                raise GameError("只有当前回合的队长可以发线索")
            if self.subphase != "clue":
                raise GameError("已发出线索")
            word = str(data.get("word") or "").strip()[:16]
            num = int(data.get("num", 1))
            if not word:
                raise GameError("请输入提示词")
            if any((en.mentions(word, c["word"]) if self.english
                    else c["word"].casefold() == word.casefold())
                   for c in self.cards if not c["revealed"]):
                raise GameError("提示词不能直接使用未翻开的牌面词")
            if num < 0 or num > 9:
                raise GameError("数字需在 0–9 之间")
            self.clue = {"word": word, "num": num, "rem": num + 1 if num > 0 else 9}
            self.history.append({"team":team,"word":word,"num":num, "picks":[], "end":""})
            if len(self.history)>80:
                del self.history[:-80]
            self.step += 1
            self.subphase = "guess"
            self.last_msg = f"{'红队' if self.turn_team == 'red' else '蓝队'}队长提示：【{word} · {num}】"
            return

        if action == "mark":
            if pid in self.spymasters.values():
                raise GameError("队长不能标记卡片")
            idx = int(data["idx"])
            if not (0 <= idx < len(self.cards)) or self.cards[idx]["revealed"]:
                return
            marks = self.cards[idx]["marks"]
            if pid in marks:
                marks.remove(pid)
            else:
                marks.append(pid)
            return

        if action == "reveal":
            if team != self.turn_team or self.subphase != "guess":
                raise GameError("现在不是你队猜词回合")
            if pid in self.spymasters.values():
                raise GameError("队长不能亲自翻牌")
            idx = int(data["idx"])
            if not (0 <= idx < len(self.cards)) or self.cards[idx]["revealed"]:
                raise GameError("该卡片已翻开")
            card = self.cards[idx]
            card["revealed"] = True
            card["marks"] = []
            self.history[-1]["picks"].append(idx)
            self.step += 1
            role = card["role"]
            tname = "红队" if self.turn_team == "red" else "蓝队"
            if role == "assassin":
                win_team = "blue" if self.turn_team == "red" else "red"
                self._end_game(win_team, f"💀 {tname}翻到了黑衣人杀手【{card['word']}】！{'蓝队' if win_team == 'blue' else '红队'}直接获胜！")
                return
            # Check remaining counts
            red_left = sum(1 for c in self.cards if c["role"] == "red" and not c["revealed"])
            blue_left = sum(1 for c in self.cards if c["role"] == "blue" and not c["revealed"])
            if red_left == 0:
                self._end_game("red", "🎉 红队找齐全部特工获胜！")
                return
            if blue_left == 0:
                self._end_game("blue", "🎉 蓝队找齐全部特工获胜！")
                return
            if role == self.turn_team:
                self.clue["rem"] = max(0, self.clue["rem"] - 1)
                self.last_msg = f"✅ {tname}猜中【{card['word']}】！"
                if self.clue["rem"] == 0:
                    self.history[-1]["end"] = "次数用完"
                    self._switch_turn()
            else:
                who = "路人" if role == "neutral" else ("蓝队特工" if role == "blue" else "红队特工")
                self.history[-1]["end"] = "翻到" + who
                self.last_msg = f"❌ 【{card['word']}】是{who}，换对手回合"
                self._switch_turn()
            return

        if action == "end_turn":
            if team != self.turn_team or self.subphase != "guess":
                raise GameError("现在不能结束回合")
            self.last_msg = f"{'红队' if self.turn_team == 'red' else '蓝队'}主动结束猜词"
            self.history[-1]["end"] = "主动结束"
            self.step += 1
            self._switch_turn()
            return

        raise GameError("未知操作")

    def _switch_turn(self) -> None:
        for card in self.cards:
            card["marks"].clear()
        if self.coop:
            rivals = [i for i,c in enumerate(self.cards) if c["role"] == "blue" and not c["revealed"]]
            if rivals:
                idx = random.choice(rivals)
                self.cards[idx]["revealed"] = True
                self.history[-1]["auto"] = idx
            if len(rivals) <= 1:
                self._end_game("blue", "蓝队先找齐了特工，合作挑战结束")
                return
            self.last_msg += " · 蓝队自动翻开一张蓝牌"
        else:
            self.turn_team = "blue" if self.turn_team == "red" else "red"
        self.subphase = "clue"
        self.clue = None

    def _end_game(self, win_team: str, msg: str) -> None:
        self.phase = "ended"
        if self.history:
            self.history[-1]["end"] = "误翻杀手" if "杀手" in msg else "找齐特工"
        self.winner = {"team": win_team, "name": "红队胜利" if win_team == "red" else "蓝队胜利"}
        self.last_msg = msg
        for pid, t in self.teams.items():
            if t == win_team:
                pl = self.room.get_player(pid)
                if pl:
                    pl.score += 10
        self.freeze_seats()
        self.room.add_log(msg)

    def view(self, pid: str) -> Dict[str, Any]:
        # Keep leaders and marks from the actual game until start() seats the next one.
        players = self.table_players()
        names = {p.id: p.name for p in players}
        is_spy = pid in (self.spymasters.get("red"), self.spymasters.get("blue"))
        show_roles = is_spy or self.phase == "ended"
        cards_view = []
        for c in self.cards:
            cards_view.append({
                "word": c["word"],
                "revealed": c["revealed"],
                "role": c["role"] if (c["revealed"] or show_roles) else "hidden",
                "marked": pid in c["marks"],
                "mark_ids": [m for m in c["marks"] if self.teams.get(m)==self.teams.get(pid)],
                "marks": [
                    names.get(m, "?")[:1]
                    for m in c["marks"] if self.teams.get(m) == self.teams.get(pid)
                ],
            })
        red_left = sum(1 for c in self.cards if c["role"] == "red" and not c["revealed"])
        blue_left = sum(1 for c in self.cards if c["role"] == "blue" and not c["revealed"])
        return {
            "phase": self.phase,
            "options": {k:v for k,v in self.options.items() if k!="custom_words"},
            "side": self.side,
            "match_id": self.match_id,
            "step": self.step,
            "winner": self.winner,
            "cards": cards_view,
            "teams": self.teams.copy(),
            "spymasters": self.spymasters.copy(),
            "my_team": self.teams.get(pid, "red"),
            "is_spymaster": is_spy,
            "coop": self.coop,
            "turn_team": self.turn_team,
            "subphase": self.subphase,
            "clue": self.clue,
            "history": self.history[-40:],
            "red_left": red_left,
            "blue_left": blue_left,
            "players": [
                {"id": p.id, "name": p.name, "color": p.color,
                 "team": self.teams.get(p.id, "red"),
                 "is_spy": self.spymasters.get(self.teams.get(p.id, "red")) == p.id}
                for p in players
            ],
            "last_msg": self.last_msg,
        }
