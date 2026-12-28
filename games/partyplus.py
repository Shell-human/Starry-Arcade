"""Native adapters for Encrypto and Doot. MIT notices: static/packs/partyplus/LICENSE.txt."""
from __future__ import annotations

import asyncio
import json
import logging
import os
from pathlib import Path
import random
import secrets
import shutil
import sys
import time
import unicodedata

from .base import BaseGame, GameError
from .quiz_deck import CHARS, GAMES, PUZZLES, WORDS_EXTRA
from . import english_quiz
from .english_words import CODES, mentions

log = logging.getLogger("partyplus")
VENDORS = Path(__file__).resolve().parent.parent / "vendors"
WORDS = """
风铃 座钟 蒲公英 红豆 盔甲 降落伞 明信片 放映机 蜂蜜 雨林 望远镜 皇冠 甲板 绿洲 松鼠 画架 电梯
枫叶 西瓜 暴雨 吉他 蜡烛 石榴 萝卜 彩虹 狐狸 雪人 钟楼 风衣 吊床 南极 山谷 地图 柠檬 风筝 熊猫
舞台 春联 鱼缸 耳机 向日葵 烟囱 蛋糕 海盐 火锅 雪山 月亮 蜘蛛 茶馆 高铁 花瓶 瀑布 矿泉水 滑板
风车 报纸 盐湖 书签 雪糕 水母 蜗牛 电台 沙丘 纽扣 热气球 乌鸦 折纸 琴谱 长城 砂糖 樱花 可乐
拉面 蝴蝶 船长 闹钟 毛衣 豆腐 键盘 麦田 黄桃 飓风 羽毛 密室 手套 仙人掌 海盗 油画 极光 喷泉
彩笔 钢琴 公园 纸箱 盘子 鲸鱼 青苔 魔术师 麦克风 秋千 宝藏 气球 风暴 手电筒 夜市 柚子 木马
城堡 地铁 飘带 野餐 雪花 蜻蜓 果冻 棋盘 孔雀 温泉 小丑 电影院 火星 贝壳 照片 木桥 沙漏 稻草人
天使 昆虫 闪电 口罩 玻璃 火焰 磁铁 飞机 摩天轮 牧场 滑梯 电话亭 贝塔 窗帘 口袋 红茶 竹林 骆驼
剪刀 羽绒服 球拍 灯谜 雨鞋 日历 荷叶 抹茶 陶瓷 万花筒 大象 落日 铃铛 月饼 骑士 猫头鹰 拐杖 路灯
""".split()
WORDS = list(dict.fromkeys(WORDS + WORDS_EXTRA))

