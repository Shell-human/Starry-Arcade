"""Multiplayer DeskPark tables. The Python room owns the complete match.
A single, lazy, stateless Node worker evaluates the upstream TypeScript rules.
"""
import asyncio
import json
import logging
import platform
import secrets
import shutil
import time
from pathlib import Path

from games.base import BaseGame, GameError

_ROOT = Path(__file__).resolve().parents[1]
_WORKER = _ROOT / 'vendors/desk/engine.cjs'
_NODE = _ROOT / 'vendors/node/bin/node'
_LOG = logging.getLogger('party-hub')
BOT_DELAY = 0.63
OFFLINE_GRACE = 30.0
_POLL = 0.6
TRADE_SECONDS = 12


class _Worker:
    """Serialize requests, never block the event loop waiting for CPU or pipes."""
    def __init__(self):
        self.lock = None
        self.proc = None
        self.timer = None
        self.users = 0

    def close(self):
        if self.timer:
            self.timer.cancel()
            self.timer = None
        if self.proc:
            p, self.proc = self.proc, None
            if p.returncode is None:
                p.stdin.close()  # EOF ends the readline loop in engine.cjs

    async def exchange(self, request):
        if self.timer:
            self.timer.cancel()
            self.timer = None
        if not self.proc or self.proc.returncode is not None:
            self.proc = await asyncio.create_subprocess_exec(
                str(_NODE) if _NODE.is_file() and platform.system()=='Linux' and
                platform.machine() in ('aarch64', 'arm64') else shutil.which('node') or 'node',
                str(_WORKER), stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
                limit=2**20)
        p = self.proc
        p.stdin.write(json.dumps(request, separators=(',', ':')).encode() + b'\n')
        await p.stdin.drain()
        answer = await p.stdout.readline()
        if not answer:
            raise BrokenPipeError('DeskPark worker stopped')
        result = json.loads(answer)
        self.timer = asyncio.get_running_loop().call_later(45, self.close)
        return result

    async def request(self, request):
        if self.lock is None:
            self.lock = asyncio.Lock()
        async with self.lock:
            # A lost process can replay the request from its complete input.
            for retry in (True, False):
                try:
                    async with asyncio.timeout(5):
                        return await self.exchange(request)
                except (asyncio.CancelledError, BrokenPipeError, ConnectionError,
                        asyncio.TimeoutError, json.JSONDecodeError) as exc:
                    p = self.proc
                    self.close()
                    if p and p.returncode is None:
                        try:
                            p.kill()
                        except ProcessLookupError:
                            pass
                        await p.wait()
                    if not retry or isinstance(exc, asyncio.CancelledError):
                        raise


_worker = _Worker()


# Never forward arbitrary client objects into the rule engine. Field types and
# limits bound the message size. Legality is checked again by each ruleset.
_MOVES = {
    'chess': {'move': 'from to promo', 'resign': '', 'undo': ''},
    'magic': {'cast': 'spell', 'stop': ''},
    'island': {'settle': 'at', 'road': 'at', 'city': 'at', 'roll': '', 'discard': 'cards',
               'robber': 'hex victim', 'buy': '', 'dev': 'kind res', 'bank': 'give get',
               'offer': 'give want', 'accept': '', 'reject': '', 'end': ''},
    'gems': {'take':'gems', 'reserve':'card level', 'buy':'card', 'discard':'gems',
             'noble':'id', 'pass':''},
}
_RES = ('wood', 'brick', 'sheep', 'wheat', 'ore')
_GEMS = ('white', 'blue', 'green', 'red', 'black', 'gold')


