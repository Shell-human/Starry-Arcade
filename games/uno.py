"""UNO multiplayer game engine with AI bots."""

from __future__ import annotations

import asyncio
import random
import secrets
from typing import Any, Dict, List, Optional

from games.base import BaseGame, GameError

COLORS = ["R", "Y", "G", "B"]
COLOR_NAMES = {"R": "红", "Y": "黄", "G": "绿", "B": "蓝"}


def make_deck() -> List[Dict[str, str]]:
    deck: List[Dict[str, str]] = []
    cid = 0
    for c in COLORS:
        deck.append({"id": f"c{cid}", "c": c, "v": "0"})
        cid += 1
        for v in ["1", "2", "3", "4", "5", "6", "7", "8", "9", "skip", "rev", "+2"]:
            for _ in range(2):
                deck.append({"id": f"c{cid}", "c": c, "v": v})
                cid += 1
    for _ in range(4):
        deck.append({"id": f"c{cid}", "c": "W", "v": "wild"})
        cid += 1
        deck.append({"id": f"c{cid}", "c": "W", "v": "+4"})
        cid += 1
    random.shuffle(deck)
    return deck


def card_label(card: Dict[str, str]) -> str:
    v = card["v"]
    if v == "skip":
        return "跳过"
    if v == "rev":
        return "反转"
    if v == "+2":
        return "+2"
    if v == "wild":
        return "变色"
    if v == "+4":
        return "+4"
    return v


def choose_move(
    hand,
    playable,
    color,
    seats,
    next_count,
    *,
    tactical,
    challenge,
    stack=False,
    missed=None,
    requested=None,
):
    """The only private information in this calculation is the bot's own hand."""
    counts = {col: sum(c["c"] == col for c in hand) for col in COLORS}
    strongest = max(counts.values())
    options = [c for c in COLORS if counts[c] == strongest]
    if tactical and requested in options and len(options) > 1:
        options.remove(requested)
    change = missed if tactical and missed in options else random.choice(options)
    if not tactical:
        normal = [c for c in playable if c["c"] != "W"]
        pick = random.choice(normal or playable)
        return pick, change if pick["c"] == "W" else None

    def rate(c):
        value = c["v"]
        wild = c["c"] == "W"
        suit = change if wild else c["c"]
        # Preserve a flexible exit unless passing the turn risks an immediate loss.
        score = counts[suit] - (not wild)
        if wild:
            score -= 10
        if not wild and value.isdigit():
            score += int(value) * 0.05
        block = value in ("skip", "+2", "+4", "rev")
        if block:
            score += 22 if next_count == 1 else 5 if next_count == 2 else 0
        if not block:
            # Use at most one public clue from the next seat's last turn. A
            # voluntary draw may have been a bluff, so this is only a preference.
            if suit == missed:
                score += 5
            if suit == requested:
                score -= 4
        if block and not wild and next_count > 2:
            # Keep a skip for the end game. An early +2 also lengthens a
            # rival's hand without spending a wild.
            score += 2 if value == "+2" else -2
        if len(hand) <= 3 and not wild:
            score += 1.5 * sum(k["id"] != c["id"] and k["c"] in (suit, "W") for k in hand)
        # Avoid betting on a bluff when a legal alternative is in hand.
        if value == "+4" and challenge and counts[color]:
            score -= 34
        repeat = (
            seats == 2
            and block
            and not (stack and value == "+2")
            and not (challenge and value == "+4" and counts[color])
        )
        # If we keep the turn, value a guaranteed continuation or an immediate win.
        if repeat:
            follow = any(
                k["id"] != c["id"] and (k["c"] in ("W", suit) or k["v"] == value) for k in hand
            )
            if follow:
                score += 32 if len(hand) == 2 else 4 if len(hand) == 3 else 1
            else:
                score -= 12
        if value in ("+2", "+4") and next_count <= 2:
            score += 1.25
        return score

    scores = [rate(c) for c in playable]
    best = max(scores)
    pick = random.choice([c for c, score in zip(playable, scores) if score == best])
    return pick, change if pick["c"] == "W" else None


