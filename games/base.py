"""Base class for all multiplayer games in the hub."""
from __future__ import annotations
import asyncio
from typing import Any, Dict, List, NamedTuple, Optional, TYPE_CHECKING

if TYPE_CHECKING:
    from core.hub import Room


class GameError(Exception):
    """User-facing game error message."""


class ResultSeat(NamedTuple):
    """Public table labels only. Never keep a Player or socket in a result."""

    id: str
    name: str
    color: str
    is_ai: bool
    score: int


class BaseGame:
    game_id: str = ""
    name: str = ""
    supports_ai: bool = False
    min_players: int = 1
    max_players: int = 12
    allow_midgame_join: bool = False

    def __init__(self, room: "Room", options: Optional[Dict[str, Any]] = None):
        self.room = room
        self.options: Dict[str, Any] = dict(options or {})
        self.phase: str = "lobby"
        self.winner: Any = None
        self.tasks: List[asyncio.Task] = []
        self._result_seats: Dict[str, ResultSeat] = {}

    def freeze_seats(self) -> None:
        """Capture credits after awarding scores and before the roster can change."""
        self._result_seats = {
            p.id: ResultSeat(p.id, p.name, p.color, p.is_ai, p.score)
            for p in self.room.players
        }

    def table_players(self, order=None):
        """Keep the settled table independent of the live room member list."""
        if self.phase == "ended" and self._result_seats:
            if order:
                return [self._result_seats[i] for i in order if i in self._result_seats]
            return list(self._result_seats.values())
        if order:
            return [p for i in order if (p := self.room.get_player(i))]
        return self.room.players

    def spawn(self, coro) -> asyncio.Task:
        t = asyncio.create_task(coro)
        self.tasks.append(t)
        return t

    def cleanup(self) -> None:
        for t in self.tasks:
            if not t.done():
                t.cancel()
        self.tasks.clear()

    def on_player_join(self, pid: str) -> None:
        pass

    def on_player_leave(self, pid: str) -> None:
        pass

    def on_disconnect(self, pid: str) -> None:
        """Release held controls without giving up the player's seat."""
        pass

    def set_options(self, pid: str, opts: Dict[str, Any]) -> None:
        if pid != self.room.host_id:
            raise GameError("只有房主可以修改设置")
        self.options.update(opts or {})

    def start(self) -> None:
        raise NotImplementedError

    def handle_action(self, pid: str, action: str, data: Dict[str, Any]) -> None:
        raise NotImplementedError

    def handle_raw(self, pid: str, msg: Dict[str, Any]) -> bool:
        """Handle high-frequency or passthrough messages (e.g. draw strokes, input).
        Return True if handled without needing full state broadcast."""
        return False

    def view(self, pid: str) -> Dict[str, Any]:
        return {
            "phase": self.phase,
            "options": self.options,
            "winner": self.winner,
        }

    def add_ai_allowed(self) -> bool:
        return self.supports_ai and self.phase == "lobby"

    def is_playing(self) -> bool:
        return self.phase not in ("lobby", "ended")