def _action(game, kind, data):
    if game in _MOVES:
        if kind not in _MOVES[game]:
            raise GameError('未知操作')
        move = {'type': kind}
        for field in _MOVES[game][kind].split():
            if field not in data:
                continue
            val = data[field]
            if kind in ('discard','offer'):
                fields = _GEMS if game=='gems' else _RES
                if not isinstance(val, dict) or any(type(val.get(k,0)) is not int or
                                                      not 0<=val.get(k,0)<=100 for k in fields):
                    raise GameError('请选择有效数量')
                val = {k: val.get(k,0) for k in fields}
            elif field in ('res','gems'):
                if not isinstance(val,list) or len(val)>3 or not all(isinstance(t,str) and
                                                            t in _RES+_GEMS for t in val):
                    raise GameError('请选择有效资源')
            elif field in ('promo','kind','give','get'):
                if not isinstance(val,str) or len(val)>15:
                    raise GameError('无效操作')
            elif type(val) is not int or not 0 <= val < 999:
                raise GameError('无效操作')
            move[field]=val
        return move
    if game=='doudizhu' and kind=='bid' and type(data.get('score')) is int and data['score'] in range(4):
        return {'type':'bid','score':data['score']}
    if kind in ('peng', 'pass', 'hu'):
        return {'type': kind}
    if kind == 'que' and data.get('suit') in ('wan', 'tong', 'tiao'):
        return {'type': kind, 'suit': data['suit']}
    if kind in ('exchange', 'play'):
        field = 'tiles' if kind == 'exchange' else 'cards'
        ids = data.get(field)
        if (isinstance(ids, list) and 1 <= len(ids) <= 20
                and all(type(n) is int and 0 <= n < 108 for n in ids)):
            return {'type': kind, field: ids}
    if kind in ('gang', 'discard', 'return'):
        field = 'card' if kind == 'return' else 'tile'
        n = data.get(field)
        if kind == 'gang' and n is None:
            return {'type': kind}
        if type(n) is int and 0 <= n < 108:
            return {'type': kind, field: n}
    raise GameError('请重新选择要操作的牌')


