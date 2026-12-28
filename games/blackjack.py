"""Multiplayer Blackjack (21) with virtual chips."""
from __future__ import annotations
import random
import secrets
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

from games.base import BaseGame, GameError

SUITS = ["♠", "♥", "♣", "♦"]
RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"]


def make_shoe(decks: int = 4) -> List[Dict[str, str]]:
    shoe = [{"r": r, "s": s} for _ in range(decks) for s in SUITS for r in RANKS]
    random.shuffle(shoe)
    return shoe


def hand_value(cards: List[Dict[str, str]]) -> int:
    total = 0
    aces = 0
    for c in cards:
        r = c["r"]
        if r == "A":
            aces += 1
            total += 11
        elif r in ("J", "Q", "K"):
            total += 10
        else:
            total += int(r)
    while total > 21 and aces > 0:
        total -= 10
        aces -= 1
    return total


def is_blackjack(cards: List[Dict[str, str]]) -> bool:
    return len(cards) == 2 and hand_value(cards) == 21


def faces(cards: List[Dict[str, str]]) -> List[int]:
    """Compact, suit-major faces for the seat's last ten *settled* deals."""
    return [SUITS.index(c["s"]) * 13 + RANKS.index(c["r"]) for c in cards]


@dataclass
class Box:
    cards: List[Dict[str, str]]
    stake: int
    status: str = "playing"
    result: str = ""
    delta: int = 0

    def view(self):
        return {"cards": self.cards, "value": hand_value(self.cards),
                "stake": self.stake, "status": self.status,
                "result": self.result, "delta": self.delta}