# Hand-written Chinese questions. Each line has exactly one answer and two
# spare plausible options for rounds in which people abstain or run out of time.
FACTS = [line.split('|') for line in """
水壶刚烧开时看到的白雾，主要是很多微小的 ____。|液态水滴|冰晶|气泡
七巧板的七块图形中，有 ____ 块是三角形。|五|四|六
中国象棋中，棋子「砲」与 ____ 的走法相同。|炮|车|兵
在十二生肖的排序中，排在马后面的动物是 ____。|羊|猴|蛇
地球上的四大洋，面积最小的是 ____。|北冰洋|印度洋|大西洋
在标准的 8×8 国际象棋棋盘上，一条最长对角线经过 ____ 个格子。|八|七|九
网球比赛里，比分为零常用的英文单词是 ____。|Love|None|Blank
普通吉他有六根弦，标准小提琴有 ____ 根弦。|四|五|七
一个长方体一共有 ____ 条棱。|十二|十|十六
游泳比赛中，个人混合泳的第一种泳姿是 ____。|蝶泳|仰泳|蛙泳
正方形纸沿两条对角线都剪开，得到的四个三角形都是 ____ 三角形。|等腰直角|等边|钝角
正常成人的一只手，拇指的指骨通常有 ____ 块。|两|三|四
一副中国象棋开局时，位于棋盘正中那条竖线上的棋子共有 ____ 枚。|四|两|六
在二十四节气中，紧接清明的是 ____。|谷雨|春分|立夏
中国古代用来表示下午三点到五点的时辰是 ____。|申时|酉时|未时
古代中国所说的「弱冠」指男子大约 ____ 岁。|二十|十八|十六
不含大小王的一副扑克牌，一共有 ____ 张人头像牌（J、Q、K）。|十二|十六|九
每年北半球白昼最长的那一天，对应的节气是 ____。|夏至|立夏|大暑
在太阳系里，自转轴倾斜得像躺着公转的行星是 ____。|天王星|海王星|土星
环绕太阳公转一周所需时间最短的行星是 ____。|水星|金星|火星
夜空中的北极星目前属于 ____。|小熊座|大熊座|仙后座
八大行星中，唯一没有天然卫星的两颗行星是水星和 ____。|金星|火星|海王星
在中国，写毛笔字所说的文房四宝中，负责盛墨和磨墨的是 ____。|砚|镇纸|笔洗
在常见的古琴与古筝之中，只有七根弦的是 ____。|古琴|古筝|两者都是
普通钢琴的 88 个琴键中，黑键一共有 ____ 个。|三十六|三十二|四十四
把一个正方体的六面都涂蓝，再切成 27 个一样大的小正方体，完全没有蓝色面的有 ____ 个。|一|三|六
我国第一座跨越长江、连接京汉和粤汉铁路的大桥建在 ____。|武汉|南京|九江
在老式电话拨号盘上，转动角度最大的数字通常是 ____。|0|9|1
国际象棋开局时，可以不受前排兵阻拦先走一步的后排棋子是 ____。|马|象|车
在足球比赛中，一支球队常规开场时连守门员共有 ____ 人上场。|十一|十|十二
在一场标准羽毛球比赛中，单局打到 29 平后，先得到 ____ 分的一方获胜。|三十|三十一|三十五
把钟表的分针从 12 顺时针转到 5，转过的角度是 ____ 度。|一百五十|一百二十|一百八十
第一届现代夏季奥运会举办地是 ____。|雅典|巴黎|罗马
每个质数都有两个正因数，最小的质数是 ____。|2|1|3
传统戏曲中，脸上常抹白粉、突出滑稽性格的行当叫 ____。|丑|生|旦
古人常用「不惑」代指 ____ 岁。|四十|三十|五十
""".strip().splitlines()]
TOPICS = {'classic': FACTS, 'word': CHARS, 'puzzle': PUZZLES, 'table': GAMES}
FACTS = [card for topic in TOPICS.values() for card in topic]
TOPIC_OF = {row[0]: key for key, topic in TOPICS.items() for row in topic}


def clean(value, limit=24):
    if not isinstance(value, str):
        return ""
    return ''.join(c for c in value.strip() if c.isprintable())[:limit].strip()


def norm(text):
    return ''.join(c for c in unicodedata.normalize('NFKC', text).casefold() if c.isalnum())


