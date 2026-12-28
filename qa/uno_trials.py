"""Fast rule and bot checks. Full WebSocket/browser rounds live in uno_bot.cjs."""

import argparse
import asyncio
import random
import sys
from collections import Counter
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from core.hub import RoomManager
from games import get_factory


async def instant(_):
    pass


async def play(n, rounds):
    # Only the bot's wait and scheduled calls are replaced. Each action still
    # travels through the same rules, challenge and hand validation code.
    room, host = RoomManager().create_room("uno", get_factory("uno"), "青柠")
    for _ in range(n - 1):
        room.add_ai()
    room.schedule_broadcast = lambda: None
    game = room.game
    game._maybe_schedule_ai = lambda: None
    long = 0
    stats = Counter()
    try:
        for i in range(rounds):
            game.options.update(challenge=i % 2, stack=(i // 2) % 2)
            game.start()
            tactics = {p.id for j, p in enumerate(room.players) if (j + i) % 2}
            for _ in range(1200):
                if game.phase == "ended":
                    break
                pid = game._cur_pid()
                before = game.step
                game.options["bot"] = int(pid in tactics)
                if game.challenge:
                    stats["challenges"] += 1
                if game.debt:
                    stats["penalties"] += 1
                await game._ai_turn(pid)
                assert game.step > before
                cards = game.deck + game.discard + [c for hand in game.hands.values() for c in hand]
                assert len(cards) == len({c["id"] for c in cards}) == 108 * (1 + game.extra_decks)
                assert not game.drawn_card_id
            assert game.phase == "ended"
            champion = game.winner["id"]
            assert len(game.hands[champion]) == 0
            stats["tactical" if champion in tactics else "easy"] += 1
            long = max(long, game.step)
        print(f"{n} seats / {rounds} hands / max {long} actions", dict(stats))
    finally:
        room.cleanup()


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--rounds", type=int, default=80)
    parser.add_argument("--seed", type=int, default=710)
    args = parser.parse_args()
    random.seed(args.seed)
    with patch("games.uno.asyncio.sleep", new=instant):
        for n in (2, 4, 10):
            await play(n, args.rounds)


if __name__ == "__main__":
    asyncio.run(main())
