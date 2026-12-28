"""Replay only public table events, scoped to the people dealt into a hand.

A review is independent of the mutable engine dictionaries. It has no deck,
hole cards (even public ones), chat, or serialized player IDs. Live snapshots
only carry a small index. The server sends one finished hand on request.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field
from typing import Any

STREETS = ("preflop", "flop", "turn", "river")
ACTIONS = ("fold", "check", "call", "raise", "allin")
KEEP = 6
MAX_MOVES = 512


@dataclass
class Deal:
    tag: str
    number: int
    seats: dict[str, int]
    players: list[dict[str, Any]]
    dealer: int
    moves: list[list] = field(default_factory=list)
    payload: dict | None = None

    @classmethod
    def begin(cls, room):
        data = room["data"]
        seats, public = {}, []
        for idx, p in enumerate(room["players"]):
            if not p["in_hand"]:
                continue
            pid = p["id"]
            seats[pid] = len(seats)
            blind = "sb" if pid == data["sb_id"] else "bb" if pid == data["bb_id"] else ""
            # The engine keeps the posted bet even if a blind immediately
            # triggers a runout and part of that blind is returned.
            public.append(dict(name=p["name"], seat=idx + 1, blind=blind, posted=p["bet"]))
        dealer = room["players"][data["dealer_idx"]]["id"]
        return cls(data["hand_id"], data["hand_no"], seats, public, seats[dealer])

    def finish(self, room):
        data = room["data"]
        # Replay each payment once. A payout is NOT a pot plus the uncalled
        # part. The latter is separately attributed to the paying seat.
        gross = [p["posted"] for p in self.players]
        for _, seat, _, chips, *_ in self.moves:
            gross[seat] += chips
        for p in room["players"]:
            if p["id"] not in self.seats:
                continue
            idx = self.seats[p["id"]]
            paid = p["total_bet"]
            net = p["chips"] - p["buyin"] - p["at_deal"]
            self.players[idx].update(paid=paid, returned=gross[idx] - paid, net=net)
        pots = []
        for pot in data["result"]["pots"]:
            # No private cards or winner IDs are copied out of the engine.
            pots.append(
                dict(
                    amount=pot["amount"],
                    label=pot["hand"],
                    winners=[self.seats[pid] for pid in pot["winner_ids"]],
                )
            )
        self.payload = dict(
            number=self.number,
            players=self.players,
            dealer=self.dealer,
            board=[list(card) for card in data["board"]],
            moves=self.moves,
            pots=pots,
        )


class PokerReview:
    def __init__(self):
        self.history: deque[Deal] = deque(maxlen=KEEP)
        self.current: Deal | None = None

    def opened(self, room):
        self.current = Deal.begin(room)
        self._settle(room)

    def before(self, room, me, action):
        """Capture only public values that can be reset when a street closes."""
        hand = self.current
        if hand is None or action not in ACTIONS or me["id"] not in hand.seats:
            return None
        data = room["data"]
        return (
            STREETS.index(data["street"]),
            hand.seats[me["id"]],
            me["bet"],
            me["chips"],
            data["current_bet"],
        )

    def committed(self, room, action, params, before):
        # Called only after validation and commit by the game engine.
        if action in ("start", "next_hand"):
            if action == "start":
                self.history.clear()
            self.opened(room)
            return
        if action == "back_lobby":
            self.history.clear()
            self.current = None
            return
        hand = self.current
        if hand is None or before is None:
            return
        if len(hand.moves) >= MAX_MOVES:
            # An exceptionally long hand can still be played and scored. Do
            # not present a partial or misleading reconstruction.
            self.current = None
            return
        street, seat, bet, stack, high = before
        paid = 0
        if action == "raise":
            paid = int(params["amount"]) - bet
        elif action == "call":
            paid = min(stack, high - bet)
        elif action == "allin":
            paid = stack
            action = "call" if bet + stack <= high else "raise"
        if action == "raise" and high == 0:
            action = "bet"
        hand.moves.append([street, seat, action, paid, bet + paid, int(paid == stack)])
        self._settle(room)

    def _settle(self, room):
        if self.current and room["data"].get("result"):
            self.current.finish(room)
            self.history.appendleft(self.current)
            self.current = None

    def available(self, pid):
        return [[entry.tag, entry.number] for entry in self.history if pid in entry.seats]

    def fetch(self, pid, tag):
        for entry in self.history:
            if entry.tag == tag and pid in entry.seats:
                return {**entry.payload, "me": entry.seats[pid]}
        return None