class _Desk(BaseGame):
    supports_ai = True
    min_players = max_players = 4
    defaults = {}
    choices = {}

    def __init__(self, room, options=None):
        super().__init__(room)
        self.options = self.defaults.copy()
        self._configure(options or {})
        self._state = None
        self._seats = []
        self._views = {}
        self._auto = set()
        self._hinted = set()
        self._decisions = {}

    def _configure(self, opts):
        for key, allowed in self.choices.items():
            if key in opts:
                v = opts[key]
                if type(v) is not type(allowed[0]) or v not in allowed:
                    raise GameError('请选择有效的牌局设置')
                self.options[key] = v

    def set_options(self, pid, opts):
        if self.phase != 'lobby' or pid != self.room.host_id:
            raise GameError('请房主在准备区设置牌局')
        self._configure(opts)

    def _continue(self):
        return (self._state and self._state['phase'] == 'roundOver'
                and [p.id for p in self.room.players] == self._seats)

    def start(self):
        if not self.min_players <= len(self.room.players) <= self.max_players:
            raise GameError('人数不足，可用 AI 补位')
        if self.is_playing():
            raise GameError('牌局已经开始')
        self.cleanup()
        if not self._continue():
            self._state = None
        self._seats = [p.id for p in self.room.players]
        self._names = [p.name for p in self.room.players]
        self._humans = [i for i, p in enumerate(self.room.players) if not p.is_ai]
        self._active = []
        self._views = {}
        self._auto = set()
        self._queue = asyncio.Queue(maxsize=self.max_players)
        self._expires = None
        self._pending = set()
        self._hinted.clear()
        self._decisions = {i: [0, 0] for i in self._humans}
        self._offline = {}
        self._keys = [None]*self.max_players
        self._feed = []
        self._plays = []
        self._serial = 0
        self._deal = secrets.token_hex(6)
        self.phase, self.winner = 'playing', None
        self.spawn(self._drive())

    def handle_action(self, pid, action, data):
        if action == 'desk_fill':
            if pid != self.room.host_id or self.is_playing():
                raise GameError('仅房主可在开局前补位')
            while len(self.room.players) < self.max_players:
                self.room.add_ai()
            return
        if not self.is_playing() or pid not in self._seats:
            raise GameError('本局尚未开始或已经结束')
        seat = self._seats.index(pid)
        if action == 'desk_auto':
            if data.get('on') is True:
                self._auto.add(seat)
            else:
                self._auto.discard(seat)
            return
        if seat not in self._active or data.get('key') != self._keys[seat]:
            raise GameError('牌桌已更新，请按当前提示操作')
        if self._expires and time.monotonic() >= self._expires:
            raise GameError('本次交易已截止')
        if seat in self._pending:
            return
        move = _action(self.game_id, action, data)
        self._auto.discard(seat)
        if data.get('adopted') is True:
            self._hinted.add(seat)
        else:
            self._hinted.discard(seat)
        self._pending.add(seat)
        self._queue.put_nowait((seat, move, self._keys[seat]))

    def _record_decision(self, seat, move):
        """Count only accepted choices. A matching human move isn't proof of help."""
        if seat not in self._decisions:
            return
        view = self._views.get(str(seat), {})
        advice = view.get('advice') or {}
        kind = (move or advice).get('type')
        if self.game_id in ('doudizhu', 'guandan'):
            if kind == 'pass' and not view.get('moves'):
                return
            if kind == 'play' and len(view.get('hand', [])) == 1 and not view.get('lastPlay'):
                return
        elif self.game_id == 'mahjong':
            legal = view.get('legal') or {}
            if legal.get('mustHu'):
                return
            if kind == 'discard' and not legal.get('hu') and not legal.get('gang'):
                ids = set(legal.get('discard', []))
                types = {(t['suit'], t['rank']) for t in view.get('hand', []) if t['id'] in ids}
                if len(types) == 1:
                    return
        elif self.game_id == 'island' and kind in ('roll', 'end'):
            # Do not reward tapping through dice and ending empty turns.
            return
        elif self.game_id == 'magic' and kind == 'stop' and view.get('castThisTurn', 0) >= 5:
            return
        elif self.game_id == 'gems' and (kind == 'pass' or
                (kind == 'noble' and len(view.get('nobleChoices', [])) == 1)):
            return
        helped = move is None
        if not helped and seat in self._hinted and kind == advice.get('type'):
            # Only the explicit, unchanged suggested move counts. Server-side
            # bots use the same recommendation, even during a disconnect.
            try:
                candidate = _action(self.game_id, kind, advice)
            except GameError:
                # A recommendation from a different engine version must not
                # invalidate an already accepted move.
                candidate = None
            if candidate and kind in ('play', 'exchange'):
                field = 'cards' if kind == 'play' else 'tiles'
                helped = sorted(move[field]) == sorted(candidate[field])
            else:
                helped = candidate == move
        self._decisions[seat][int(helped)] += 1

    def _automatic(self):
        now = time.monotonic()
        if not any(self.room.players[i].connected for i in self._humans):
            self._offline.clear()
            return []
        ready = []
        for i in self._active:
            p = self.room.players[i]
            if p.connected:
                self._offline.pop(i, None)
            if (p.is_ai or i in self._auto or
                    (not p.connected and now-self._offline.setdefault(i, now) >= OFFLINE_GRACE)):
                ready.append(i)
        return ready

    async def _next(self):
        while True:
            if self._expires and time.monotonic()>=self._expires:
                return -1, {'type':'cancel'}
            bots = self._automatic()
            delay = BOT_DELAY if bots else _POLL
            if self._expires:
                delay = min(delay, max(0, self._expires - time.monotonic()))
            try:
                async with asyncio.timeout(delay):
                    seat, move, key = await self._queue.get()
            except asyncio.TimeoutError:
                if self._expires and time.monotonic() >= self._expires:
                    return -1, {'type':'cancel'}
                if bots and bots[0] in self._automatic():
                    return bots[0], None
                continue
            if seat in self._active and key == self._keys[seat]:
                return seat, move
            self._pending.discard(seat)

    async def _drive(self):
        _worker.users += 1
        try:
            seat, move = None, None
            while self.phase == 'playing':
                result = await _worker.request({
                    'id': self.game_id, 'options': self.options, 'humans': self._humans,
                    'count': len(self._seats),
                    'previous': self._state, 'seed': secrets.randbits(32),
                    'seat': seat, 'action': move,
                })
                self._pending.discard(seat)
                if result.get('fatal'):
                    raise RuntimeError('DeskPark could not resolve action')
                if 'error' in result:
                    if move is None:
                        raise RuntimeError('Invalid AI action: '+result['error'])
                    await self.room.send_event(self._seats[seat], {
                        'type': 'error', 'message': result['error']})
                else:
                    self._record_decision(seat, move)
                    self._update(result, seat)
                    self.room.schedule_broadcast()
                    if self.phase == 'ended':
                        break
                self._hinted.discard(seat)
                seat, move = await self._next()
        except Exception:
            _LOG.exception('DeskPark room %s interrupted', self.room.code)
            self.phase, self._state = 'ended', None
            self.winner = {'name': '牌局中断，未结算积分，请重新开局'}
            self.room.schedule_broadcast()
        finally:
            _worker.users -= 1
            if not _worker.users:
                _worker.close()
                _worker.lock = None

    def _update(self, result, acted):
        prev = self._active
        if (self.game_id in ('doudizhu','guandan') and acted is not None
                and self._state and self._state.get('phase') == 'playing'):
            # Source from a public last move. Don't copy advice, pre-play
            # selection, a swap/tribute, or a private hand into the log.
            view = next(iter(result['views'].values()), {})
            moves = view.get('lastMoves', [])
            entry = moves[acted] if 0 <= acted < len(moves) else None
            if entry and entry.get('type') in ('play','pass'):
                self._plays.append({
                    'seat': acted,
                    'kind': entry.get('kind') or 'pass',
                    'cards': [[c['rank'], c['suit']] for c in entry.get('cards',[])],
                })
                self._plays = self._plays[-16:]
        self._active = result['active']
        self._serial += 1
        # Simultaneous decisions (exchange, suit, claims, tribute) must not
        # invalidate one another. Only rotate a player's own decision key.
        for i in self._active:
            if acted == i or i not in prev:
                self._keys[i] = self._deal + '-' + str(self._serial)
        self._state = result['state']
        self._views = result['views']
        self._feed = (self._feed + result['lines'])[-12:]
        if self._state.get('trade'):
            if not self._expires:
                self._expires = time.monotonic() + TRADE_SECONDS
        else:
            self._expires = None
        if result['over']:
            self._settle()

    def _settle(self):
        state = self._state
        result = state.get('result')
        self.phase = 'ended'
        if self.game_id == 'mahjong':
            deltas = result['deltas']
            scores = state['scores'] if state['phase'] == 'matchOver' else deltas
            winners = [i for i, n in enumerate(scores) if n == max(scores)]
            label = '整场领先' if state['phase'] == 'matchOver' else '本盘领先'
            message = '本盘平分' if len(winners) == 4 else '、'.join(self._names[i] for i in winners) + ' ' + label
        elif self.game_id == 'doudizhu':
            deltas = result['deltas']
            winners = [i for i, n in enumerate(deltas) if n > 0]
            message = ('地主' if result['landlordWin'] else '农民') + '获胜'
        elif self.game_id == 'magic':
            deltas = result['points']
            winners = state['winners'] or [i for i,n in enumerate(deltas) if n == max(deltas)]
            message = '、'.join(self._names[i] for i in winners) + (' 登顶' if state['winners'] else ' 本轮领先')
        elif self.game_id in ('chess','gems','island'):
            if self.game_id == 'gems':
                winners = state['winners']
            else:
                w = result['winner'] if result else state['winner']
                winners = [w] if w is not None else []
            message = '、'.join(self._names[i] for i in winners)+' 获胜' if winners else '和棋'
            deltas = [10 if i in winners else 0 for i in range(len(self._seats))]
        else:
            winners = [i for i in range(4) if i % 2 == result['winTeam']]
            deltas = [(result['up'] or 1) if i in winners else 0 for i in range(4)]
            label = '打过 A，赢得整场' if result['matchWon'] else f"升 {result['up']} 级"
            message = ' & '.join(self._names[i] for i in winners) + ' ' + label
        # Preserve the table ledger and team levels. Apply the assistance
        # threshold only to personal wins and positive room points.
        assisted = {i for i, (manual, aided) in self._decisions.items() if aided > manual}
        credited = [i for i in winners if i not in assisted] if len(winners) < len(self._seats) else []
        for i, p in enumerate(self.room.players):
            p.score += min(0, deltas[i]) if i in assisted else deltas[i]
        if assisted.intersection(winners) and len(winners) < len(self._seats):
            if not credited:
                message = '辅助席获胜，不记个人胜利'
            elif self.game_id not in ('doudizhu', 'guandan'):
                message = '、'.join(self._names[i] for i in credited) + ' 获胜'
        self.winner = {'ids': [self._seats[i] for i in credited],
                       'name': message}
        if assisted:
            self.winner['assisted'] = [self._seats[i] for i in sorted(assisted)]
        if self.game_id == 'doudizhu':
            self.winner['role'] = 'landlord' if result['landlordWin'] else 'farmer'
        self.room.add_log(message)

    def view(self, pid):
        data = super().view(pid)
        if self.phase == 'lobby':
            return data
        i = self._seats.index(pid) if pid in self._seats else -1
        if self.game_id=='doudizhu' and self._state and self._state.get('landlord') is not None:
            data['landlord']=self._seats[self._state['landlord']]
        if self.game_id in ('doudizhu','guandan'):
            data['plays'] = self._plays[:]
        projection = self._views.get(str(i))
        if self.game_id == 'island' and projection and projection.get('trade'):
            # Eligibility and rejected seats would reveal who can afford the
            # offer. Each seat already receives its own decision flag.
            terms = {k: projection['trade'][k] for k in ('from','give','want')}
            remaining = max(0, int(((self._expires or 0) - time.monotonic()) * 1000))
            projection = dict(projection, trade=terms, tradeMs=remaining)
        return dict(data, desk=projection, key=self._keys[i] if i>=0 else None,
                    serial=self._serial, deal=self._deal, auto=i in self._auto,
                    names=self._names, seats=self._seats, feed=self._feed,
                    continuing=self.phase == 'ended' and bool(self._continue()))