class BlackjackGame(BaseGame):
    game_id = "blackjack"
    name = "21点 Blackjack"
    supports_ai = False
    min_players = 1
    max_players = 7
    allow_midgame_join = True

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self.shoe: List[Dict[str, str]] = make_shoe()
        self.chips: Dict[str, int] = {}
        self.bets: Dict[str, int] = {}
        self.last_bet: Dict[str, int] = {}
        self.boxes: Dict[str, List[Box]] = {}
        self.results: Dict[str, str] = {}
        self.dealer: List[Dict[str, str]] = []
        self.order: List[str] = []
        self.history: Dict[str, list] = {}
        self.cur_idx = self.box_idx = self.step = self.round_no = 0
        self.round_id = ""
        self.last_msg = "请下注开始本局（初始 1000 筹码）"

    def _ensure_chips(self, pid: str) -> int:
        return self.chips.setdefault(pid, 1000)

    def on_player_join(self, pid: str) -> None:
        self._ensure_chips(pid)
        if self.phase == "betting" and pid not in self.order:
            self.order.append(pid)
            self.last_msg = f"已有 {len(self.bets)}/{len(self.order)} 位玩家下注"

    def _draw(self) -> Dict[str, str]:
        if not self.shoe:
            self.shoe = make_shoe()
        return self.shoe.pop()

    def start(self) -> None:
        self.order = [p.id for p in self.room.players]
        self._result_seats.clear()
        # Prior hands are seat-private and a vacated seat cannot be reclaimed.
        for ledger in (self.chips, self.history, self.last_bet):
            for pid in set(ledger).difference(self.order):
                del ledger[pid]
        for pid in self.order:
            self._ensure_chips(pid)
        # Cut between deals, never replace a live shoe after the first cards.
        if len(self.shoe) < 20 + len(self.order) * 2:
            self.shoe = make_shoe()
        self.bets = {}
        self.boxes = {}
        self.results = {}
        self.dealer = []
        self.cur_idx = self.box_idx = self.step = 0
        self.round_id = secrets.token_hex(5)
        self.round_no += 1
        self.phase = "betting"
        self.winner = None
        self.last_msg = "请每位玩家下注"

    def _deal_initial(self) -> None:
        self.dealer = [self._draw(), self._draw()]
        self.order = [pid for pid in self.order if pid in self.bets]
        for pid in self.order:
            hand = [self._draw(), self._draw()]
            self.boxes[pid] = [Box(hand, self.bets[pid],
                                   "bj" if is_blackjack(hand) else "playing")]
        self.phase = "playing"
        self.cur_idx = self.box_idx = 0
        self._advance_to_active()

    def _advance_to_active(self) -> None:
        while self.cur_idx < len(self.order):
            pid = self.order[self.cur_idx]
            boxes = self.boxes[pid]
            while self.box_idx < len(boxes):
                if boxes[self.box_idx].status == "playing":
                    player = self.room.get_player(pid)
                    hand = f"的第 {self.box_idx + 1} 手" if len(boxes) > 1 else ""
                    self.last_msg = f"轮到 {player.name if player else '玩家'}{hand} 选择要牌或停牌"
                    return
                self.box_idx += 1
            self.cur_idx += 1
            self.box_idx = 0
        self._settle()

    @staticmethod
    def _score(box: Box, dval: int, dealer_natural: bool) -> None:
        value = hand_value(box.cards)
        if box.status == "bj" and not dealer_natural:
            name, delta = "起手 21 点", box.stake * 3 // 2
        elif value > 21:
            name, delta = "爆牌", -box.stake
        elif dealer_natural and box.status != "bj":
            name, delta = "庄家起手 21 点", -box.stake
        elif dval > 21 or value > dval:
            name, delta = "胜", box.stake
        elif value == dval:
            name, delta = "平局", 0
        else:
            name, delta = "负", -box.stake
        box.delta = delta
        box.result = f"{name} {delta:+d}" if delta else name

    def _settle(self) -> None:
        while hand_value(self.dealer) < 17:
            self.dealer.append(self._draw())
        dval = hand_value(self.dealer)
        dbj = is_blackjack(self.dealer)
        summary, won = [], []
        for pid in self.order:
            boxes = self.boxes[pid]
            for box in boxes:
                self._score(box, dval, dbj)
            delta = sum(box.delta for box in boxes)
            self.chips[pid] += self.bets[pid] + delta
            if delta > 0:
                won.append(pid)
            pl = self.room.get_player(pid)
            if pl:
                pl.score += delta
                summary.append(f"{pl.name} {delta:+d}")
            self.results[pid] = (boxes[0].result if len(boxes) == 1 else
                                 f"两手合计 {delta:+d}" if delta else "两手持平")
            recent = self.history.setdefault(pid, [])
            recent.insert(0, {
                "round": self.round_no, "dealer": dval, "stake": self.bets[pid],
                "delta": delta, "values": [hand_value(b.cards) for b in boxes],
                "balance": self.chips[pid], "initial": self.last_bet[pid],
                "up": faces(self.dealer),
                "hands": [{"cards": faces(b.cards), "stake": b.stake, "delta": b.delta} for b in boxes],
            })
            del recent[10:]
        self.phase = "ended"
        self.freeze_seats()
        self.last_msg = f"庄家 {dval} 点" + ("（爆牌）" if dval > 21 else "") + " · " + " / ".join(summary)
        self.winner = {"ids": won, "name": self.last_msg}
        self.room.add_log(self.last_msg)

    def _can_split(self, pid: str) -> bool:
        boxes = self.boxes[pid]
        b = boxes[0]
        return (len(boxes) == 1 and len(b.cards) == 2 and b.status == "playing"
                and self.chips[pid] >= b.stake
                and hand_value(b.cards[:1]) == hand_value(b.cards[1:]))

    def handle_action(self, pid: str, action: str, data: Dict[str, Any]) -> None:
        self._ensure_chips(pid)
        if (("round_id" in data and data["round_id"] != self.round_id)
                or ("step" in data and data["step"] != self.step)):
            raise GameError("牌面已变化，请按最新手牌操作")
        if action == "rebuy":
            if self.phase != "betting" or pid in self.bets:
                raise GameError("只能在下注前补码")
            if self.chips[pid] < 100:
                self.chips[pid] = 1000
                p = self.room.get_player(pid)
                self.last_msg = f"{p.name if p else ''} 已补至 1000 虚拟筹码"
                return
            raise GameError("筹码低于 100 才可补码")

        if self.phase == "betting":
            if action != "bet":
                raise GameError("请先下注")
            if pid not in self.order:
                raise GameError("请等待下一局")
            if pid in self.bets:
                raise GameError("本局已下注")
            amt = data.get("amount")
            if isinstance(amt, str) and 0 < len(amt) <= 12 and amt.isdecimal():
                amt = int(amt)
            if type(amt) is not int or amt < 10 or amt > self.chips[pid]:
                raise GameError(f"请输入 10 到 {self.chips[pid]} 之间的整数")
            self.chips[pid] -= amt
            self.bets[pid] = amt
            self.last_bet[pid] = amt
            if len(self.bets) == len(self.order):
                self._deal_initial()
            else:
                self.last_msg = f"已有 {len(self.bets)}/{len(self.order)} 位玩家下注"
            return

        if self.phase != "playing":
            raise GameError("当前无法操作")
        if pid != self.order[self.cur_idx]:
            raise GameError("还没轮到你")
        box = self.boxes[pid][self.box_idx]
        if action == "split":
            if not self._can_split(pid):
                raise GameError("只能将等值起手牌分开一次，且需同额筹码")
            self.chips[pid] -= box.stake
            self.bets[pid] += box.stake
            split_aces = box.cards[0]["r"] == "A"
            self.boxes[pid] = [Box([c, self._draw()], box.stake) for c in box.cards]
            for hand in self.boxes[pid]:
                if split_aces or hand_value(hand.cards) == 21:
                    hand.status = "stand"
        elif action in ("double", "hit"):
            if action == "double":
                if len(box.cards) != 2 or self.chips[pid] < box.stake:
                    raise GameError("只有两张牌且筹码充足时可以加倍")
                self.chips[pid] -= box.stake
                self.bets[pid] += box.stake
                box.stake *= 2
            box.cards.append(self._draw())
            val = hand_value(box.cards)
            if val > 21:
                box.status = "bust"
            elif val == 21 or action == "double":
                box.status = "stand"
        elif action == "stand":
            box.status = "stand"
        else:
            raise GameError("当前无法操作")
        self.step += 1
        self._advance_to_active()

    def view(self, pid: str) -> Dict[str, Any]:
        show_all = self.phase == "ended"
        dealer_view = self.dealer if show_all else (
            [self.dealer[0], {"r": "?", "s": ""}] if self.dealer else []
        )
        cur_pid = self.order[self.cur_idx] if self.phase == "playing" else None
        players_info = []
        for p in self.table_players():
            boxes = self.boxes.get(p.id, [])
            index = self.box_idx if cur_pid == p.id else 0
            box = boxes[index] if boxes else None
            hand = box.cards if box else []
            status = box.status if box else ""
            if self.phase == "betting":
                status = "ready" if p.id in self.bets else "betting"
            players_info.append({
                "id": p.id, "name": p.name, "color": p.color,
                "chips": self._ensure_chips(p.id), "bet": self.bets.get(p.id, 0),
                "hand": hand, "value": hand_value(hand) if hand else 0,
                "status": status, "result": self.results.get(p.id, ""),
                "boxes": [b.view() for b in boxes],
                "delta": sum(b.delta for b in boxes),
                "can_split": cur_pid == p.id and self._can_split(p.id),
                "can_double": cur_pid == p.id and len(hand) == 2 and self.chips[p.id] >= box.stake,
            })
        return {
            "phase": self.phase, "options": self.options, "winner": self.winner,
            "last_bet": self.last_bet.get(pid, 0), "history": self.history.get(pid, [])[:],
            "step": self.step, "round_id": self.round_id, "round_no": self.round_no,
            "dealer": dealer_view,
            "dealer_value": hand_value(self.dealer) if show_all else hand_value(self.dealer[:1]),
            "players": players_info, "cur_pid": cur_pid, "box_idx": self.box_idx,
            "last_msg": self.last_msg,
        }
