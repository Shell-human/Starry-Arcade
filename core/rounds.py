"""A bounded, seat-private summary of completed games in one room.

Entries never contain names, roles, words, chat, player IDs, scores or card
data. A switch cancels an unfinished round. A removed seat loses its entries.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field
from time import monotonic
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from core.hub import Room

LIMIT = 24
# The client distinguishes completed challenges from competitive wins.
CELEBRATE = frozenset(("win", "team", "clear", "joint", "lead", "ahead"))


def _ranking(scores: dict, low=False) -> dict[str, str]:
    if not scores:
        return {}
    best = (min if low else max)(scores.values())
    count = sum(x == best for x in scores.values())
    if count == len(scores):
        return dict.fromkeys(scores, "tie")
    badge = "lead" if count > 1 else "win"
    return {i: badge if v == best else "done" for i, v in scores.items()}


def outcomes(room: Room) -> dict[str, str]:
    """Evaluate only after the authoritative game or poker hand is complete."""
    game = room.game
    key = room.tile_key
    seats = [p.id for p in room.players]
    if not seats:
        return {}
    result = dict.fromkeys(seats, "done")
    winner = game.winner if isinstance(game.winner, dict) else {}
    if winner.get("cancelled") or getattr(game, "no_contest", False):
        return {}
    if key in ("webracing", "websoccer", "webtennis") and (game.result or {}).get("noContest"):
        return {}
    if key == "poker":
        # A side-pot return need not mean a positive net hand. A spectator
        # waiting to be dealt in never receives an entry for that hand.
        result = {}
        for p in game.croom["players"]:
            if p.get("in_hand"):
                delta = p["chips"] - p["buyin"] - p["at_deal"]
                result[p["id"]] = "win" if delta > 0 else "tie" if delta == 0 else "done"
        return result
    if key == "blackjack":
        result = {}
        for pid in game.order:
            net = sum(box.delta for box in game.boxes.get(pid, ()))
            result[pid] = "win" if net > 0 else "tie" if net == 0 else "done"
        return result
    if key in ("score", "heart"):
        low = key == "heart" or game.croom["data"].get("settings", {}).get("order") == "low"
        return _ranking({p["id"]: p["score"] for p in game.croom["players"]}, low)
    if key in ("werewolf", "undercover", "avalon"):
        from games._classic_engine import av_alignment

        won = game.croom["data"].get("winner_key")
        if not won:
            return result
        for p in game.croom["players"]:
            if not p.get("role"):
                continue
            if key == "avalon":
                side = av_alignment(p)
            elif key == "werewolf":
                side = "pack" if p["role"] == "wolf" else "village"
            else:
                side = "civilian" if p["role"] == "civilian" else "spy"
            if side == won:
                result[p["id"]] = "team"
        return result
    if key == "pitparty":
        if not game.results:
            return {}
        first = game.results[0]
        if first.get("time"):
            result[first["id"]] = "clear" if game.options.get("trial") else "win"
        return result
    if key == "fibfinder":
        return _ranking({p.id: p.score for p in room.players})
    if key == "encrypto":
        team = game.winning_team
        if team is None:
            return dict.fromkeys(seats, "tie")
        result.update(dict.fromkeys(game.teams[team], "team"))
        return result
    if key == "wavelength" and game.options.get("mode", "coop") == "coop":
        # Match the existing second-highest Wavelength tier, also in short sets.
        if game.scores.get("coop", 0) >= game.coop_goal:
            return dict.fromkeys(seats, "joint")
        return result
    if key in ("codenames", "wavelength"):
        team = winner.get("team")
        if team is not None:
            result.update({pid: "team" for pid in seats if game.teams.get(pid) == team})
        return result
    if key in ("truth", "gartic"):
        return result
    if key == "minesweeper" and winner.get("timeout"):
        return dict.fromkeys(seats, "limit")
    if key == "minesweeper" and game.options.get("mode") != "race" and not winner.get("timeout"):
        participants = set(winner.get("ids", seats))
        award = "joint" if len(seats) > 1 else "clear"
        assisted = set(winner.get("assisted", ()))
        return {
            pid: "assisted" if pid in assisted else award if pid in participants else "done"
            for pid in seats
        }
    if key == "webtennis" and (game.result or {}).get("duet"):
        if game.result.get("cleared"):
            return dict.fromkeys(seats, "joint")
        return result
    if key in ("webracing", "webtennis", "websoccer") and not game.result:
        return {}
    if key == "tetris" and winner.get("reason") == "error":
        return {}
    if (
        key in ("mahjong", "doudizhu", "guandan", "gems", "magic", "island", "chess")
        and "ids" not in winner
    ):
        return {}
    if key == "draw_guess" and not winner.get("ids") and not winner.get("id"):
        return result
    winners = set(winner.get("ids") or ())
    if winner.get("id") is not None:
        winners.add(winner["id"])
    if winner.get("assisted"):
        for pid in winner["assisted"]:
            if pid in result:
                result[pid] = "assisted"
        winners.difference_update(winner["assisted"])
        if not winners:
            return result  # A delegated win isn't a draw for the others.
    if not winners:
        # Snake and tank always list at least one leader, even for a tie.
        # In bomberman an explicitly empty list is a real mutual knockout.
        if key in ("snake", "tank") or (key == "bomberman" and "ids" not in winner):
            return {}
        if key == "billiards" and game.options.get("rules") == "practice":
            return result
        if key in (
            "gomoku",
            "othello",
            "xiangqi",
            "connect4",
            "chess",
            "drones",
            "billiards",
            "bomberman",
            "artillery",
            "mahjong",
            "gems",
            "magic",
        ):
            return dict.fromkeys(seats, "tie")
        if key in ("websoccer", "webtennis") and (game.result or {}).get("winner") == -1:
            return dict.fromkeys(seats, "tie")
        return result
    if (
        key in ("guandan", "doudizhu")
        or key in ("bomberman", "artillery")
        and winner.get("team") not in (None, "")
    ):
        badge = "team"
    elif len(winners) > 1:
        badge = "lead"
    elif key in ("magic", "mahjong"):
        badge = "ahead"
    elif len(seats) == 1 and key in ("icepop", "tetris", "billiards"):
        badge = "clear"
    else:
        badge = "win"
    for pid in seats:
        if pid in winners:
            result[pid] = badge
    return result


@dataclass(slots=True)
class Record:
    total: int = 0
    recent: deque = field(default_factory=lambda: deque(maxlen=LIMIT))


class RoundBook:
    def __init__(self):
        self._records = {}
        self.reset_round()

    def reset_round(self):
        self._key = None
        self._began = None
        self._hand = None
        self._sealed = False
        self._badges = {}

    def forget(self, pid):
        self._records.pop(pid, None)
        self._badges.pop(pid, None)

    def observe(self, room: Room):
        # Observe only the serialised game boundary, never the realtime frame
        # stream. Multiple snapshots, reconnects and host swaps are idempotent.
        game = room.game
        if game.phase == "lobby":
            if self._key is not None:
                self.reset_round()
            return
        key = room.tile_key
        hand = None
        if key == "poker":
            state = game.croom["data"]
            hand = state.get("hand_id")
            if not hand:
                return
            finished = bool(state.get("result"))
        else:
            finished = game.phase == "ended"
        if self._key != key or self._hand != hand or self._sealed and not finished:
            self.reset_round()
            self._key = key
            self._hand = hand
            self._began = monotonic()
        if not finished or self._sealed:
            return

        self._sealed = True
        badges = outcomes(room)
        elapsed = max(0, round(monotonic() - self._began))
        people = [p.id for p in room.human_players() if p.id in badges]
        for pid in people:
            badge = badges[pid]
            self._badges[pid] = badge
            rec = self._records.get(pid)
            if rec is None:
                rec = self._records[pid] = Record()
            rec.total += 1
            rec.recent.appendleft((key, badge, elapsed, len(people)))

    def summary(self, pid):
        record = self._records.get(pid)
        if not record:
            return None
        return {
            "n": record.total,
            "badge": self._badges.get(pid),
            "celebrate": self._badges.get(pid) in CELEBRATE,
        }

    def page(self, pid):
        record = self._records.get(pid)
        return {
            "type": "rounds",
            "n": record.total if record else 0,
            "limit": LIMIT,
            "rows": list(record.recent) if record else [],
        }
