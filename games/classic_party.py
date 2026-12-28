"""Native BaseGame adapter wrapping the 7 classic party games (Avalon, Werewolf, Undercover, Poker, Heart, Truth, Score)."""
from __future__ import annotations
from typing import Any, Dict, Optional
import asyncio
import logging
import secrets

POKER_DELAY = .68

from games import _classic_engine as eng
from games.base import BaseGame, GameError
from games.poker_review import PokerReview


class ClassicPartyGame(BaseGame):
    supports_ai = False
    PRESETS = {
        "truth": {"mode": ("classic", "sync"), "deck": ("mix", "warm", "voice")},
        "heart": {"mode": ("classic", "three"), "pack": ("all", "voice", "motion"),
                  "redraw": ("off", "once")},
        "undercover": {"pack": ("classic", "close", "food", "places"),
                       "blank": ("off", "on"), "tie": ("skip", "revote")},
        "werewolf": {"tie": ("skip", "revote")},
        "score": {"order": ("high", "low"), "balance": ("free", "even")},
    }

    def __init__(self, room, game_key: str, options: Optional[Dict[str, Any]] = None):
        self.game_id = game_key
        self.supports_ai = game_key == "poker"
        self.review = PokerReview() if self.supports_ai else None
        self._bot_loop = None
        self.game_stamp = ""
        self.step = 0
        meta = eng.GAMES[game_key]
        self.name = meta["name"]
        self.min_players = meta["min"]
        self.max_players = meta["max"]
        self.allow_midgame_join = game_key in ("score", "truth", "heart", "poker")
        super().__init__(room, options)
        self.croom: Dict[str, Any] = {
            "code": room.code,
            "content_lang": getattr(room, "content_lang", "zh"),
            "game": game_key,
            "host": room.host_id,
            "players": [],
            "phase": "lobby",
            "day": 1,
            "log": [],
            "data": {},
            "winner": None,
            "created": eng.now(),
        }
        if game_key in self.PRESETS:
            self._set_preset(self.options)
        elif game_key == "avalon":
            self.options = {k: bool(self.options.get(k, v)) for k, v in eng.AV_DEFAULT_SETTINGS.items()}
            self.croom["data"]["settings"] = dict(self.options)
        self._sync_players()

    def _set_preset(self, options):
        settings = {}
        for name, menu in self.PRESETS[self.game_id].items():
            value = options.get(name, menu[0])
            if value not in menu:
                raise GameError("请选择有效的玩法")
            settings[name] = value
        self.options = settings
        self.croom["data"]["settings"] = dict(settings)
        # Competitive rounds need the same players from start to finish.
        if self.game_id == "heart":
            self.allow_midgame_join = settings["mode"] == "classic"

    def set_options(self, pid, opts):
        if self.game_id not in self.PRESETS:
            return super().set_options(pid, opts)
        if pid != self.room.host_id or self.phase != "lobby":
            raise GameError("只有房主可以在准备区调整玩法")
        self._set_preset({**self.options, **opts})

    def _make_cplayer(self, p) -> Dict[str, Any]:
        return {
            "id": p.id, "name": p.name, "alive": True, "score": 0,
            "role": None, "word": None, "card": None, "seen": eng.now(),
            "chips": 0, "buyin": 0, "bet": 0, "total_bet": 0, "hole": [],
            "in_hand": False, "folded": False, "allin": False, "hands_won": 0,
            "ready": False, "lady_results": [],
        }

    def _sync_players(self, *, starting=False) -> None:
        self.croom["host"] = self.room.host_id
        # A completed scoreboard, role reveal or vote history uses the
        # original seats. New arrivals and departures affect the next deal.
        if self.croom["phase"] == "ended" and not starting:
            return
        existing = {cp["id"]: cp for cp in self.croom["players"]}
        new_list = []
        for p in self.room.players:
            if p.is_ai and not self.supports_ai:
                continue
            if p.id in existing:
                cp = existing[p.id]
                cp["name"] = p.name
                cp["seen"] = eng.now()
                new_list.append(cp)
            else:
                cp = self._make_cplayer(p)
                if self.croom["phase"] != "lobby":
                    if self.game_id == "poker":
                        s = eng.pk_settings(self.croom)
                        cp["chips"] = s["start_chips"]
                        cp["buyin"] = s["start_chips"]
                        eng.log(self.croom, f"{p.name} 加入牌桌，下一局参战（{s['start_chips']} 筹码）")
                    elif self.game_id == "heart" and self.croom["phase"] == "playing":
                        cp["card"] = eng.heart_deal(self.croom)
                new_list.append(cp)
        self.croom["players"] = new_list

    def on_player_join(self, pid: str) -> None:
        self._sync_players()

    def on_player_leave(self, pid: str) -> None:
        self._sync_players()

    def _mirror_phase(self) -> None:
        self.phase = self.croom["phase"]
        self.winner = self.croom.get("winner")

    def _sync_scores(self) -> None:
        if self.game_id not in ("poker", "score", "heart"):
            return
        field = "chips" if self.game_id == "poker" else "score"
        for cp in self.croom["players"]:
            player = self.room.get_player(cp["id"])
            if player:
                player.score = cp[field]

    def start(self) -> None:
        previous = self.croom["players"]
        self._sync_players(starting=True)
        try:
            eng.start_game(self.croom)
        except eng.GameError as e:
            # The new player count may be incompatible with the selected
            # roles. Leave the previous result intact for another attempt.
            self.croom["players"] = previous
            raise GameError(str(e))
        self.game_stamp = secrets.token_hex(6)
        if self.review:
            self.review = PokerReview()
            self.review.opened(self.croom)
        self.step = 0
        self._mirror_phase()
        self._sync_scores()
        self._schedule_poker()

    def handle_action(self, pid: str, action: str, data: Dict[str, Any]) -> None:
        self._sync_players()
        me = eng.by_id(self.croom, pid)
        if not me or not self.room.get_player(pid):
            raise GameError("玩家不在房间中")
        # Handle kick cleanly via Hub room as well
        if action in ("kick", "av_kick") and self.croom["phase"] == "lobby":
            tid = data.get("target")
            if tid and pid == self.room.host_id and tid != pid:
                self.room.remove_player(tid)
                self._sync_players()
                return
        if self.game_id == "poker":
            d = self.croom["data"]
            if (("hand_id" in data and data["hand_id"] != d.get("hand_id"))
                or ("step" in data and data["step"] != d.get("step", 0))):
                raise GameError("牌局已更新，请按最新的牌面行动")
        if self.supports_ai and action == "next_hand" and pid == self.room.host_id:
            d = self.croom["data"]
            if self.phase == "playing" and not d.get("hand_active") and not d.get("paused"):
                for bot in self.room.ai_players():
                    bot_seat = eng.by_id(self.croom, bot.id)
                    if bot_seat and bot_seat["chips"] == 0:
                        eng.pk_action(self.croom, bot_seat, "rebuy", {})
        if self.game_id != "poker" and (data.get("stamp", self.game_stamp) != self.game_stamp
                                        or data.get("epoch", self.step) != self.step):
            raise GameError("阶段已更新，请按当前画面选择")
        if action == "start" and self.phase == "ended":
            # The classic action and the room's start_game share rematch rules.
            if pid != self.room.host_id:
                raise GameError("只有房主能开始")
            return self.start()
        before = self._stage()
        move = self.review.before(self.croom, me, action) if self.review else None
        try:
            eng.handle_action(self.croom, me, action, data)
        except eng.GameError as e:
            raise GameError(str(e))
        if self.review:
            self.review.committed(self.croom, action, data, move)
        if self.game_id == "avalon" and action == "av_settings":
            self.options = eng.av_settings(self.croom)
        if self._stage() != before:
            self.step += 1
        self._mirror_phase()
        self._sync_scores()
        self._schedule_poker()

    def handle_raw(self, pid, msg):
        if not self.review or msg.get("type") != "poker_review":
            return False
        tag = msg.get("tag")
        if isinstance(tag, str) and len(tag) == 10:
            packet = {"type": "poker_review", "tag": tag, "hand": self.review.fetch(pid, tag)}
            task = self.spawn(self.room.send_event(pid, packet))
            task.add_done_callback(lambda t: self.tasks.remove(t) if t in self.tasks else None)
        return True

    def _stage(self):
        d = self.croom["data"]
        return (self.croom["phase"], self.croom["day"], d.get("round"), d.get("speaker"),
                bool(d.get("runoff")), d.get("quest_idx"), d.get("card"), bool(d.get("reveal")))

    def _poker_actor(self):
        if not self.supports_ai or self.phase != "playing":
            return None
        d = self.croom["data"]
        if d.get("paused") or not d.get("hand_active"):
            return None
        p = self.room.get_player(d.get("turn"))
        return p.id if p and p.is_ai else None

    def _schedule_poker(self):
        if self._poker_actor() and (self._bot_loop is None or self._bot_loop.done()):
            self._bot_loop = self.spawn(self._play_bots())
            self._bot_loop.add_done_callback(lambda t: self.tasks.remove(t) if t in self.tasks else None)

    def _bot_request(self, pid):
        # Only the acting seat's hole cards and public data enter the decision worker.
        room = self.croom
        d = room["data"]
        s = eng.pk_settings(room)
        me = eng.by_id(room, pid)
        def cards(hand):
            return [{"rank": r, "suit": "SHCD"[suit], "id": suit * 13 + r - 2} for r, suit in hand]
        seats = [{"inHand": bool(p.get("in_hand") and not p.get("folded")), "stack": p["chips"]}
                 for p in room["players"]]
        seat = room["players"].index(me)
        seats[seat]["hole"] = cards(me["hole"])
        owed = max(0, d["current_bet"] - me["bet"])
        opts = {"toCall": owed, "canCheck": not owed,
                "canRaise": eng.pk_can_raise(room, me) and me["chips"] > owed,
                "minRaiseTo": d["current_bet"] + d["min_raise"],
                "maxRaiseTo": me["bet"] + me["chips"]}
        return {"id": "pokerBot", "seed": secrets.randbits(32), "seat": seat,
                "options": {"players": seats, "street": d["street"], "phase": "betting",
                            "totalPot": eng.pk_pot(room), "bb": s["bb"], "sb": s["sb"],
                            "currentBet": d["current_bet"], "board": cards(d["board"]), "me": opts}}

    async def _play_bots(self):
        from games.desk import _worker
        while self._poker_actor():
            await asyncio.sleep(POKER_DELAY)
            pid = self._poker_actor()
            if not pid:
                return
            if not any(p.connected for p in self.room.human_players()):
                await asyncio.sleep(2)
                continue
            request = self._bot_request(pid)
            try:
                reply = await _worker.request(request)
                if pid != self._poker_actor():
                    return
                self.handle_action(pid, reply["type"], {"amount": reply.get("to")})
            except Exception:
                logging.getLogger("party-hub").exception("poker bot fell back to passive move")
                if pid != self._poker_actor():
                    return
                self.handle_action(pid, "check" if request["options"]["me"]["canCheck"] else "fold", {})
            self.room.schedule_broadcast()

    def view(self, pid: str) -> Dict[str, Any]:
        self._sync_players()
        self._sync_scores()
        me = eng.by_id(self.croom, pid)
        if not me or not self.room.get_player(pid):
            return {"phase": self.croom["phase"], "classic": None}
        v = eng.view(self.croom, me)
        if self.game_id != "poker":
            v.update(stamp=self.game_stamp, epoch=self.step)
        elif self.review:
            v["poker"]["reviews"] = self.review.available(pid)
        self._mirror_phase()
        return {
            "phase": self.croom["phase"],
            "winner": self.croom.get("winner"),
            "options": self.options,
            "classic": v,
        }


def make_classic_factory(game_key: str):
    def _factory(room, options=None):
        return ClassicPartyGame(room, game_key, options)
    return _factory