class UnoGame(BaseGame):
    game_id = "uno"
    name = "UNO"
    supports_ai = True
    min_players = 2
    max_players = 10

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.deck: List[Dict[str, str]] = []
        self.extra_decks = 0
        self.discard: List[Dict[str, str]] = []
        self.hands: Dict[str, List[Dict[str, str]]] = {}
        self.turn_order: List[str] = []
        self.turn_idx: int = 0
        self.direction: int = 1
        self.cur_color: str = "R"
        self.drawn_card_id: Optional[str] = None
        self.uno_called: set[str] = set()
        self.color_hints: dict[str, tuple[str | None, str | None]] = {}
        self.last_msg: str = ""
        self.options = self._settings(self.options)
        self.totals = {}
        self.points = 0
        self.match_over = False
        self.challenge = None
        self._had_color = False
        self.debt = 0
        self.round_id = ""
        self.step = 0
        self.stats = {}
        self.history = []

    @staticmethod
    def _settings(opts):
        goal = opts.get("goal", 0)
        challenge = opts.get("challenge", 0)
        stack = opts.get("stack", 0)
        bot = opts.get("bot", 0)
        if bot not in (0, 1):
            raise GameError("请选择有效的 AI 风格")
        if goal not in (0, 250, 500) or challenge not in (0, 1) or stack not in (0, 1):
            raise GameError("请选择有效的积分赛和质疑设置")
        return {"goal": int(goal), "challenge": int(challenge), "stack": int(stack), "bot": int(bot)}

    def set_options(self, pid, opts):
        if self.phase != "lobby" or pid != self.room.host_id:
            raise GameError("仅房主可在准备区调整玩法")
        self.options = self._settings({**self.options, **opts})

    def _penalty(self, pid, count):
        self.color_hints.pop(pid, None)
        self.hands[pid].extend(self._draw_one() for _ in range(count))
        self.uno_called.discard(pid)
        self.stats[pid]["drawn"] += count

    def _log_step(self):
        # Summaries contain public moves only. No private draws or challenge evidence.
        self.history.append(self.last_msg)
        self.history = self.history[-10:]

    def _settle_four(self, pid, dispute):
        self.step += 1
        source = self.challenge["from"]
        if dispute and self._had_color:
            self._penalty(source, 4)
            self.last_msg = (
                f"质疑成功！{self.room.get_player(source).name} 有原色牌，罚摸 4 张，下家继续出牌"
            )
        else:
            self._penalty(pid, 6 if dispute else 4)
            self.last_msg = self.room.get_player(pid).name + (
                " 质疑失败，罚摸 6 张并跳过" if dispute else " 接受 +4，摸 4 张并跳过"
            )
            self._advance()
        self.challenge = None
        self._had_color = False
        self._log_step()
        self.room.add_log(self.last_msg)
        self._maybe_schedule_ai()

    def _finish(self, pid, pname, final):
        if final in ("+2", "+4"):
            nxt = self.turn_order[(self.turn_idx + self.direction) % len(self.turn_order)]
            self._penalty(nxt, int(final) + self.debt)
            self.debt = 0
        self.phase = "ended"
        self.winner = {"id": pid, "name": pname}
        self.points = sum(
            50 if c["c"] == "W" else int(c["v"]) if c["v"].isdigit() else 20
            for hand in self.hands.values()
            for c in hand
        )
        goal = self.options["goal"]
        self.totals[pid] += self.points
        self.match_over = not goal or self.totals[pid] >= goal
        if goal:
            for pl in self.room.players:
                pl.score = self.totals[pl.id]
        else:
            self.room.get_player(pid).score += 10
        self.freeze_seats()
        self.last_msg = f"{pname} 出完手牌" + (
            f"，本局获得 {self.points} 分" if goal else "，赢得本局！"
        )
        if goal and self.match_over:
            self.last_msg += "，赢得积分赛！"
        self._log_step()
        self.room.add_log(self.last_msg)

    def _draw_one(self) -> Dict[str, str]:
        if not self.deck:
            if len(self.discard) > 1:
                top = self.discard.pop()
                self.deck = self.discard
                self.discard = [top]
                random.shuffle(self.deck)
            else:
                self.extra_decks += 1
                self.deck = make_deck()
                for c in self.deck:
                    c["id"] = f"e{self.extra_decks}_{c['id']}"
        return self.deck.pop()

    def _cur_pid(self) -> str:
        return self.turn_order[self.turn_idx % len(self.turn_order)]

    def _advance(self, steps: int = 1) -> None:
        self.turn_idx = (self.turn_idx + self.direction * steps) % len(self.turn_order)
        self.drawn_card_id = None

    def _can_play(self, card: Dict[str, str]) -> bool:
        if self.debt:
            return card["v"] == "+2"
        if not self.discard:
            return True
        top = self.discard[-1]
        if card["c"] == "W":
            return True
        if card["c"] == self.cur_color:
            return True
        if card["v"] == top["v"]:
            return True
        return False

    def start(self) -> None:
        self.cleanup()
        if len(self.room.players) < self.min_players:
            raise GameError("至少需要 2 名玩家")
        self.deck = make_deck()
        self.extra_decks = 0
        self.discard = []
        self.hands = {}
        self.turn_order = [p.id for p in self.room.players]
        self._result_seats.clear()
        self.round_id = secrets.token_hex(5)
        self.debt = self.step = 0
        self.stats = {pid: {"played": 0, "drawn": 0, "special": 0} for pid in self.turn_order}
        self.history = []
        if self.match_over or set(self.totals) != set(self.turn_order):
            self.totals = dict.fromkeys(self.turn_order, 0)
            if self.options["goal"]:
                for p in self.room.players:
                    p.score = 0
        self.points = 0
        self.match_over = False
        self.challenge = None
        self._had_color = False
        random.shuffle(self.turn_order)
        self.turn_idx = 0
        self.direction = 1
        self.drawn_card_id = None
        self.uno_called = set()
        self.color_hints.clear()
        self.winner = None
        self.phase = "playing"

        for pid in self.turn_order:
            self.hands[pid] = [self._draw_one() for _ in range(7)]

        # First discard card must be a number card
        first = self._draw_one()
        while first["c"] == "W" or first["v"] in ("skip", "rev", "+2"):
            self.deck.insert(0, first)
            first = self._draw_one()
        self.discard.append(first)
        self.cur_color = first["c"]
        p0 = self.room.get_player(self._cur_pid())
        self.last_msg = (
            f"开局翻牌 {COLOR_NAMES[self.cur_color]} {first['v']}，{p0.name if p0 else ''} 先出"
        )
        self._log_step()
        self._maybe_schedule_ai()

    def _maybe_schedule_ai(self) -> None:
        if self.phase != "playing":
            return
        cur = self.room.get_player(self._cur_pid())
        if cur and cur.is_ai:
            self.spawn(self._ai_turn(cur.id))

    async def _ai_turn(self, ai_id: str) -> None:
        await asyncio.sleep(0.9)
        if self.phase != "playing" or self._cur_pid() != ai_id:
            return
        if self.challenge:
            # Bots see only public hand counts, never the hidden validity flag.
            length = len(self.hands[self.challenge["from"]])
            self._settle_four(ai_id, random.random() < min(0.55, length * 0.065))
            self.room.schedule_broadcast()
            return
        tactical = bool(self.options["bot"])
        if tactical:
            # A player gets the same reaction interval as on an ordinary turn.
            missed = next(
                (
                    pid
                    for pid in self.turn_order
                    if pid != ai_id and len(self.hands[pid]) == 1 and pid not in self.uno_called
                ),
                None,
            )
            if missed:
                self.handle_action(ai_id, "catch_uno", {"target": missed})
                self.room.schedule_broadcast()

        hand = self.hands[ai_id]
        playable = [c for c in hand if self._can_play(c)]
        if not playable:
            self.handle_action(ai_id, "draw", {})
            self.room.schedule_broadcast()
            if self.phase != "playing" or self._cur_pid() != ai_id or not self.drawn_card_id:
                return
            prev = self.round_id, self.step
            await asyncio.sleep(0.5)
            if (
                self.phase != "playing"
                or prev != (self.round_id, self.step)
                or self._cur_pid() != ai_id
            ):
                return
            playable = [c for c in hand if c["id"] == self.drawn_card_id]
            if not playable:
                self.handle_action(ai_id, "pass", {})
                self.room.schedule_broadcast()
                return
        nxt = self.turn_order[(self.turn_idx + self.direction) % len(self.turn_order)]
        missed, requested = self.color_hints.get(nxt, (None, None))
        card, chosen = choose_move(
            hand,
            playable,
            self.cur_color,
            len(self.turn_order),
            len(self.hands[nxt]),
            tactical=tactical,
            challenge=self.options["challenge"],
            stack=self.options["stack"],
            missed=missed,
            requested=requested,
        )
        if len(hand) == 2:
            self.uno_called.add(ai_id)
        self.handle_action(ai_id, "play", {"card_id": card["id"], "color": chosen})
        self.room.schedule_broadcast()

    def handle_action(self, pid: str, action: str, data: Dict[str, Any]) -> None:
        if self.phase != "playing":
            raise GameError("游戏未开始")
        if (
            data.get("round_id", self.round_id) != self.round_id
            or data.get("step", self.step) != self.step
        ):
            raise GameError("牌桌已更新，请看当前回合")
        if self.challenge:
            if pid != self._cur_pid() or action not in ("accept_four", "challenge_four"):
                raise GameError("请等待下家处理 +4")
            self._settle_four(pid, action == "challenge_four")
            return
        if action == "call_uno":
            if pid in self.uno_called:
                return
            if len(self.hands.get(pid, [])) <= 2:
                self.uno_called.add(pid)
                p = self.room.get_player(pid)
                self.last_msg = f"{p.name if p else ''} 喊了 UNO!"
                self._log_step()
                return
            raise GameError("手牌 ≤ 2 张时才能喊 UNO")
        if action == "catch_uno":
            target = data.get("target")
            if (
                target
                and target != pid
                and target in self.hands
                and len(self.hands[target]) == 1
                and target not in self.uno_called
            ):
                self._penalty(target, 2)
                tp = self.room.get_player(target)
                ap = self.room.get_player(pid)
                self.last_msg = (
                    f"{ap.name if ap else ''} 抓到 {tp.name if tp else ''} 没喊 UNO！罚摸 2 张"
                )
                self._log_step()
                return
            raise GameError("目前没有人漏喊 UNO")

        if self._cur_pid() != pid:
            raise GameError("还没轮到你")

        hand = self.hands[pid]
        p = self.room.get_player(pid)
        pname = p.name if p else ""

        if action == "play":
            cid = data.get("card_id")
            card = next((c for c in hand if c["id"] == cid), None)
            if not card:
                raise GameError("手牌中没有这张牌")
            if self.drawn_card_id and cid != self.drawn_card_id:
                raise GameError("摸牌后只能打出刚摸到的牌或选择跳过")
            if not self._can_play(card):
                raise GameError("这张牌不符合出牌规则")
            old_color = self.cur_color
            self.step += 1
            self.stats[pid]["played"] += 1
            self.stats[pid]["special"] += int(not card["v"].isdigit())
            hand.remove(card)
            self.discard.append(card)
            self.drawn_card_id = None
            if len(hand) > 1:
                self.uno_called.discard(pid)

            if card["c"] == "W":
                chosen = str(data.get("color") or "").upper()
                if chosen not in COLORS:
                    chosen = random.choice(COLORS)
                self.cur_color = chosen
                self.color_hints[pid] = (None, chosen)
            else:
                self.cur_color = card["c"]
                self.color_hints.pop(pid, None)

            if not hand:
                self._finish(pid, pname, card["v"])
                return

            n = len(self.turn_order)
            v = card["v"]
            if v == "rev":
                self.direction *= -1
                if n == 2:
                    self.last_msg = f"{pname} 打出 {COLOR_NAMES[self.cur_color]}反转（2人局等同跳过）"
                    self._advance(2)
                else:
                    self.last_msg = f"{pname} 打出 {COLOR_NAMES[self.cur_color]}反转，出牌方向逆转"
                    self._advance(1)
            elif v == "skip":
                next_p = self.room.get_player(self.turn_order[(self.turn_idx + self.direction) % n])
                self.last_msg = f"{pname} 跳过了 {next_p.name if next_p else ''}"
                self._advance(2)
            elif v == "+2":
                nxt = self.turn_order[(self.turn_idx + self.direction) % n]
                np = self.room.get_player(nxt)
                if self.options["stack"]:
                    self.debt += 2
                    self.last_msg = (
                        f"{pname} 打出 +2，累计 {self.debt} 张，等待 {np.name if np else ''} 回应"
                    )
                    self._advance()
                else:
                    self._penalty(nxt, 2)
                    self.last_msg = f"{pname} 打出 +2！{np.name if np else ''} 罚摸 2 张并跳过"
                    self._advance(2)
            elif v == "+4":
                nxt = self.turn_order[(self.turn_idx + self.direction) % n]
                if self.options["challenge"]:
                    self.challenge = {"from": pid, "to": nxt, "color": old_color}
                    self._had_color = any(c["c"] == old_color for c in hand)
                    self.last_msg = (
                        f"{pname} 打出 +4，换成{COLOR_NAMES[self.cur_color]}色，等待下家决定"
                    )
                    self._advance()
                    self._log_step()
                    self._maybe_schedule_ai()
                    return
                self._penalty(nxt, 4)
                np = self.room.get_player(nxt)
                self.last_msg = f"{pname} 打出王牌 +4（换{COLOR_NAMES[self.cur_color]}）！{np.name if np else ''} 罚摸 4 张并跳过"
                self._advance(2)
            else:
                self.last_msg = f"{pname} 打出 {COLOR_NAMES[self.cur_color]} {card_label(card)}"
                self._advance(1)
            self._log_step()
            self._maybe_schedule_ai()
            return

        if action == "draw":
            if self.drawn_card_id:
                raise GameError("你已经摸过牌了")
            self.step += 1
            if self.debt:
                self._penalty(pid, self.debt)
                self.last_msg = f"{pname} 接下 {self.debt} 张，跳过本回合"
                self.debt = 0
                self._advance()
                self._log_step()
                self._maybe_schedule_ai()
                return
            c = self._draw_one()
            self.stats[pid]["drawn"] += 1
            hand.append(c)
            self.uno_called.discard(pid)
            if self._can_play(c):
                self.drawn_card_id = c["id"]
                self.last_msg = f"{pname} 摸了 1 张牌（可选择打出或跳过）"
            else:
                self.color_hints[pid] = (self.cur_color, None)
                self.last_msg = f"{pname} 摸了 1 张牌并跳过"
                self._advance(1)
                self._maybe_schedule_ai()
            self._log_step()
            return

        if action == "pass":
            if not self.drawn_card_id:
                raise GameError("请先摸牌再跳过")
            self.step += 1
            self.color_hints[pid] = (self.cur_color, None)
            self.last_msg = f"{pname} 跳过回合"
            self._log_step()
            self._advance(1)
            self._maybe_schedule_ai()
            return

        raise GameError("未知操作")

    def view(self, pid: str) -> Dict[str, Any]:
        top = self.discard[-1] if self.discard else None
        players_info = []
        for pl in self.table_players(self.turn_order):
            oid = pl.id
            cnt = len(self.hands.get(oid, []))
            players_info.append(
                {
                    "id": oid,
                    "name": pl.name,
                    "color": pl.color,
                    "is_ai": pl.is_ai,
                    "count": cnt,
                    "uno": oid in self.uno_called,
                    "catchable": self.phase == "playing"
                    and not self.challenge
                    and cnt == 1
                    and oid not in self.uno_called
                    and oid != pid,
                }
            )
        my_hand = self.hands.get(pid, [])
        playable_ids = []
        if self.phase == "playing" and not self.challenge and self._cur_pid() == pid:
            for c in my_hand:
                if self.drawn_card_id and c["id"] != self.drawn_card_id:
                    continue
                if self._can_play(c):
                    playable_ids.append(c["id"])
        return {
            "phase": self.phase,
            "round_id": self.round_id,
            "step": self.step,
            "debt": self.debt,
            "history": self.history[:],
            "round_stats": self.stats if self.phase == "ended" else {},
            "options": self.options,
            "winner": self.winner,
            "top": top,
            "cur_color": self.cur_color,
            "cur_pid": self._cur_pid() if self.phase == "playing" and self.turn_order else None,
            "direction": self.direction,
            "deck_count": len(self.deck),
            "players": players_info,
            "hand": my_hand,
            "playable_ids": playable_ids,
            "drawn_card_id": self.drawn_card_id
            if (self.phase == "playing" and self._cur_pid() == pid)
            else None,
            "challenge": self.challenge,
            "points": self.points,
            "match_over": self.match_over,
            "totals": dict(self.totals),
            "can_call_uno": self.phase == "playing"
            and not self.challenge
            and len(my_hand) <= 2
            and pid not in self.uno_called,
            "last_msg": self.last_msg,
        }