class MahjongGame(_Desk):
    game_id = 'mahjong'
    name = '四川麻将'
    defaults = {'exchange': True, 'rounds': 4, 'jingoudiao': False, 'baseScore': 1, 'chips': 0}
    choices = {'exchange': (True, False), 'rounds': (1, 4, 8), 'jingoudiao': (False, True)}


class GuandanGame(_Desk):
    game_id = 'guandan'
    name = '掼蛋'
    defaults = {'startLevel': 2, 'tribute': True}
    choices = {'startLevel': (2, 8, 12), 'tribute': (True, False)}


class LandlordGame(_Desk):
    game_id = 'doudizhu'
    name = '斗地主'
    min_players = max_players = 3
    defaults = {'baseScore': 1, 'rounds': 3}
    choices = {'baseScore': (1, 5, 10), 'rounds': (1, 3, 6, 10)}


class ChessGame(_Desk):
    game_id = 'chess'
    name = '国际象棋'
    min_players = max_players = 2
    defaults = {'level': 2, 'side': 'random'}
    choices = {'level': (1, 2, 3), 'side': ('random', 'w', 'b')}


class MagicGame(_Desk):
    game_id = 'magic'
    name = '魔法出包'
    min_players = 2
    max_players = 5


class IslandGame(_Desk):
    game_id = 'island'
    name = '卡旦岛'
    min_players = 2
    defaults = {'target': 10, 'friendly': False}
    choices = {'target': (8, 10, 12), 'friendly': (False, True)}

    def __init__(self, room, options=None):
        super().__init__(room, options)
        self._reset_rolls()

    def _reset_rolls(self):
        self._rolls = [0] * 11
        self._roll_seq = 0

    def start(self):
        super().start()
        self._reset_rolls()

    def _update(self, result, acted):
        super()._update(result, acted)
        # Each view repeats a moving window of 24 events. Count each public
        # roll once, no matter how many trades, reconnects or bots follow it.
        for event in self._state.get('events', ()):
            if event.get('type') != 'roll' or event['seq'] <= self._roll_seq:
                continue
            self._roll_seq = event['seq']
            self._rolls[sum(event['dice']) - 2] += 1

    def view(self, pid):
        public = super().view(pid)
        if public.get('desk') is not None:
            public['desk'] = dict(public['desk'], rolls=self._rolls.copy())
        return public


class GemsGame(_Desk):
    game_id = 'gems'
    name = '宝石商会'
    min_players = 2
    defaults = {'target': 15}
    choices = {'target': (15, 18, 21)}