# Treat the common Chinese and Arabic spellings of numeric answers alike.
def answer_key(text):
    key = norm(text)
    if key and all(ch in '两零〇一二三四五六七八九十百千' for ch in key):
        key = key.replace('两', '二').replace('〇', '零')
        if key.startswith('一十'):
            key = key[1:]
    if key.isascii() and key.isdigit() and len(key) <= 4:
        digits = '零一二三四五六七八九'
        n = int(key)
        if n >= 1000:
            rest = n % 1000
            prefix = '零一' if 10 <= rest < 20 else '零' if rest < 100 else ''
            return digits[n//1000]+'千'+(prefix+answer_key(str(rest)) if rest else '')
        if n < 10:
            return digits[n]
        hundreds, tens, ones = n//100, n//10%10, n%10
        return ((digits[hundreds]+'百' if hundreds else '') +
                (('' if tens==1 and not hundreds else digits[tens])+'十'
                 if tens else ('零' if hundreds and ones else '')) +
                (digits[ones] if ones else ''))
    return key


def visible_number(text):
    """Use the same notation for all bare numbers, including the official option."""
    key = answer_key(text)
    return key if key and all(ch in '零一二三四五六七八九十百千' for ch in key) else text


def require(ok, message="当前无法执行这个操作"):
    if not ok:
        raise GameError(message)


class TimedTable(BaseGame):
    alarm = None
    expires = 0
    serial = None
    turn = 0
    no_contest = False

    def cleanup(self):
        if self.alarm:
            self.alarm.cancel()
            self.alarm = None
        super().cleanup()

    def switch(self, phase, seconds=0, callback=None):
        self.cleanup()
        self.phase = phase
        self.serial = secrets.token_hex(5)
        self.expires = int((time.time()+seconds)*1000) if seconds else 0
        if seconds:
            def advance():
                if self.room.closed or self.room.game is not self:
                    return
                callback()
                self.room.schedule_broadcast()
            self.alarm = asyncio.get_running_loop().call_later(seconds, advance)

    def view(self, pid):
        return dict(super().view(pid), turn=self.turn, expires=self.expires,
                    serial=self.serial, no_contest=self.no_contest)

    def check(self, data):
        require(data.get('serial') == self.serial, "当前阶段已结束，请看最新进度")


class EncryptoGame(TimedTable):
    """Encrypto round_api.go / session_api.go rules, adapted to the hub."""
    game_id = 'encrypto'
    name = '暗号截听'
    min_players, max_players = 4, 8

    def __init__(self, room, options=None):
        super().__init__(room)
        self.options = {'fast': False, 'fresh': False}
        self.english = getattr(room, "content_lang", "zh") == "en"
        self._options(options or {})
        self.teams = [[], []]
        self.stats = [[0, 0], [0, 0]]
        self.archive = []

    def _options(self, opts):
        for key in self.options:
            if type(opts.get(key)) is bool:
                self.options[key] = opts[key]

    def set_options(self, pid, opts):
        require(pid == self.room.host_id)
        self._options(opts)

    def _seating(self):
        # Results and receipts still use self.teams. Late changes belong
        # to the next match, including when that match fails validation.
        return self.next_teams if self.phase == 'ended' else self.teams

    def on_player_join(self, pid):
        teams = self._seating()
        if not any(pid in t for t in teams):
            min(teams, key=len).append(pid)

    def on_player_leave(self, pid):
        for group in self._seating():
            if pid in group:
                group.remove(pid)

    def start(self):
        teams = self._seating()
        require(min(map(len, teams)) >= 2, "两队都至少需要两名队员，可以使用随机分队")
        self.teams = teams
        previous = {word for group in getattr(self, 'words', []) for word in group}
        pool = CODES if self.english else WORDS
        words = random.sample([w for w in pool if w not in previous], 8)
        self.no_contest = False
        self.played = set()
        self.words, self.stats = [words[:4], words[4:]], [[0, 0], [0, 0]]
        self.turn, self.winner, self.archive = 0, None, []
        for p in self.room.players:
            p.score = 0
        self._begin()

    def _begin(self):
        self.active = self.turn % 2
        members = self.teams[self.active]
        self.writer = members[(self.turn//2) % len(members)]
        self.turn += 1
        self.answer = random.sample(range(1, 5), 3)
        self.clues, self.guesses, self.drafts, self.partial = [], {}, {}, []
        self.switch('encode', 45 if self.options['fast'] else 90, self._transmit)

    def _transmit(self):
        self.clues = [x or '—' for x in self.partial] if self.partial else ['—'] * 3
        self.switch('listen', 35 if self.options['fast'] else 60, self._reveal)

    def _valid(self, team):
        return team == self.active or self.turn > 2

    def _reveal(self):
        a, b = self.active, 1-self.active
        for team in (a, b):
            if self._valid(team) and team not in self.guesses:
                self.guesses[team] = next((d for p,d in reversed(self.drafts.items())
                                           if p in self.teams[team] and len(d)==3 and all(d)), [])
        own, other = self.guesses[a], self.guesses.get(b)
        # Don't award the second team a walkover when timers alone cleared
        # the table. Count transmitted clues and complete team guesses only.
        if self.partial and all(self.partial):
            self.played.add(a)
        self.played.update(t for t, guess in self.guesses.items() if guess)
        if own != self.answer:
            self.stats[a][1] += 1
        if other == self.answer:
            self.stats[b][0] += 1
        self.archive.append(dict(turn=self.turn, side=a, answer=self.answer, clues=self.clues,
                                 own=own, other=other))
        win = [self.stats[t][0] >= 2 or self.stats[1-t][1] >= 2 for t in (0, 1)]
        if any(win) or self.turn >= 16:
            scores = [good-bad for good,bad in self.stats]
            if win[0] == win[1]:
                win = [scores[t] > scores[1-t] for t in (0, 1)]
            self.winning_team = win.index(True) if any(win) else None
            self.winner = ('晨曦队获胜' if win[0] else '潮汐队获胜') if any(win) else '两队平局'
            self.no_contest = not self.played or (
                self.winning_team is not None and self.winning_team not in self.played)
            if self.no_contest:
                self.winning_team = None
                self.winner = '未完成有效对战，本局不计胜负'
            for t in (0, 1):
                for p in self.teams[t]:
                    self.room.get_player(p).score = 0 if self.no_contest else scores[t]
            self.freeze_seats()
            self.next_teams = [team.copy() for team in self.teams]
            self.switch('ended')
        else:
            self.switch('receipt', 14, self._begin)

    def handle_action(self, pid, action, data):
        team = int(pid in self.teams[1])
        if self.phase == 'lobby':
            if action == 'shuffle':
                require(pid == self.room.host_id)
                ids = [p.id for p in self.room.players]
                random.shuffle(ids)
                self.teams = [ids[::2], ids[1::2]]
            elif action == 'swap':
                require(len(self.teams[1-team]) < 4, '对面已经有四名成员')
                self.teams[team].remove(pid)
                self.teams[1-team].append(pid)
            return
        self.check(data)
        if self.phase == 'encode' and action in ('signal','clue_draft'):
            require(pid == self.writer)
            raw = data.get('clues')
            require(isinstance(raw, list) and len(raw)==3)
            clues = [clean(x,16) for x in raw]
            keys = [norm(x) for x in clues]
            used = ({norm(c) for item in self.archive if item['side'] == team
                     for c in item['clues']} if self.options['fresh'] else set())
            # Drafts update valid slots independently. Never transmit a forbidden
            # word, a duplicate, or a previous stale value on timeout.
            self.partial, seen, notices = [], set(), []
            for word, key in zip(clues, keys):
                issue = ''
                if not key:
                    issue = '请写下三条不同的线索' if word or action == 'signal' else ''
                elif any(mentions(word, w) if self.english
                         else norm(w) in key for w in self.words[team]):
                    issue = '不要在线索里直接写出密词'
                elif key in seen:
                    issue = '请写下三条不同的线索'
                elif key in used:
                    issue = '新线索模式下，本队用过的线索不能再用'
                self.partial.append(word if key and not issue else '')
                notices.append(issue)
                if key and not issue:
                    seen.add(key)
            self.issues = notices
            if action == 'signal':
                require(all(self.partial), next(filter(None, notices), '还缺少线索'))
                self._transmit()
        elif self.phase == 'listen' and action in ('draft','guess'):
            require(pid != self.writer and self._valid(team) and team not in self.guesses)
            digits = data.get('digits')
            # Zero denotes an empty A/B/C slot in a private team draft. Keep
            # other slots stable when someone identifies the last clue first.
            require(isinstance(digits,list) and len(digits)<=3 and
                    all(type(x)==int and 0<=x<=4 for x in digits))
            filled = [x for x in digits if x]
            require(len(filled)==len(set(filled)), '每个号码只能用一次')
            if action == 'guess':
                require(len(filled)==3, '请按线索顺序选出三个不重复的号码')
            self.drafts.pop(pid,None)
            self.drafts[pid] = digits
            if action == 'guess':
                self.guesses[team] = digits
                if len(self.guesses)==(1 if self.turn<=2 else 2):
                    self._reveal()
        elif self.phase == 'receipt' and action == 'next':
            require(pid == self.room.host_id)
            self._begin()
        else:
            raise GameError('这一阶段已经结束')

    def view(self, pid):
        v = super().view(pid)
        t = int(pid in self.teams[1])
        v.update(teams=self.teams, team=t, archive=self.archive, stats=self.stats)
        if self.phase=='lobby':
            return v
        v.update(active=self.active, writer=self.writer, words=self.words[t], clues=self.clues,
                 submitted=list(self.guesses), can_guess=self.phase=='listen' and
                 self._valid(t) and pid != self.writer and t not in self.guesses)
        if self.phase=='encode' and pid==self.writer:
            v.update(answer=self.answer, partial=self.partial,
                     issues=self.issues if self.partial else [])
        if self.phase=='listen' and pid!=self.writer:
            v.update(drafts={p:d for p,d in self.drafts.items() if p in self.teams[t]})
        if self.phase=='ended':
            v['all_words']=self.words
            v['winning_team']=self.winning_team
            v['players']=[dict(id=p.id, name=p.name) for p in self.table_players()]
        return v


class FibFinderGame(TimedTable):
    """Bluff, vote and reveal. Compare answers in the room's deck language."""
    game_id = 'fibfinder'
    name = '真假答案'
    min_players, max_players = 3, 12

    def __init__(self, room, options=None):
        super().__init__(room)
        self.options = {'rounds':4, 'deck': 'mixed', 'finale': False}
        self.english = getattr(room, "content_lang", "zh") == "en"
        self.topics = english_quiz.TOPICS if self.english else TOPICS
        self.topic_of = {row[0]: key for key, rows in self.topics.items() for row in rows}
        self._options(options or {})

    def _options(self, opts):
        size=opts.get('rounds')
        if type(size)==int and size in (2,4,6,8):
            self.options['rounds']=size
        if opts.get('deck') in ('mixed', *TOPICS):
            self.options['deck'] = opts['deck']
        if type(opts.get('finale')) is bool:
            self.options['finale'] = opts['finale']

    def set_options(self, pid, opts):
        require(pid==self.room.host_id)
        self._options(opts)

    def start(self):
        deck = self.options['deck']
        size = self.options['rounds']
        self.no_contest = False
        self.has_vote = False
        pool = self.topics[deck] if deck != 'mixed' else [card for rows in self.topics.values() for card in rows]
        recent = getattr(self, '_recent', [])
        available = [row for row in pool if row[0] not in recent]
        if deck == 'mixed':
            # Two to eight questions. Deal one of each theme per block of four.
            buckets = {k: [row for row in v if row in available] for k,v in self.topics.items()}
            self.deck = []
            for _ in range((size+3)//4):
                for k in random.sample(list(self.topics), len(self.topics)):
                    if len(self.deck) == size:
                        break
                    row = random.choice(buckets[k])
                    buckets[k].remove(row)
                    self.deck.append(row)
        else:
            self.deck = random.sample(available,size)
        self._recent = (recent+[row[0] for row in self.deck])[-28:]
        self.turn, self.winner, self.archive = 0, None, []
        for p in self.room.players:
            p.score=0
        self._begin()

    def _display(self, value):
        return english_quiz.display(value, norm) if self.english else visible_number(value)

    def _key(self, value):
        return norm(self._display(value)) if self.english else answer_key(value)

    def _begin(self):
        self.question,self.truth,*self.spares=self.deck[self.turn]
        self.truth = self._display(self.truth)
        self.spares = [self._display(x) for x in self.spares]
        self.turn+=1
        self.multiplier = 2 if self.options['finale'] and self.turn==len(self.deck) else 1
        self.lies,self.votes,self.choices={},{},[]
        self.switch('quip',60,self._mix)

    def _mix(self):
        self.choices = [(p,x) for p,x in self.lies.items() if x]
        seen = {self._key(x) for _,x in self.choices}
        for x in self.spares:
            if len(self.choices) < 2 and self._key(x) not in seen:
                self.choices.append((None,x))
                seen.add(self._key(x))
        self.choices.append((None,self.truth))
        random.shuffle(self.choices)
        self.switch('fibvote',30,self._reveal)

    def _reveal(self):
        delta={p.id:0 for p in self.room.players}
        self.has_vote |= bool(self.votes)
        rows=[]
        for i,(author, text) in enumerate(self.choices):
            voters=[pid for pid,choice in self.votes.items() if choice==i and author!=pid]
            if text==self.truth:
                for pid in voters:
                    delta[pid]+=1000*self.multiplier
            elif author:
                delta[author]+=500*len(voters)*self.multiplier
            rows.append(dict(text=text,author=author,voters=voters,truth=text==self.truth))
        for p in self.room.players:
            p.score+=delta[p.id]
        self.archive.append(dict(question=self.question,truth=self.truth,rows=rows,delta=delta,
                                 multiplier=self.multiplier,deck=self.topic_of[self.question]))
        if self.turn==len(self.deck):
            self.freeze_seats()
            best=max(p.score for p in self.room.players)
            champs=[p.name for p in self.room.players if p.score==best]
            self.winner=f"{'、'.join(champs)} {'并列' if len(champs)>1 else ''}获胜 · {best} 分"
            if not self.has_vote:
                self.no_contest = True
                self.winner = "无人投票，本局不计胜负"
            elif not best:
                self.winner = "无人得分，全员并列"
            self.switch('ended')
        else:
            self.switch('receipt',16,self._begin)

    def handle_action(self,pid,action,data):
        self.check(data)
        if self.phase=='quip' and action=='lie':
            require(pid not in self.lies)
            value=clean(data.get('text'),40)
            if data.get('skip') is True:
                value=''
            else:
                require(norm(value),'请写下一个像真的答案')
                require(not any(self._key(x)==self._key(value) for x in [self.truth,*self.lies.values()]),
                        '这个答案已在选项中，换个说法试试')
            self.lies[pid]=self._display(value)
            if len(self.lies)==len(self.room.players):
                self._mix()
        elif self.phase=='fibvote' and action=='vote':
            choice=data.get('choice')
            require(pid not in self.votes and type(choice)==int and 0<=choice<len(self.choices))
            require(self.choices[choice][0]!=pid,"不能投给自己写的答案")
            self.votes[pid]=choice
            if len(self.votes)==len(self.room.players):
                self._reveal()
        elif self.phase=='receipt' and action=='next':
            require(pid==self.room.host_id)
            self._begin()
        else:
            raise GameError('这一阶段已结束')

    def view(self,pid):
        v=super().view(pid)
        if self.phase=='lobby':
            return v
        v.update(question=self.question, mine=self.lies.get(pid), history=self.archive,
                 deck=self.topic_of[self.question],multiplier=self.multiplier,
                 done=list(self.lies if self.phase=='quip' else self.votes))
        if self.phase=='fibvote':
            v.update(choices=[dict(text=t, own=p==pid) for p,t in self.choices],
                     vote=self.votes.get(pid))
        if self.phase=='ended':
            v['players']=[dict(id=p.id, name=p.name, score=p.score) for p in self.table_players()]
        return v


class PitPartyGame(BaseGame):
    game_id = 'pitparty'
    name = '分屏卡丁车'
    min_players, max_players, supports_ai = 1, 4, True
    tracks = ('kiln','sprue','neon','ember','prism','islet','glen')
    cars = ('standard','cruiser','scooter','drifter','hauler','dart')
    drivers = ('socket','fern','moth','kelzo','rex','plug','jaira','peacho','bean')
    _running = set()
    max_races = 6

    def __init__(self, room, options=None):
        super().__init__(room)
        self.options = dict(map='kiln',laps=1,trial=False,pace='club')
        self._options(options or {})
        self.seats = {}
        self.seed = None
        self.frame = None
        self.results = []

    def _options(self, data):
        if data.get('map') in self.tracks:
            self.options['map']=data['map']
        if type(data.get('laps')) == int and data['laps'] in (1,2,3):
            self.options['laps']=data['laps']
        if type(data.get('trial')) is bool:
            self.options['trial'] = data['trial']
        if data.get('pace') in ('club','pro'):
            self.options['pace'] = data['pace']
        if self.options['trial']:
            self.options['laps'] = 1

    def set_options(self,pid,opts):
        require(pid==self.room.host_id)
        require(opts.get('trial') is not True or len(self.room.players)==1,'个人计时仅限单人')
        self._options(opts)

    def on_player_join(self,pid):
        if self.seats:
            self.options['trial']=False
        driver=next(x for x in self.drivers if not any(s["charId"]==x for s in self.seats.values()))
        self.seats[pid]=dict(charId=driver, cartId=self.cars[len(self.seats)%len(self.cars)])

    def on_player_leave(self,pid):
        self.seats.pop(pid,None)

    def handle_action(self,pid,action,data):
        require(self.phase=='lobby' and action=='garage')
        if data.get('cartId') in self.cars:
            self.seats[pid]['cartId']=data['cartId']
        if data.get('charId') in self.drivers:
            require(not any(s['charId']==data['charId'] and p!=pid for p,s in self.seats.items()),
                    '这位车手已被选中')
            self.seats[pid]['charId']=data['charId']

    def start(self):
        node=VENDORS/'node'/'bin'/'node'
        require(not self.options['trial'] or len(self.seats)==1, '个人计时仅限单人')
        binary=str(node) if sys.platform=='linux' and os.access(node,os.X_OK) else shutil.which('node')
        require(binary and (VENDORS/'partyplus'/'race.cjs').is_file(),'赛车引擎暂未就绪')
        self.cleanup()
        self._running.intersection_update(t for t in self._running if not t.done())
        require(len(self._running)<self.max_races,'赛道已满，请稍等一场结束后重试')
        self.seed=secrets.token_hex(6)
        # A second driver switches the next race to multiplayer. Preserve
        # the completed trial's mode, track and lap count for its report.
        self.race_options = self.options.copy()
        self.winner,self.results,self.frame=None,[],None
        self.inputs={}
        self._pending={}
        self.phase='race'
        self.roster=[dict(id=p.id,human=not p.is_ai,name=p.name,**self.seats[p.id]) for p in self.room.players]
        task=self.spawn(self._race(binary))
        self._running.add(task)
        task.add_done_callback(self._running.discard)

    def on_disconnect(self, pid):
        if self.is_playing():
            self.inputs.pop(pid, None)
            self._pending.pop(pid, None)

    def handle_raw(self,pid,msg):
        if self.phase!='race' or not isinstance(msg,dict) or msg.get('seed')!=self.seed or msg.get('type')!='drive':
            return False
        if not any(p['id']==pid and p['human'] for p in self.roster):
            return False
        steer=msg.get('s')
        if type(steer) not in (int,float) or not -1<=steer<=1:
            return True
        now=time.monotonic()
        previous=self.inputs.get(pid,{})
        release=msg.get('release') is True
        if release or now-previous.get('ts',0)>=.75:
            previous={}
            self._pending.pop(pid,None)
        current=dict(s=0 if release else steer, g=int(not release and bool(msg.get('g'))),
                     b=int(not release and bool(msg.get('b'))),d=int(not release and bool(msg.get('d'))),
                     item=not release and bool(msg.get('item') or previous.get('item')),
                     reset=not release and bool(msg.get('reset') or previous.get('reset')),
                     release=release,ts=now)
        # Both edges of a quick tap may land between 20 Hz samples. Retain
        # at most one unsampled press per control, never a queue of old turns.
        pulses=self._pending.setdefault(pid,{})
        for key in ('s','g','b','d'):
            value=current[key]
            if value and (key in pulses or value*previous.get(key,0)<=0):
                pulses[key]=value
        self.inputs[pid]=current
        return True

    def _sample_inputs(self,present,now):
        active={}
        for pid,packet in self.inputs.items():
            if pid in present and now-packet['ts']<.75:
                drive=packet.copy()
                for key,value in self._pending.get(pid,{}).items():
                    if not drive[key]:
                        drive[key]=value
                active[pid]=drive
            packet['item']=packet['reset']=False
        self._pending.clear()
        return active

    async def _race(self,binary):
        # One bounded, network-free process per active race. One request in
        # flight, no unbounded messaging, no child processes left after cleanup.
        child=None
        seed=self.seed
        try:
            child=await asyncio.create_subprocess_exec(
                binary,'--max-old-space-size=48','--v8-pool-size=1',str(VENDORS/'partyplus'/'race.cjs'),
                stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.DEVNULL, env={'LANG':'C','UV_THREADPOOL_SIZE':'1'})
            ready=False
            humans=[p.id for p in self.room.human_players()]
            start=due=online=time.monotonic()
            seq=0
            while self.room.game is self and not self.room.closed and seed==self.seed and self.phase=='race':
                now=time.monotonic()
                present={p.id for p in self.room.human_players() if p.connected}
                if present:
                    online=now
                if now-online>25:
                    self.phase='ended'
                    self.winner='所有车手已离线，请重新发车'
                    self.room.schedule_broadcast()
                    return
                if seq==0:
                    msg=dict(seed=self.seed,seq=seq,roster=self.roster,**self.options)
                else:
                    if not ready:
                        ready=all(p in self.inputs for p in humans) or now-start>18
                    inputs=self._sample_inputs(present,now)
                    msg=dict(seed=self.seed,seq=seq,inputs=inputs,run=ready)
                child.stdin.write(json.dumps(msg,separators=(',',':')).encode()+b'\n')
                # Keep the I/O in this task. A separate wait_for task could
                # finish just as the host quits, swallowing the cancellation.
                async with asyncio.timeout(3):
                    await child.stdin.drain()
                    raw=await child.stdout.readline()
                frame=json.loads(raw)
                if self.room.game is not self or frame.get('seed')!=self.seed:
                    return
                self.frame=frame
                if frame['phase']=='finish':
                    self.results=frame['results']
                    winner=self.room.get_player(self.results[0]['id'])
                    if self.options['trial']:
                        elapsed=self.results[0]['time']
                        self.winner=f'计时完成 · {elapsed/1000:.3f} 秒' if elapsed else '计时结束 · 未冲线'
                    elif self.results[0]['time']:
                        winner.score+=1
                        self.winner=f'{winner.name} 获胜 · {self.results[0]["time"]/1000:.2f} 秒'
                    else:
                        self.winner='全员超时 · 无人冲线，本场不计分'
                    self.phase='ended'
                    self.room.schedule_broadcast()
                    return
                self.room.push_frame(frame)
                seq+=1
                due=max(due+.05,time.monotonic()-.12)
                await asyncio.sleep(max(0,due-time.monotonic()))
        except asyncio.CancelledError:
            raise
        except Exception:
            log.exception('race interrupted for room %s',self.room.code)
            self.phase='ended'
            self.winner='比赛已暂停，请重新发车'
            self.room.schedule_broadcast()
        finally:
            if child and child.returncode is None:
                try:
                    child.kill()
                except ProcessLookupError:
                    pass
                await child.wait()

    def view(self,pid):
        return dict(super().view(pid),seats=self.seats,seed=self.seed,
                    options=self.race_options if self.phase=='ended' else self.options,
                    roster=getattr(self,'roster',[]),frame=self.frame,results=self.results)
