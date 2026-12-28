"""Optional, room-local suggestions. The host always switches games explicitly."""

from __future__ import annotations

import asyncio
from collections import Counter
from typing import TYPE_CHECKING

from games import CATALOG
from games.base import GameError

if TYPE_CHECKING:
    from core.hub import Room

TITLES = {
    key: game
    for game in CATALOG
    if not game.get("client_only")
    for key in game.get("subgames", [game["id"]])
}


def playable(key: str, seats: int) -> bool:
    game = TITLES.get(key)
    return bool(game and seats <= game["max"] and (seats >= game["min"] or game["ai"]))


class Ballot:
    """One vote per seated human. Away seats stay reserved like the seats themselves."""

    def __init__(self) -> None:
        self.round = 0
        self._picks: dict[str, str] = {}
        self._pending: asyncio.Task | None = None

    def reset(self) -> None:
        self.round += 1
        self._picks.clear()
        if self._pending is not None:
            self._pending.cancel()
            self._pending = None

    def reconcile(self, room: Room) -> None:
        humans = {p.id for p in room.human_players()}
        if len(humans) < 2:
            self.reset()
        else:
            self._picks = {
                pid: key
                for pid, key in self._picks.items()
                if pid in humans and playable(key, len(humans)) and key != room.tile_key
            }

    @staticmethod
    def active(room: Room) -> bool:
        return (
            not room.closed and room.game.phase in ("lobby", "ended") and len(room.human_players()) >= 2
        )

    def view(self, pid: str) -> dict:
        return {
            "round": self.round,
            "mine": self._picks.get(pid),
            "tally": dict(Counter(self._picks.values())),
        }

    def cast(self, room: Room, pid: str, data: dict) -> None:
        member = room.get_player(pid)
        if not member or member.is_ai or not self.active(room):
            raise GameError("两位真人入座后，可在准备区或本局结束时投票")
        if (
            type(data.get("round")) is not int
            or data["round"] != self.round
            or room.tile_key != data.get("from")
        ):
            raise GameError("投票已更新，请重新选择")
        key = data.get("key")
        if not isinstance(key, str):
            raise GameError("请选择下一款游戏")
        if key and (key == room.tile_key or not playable(key, len(room.human_players()))):
            raise GameError("请选择其他适合当前人数的游戏")
        if self._picks.get(pid, "") == key:
            return
        if key:
            self._picks[pid] = key
        else:
            self._picks.pop(pid, None)
        if self._pending is None:
            self._pending = asyncio.create_task(self._publish(room))

    async def _publish(self, room: Room) -> None:
        # Coalesce bursts and avoid redrawing games or retransmitting replays.
        await asyncio.sleep(0.08)
        self._pending = None
        if self.active(room):
            await asyncio.gather(
                *(
                    room.send_json(p, {"type": "ballot", "ballot": self.view(p.id)})
                    for p in room.human_players()
                    if p.connected
                )
            )
