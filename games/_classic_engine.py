"""Shared rules. The room lifecycle is managed by core/hub.py."""
import random
import secrets
import time
from games.friends_deck import ICE, SPOKEN, CHARADES, DUETS, EXTRA_VOICE, EXTRA_MOTION
from games import english_friends as en
from games.english_words import canonical, mentions

GAMES = {
    "werewolf":   {"name": "狼人杀", "icon": "🐺", "desc": "6–15人 · 系统当法官，夜晚行动+白天投票", "min": 6, "max": 15},
    "undercover": {"name": "谁是卧底", "icon": "🕵️", "desc": "4–15人 · 发词描述，投票揪卧底", "min": 4, "max": 15},
    "heart":      {"name": "害你在心口难开", "icon": "💘", "desc": "3–15人 · 头顶题卡，诱导别人中招", "min": 3, "max": 15},
    "truth":      {"name": "真心话大冒险", "icon": "🎲", "desc": "2–20人 · 转盘选人，抽真心话/大冒险", "min": 2, "max": 20},
    "score":      {"name": "通用记分板", "icon": "🏆", "desc": "2–20人 · 麻将/扑克/UNO 等任意记分", "min": 2, "max": 20},
    "poker":      {"name": "德州扑克", "icon": "🃏", "desc": "2–9人 · 无限注，虚拟筹码", "min": 2, "max": 9},
    "avalon":     {"name": "阿瓦隆", "icon": "🏰", "desc": "5–10人 · 经典推理，组队做任务", "min": 5, "max": 10},
}

AV_EVIL_COUNT = {5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 4}
AV_TEAM_SIZES = {5: [2,3,2,3,3], 6: [2,3,4,3,4], 7: [2,3,3,4,4],
                 8: [3,4,4,5,5], 9: [3,4,4,5,5], 10: [3,4,4,5,5]}
AV_ROLE_INFO = {
    "merlin": ("梅林", "good"), "percival": ("派西维尔", "good"),
    "loyal": ("忠臣", "good"), "assassin": ("刺客", "evil"),
    "morgana": ("莫甘娜", "evil"), "mordred": ("莫德雷德", "evil"),
    "oberon": ("奥伯伦", "evil"), "minion": ("爪牙", "evil"),
}
AV_DEFAULT_SETTINGS = {"percival": True, "morgana": True, "mordred": False,
                       "oberon": False, "lady": False}

WW_ROLES = {
    "wolf": ("狼人", "每晚与同伴共同袭击一名玩家"),
    "seer": ("预言家", "每晚查验一名玩家的阵营"),
    "witch": ("女巫", "有一瓶解药和一瓶毒药，各用一次"),
    "hunter": ("猎人", "死亡时可开枪带走一名玩家"),
    "guard": ("守卫", "每晚守护一名玩家免于狼人袭击（不能连守同一人）"),
    "villager": ("平民", "白天发言投票，放逐所有狼人"),
}
def ww_setup(n):
    wolves = {6:2,7:2,8:2,9:3,10:3,11:3,12:4,13:4,14:4,15:5}[n]
    roles = ["wolf"]*wolves + ["seer", "witch"]
    if n >= 7: roles.append("guard")
    if n >= 8: roles.append("hunter")
    roles += ["villager"]*(n-len(roles))
    return roles

WORD_PAIRS = [
    ("苹果","梨"),("咖啡","奶茶"),("火锅","烧烤"),("饺子","馄饨"),("飞机","高铁"),
    ("篮球","足球"),("钢琴","吉他"),("猫","狗"),("太阳","月亮"),("手机","平板"),
    ("口红","腮红"),("雨伞","雨衣"),("眼镜","墨镜"),("冰箱","空调"),("西瓜","哈密瓜"),
    ("包子","馒头"),("啤酒","白酒"),("医生","护士"),("老师","教授"),("警察","保安"),
    ("地铁","公交"),("电影","电视剧"),("小说","漫画"),("游泳","跑步"),("冬天","夏天"),
    ("玫瑰","百合"),("巧克力","糖果"),("面包","蛋糕"),("牛奶","豆浆"),("盐","糖"),
    ("牙刷","牙膏"),("毛巾","浴巾"),("沙发","椅子"),("桌子","柜子"),("鞋子","袜子"),
    ("帽子","围巾"),("手套","口罩"),("钱包","背包"),("钥匙","门卡"),("灯泡","蜡烛"),
    ("大海","湖泊"),("高山","森林"),("沙漠","草原"),("雪花","雨滴"),("闪电","雷声"),
    ("熊猫","考拉"),("老虎","狮子"),("兔子","仓鼠"),("金鱼","乌龟"),("蝴蝶","蜜蜂"),
    ("婚礼","生日"),("考试","面试"),("加班","出差"),("旅游","露营"),("唱歌","跳舞"),
    ("微信","支付宝"),("外卖","快递"),("网购","逛街"),("直播","短视频"),("游戏","动漫"),
]
HEART_CARDS = [
    "说出自己的名字","笑出声","说“好的”","点头","摇头","站起来","坐下","拍手",
    "摸自己的头","说谢谢","喝水","看手机","说“我不知道”","哼歌","打哈欠",
    "伸懒腰","摸鼻子","眨眼睛","说出一种颜色","数数","说英文单词","叫别人的名字",
    "挠头","抖腿","叹气","说“真的吗”","比个耶","竖大拇指","摸下巴","转头看后面",
    "说出今天星期几","报出一个数字","说“哈哈”","咳嗽","打喷嚏","揉眼睛",
    "摸耳朵","翘二郎腿","双手抱胸","说“没问题”","问问题","回答问题","夸别人",
    "说出一种水果","说出一种动物","唱一句歌词","学动物叫","做鬼脸","鼓掌三下",
]
TRUTHS = [
    "你手机里最近一张照片是什么？","你做过最丢脸的事是什么？","你暗恋过谁？现在还有联系吗？",
    "你撒过最大的谎是什么？","如果中了一千万，你第一件事做什么？","你最怕什么？",
    "你上一次哭是因为什么？","你有什么不为人知的小癖好？","你最想删掉的一段记忆是什么？",
    "在座的人里，你最想和谁交换人生一天？","你做过最疯狂的决定是什么？","你的初吻是什么时候？",
    "你偷偷羡慕过在座的谁？为什么？","你最想对过去的自己说什么？","你有什么一直没敢说出口的话？",
    "你洗澡时唱什么歌？","你最讨厌的食物是什么？为什么？","你曾经装病逃过什么？",
    "你通讯录里最不想接的电话是谁的？","如果明天是世界末日，你今晚做什么？",
]
TRUTHS.extend(ICE)
DARES = list(SPOKEN + CHARADES)

# Short prompts are also playable over a voice or video call.
VOICE_CARDS = [
    "说“其实”", "说“然后呢”", "用反问句回答", "说出自己的名字", "说“对”",
    "说“不是吧”", "叫别人的名字", "提到一种小吃", "说“我觉得”", "说“等一下”",
    "说出今天星期几", "问“为什么”", "重复别人的最后一个词", "说谢谢", "说“好像”",
    "带头倒数", "说出一个城市", "提到天气", "说“哈哈”", "提到一种颜色",
    "说“我不知道”", "报出一个数字", "模仿一种声音", "夸别人", "说英文单词",
    "说“真的假的”", "说“没问题”", "提到一种动物", "问“谁”", "说“可以”",
]
MOTION_CARDS = [
    "点头", "摇头", "双手抱胸", "摸下巴", "摸耳朵", "双手合十",
    "看手机", "摸鼻子", "伸懒腰", "比个耶", "拍手", "竖大拇指",
    "歪头", "摆手", "做鬼脸", "比心", "耸肩", "举起右手",
    "用手托脸", "手指敲桌面", "用手比数字", "举起一件东西", "整理头发",
    "指向别人", "闭眼两秒", "张嘴不说话", "靠近镜头或桌子", "用手遮嘴",
]
VOICE_CARDS.extend(EXTRA_VOICE)
MOTION_CARDS.extend(EXTRA_MOTION)
HEART_PACKS = {
    "all": list(dict.fromkeys(HEART_CARDS + VOICE_CARDS + MOTION_CARDS)),
    "voice": VOICE_CARDS, "motion": MOTION_CARDS,
}
WORD_PACKS = {
    "classic": WORD_PAIRS,
    "places": [
        ("车站", "机场"), ("书店", "图书馆"), ("植物园", "花市"), ("湖边", "海边"),
        ("摩天轮", "过山车"), ("露营地", "度假村"), ("老街", "古镇"), ("雪山", "冰川"),
        ("长城", "城墙"), ("超市", "菜市场"), ("灯塔", "瞭望塔"), ("电影院", "剧场"),
        ("甜品店", "面包房"), ("运动场", "体育馆"), ("房车", "帐篷"), ("桌游店", "棋牌室"),
        ("博物馆", "美术馆"), ("咖啡馆", "茶馆"), ("城堡", "宫殿"), ("地铁站", "公交站"),
        ("天台", "阳台"), ("音乐节", "演唱会"), ("早市", "夜市"), ("教室", "自习室"),
        ("网吧", "游戏厅"), ("码头", "港口"), ("栈道", "吊桥"), ("巷子", "胡同"),
        ("操场", "广场"), ("沙漠", "戈壁"), ("山谷", "峡谷"), ("比萨店", "汉堡店"),
    ],
    "close": [
        ("走神", "发呆"), ("安静", "沉默"), ("好奇", "八卦"), ("借口", "理由"),
        ("迟到", "爽约"), ("运气", "巧合"), ("心动", "喜欢"), ("耐心", "毅力"),
        ("承诺", "约定"), ("创意", "灵感"), ("旅行", "度假"), ("习惯", "爱好"),
        ("淡定", "冷漠"), ("悲观", "谨慎"), ("等候", "期待"), ("自信", "自恋"),
        ("紧张", "兴奋"), ("通知", "提醒"), ("理想", "目标"), ("节约", "小气"),
    ],
    "food": [
        ("馄饨", "水饺"), ("布丁", "果冻"), ("凉皮", "凉面"), ("豆花", "双皮奶"),
        ("吐司", "馒头"), ("饼干", "曲奇"), ("火锅", "麻辣烫"), ("辣椒", "芥末"),
        ("春卷", "锅贴"), ("炒饭", "炒面"), ("酸奶", "牛奶"), ("青柠", "柠檬"),
        ("奶茶", "拿铁"), ("柚子", "橙子"), ("薯片", "薯条"), ("雪糕", "冰棍"),
        ("披萨", "煎饼"), ("冰沙", "刨冰"), ("咖喱", "卤汁"), ("小笼包", "烧卖"),
    ],
}
SYNC_CARDS = [
    ("周末突然空出一天", "说走就走", "在家充电"),
    ("拥有一次瞬移的机会", "去看极光", "去潜水"),
    ("拿到一张陌生城市的地图", "直奔美食街", "沿小巷乱逛"),
    ("愿意体验哪种超能力？", "隐身十分钟", "时间倒退一分钟"),
    ("更想收到哪种生日礼物？", "实用好物", "手写长信"),
    ("临时被拉去参加比赛", "当队长", "做幕后军师"),
    ("如果只能保留一种时刻", "日出", "日落"),
    ("更想和谁聊一小时？", "未来的自己", "过去的自己"),
    ("新剧刚刚上线", "每周追更", "攒齐再看"),
    ("收到朋友发来的长语音", "直接听", "先转文字"),
    ("刚学会了一道拿手菜", "请大家来尝", "偷偷练到完美"),
    ("电影结束的那一刻", "等彩蛋", "先去吃饭"),
    ("跳进一本书里", "侦探故事", "太空冒险"),
    ("免费任选一场演出", "前排音乐节", "小剧场喜剧"),
    ("明天要去旅行", "今晚列好清单", "出门前再收拾"),
    ("一个月不用闹钟", "早睡早起", "熬夜到尽兴"),
    ("只选一份早餐", "热汤面", "面包咖啡"),
    ("更想学会哪项技能？", "一秒入睡", "过目不忘"),
]

SYNC_CARDS.extend(DUETS)

class GameError(Exception): pass

def now(): return int(time.time())

def log(room, text):
    room["log"].append(text)
    room["log"] = room["log"][-60:]

def alive_players(room): return [p for p in room["players"] if p["alive"]]
def by_id(room, pid): return next((p for p in room["players"] if p["id"] == pid), None)

# ---------- game start ----------
def heart_deal(room):
    d = room["data"]
    packs = en.HEART_PACKS if room.get("content_lang") == "en" else HEART_PACKS
    pack = packs[d.get("settings", {}).get("pack", "all")]
    active = {p.get("card") for p in room["players"]}
    available = [c for c in pack if c not in active]
    recent = d.setdefault("recent", [])
    card = random.choice([c for c in available if c not in recent] or available)
    recent.append(card)
    del recent[:-12]
    return card


def start_game(room):
    g = room["game"]; n = len(room["players"])
    info = GAMES[g]
    if n < info["min"]: raise GameError(f"至少需要 {info['min']} 人，当前 {n} 人")
    if n > info["max"]: raise GameError(f"最多 {info['max']} 人")
    if g == "avalon":
        av_validate(room, av_settings(room))
    previous_pair = room["data"].get("pair", [])
    for p in room["players"]:
        p.update(alive=True, role=None, word=None, card=None, ready=False)
    room["log"] = []; room["winner"] = None; room["day"] = 1
    _settings = room["data"].get("settings")
    d = room["data"] = {}
    if _settings: d["settings"] = _settings
    if g == "werewolf":
        roles = ww_setup(n); random.shuffle(roles)
        for p, r in zip(room["players"], roles): p["role"] = r
        d.update(witch_save=True, witch_poison=True, last_guard=None, votes={},
                 night={}, seer_result=None, checks=[], deaths=[], ballots=[])
        room["phase"] = "role"
        log(room, "游戏开始！查看你的身份，准备进入第一夜。")
    elif g == "undercover":
        packs = en.WORD_PACKS if room.get("content_lang") == "en" else WORD_PACKS
        pack = packs[d.get("settings", {}).get("pack", "classic")]
        pair = random.choice([pair for pair in pack if set(pair) != set(previous_pair)])
        if random.random() < 0.5: pair = (pair[1], pair[0])
        uc = 1 if n < 8 else 2
        idx = random.sample(range(n), uc)
        for i, p in enumerate(room["players"]):
            p["role"] = "undercover" if i in idx else "civilian"
            p["word"] = pair[1] if i in idx else pair[0]
        d.update(pair=list(pair), votes={}, speaker=0, round=1, clues=[], ballots=[])
        if d.get("settings", {}).get("blank") == "on":
            blank = room["players"][idx[0]]
            blank.update(role="blank", word="")
            # Random start without giving a wordless player the first clue.
            start = random.choice([i for i in range(n) if i != idx[0]])
            d["speaking_order"] = [p["id"] for p in room["players"][start:]+room["players"][:start]]
        room["phase"] = "describe"
        log(room, f"游戏开始！{uc} 名卧底混在其中，轮流描述你的词。")
    elif g == "heart":
        d.update(hits=[], swapped=set(), reminders={}, dismissed={}, card_changes={})
        for p in room["players"]:
            p["card"] = heart_deal(room)
            p["score"] = 0
        room["phase"] = "playing"
        log(room, "游戏开始！你看不到自己的题卡，诱导别人做出题卡上的动作吧。")
    elif g == "truth":
        d.update(current=None, card=None, kind=None, round=0, decks={}, drawn=[],
                 choices={}, synced=0, answered=0, memories=[], completed=0)
        room["phase"] = "playing"
        log(room, "游戏开始！房主点击抽人。")
    elif g == "poker":
        s = pk_settings(room)
        for p in room["players"]:
            p.update(chips=s["start_chips"], buyin=s["start_chips"], bet=0,
                     total_bet=0, hole=[], in_hand=False, folded=False,
                     allin=False, hands_won=0)
            p.pop("leaving", None)
        d.update(dealer_idx=-1, hand_no=0, board=[], street=None,
                 hand_active=False, paused=False, result=None, turn=None,
                 current_bet=0, min_raise=s["bb"], acted=[], last_action="")
        room["phase"] = "playing"
        log(room, f"德州扑克开始！每人 {s['start_chips']} 筹码，盲注 {s['sb']}/{s['bb']}。")
        pk_new_hand(room)
    elif g == "avalon":
        settings = dict(AV_DEFAULT_SETTINGS)
        settings.update(d.get("settings") or {})
        d["settings"] = settings
        av_validate(room, settings)
        evil_n = AV_EVIL_COUNT[n]; good_n = n - evil_n
        good_roles = ["merlin"] + (["percival"] if settings.get("percival") else [])
        good_roles += ["loyal"] * (good_n - len(good_roles))
        evil_roles = ["assassin"] + [k for k in ("morgana", "mordred", "oberon") if settings.get(k)]
        evil_roles += ["minion"] * (evil_n - len(evil_roles))
        roles = good_roles + evil_roles; random.shuffle(roles)
        for pl, r in zip(room["players"], roles):
            pl["role"] = r; pl["ready"] = False; pl["lady_results"] = []
        leader_idx = random.randrange(n)
        d.update(leader_idx=leader_idx, quest_idx=0, reject_count=0,
                 proposal=[], votes={}, quest_votes={}, quest_results=[], decisions=[],
                 win_reason=None, assassin_target=None)
        if settings.get("lady"):
            holder = room["players"][(leader_idx - 1) % n]
            d["lady_holder"] = holder["id"]; d["lady_past"] = [holder["id"]]
        else:
            d["lady_holder"] = None; d["lady_past"] = []
        room["phase"] = "reveal"
        log(room, f"游戏开始！共 {n} 名玩家，正义 {good_n} 人，邪恶 {evil_n} 人。请查看自己的身份。")
        log(room, f"第一位队长是 {room['players'][leader_idx]['name']}。")
    elif g == "score":
        for p in room["players"]: p["score"] = 0
        d.update(round=1, history=[], opening={}, rounds=[], version=0)
        room["phase"] = "playing"
        log(room, "记分开始！房主点玩家名字旁的按钮加减分。")

# ---------- werewolf ----------
WW_NIGHT = [("night_guard", "guard"), ("night_wolf", "wolf"),
            ("night_witch", "witch"), ("night_seer", "seer")]
def ww_check_win(room):
    wolves = [p for p in alive_players(room) if p["role"] == "wolf"]
    others = [p for p in alive_players(room) if p["role"] != "wolf"]
    gods = [p for p in others if p["role"] != "villager"]
    vills = [p for p in others if p["role"] == "villager"]
    if not wolves:
        room["winner"] = "好人阵营胜利！狼人已被全部放逐 🎉"; room["phase"] = "ended"
    elif not gods or not vills or len(wolves) >= len(others):
        room["winner"] = "狼人阵营胜利！🌕"; room["phase"] = "ended"
    if room["phase"] == "ended":
        room["data"]["winner_key"] = "village" if not wolves else "pack"
        log(room, room["winner"])
        for p in room["players"]:
            log(room, f"{p['name']} 是 {WW_ROLES[p['role']][0]}")
    return room["phase"] == "ended"

def ww_kill(room, victims, cause):
    """victims: list of player ids. Handles hunter chain via phase."""
    d = room["data"]; newly = []
    for vid in victims:
        p = by_id(room, vid)
        if p and p["alive"]:
            p["alive"] = False; newly.append(p)
    for p in newly:
        log(room, f"{p['name']} {cause}")
    if ww_check_win(room): return
    hunters = [p for p in newly if p["role"] == "hunter"]
    if hunters:
        d["hunter"] = hunters[0]["id"]; d["after_hunter"] = room["phase"]
        room["phase"] = "hunter"
        log(room, f"{hunters[0]['name']} 是猎人，可以开枪带走一人！")

def ww_next_night_step(room):
    d = room["data"]
    phases = [ph for ph, role in WW_NIGHT
              if any(p["alive"] and p["role"] == role for p in room["players"])]
    cur = room["phase"]
    if cur == "role" or cur not in phases:
        nxt = phases[0] if phases else None
    else:
        i = phases.index(cur)
        nxt = phases[i+1] if i+1 < len(phases) else None
    if nxt:
        room["phase"] = nxt
        labels = {"night_guard":"守卫请睁眼，选择今晚守护的人",
                  "night_wolf":"狼人请睁眼，共同选择袭击目标",
                  "night_witch":"女巫请睁眼，决定是否用药",
                  "night_seer":"预言家请睁眼，查验一人"}
        log(room, f"🌙 第{room['day']}夜：{labels[nxt]}")
    else:
        ww_dawn(room)

def ww_dawn(room):
    d = room["data"]; night = d.get("night", {})
    victims = []
    target = night.get("wolf_target")
    if target and target != night.get("guard_target") and not night.get("witch_saved"):
        victims.append(target)
    if night.get("witch_poison_target"):
        victims.append(night["witch_poison_target"])
    d["last_guard"] = night.get("guard_target")
    d["dawn"] = [p["name"] for p in room["players"] if p["id"] in victims]
    room["phase"] = "day_vote"; d["votes"] = {}
    log(room, f"☀️ 天亮了（第{room['day']}天）")
    if not victims:
        log(room, "昨晚是平安夜，无人死亡。")
    ww_kill(room, victims, "昨晚死亡 💀")
    if room["phase"] == "hunter":
        d["after_hunter"] = "day_vote"

def live_target(room, me, target, allow_self=False):
    player = by_id(room, target)
    if not player or not player["alive"]:
        raise GameError("请选择仍在场的玩家")
    if player == me and not allow_self:
        raise GameError("请选择其他玩家")
    return player


def ww_action(room, me, action, body):
    d = room["data"]; phase = room["phase"]
    target = body.get("target")
    if action == "ready" and phase == "role":
        me["ready"] = True
        return
    if action == "begin_night" and me["id"] == room["host"]:
        if phase not in ("role",): raise GameError("当前阶段不能进入夜晚")
        d["night"] = {}; ww_next_night_step(room); return
    if action == "force_next" and me["id"] == room["host"]:
        if phase.startswith("night_"): ww_next_night_step(room); return
        if phase == "day_vote": ww_resolve_vote(room); return
        raise GameError("当前阶段无法强制推进")
    if action == "night_act":
        night = d.setdefault("night", {})
        if phase == "night_guard" and me["role"] == "guard" and me["alive"]:
            live_target(room, me, target, allow_self=True)
            if target == d.get("last_guard"): raise GameError("不能连续两晚守同一个人")
            night["guard_target"] = target
        elif phase == "night_wolf" and me["role"] == "wolf" and me["alive"]:
            if live_target(room, me, target)["role"] == "wolf":
                raise GameError("不能袭击同伴")
            night.setdefault("wolf_votes", {})[me["id"]] = target
            votes = list(night["wolf_votes"].values())
            # Resolve equal votes fairly instead of relying on hash order.
            most = max(votes.count(v) for v in votes)
            night["wolf_target"] = random.choice([v for v in set(votes) if votes.count(v) == most])
            wolves_alive = [p for p in alive_players(room) if p["role"] == "wolf"]
            if len(night["wolf_votes"]) < len(wolves_alive): return
        elif phase == "night_witch" and me["role"] == "witch" and me["alive"]:
            choice = body.get("choice")  # save / poison / pass
            if choice == "save":
                if not night.get("wolf_target"): raise GameError("今晚无人被袭击")
                if not d["witch_save"]: raise GameError("解药已用完")
                if night.get("wolf_target") == me["id"] and room["day"] > 1:
                    raise GameError("女巫不能自救（第一晚除外）")
                d["witch_save"] = False; night["witch_saved"] = True
            elif choice == "poison":
                if not d["witch_poison"]: raise GameError("毒药已用完")
                live_target(room, me, target)
                d["witch_poison"] = False; night["witch_poison_target"] = target
            elif choice != "pass":
                raise GameError("请选择用药或跳过")
        elif phase == "night_seer" and me["role"] == "seer" and me["alive"]:
            t = live_target(room, me, target)
            d["seer_result"] = {"target": t["name"],
                                "is_wolf": t["role"] == "wolf", "day": room["day"]}
            d["checks"].append(d["seer_result"])
            ww_next_night_step(room); return
        else:
            raise GameError("还没轮到你行动")
        ww_next_night_step(room); return
    if action == "vote" and phase == "day_vote":
        if not me["alive"]: raise GameError("你已出局，不能投票")
        if target is not None: validate_ballot(room, me, target)
        d["votes"][me["id"]] = target  # target may be None =弃票
        if len(d["votes"]) >= len(alive_players(room)):
            ww_resolve_vote(room)
        return
    if action == "hunter_shot" and phase == "hunter":
        if me["id"] != d.get("hunter"): raise GameError("不是猎人回合")
        if target is not None: live_target(room, me, target)
        after = d.get("after_hunter", "day_vote")
        room["phase"] = after
        if target:
            ww_kill(room, [target], "被猎人带走 🔫")
            if room["phase"] == "hunter":  # chained hunter (rare)
                d["after_hunter"] = after; return
        if room["phase"] != "ended" and after == "day_vote" and not d.get("votes"):
            pass
        ww_after_deaths(room, after)
        return
    raise GameError("无效操作")

def ww_after_deaths(room, after):
    if room["phase"] == "ended": return
    if after == "next_night":
        room["day"] += 1; room["data"]["night"] = {}
        room["phase"] = "role"; ww_next_night_step(room)

def validate_ballot(room, me, target):
    live_target(room, me, target)
    candidates = room["data"].get("runoff")
    if candidates and target not in candidates:
        raise GameError("加赛只能投给并列最高票的玩家")


def ballot_summary(room):
    """Report counts only after voting closes. No individual ballots are exposed."""
    d = room["data"]
    votes = list(d["votes"].values())
    tally = [{"name": p["name"], "count": votes.count(p["id"])}
             for p in room["players"] if p["id"] in votes]
    tally.sort(key=lambda entry: -entry["count"])
    tied = len(tally) > 1 and tally[0]["count"] == tally[1]["count"]
    prior = d.pop("runoff", None)
    runoff = tied and not prior and d.get("settings", {}).get("tie") == "revote"
    result = {"tally": tally, "tied": tied, "round": d.get("round", room["day"]),
              "skip": votes.count(None), "revote": bool(prior), "again": runoff}
    if room["game"] == "undercover":
        if not prior:
            result["clues"] = list(d["clues"])
    else:
        result["dawn"] = list(d.get("dawn", []))
    d["last_ballot"] = result
    d["ballots"].append(result)
    del d["ballots"][:-24]
    if runoff:
        d["runoff"] = [p["id"] for p in room["players"] if votes.count(p["id"]) == tally[0]["count"]]
        d["votes"] = {}
        log(room, "票数相同，请在最高票的玩家中再投一次。再次平票则无人出局。")
    return runoff


def ww_resolve_vote(room):
    if ballot_summary(room):
        return
    d = room["data"]; votes = [v for v in d["votes"].values() if v]
    d["votes"] = {}
    if not votes:
        log(room, "无人被放逐，进入夜晚。")
        room["day"] += 1; d["night"] = {}; room["phase"] = "role"
        ww_next_night_step(room); return
    top = max(set(votes), key=votes.count)
    if any(other != top and votes.count(other) == votes.count(top) for other in set(votes)):
        log(room, "票数相同，无人被放逐，进入夜晚。")
        room["day"] += 1; d["night"] = {}; room["phase"] = "role"
        ww_next_night_step(room); return
    p = by_id(room, top)
    log(room, f"投票结果：{p['name']} 被放逐（{votes.count(top)}票）")
    room["phase"] = "next_night_pending"
    ww_kill(room, [top], "被放逐出局")
    if room["phase"] == "hunter":
        d["after_hunter"] = "next_night"
    elif room["phase"] != "ended":
        ww_after_deaths(room, "next_night")

# ---------- undercover ----------
def uc_speakers(room):
    players = alive_players(room)
    order = room["data"].get("speaking_order")
    return sorted(players, key=lambda p: order.index(p["id"])) if order else players


def uc_action(room, me, action, body):
    d = room["data"]
    if action == "next_speaker" and room["phase"] == "describe":
        current = uc_speakers(room)[d["speaker"]]
        if me["id"] not in (current["id"], room["host"]):
            raise GameError("请等待当前玩家发言")
        if body.get("speaker") != current["id"] or body.get("round") != d["round"]:
            raise GameError("发言顺序已更新")
        clue = str(body.get("clue") or "").strip()[:48]
        if clue:
            if current["id"] != me["id"]:
                raise GameError("请让发言人自己填写描述")
            if current["word"] and mentions(clue, current["word"]):
                raise GameError("描述里请不要带上你的原词")
            d["clues"].append({"name": me["name"], "text": clue})
        d["speaker"] += 1
        if d["speaker"] == len(alive_players(room)):
            room["phase"] = "vote"
            d["votes"] = {}
            log(room, "所有人已发言，开始投票！")
        return
    if action == "to_vote" and me["id"] == room["host"] and room["phase"] == "describe":
        room["phase"] = "vote"; d["votes"] = {}
        log(room, "描述结束，开始投票揪出卧底！"); return
    if action == "vote" and room["phase"] == "vote":
        if not me["alive"]: raise GameError("你已出局")
        target = body.get("target")
        validate_ballot(room, me, target)
        d["votes"][me["id"]] = target
        if len(d["votes"]) >= len(alive_players(room)):
            uc_resolve(room)
        return
    if action == "force_vote" and me["id"] == room["host"] and room["phase"] == "vote":
        uc_resolve(room); return
    if room["phase"] == "last_guess" and action in ("guess_word", "waive_guess"):
        if action == "waive_guess":
            if me["id"] not in (room["host"], d["guesser"]):
                raise GameError("请等待空白牌猜词")
            log(room, "本次跳过反猜。")
        else:
            if me["id"] != d["guesser"]:
                raise GameError("只有刚出局的空白牌能反猜")
            word = "".join(str(body.get("word") or "").split())
            if not word or len(word) > 12:
                raise GameError("请输入 1 到 12 个字的词语")
            if canonical(word) == canonical(d["pair"][0]):
                uc_end(room, True, "空白牌猜中，")
                return
            log(room, "空白牌未猜中。")
        uc_after_vote(room)
        return
    raise GameError("无效操作")

def uc_resolve(room):
    if ballot_summary(room):
        return
    d = room["data"]; votes = [v for v in d["votes"].values() if v]
    d["clues"] = []
    d["votes"] = {}
    d["speaker"] = 0
    d["round"] += 1
    if votes:
        top = max(set(votes), key=votes.count)
        counts = sorted((votes.count(v) for v in set(votes)), reverse=True)
        if len(counts) > 1 and counts[0] == counts[1]:
            log(room, "票数相同，无人出局，继续描述一轮。")
            room["phase"] = "describe"; return
        p = by_id(room, top); p["alive"] = False
        role_name = UC_LABELS[p["role"]]
        log(room, f"{p['name']} 被投出局，身份是【{role_name}】（{votes.count(top)} 票）")
        if p["role"] == "blank":
            room["phase"] = "last_guess"
            d["guesser"] = p["id"]
            log(room, "空白牌有一次反猜平民词的机会。")
            return
    uc_after_vote(room)


UC_LABELS = {"blank": "空白牌", "undercover": "卧底", "civilian": "平民"}


def uc_end(room, spy_win, prefix=""):
    d = room["data"]
    text = "卧底" if spy_win else "平民"
    words = f"平民词「{d['pair'][0]}」"
    if any(p["role"] == "undercover" for p in room["players"]):
        words += f" · 卧底词「{d['pair'][1]}」"
    room["winner"] = f"{prefix}{text}胜利！{words}"
    d["winner_key"] = "spy" if spy_win else "civilian"
    room["phase"] = "ended"
    log(room, room["winner"])


def uc_after_vote(room):
    uc_alive = [p for p in alive_players(room) if p["role"] in ("undercover", "blank")]
    civ_alive = [p for p in alive_players(room) if p["role"] == "civilian"]
    if not uc_alive:
        uc_end(room, False)
    elif len(uc_alive) >= len(civ_alive):
        uc_end(room, True)
    else:
        room["phase"] = "describe"
        log(room, "游戏继续，再描述一轮。")

# ---------- other games ----------
def conclude_scores(room):
    low_wins = room["game"] == "heart" or room["data"].get("settings", {}).get("order") == "low"
    best = (min if low_wins else max)(p["score"] for p in room["players"])
    names = [p["name"] for p in room["players"] if p["score"] == best]
    unit = f"中招 {best} 次" if room["game"] == "heart" else f"{best} 分"
    label = "全员平局" if len(names) == len(room["players"]) else "、".join(names) + " 获胜"
    room["winner"] = f"{label} · {unit}"
    room["phase"] = "ended"
    log(room, room["winner"])


def sync_reveal(room):
    d = room["data"]
    answer = d["choices"].get(d["current"])
    guesses = [v for k, v in d["choices"].items() if k != d["current"]]
    if answer is None or not guesses:
        raise GameError("需主角和至少一位朋友选完才能揭晓")
    matched = guesses.count(answer)
    d["reveal"] = {"answer": answer, "matched": matched, "total": len(guesses),
                   "counts": [guesses.count(i) for i in range(2)]}
    d["synced"] += matched
    d["answered"] += len(guesses)
    d["completed"] += 1
    d["memories"].append({"round": d["round"], "player": d["current"],
                          "question": d["question"], "result": d["reveal"]})
    del d["memories"][:-24]
    log(room, f"第 {d['round']} 轮 · {matched}/{len(guesses)} 位朋友猜中")


def heart_action(room, me, action, body):
    d = room["data"]
    uid = me["id"]
    if action == "remind":
        who = body.get("target")
        if who == uid or not by_id(room, who):
            raise GameError("请选择一名朋友")
        if body.get("revision") != d["card_changes"].get(who, 0):
            raise GameError("对方已经换牌了")
        sent = d["reminders"].setdefault(who, [])
        if uid in sent:
            raise GameError("这一张已经提醒过了")
        sent.append(uid)
        return
    if body.get("revision", d["card_changes"].get(uid, 0)) != d["card_changes"].get(uid, 0):
        raise GameError("已换过题卡")
    if action == "dismiss":
        d["dismissed"][uid] = len(d["reminders"].get(uid, []))
        return
    if action == "swap":
        if d["settings"]["redraw"] != "once" or uid in d["swapped"]:
            raise GameError("没有可用的换卡机会")
        d["swapped"].add(uid)
    elif action == "hit":
        if body.get("score", me["score"]) != me["score"]:
            raise GameError("已换过题卡")
        me["score"] += 1
        old = me["card"]
        d["last_hit"] = {"id": uid, "name": me["name"], "card": old, "count": me["score"]}
        d["hits"].append(d["last_hit"])
        del d["hits"][:-36]
        log(room, f"{me['name']} 中招了！题卡是「{old}」（累计中招 {me['score']} 次）")
        if d["settings"]["mode"] == "three" and me["score"] >= 3:
            conclude_scores(room)
            return
    else:
        raise GameError("无效操作")
    me["card"] = heart_deal(room)
    d["card_changes"][uid] = d["card_changes"].get(uid, 0) + 1
    d["reminders"].pop(uid, None)
    d["dismissed"].pop(uid, None)


def other_action(room, me, action, body):
    g = room["game"]; d = room["data"]
    mode = d.get("settings", {}).get("mode", "classic")
    if g == "score" and body.get("version", d["version"]) != d["version"]:
        raise GameError("分数有变化，请核对后再提交")
    if g in ("heart", "score") and action == "finish_scores" and me["id"] == room["host"]:
        conclude_scores(room)
        return
    if g == "heart":
        return heart_action(room, me, action, body)
    if g == "truth":
        if body.get("round", d["round"]) != d["round"]:
            raise GameError("已经进入下一轮")
        if action == "finish_truth" and me["id"] == room["host"]:
            if not d["completed"]:
                raise GameError("请先完成一轮")
            room["phase"] = "ended"
            room["winner"] = (f"默契度 {round(100*d['synced']/d['answered'])}%"
                              if mode == "sync" else f"完成 {d['completed']} 轮")
            return
        if action == "spin" and me["id"] == room["host"]:
            available = [p["id"] for p in room["players"] if p["id"] not in d["drawn"]]
            if not available:
                d["drawn"] = []
                available = [p["id"] for p in room["players"] if p["id"] != d["current"]]
            d["current"] = random.choice(available)
            d["drawn"].append(d["current"])
            d["round"] += 1
            d["card"] = None; d["kind"] = None
            if mode == "sync":
                if not d["decks"].get("sync"):
                    deck = list(en.SYNC_CARDS if room.get("content_lang") == "en" else SYNC_CARDS)
                    random.shuffle(deck)
                    if deck[-1] == d.get("question"):
                        deck[0], deck[-1] = deck[-1], deck[0]
                    d["decks"]["sync"] = deck
                d.update(question=d["decks"]["sync"].pop(), choices={}, reveal=None,
                         voters=[p["id"] for p in room["players"]])
            log(room, f"🎯 抽中了 {by_id(room, d['current'])['name']}！")
            return
        if mode == "sync":
            if not d.get("question") or d.get("reveal"):
                raise GameError("请等房主抽人")
            if action == "reveal_sync" and me["id"] == room["host"]:
                sync_reveal(room)
                return
            if action != "answer" or me["id"] not in d["voters"]:
                raise GameError("下一轮就能参与")
            choice = body.get("choice")
            if type(choice) is not int or choice not in (0, 1):
                raise GameError("请选择一个答案")
            d["choices"][me["id"]] = choice
            if len(d["choices"]) == len(d["voters"]):
                sync_reveal(room)
            return
        if action in ("draw", "redraw"):
            if not by_id(room, d.get("current")): raise GameError("请房主先抽人")
            if me["id"] not in (d.get("current"), room["host"]):
                raise GameError("等被抽中的人选择")
            if action == "draw" and d["card"]: raise GameError("本轮已经选过题")
            if action == "redraw" and not d["card"]: raise GameError("请先抽题")
            kind = body.get("kind", d.get("kind"))
            if kind not in ("truth", "dare"): raise GameError("请选择题目类型")
            if not d["decks"].get(kind):
                pack = d["settings"].get("deck", "mix")
                if room.get("content_lang") == "en":
                    if kind == "truth":
                        cards = list(en.ICE if pack == "warm" else en.TRUTHS)
                    else:
                        cards = list(en.DARES if pack == "mix" else en.SPOKEN)
                elif kind == "truth":
                    cards = list(ICE if pack == "warm" else TRUTHS)
                else:
                    cards = list(DARES if pack == "mix" else SPOKEN)
                random.shuffle(cards)
                if cards[-1] == d["card"]:
                    cards[-1], cards[0] = cards[0], cards[-1]
                d["decks"][kind] = cards
            d["kind"] = kind
            d["card"] = d["decks"][kind].pop()
            if action == "redraw":
                d["memories"][-1] = {"round": d["round"], "player": d["current"],
                                     "card": d["card"], "kind": d["kind"]}
                log(room, "换了一道新题")
                return
            d["completed"] += 1
            d["memories"].append({"round": d["round"], "player": d["current"],
                                  "card": d["card"], "kind": d["kind"]})
            del d["memories"][:-24]
            log(room, f"{by_id(room, d['current'])['name']} 选择了{'真心话' if kind=='truth' else '大冒险'}")
            return
    if g == "score" and me["id"] == room["host"]:
        history = d["history"]
        if action == "undo_score":
            if not history: raise GameError("还没有可撤销的操作")
            snapshot = history.pop()
            for p in room["players"]:
                p["score"] = snapshot["scores"].get(p["id"], 0)
            d["round"] = snapshot["round"]
            d["opening"] = snapshot["opening"]
            d["rounds"] = snapshot["rounds"]
            d["version"] += 1
            log(room, f"已撤销「{snapshot['label']}」")
            return
        if action == "add":
            if d["settings"]["balance"] == "even":
                raise GameError("本场需要所有人的加减分之和为零")
            t = by_id(room, body.get("target"))
            if not t: raise GameError("玩家不存在")
            delta = body.get("delta")
            if type(delta) is not int or not 1 <= abs(delta) <= 10000:
                raise GameError("请输入 1 到 10000 之间的整数分值")
            label = f"{t['name']} {delta:+d} 分"
        elif action == "batch":
            deltas = body.get("deltas")
            if (not isinstance(deltas, dict) or not deltas
                    or any(not by_id(room, k) or type(v) is not int or abs(v) > 10000
                           for k, v in deltas.items()) or not any(deltas.values())):
                raise GameError("每人最多加减 10000 分，至少一人有变化")
            if d["settings"]["balance"] == "even" and sum(deltas.values()) != 0:
                raise GameError("本场需要所有人的加减分之和为零")
            label = f"同时记分 · {sum(v != 0 for v in deltas.values())} 人"
        elif action == "next_round":
            label = f"进入第 {d['round'] + 1} 局"
        elif action == "reset_scores":
            label = "清零所有分数"
        else:
            raise GameError("无效操作")
        history.append({"label": label, "round": d["round"],
                        "opening": d["opening"], "rounds": d["rounds"],
                        "scores": {p["id"]: p["score"] for p in room["players"]}})
        del history[:-50]
        d["version"] += 1
        if action == "add":
            t["score"] += delta
        elif action == "batch":
            for p in room["players"]:
                p["score"] += deltas.get(p["id"], 0)
        elif action == "next_round":
            deltas = {p["id"]: p["score"] - d["opening"].get(p["id"], 0)
                      for p in room["players"]}
            d["rounds"] = (d["rounds"] + [{"round": d["round"], "deltas": deltas}])[-120:]
            d["opening"] = {p["id"]: p["score"] for p in room["players"]}
            d["round"] += 1
        else:
            for p in room["players"]: p["score"] = 0
            d["round"] = 1
            d["opening"] = {}
            d["rounds"] = []
        log(room, label)
        return
    raise GameError("无效操作")

# ---------- poker (Texas Hold'em) ----------
PK_RANK_NAME = {11: "J", 12: "Q", 13: "K", 14: "A"}
PK_HAND_NAMES = ["高牌", "一对", "两对", "三条", "顺子", "同花", "葫芦", "四条", "同花顺"]
PK_STREET_CN = {"preflop": "翻牌前", "flop": "翻牌", "turn": "转牌", "river": "河牌", "showdown": "摊牌"}

def pk_settings(room):
    d = room["data"]
    s = d.setdefault("settings", {"start_chips": 1000, "sb": 5, "bb": 10, "rise": 0})
    return s

def pk_card_str(c):
    return PK_RANK_NAME.get(c[0], str(c[0])) + "♠♥♣♦"[c[1]]

def pk_eval5(cards):
    ranks = sorted((c[0] for c in cards), reverse=True)
    flush = len({c[1] for c in cards}) == 1
    uniq = sorted(set(ranks), reverse=True)
    straight_high = None
    if len(uniq) == 5:
        if uniq[0] - uniq[4] == 4:
            straight_high = uniq[0]
        elif uniq == [14, 5, 4, 3, 2]:
            straight_high = 5
    counts = {}
    for r in ranks:
        counts[r] = counts.get(r, 0) + 1
    groups = sorted(counts.items(), key=lambda kv: (kv[1], kv[0]), reverse=True)
    pattern = [g[1] for g in groups]
    tie = tuple(g[0] for g in groups)
    if straight_high and flush:
        return (8, (straight_high,))
    if pattern == [4, 1]:
        return (7, tie)
    if pattern == [3, 2]:
        return (6, tie)
    if flush:
        return (5, tuple(ranks))
    if straight_high:
        return (4, (straight_high,))
    if pattern == [3, 1, 1]:
        return (3, tie)
    if pattern == [2, 2, 1]:
        return (2, tie)
    if pattern == [2, 1, 1, 1]:
        return (1, tie)
    return (0, tuple(ranks))

def pk_eval(cards):
    """cards: 7 cards [rank, suit]. Returns (score_tuple, chinese_name)."""
    from itertools import combinations
    best = max(pk_eval5(list(combo)) for combo in combinations(cards, 5))
    name = PK_HAND_NAMES[best[0]]
    if best[0] == 8 and best[1][0] == 14:
        name = "皇家同花顺"
    return best, name


def pk_best_five(cards):
    """Pick exactly one five-card example for the winning hand, including kickers."""
    from itertools import combinations
    best = max(combinations(cards, 5), key=pk_eval5)
    # Put the winning combination first, then kickers. A plays low in a wheel.
    kind, ranks = pk_eval5(best)
    if kind in (4, 8) and ranks == (5,):
        return sorted(best, key=lambda c: 1 if c[0] == 14 else c[0], reverse=True)
    values = [c[0] for c in best]
    return sorted(best, key=lambda c: (values.count(c[0]), c[0]), reverse=True)

def pk_in_hand(room):
    return [p for p in room["players"] if p.get("in_hand")]

def pk_active(room):
    return [p for p in pk_in_hand(room) if not p.get("folded")]

def pk_can_act(p):
    return p.get("in_hand") and not p.get("folded") and not p.get("allin") and p.get("chips", 0) > 0

def pk_pot(room):
    return sum(p.get("total_bet", 0) for p in room["players"])

def pk_move(p, amount):
    amount = min(amount, p["chips"])
    p["chips"] -= amount
    p["bet"] += amount
    p["total_bet"] += amount
    if p["chips"] == 0:
        p["allin"] = True
    return amount

def pk_next_idx(room, start_idx, predicate):
    n = len(room["players"])
    for step in range(1, n + 1):
        i = (start_idx + step) % n
        if predicate(room["players"][i]):
            return i
    return None

def pk_new_hand(room):
    d = room["data"]; s = pk_settings(room)
    eligible = [p for p in room["players"] if p.get("chips", 0) > 0 and not p.get("leaving")]
    if len(eligible) < 2:
        raise GameError("至少需要 2 名有筹码的玩家，筹码输光的玩家请先补充筹码")
    # rotate dealer to next eligible seat
    idx = d.get("dealer_idx", -1)
    for _ in range(len(room["players"])):
        idx = (idx + 1) % len(room["players"])
        if room["players"][idx] in eligible:
            break
    d["dealer_idx"] = idx
    done = d.get("hand_no", 0)
    interval = s.get("rise", 0)
    if interval and done and done % interval == 0 and s["bb"] < 1000000:
        s["sb"] *= 2
        s["bb"] *= 2
        log(room, f"盲注升至 {s['sb']}/{s['bb']}")
    d["hand_no"] = done + 1
    d["hand_id"] = secrets.token_hex(5)
    d["step"] = 0
    d["board"] = []; d["result"] = None; d["acted"] = []
    d["street"] = "preflop"; d["hand_active"] = True
    d["min_raise"] = s["bb"]
    deck = [[r, su] for r in range(2, 15) for su in range(4)]
    random.shuffle(deck)
    for p in room["players"]:
        p["in_hand"] = p in eligible
        p["folded"] = not p["in_hand"]
        p["allin"] = False
        p["bet"] = 0; p["total_bet"] = 0
        p["at_deal"] = p["chips"] - p["buyin"]
        p["hole"] = [deck.pop(), deck.pop()] if p["in_hand"] else []
    d["deck"] = deck
    in_idx = [i for i, p in enumerate(room["players"]) if p["in_hand"]]
    if len(in_idx) == 2:
        sb_idx = idx
        bb_idx = pk_next_idx(room, idx, lambda p: p["in_hand"])
    else:
        sb_idx = pk_next_idx(room, idx, lambda p: p["in_hand"])
        bb_idx = pk_next_idx(room, sb_idx, lambda p: p["in_hand"])
    d["sb_id"] = room["players"][sb_idx]["id"]
    d["bb_id"] = room["players"][bb_idx]["id"]
    pk_move(room["players"][sb_idx], s["sb"])
    pk_move(room["players"][bb_idx], s["bb"])
    live = [p for p in pk_active(room) if pk_can_act(p)]
    # A short-stacked big blind does not lower the opening wager for other seats.
    d["current_bet"] = s["bb"] if len(live) >= 2 else max(p["bet"] for p in pk_in_hand(room))
    dealer = room["players"][idx]
    log(room, f"🃏 第 {d['hand_no']} 局开始，庄家 {dealer['name']}，盲注 {s['sb']}/{s['bb']}")
    # first to act preflop
    if len(in_idx) == 2:
        first = idx if pk_can_act(room["players"][idx]) else pk_next_idx(room, idx, pk_can_act)
    else:
        first = pk_next_idx(room, bb_idx, pk_can_act)
    if first is None or not live or (len(live) == 1 and live[0]["bet"] >= d["current_bet"]):
        pk_runout(room)
        return
    d["turn"] = room["players"][first]["id"]
    d["turn_started"] = now()
    d["last_action"] = f"轮到 {room['players'][first]['name']} 行动"

def pk_finish_cleanup(room):
    d = room["data"]
    d["hand_active"] = False
    d["turn"] = None
    d["last_action"] = "本局已结算"
    # remove players marked leaving (kicked mid-hand)
    leaving = [p for p in room["players"] if p.get("leaving")]
    if leaving:
        room["players"] = [p for p in room["players"] if not p.get("leaving")]
        if d.get("dealer_idx", 0) >= len(room["players"]):
            d["dealer_idx"] = max(0, len(room["players"]) - 1)
        for p in leaving:
            log(room, f"{p['name']} 已被移出房间")

def pk_finish_uncontested(room, winner):
    d = room["data"]
    # Only matched chips are won. Return the uncalled part first.
    paid = max((p["total_bet"] for p in pk_in_hand(room) if p != winner), default=0)
    excess = max(0, winner["total_bet"] - paid)
    winner["total_bet"] -= excess
    winner["chips"] += excess
    if excess:
        log(room, f"退回 {winner['name']} 无人跟注的 {excess} 筹码")
    pot = pk_pot(room)
    winner["chips"] += pot
    winner["hands_won"] = winner.get("hands_won", 0) + 1
    d["result"] = {"pots": [{"amount": pot, "winners": [winner["name"]], "winner_ids": [winner["id"]],
                             "hand": "其他人弃牌"}],
                   "reveals": {}}
    d["street"] = "showdown"
    log(room, f"🏆 {winner['name']} 赢下底池 {pot}（其他人弃牌）")
    pk_finish_cleanup(room)

def pk_showdown(room):
    d = room["data"]
    while len(d["board"]) < 5:
        d["board"].append(d["deck"].pop())
    d["street"] = "showdown"
    active = pk_active(room)
    scores = {}
    reveals = {}
    for p in active:
        score, name = pk_eval(p["hole"] + d["board"])
        scores[p["id"]] = score
        reveals[p["id"]] = {"hole": p["hole"], "hand": name}
    contributors = [p for p in pk_in_hand(room) if p.get("total_bet", 0) > 0]
    levels = sorted({p["total_bet"] for p in contributors})
    pots = []
    prev = 0
    n = len(room["players"])
    seat_order = [(d["dealer_idx"] + 1 + i) % n for i in range(n)]
    slices = []
    for level in levels:
        covering = [p for p in contributors if p["total_bet"] >= level]
        amount = (level - prev) * len(covering)
        prev = level
        if amount <= 0:
            continue
        if len(covering) == 1:
            covering[0]["chips"] += amount
            covering[0]["total_bet"] -= amount
            log(room, f"退回 {covering[0]['name']} 无人跟注的 {amount} 筹码")
            continue
        eligible = [p for p in active if p["total_bet"] >= level]
        # A folded blind contributes dead money, but cannot create a new
        # side pot. Round split pots only once per set of eligible players.
        if not eligible:
            for p in covering:
                refund = amount // len(covering)
                p["chips"] += refund
                p["total_bet"] -= refund
            continue
        if slices and slices[-1][1] == eligible:
            slices[-1][0] += amount
        else:
            slices.append([amount, eligible])
    won = set()
    for amount, eligible in slices:
        best = max(scores[p["id"]] for p in eligible)
        winners = [p for p in eligible if scores[p["id"]] == best]
        share, odd = divmod(amount, len(winners))
        for p in winners:
            p["chips"] += share
            if p["id"] not in won:
                p["hands_won"] = p.get("hands_won", 0) + 1
                won.add(p["id"])
        # odd chips go to winners earliest after dealer
        winners_by_seat = sorted(winners, key=lambda p: seat_order.index(room["players"].index(p)))
        for p in winners_by_seat[:odd]:
            p["chips"] += 1
        pots.append({"amount": amount,
                     "winners": [p["name"] for p in winners],
                     "winner_ids": [p["id"] for p in winners],
                     "best": pk_best_five(winners[0]["hole"] + d["board"]),
                     "hand": reveals[winners[0]["id"]]["hand"]})
        log(room, f"🏆 {'、'.join(p['name'] for p in winners)} 以【{reveals[winners[0]['id']]['hand']}】"
                  f"赢下{'边池' if len(pots) > 1 else '底池'} {amount}")
    d["result"] = {"pots": pots, "reveals": reveals}
    pk_finish_cleanup(room)

def pk_runout(room):
    d = room["data"]
    # no more betting possible: deal remaining board and showdown
    pk_showdown(room)

def pk_advance(room):
    d = room["data"]
    active = pk_active(room)
    if len(active) == 1:
        pk_finish_uncontested(room, active[0])
        return
    can = [p for p in active if pk_can_act(p)]
    if not can or (len(can) == 1 and can[0]["bet"] >= d["current_bet"]):
        pk_runout(room)
        return
    acted = set(d.get("acted", []))
    round_done = all(p["id"] in acted and p["bet"] == d["current_bet"] for p in can)
    if round_done:
        if d["street"] == "river":
            pk_showdown(room)
            return
        # next street
        for p in room["players"]:
            p["bet"] = 0
        d["current_bet"] = 0
        d["min_raise"] = pk_settings(room)["bb"]
        d["acted"] = []
        if d["street"] == "preflop":
            d["street"] = "flop"
            d["board"] += [d["deck"].pop() for _ in range(3)]
        elif d["street"] == "flop":
            d["street"] = "turn"
            d["board"].append(d["deck"].pop())
        elif d["street"] == "turn":
            d["street"] = "river"
            d["board"].append(d["deck"].pop())
        log(room, f"🂡 {PK_STREET_CN[d['street']]}：{' '.join(pk_card_str(c) for c in d['board'])}"
                  f"（底池 {pk_pot(room)}）")
        can = [p for p in pk_active(room) if pk_can_act(p)]
        if len(can) <= 1:
            pk_runout(room)
            return
        first = pk_next_idx(room, d["dealer_idx"], pk_can_act)
        d["turn"] = room["players"][first]["id"]
        d["turn_started"] = now()
        d["last_action"] = f"轮到 {room['players'][first]['name']} 行动"
        return
    # next player who still needs to act
    cur_idx = next(i for i, p in enumerate(room["players"]) if p["id"] == d.get("turn"))
    nxt = pk_next_idx(room, cur_idx,
                      lambda p: pk_can_act(p) and (p["id"] not in acted or p["bet"] < d["current_bet"]))
    if nxt is None:
        pk_runout(room)
        return
    d["turn"] = room["players"][nxt]["id"]
    d["turn_started"] = now()
    d["last_action"] = f"轮到 {room['players'][nxt]['name']} 行动"

def pk_can_raise(room, me):
    d = room["data"]
    if not any(p != me and pk_can_act(p) for p in pk_active(room)):
        return False
    # Short all-ins reopen betting only after the total increase reaches a full raise.
    return (me["id"] not in d.get("acted", [])
            or d["current_bet"] - me["bet"] >= d["min_raise"])


def pk_action(room, me, action, body):
    d = room["data"]; s = pk_settings(room)
    if action == "poker_settings":
        if me["id"] != room["host"]:
            raise GameError("只有房主能改设置")
        if d.get("hand_active"):
            raise GameError("本局进行中不能改设置")
        try:
            rise = int(body.get("rise", s.get("rise", 0)))
            start = int(body.get("start_chips", s["start_chips"]))
            sb = int(body.get("sb", s["sb"])); bb = int(body.get("bb", s["bb"]))
        except Exception:
            raise GameError("设置必须是数字")
        if not (100 <= start <= 100000):
            raise GameError("起始筹码需在 100–100000")
        if sb < 1 or bb <= sb or bb > start // 5:
            raise GameError("盲注需满足 1 ≤ 小盲 < 大盲 ≤ 起始筹码/5")
        if rise not in (0, 5, 10):
            raise GameError("请选择固定盲注、每 5 手或 10 手涨盲")
        d["settings"] = {"start_chips": start, "sb": sb, "bb": bb, "rise": rise}
        log(room, f"⚙️ 设置更新：起始筹码 {start}，盲注 {sb}/{bb}")
        return
    if action == "pause":
        if me["id"] != room["host"]:
            raise GameError("只有房主能暂停")
        d["paused"] = not d.get("paused")
        d["step"] = d.get("step", 0) + 1
        log(room, "⏸️ 房主暂停了游戏" if d["paused"] else "▶️ 游戏继续")
        return
    if action == "kick":
        if me["id"] != room["host"]:
            raise GameError("只有房主能踢人")
        target = by_id(room, body.get("target"))
        if not target or target["id"] == me["id"]:
            raise GameError("不能踢自己")
        if d.get("hand_active") and target.get("in_hand") and not target.get("folded"):
            target["folded"] = True
            target["leaving"] = True
            log(room, f"{target['name']} 被房主移出（本局结束后生效），本局弃牌")
            if d.get("turn") == target["id"]:
                d.setdefault("acted", []).append(target["id"])
                pk_advance(room)
            elif len(pk_active(room)) == 1:
                pk_advance(room)
        else:
            idx = room["players"].index(target)
            room["players"].remove(target)
            if idx < d.get("dealer_idx", 0):
                d["dealer_idx"] -= 1
            log(room, f"{target['name']} 已被移出房间")
        return
    if action == "rebuy":
        if room["phase"] == "lobby":
            raise GameError("游戏开始后再补充")
        if d.get("hand_active") and me.get("in_hand") and not me.get("folded"):
            raise GameError("本局进行中不能补充筹码，弃牌后或下一局前可以")
        try:
            amount = int(body.get("amount", s["start_chips"]))
        except Exception:
            raise GameError("金额必须是数字")
        if not (1 <= amount <= 100000):
            raise GameError("补充金额需在 1–100000")
        me["chips"] = me.get("chips", 0) + amount
        me["buyin"] = me.get("buyin", 0) + amount
        if not d.get("hand_active"):
            me["allin"] = False
        log(room, f"💰 {me['name']} 补充筹码 {amount}（现有 {me['chips']}）")
        return
    if action == "next_hand":
        if room["phase"] != "playing":
            raise GameError("请先开始游戏")
        if me["id"] != room["host"]:
            raise GameError("只有房主能开下一局")
        if d.get("hand_active"):
            raise GameError("本局还没结束")
        if d.get("paused"):
            raise GameError("游戏暂停中，先恢复")
        pk_new_hand(room)
        return
    # betting actions
    if action not in ("fold", "check", "call", "raise", "allin"):
        raise GameError("无效操作")
    if d.get("paused"):
        raise GameError("游戏暂停中")
    if not d.get("hand_active"):
        raise GameError("本局已结束，等房主开下一局")
    if d.get("turn") != me["id"]:
        raise GameError("还没轮到你")
    to_call = d["current_bet"] - me["bet"]
    if action == "fold":
        me["folded"] = True
        d["last_action"] = f"{me['name']} 弃牌"
        log(room, f"{me['name']} 弃牌")
    elif action == "check":
        if to_call > 0:
            raise GameError(f"需要跟注 {to_call}，不能让牌")
        d["last_action"] = f"{me['name']} 让牌"
        log(room, f"{me['name']} 让牌")
    elif action == "call":
        if to_call <= 0:
            raise GameError("无需跟注，可以让牌")
        amt = pk_move(me, to_call)
        d["last_action"] = f"{me['name']} 跟注 {amt}" + ("（全下）" if me["allin"] else "")
        log(room, d["last_action"])
    elif action in ("raise", "allin"):
        if action == "allin":
            to = me["bet"] + me["chips"]
            if to <= d["current_bet"]:
                amt = pk_move(me, me["chips"])
                d["last_action"] = f"{me['name']} 全下 {amt}（跟注）"
                log(room, d["last_action"])
                d.setdefault("acted", []).append(me["id"])
                d["step"] = d.get("step", 0) + 1
                pk_advance(room)
                return
        else:
            try:
                to = int(body.get("amount"))
            except Exception:
                raise GameError("请输入加注到的金额")
            if to <= d["current_bet"]:
                raise GameError(f"加注需超过当前注 {d['current_bet']}")
            if to - me["bet"] > me["chips"]:
                raise GameError("筹码不够，可以全下")
            if to - d["current_bet"] < d["min_raise"] and to - me["bet"] < me["chips"]:
                raise GameError(f"最小加注到 {d['current_bet'] + d['min_raise']}")
        if not pk_can_raise(room, me):
            raise GameError("本轮不能再加注，可选择跟注或弃牌")
        increment = to - d["current_bet"]
        amt = pk_move(me, to - me["bet"])
        if increment >= d["min_raise"]:
            d["min_raise"] = increment
            d["acted"] = []
        d["current_bet"] = to
        d["last_action"] = f"{me['name']} {'全下' if me['allin'] else '加注到'} {to}"
        log(room, d["last_action"])
    d.setdefault("acted", []).append(me["id"])
    d["step"] = d.get("step", 0) + 1
    pk_advance(room)

# ---------- avalon ----------
def av_alignment(pl):
    return AV_ROLE_INFO[pl["role"]][1] if pl.get("role") in AV_ROLE_INFO else None

def av_settings(room):
    s = dict(AV_DEFAULT_SETTINGS)
    s.update((room["data"].get("settings") or {}))
    return s

def av_validate(room, settings):
    n = len(room["players"])
    if n not in AV_EVIL_COUNT: return
    evil_special = 1 + sum(1 for k in ("morgana", "mordred", "oberon") if settings.get(k))
    if evil_special > AV_EVIL_COUNT[n]:
        raise GameError(f"{n} 人局只有 {AV_EVIL_COUNT[n]} 名邪恶玩家，放不下刺客加所选的特殊邪恶角色，请减少特殊角色")
    good_special = 1 + (1 if settings.get("percival") else 0)
    if good_special > n - AV_EVIL_COUNT[n]:
        raise GameError("正义特殊角色太多，请调整设置")

def av_knowledge(room, me):
    role = me.get("role"); out = []
    if not role: return out
    for pl in room["players"]:
        if pl["id"] == me["id"] or not pl.get("role"): continue
        if role == "merlin" and av_alignment(pl) == "evil" and pl["role"] != "mordred":
            out.append({"name": pl["name"], "note": "邪恶阵营"})
        elif role == "percival" and pl["role"] in ("merlin", "morgana"):
            out.append({"name": pl["name"], "note": "梅林或莫甘娜"})
        elif av_alignment(me) == "evil" and role != "oberon" \
                and av_alignment(pl) == "evil" and pl["role"] != "oberon":
            out.append({"name": pl["name"], "note": "邪恶同伴"})
    return out

def av_fails_needed(room):
    return 2 if room["data"].get("quest_idx") == 3 and len(room["players"]) >= 7 else 1

def av_end(room, winner, reason):
    room["phase"] = "ended"
    room["winner"] = "🏆 正义阵营获胜！" if winner == "good" else "🏆 邪恶阵营获胜！"
    room["data"]["win_reason"] = reason
    room["data"]["winner_key"] = winner
    log(room, reason)

def av_advance_leader(room):
    d = room["data"]
    d["leader_idx"] = (d["leader_idx"] + 1) % len(room["players"])

def av_resolve_vote(room):
    d = room["data"]
    approves = sum(1 for v in d["votes"].values() if v)
    rejects = len(d["votes"]) - approves
    # All seats have voted. These are public *team* approvals only.
    # Quest cards stay anonymous, even after the game.
    d["decisions"].append({
        "quest": d["quest_idx"]+1, "captain": d["leader_idx"]+1,
        "crew": [i for i,p in enumerate(room["players"], 1) if p["id"] in d["proposal"]],
        "yes": [i for i,p in enumerate(room["players"], 1) if d["votes"].get(p["id"])],
        "approved": approves > rejects,
    })
    detail = "、".join(f"{pl['name']}{'赞成' if d['votes'].get(pl['id']) else '反对'}"
                       for pl in room["players"])
    team_names = "、".join(by_id(room, pid)["name"] for pid in d["proposal"])
    if approves > rejects:
        d["reject_count"] = 0; d["quest_votes"] = {}; room["phase"] = "quest"
        log(room, f"投票通过（{approves} 赞成 / {rejects} 反对）：{detail}。{team_names} 出发执行任务。")
    else:
        d["reject_count"] += 1
        log(room, f"投票未通过（{approves} 赞成 / {rejects} 反对）：{detail}。"
                  f"连续否决 {d['reject_count']} 次（5 次邪恶直接获胜）。")
        d["proposal"] = []; d["votes"] = {}
        if d["reject_count"] >= 5:
            av_end(room, "evil", "五次组队连续被否决，邪恶阵营获胜！")
        else:
            av_advance_leader(room); room["phase"] = "propose"
            log(room, f"队长轮换为 {room['players'][d['leader_idx']]['name']}，请重新组队。")

def av_resolve_quest(room):
    d = room["data"]
    fails = sum(1 for v in d["quest_votes"].values() if not v)
    success = fails < av_fails_needed(room)
    d["quest_results"].append({"quest": d["quest_idx"] + 1, "success": success,
        "fails": fails, "team": [by_id(room, pid)["name"] for pid in d["proposal"]]})
    log(room, f"第 {d['quest_idx'] + 1} 次任务{'成功' if success else '失败'}（{fails} 张失败票）。")
    d["proposal"] = []; d["votes"] = {}; d["quest_votes"] = {}
    successes = sum(1 for r in d["quest_results"] if r["success"])
    failures = len(d["quest_results"]) - successes
    if failures >= 3:
        av_end(room, "evil", "三次任务失败，邪恶阵营获胜！"); return
    if successes >= 3:
        room["phase"] = "assassinate"
        log(room, "三次任务成功！刺客请现身，指出谁是梅林。猜中则邪恶逆转获胜，猜错则正义获胜。")
        return
    finished = d["quest_idx"] + 1
    d["quest_idx"] += 1
    av_advance_leader(room)
    if av_settings(room).get("lady") and finished in (2, 3, 4) and d.get("lady_holder"):
        room["phase"] = "lady"
        holder = by_id(room, d["lady_holder"])
        log(room, f"湖中仙女发动：{holder['name']} 请选择一名玩家查验阵营。")
    else:
        room["phase"] = "propose"
        log(room, f"进入第 {d['quest_idx'] + 1} 次任务，队长是 {room['players'][d['leader_idx']]['name']}。")

def av_pending(room):
    if room["phase"] == "ended": return "游戏结束"
    d = room["data"]; ph = room["phase"]; n = len(room["players"])
    leader = room["players"][d.get("leader_idx", 0)]["name"] if room["players"] else ""
    if ph == "lobby": return f"等待玩家加入（{n}/10，至少 5 人），房主可开始游戏"
    if ph == "reveal":
        w = [pl["name"] for pl in room["players"] if not pl.get("ready")]
        return "等待确认身份：" + ("、".join(w) if w else "全部就绪")
    if ph == "propose":
        need = AV_TEAM_SIZES[n][d["quest_idx"]] if n in AV_TEAM_SIZES else 0
        return f"队长 {leader} 正在挑选 {need} 名队员"
    if ph == "vote":
        w = [pl["name"] for pl in room["players"] if pl["id"] not in d.get("votes", {})]
        return "等待投票：" + ("、".join(w) if w else "统计中")
    if ph == "quest":
        w = [by_id(room, pid)["name"] for pid in d.get("proposal", [])
             if pid not in d.get("quest_votes", {})]
        return "等待队员提交任务票：" + ("、".join(w) if w else "统计中")
    if ph == "lady":
        holder = by_id(room, d.get("lady_holder"))
        return f"湖中仙女：{holder['name'] if holder else ''} 正在选择查验对象"
    if ph == "assassinate": return "刺客正在选择刺杀目标"
    if ph == "ended": return "游戏结束"
    return ""

def av_action(room, me, action, body):
    d = room["data"]; ph = room["phase"]
    is_host = me["id"] == room["host"]
    leader = room["players"][d.get("leader_idx", 0)] if room["players"] else None
    if action == "av_settings":
        if not is_host or ph != "lobby": raise GameError("只有房主可以在大厅修改设置")
        s = av_settings(room)
        for k in AV_DEFAULT_SETTINGS:
            if k in (body.get("settings") or {}): s[k] = bool(body["settings"][k])
        av_validate(room, s); d["settings"] = s; return
    if action == "av_kick":
        if not is_host or ph != "lobby": raise GameError("只有房主可以在大厅移除玩家")
        target = by_id(room, body.get("target"))
        if not target or target["id"] == me["id"]: raise GameError("不能移除该玩家")
        room["players"].remove(target)
        log(room, f"{target['name']} 已被房主移出房间。"); return
    if action == "ready":
        if ph != "reveal": raise GameError("当前阶段不能确认身份")
        me["ready"] = True
        if all(pl.get("ready") for pl in room["players"]):
            room["phase"] = "propose"
            log(room, f"所有人已确认身份。队长 {leader['name']} 请组队。")
        return
    if action == "force_propose":
        if not is_host or ph != "reveal": raise GameError("只有房主可以在此阶段强制进入组队")
        room["phase"] = "propose"
        log(room, f"房主强制进入组队阶段。队长 {leader['name']} 请组队。"); return
    if action == "propose":
        if ph != "propose": raise GameError("当前阶段不能组队")
        if me["id"] != leader["id"]: raise GameError("只有队长可以组队")
        team = body.get("team") or []
        need = AV_TEAM_SIZES[len(room["players"])][d["quest_idx"]]
        if not isinstance(team, list) or len(team) != need or len(set(team)) != need:
            raise GameError(f"本次任务需要恰好 {need} 名队员")
        for pid in team:
            if not by_id(room, pid): raise GameError("队员不在房间内")
        d["proposal"] = list(team); d["votes"] = {}; room["phase"] = "vote"
        names = "、".join(by_id(room, pid)["name"] for pid in team)
        log(room, f"队长 {me['name']} 提议队伍：{names}。请全体投票。"); return
    if action == "vote":
        if ph != "vote": raise GameError("当前阶段不能投票")
        if me["id"] in d["votes"]: raise GameError("你已经投过票了")
        d["votes"][me["id"]] = bool(body.get("approve"))
        if len(d["votes"]) >= len(room["players"]): av_resolve_vote(room)
        return
    if action == "quest":
        if ph != "quest": raise GameError("当前阶段不能执行任务")
        if me["id"] not in d["proposal"]: raise GameError("你不在本次任务队伍中")
        if me["id"] in d["quest_votes"]: raise GameError("你已经提交过任务票了")
        success = bool(body.get("success"))
        if not success and av_alignment(me) == "good":
            raise GameError("正义阵营只能让任务成功")
        d["quest_votes"][me["id"]] = success
        if len(d["quest_votes"]) >= len(d["proposal"]): av_resolve_quest(room)
        return
    if action == "lady":
        if ph != "lady": raise GameError("当前阶段不能使用湖中仙女")
        if me["id"] != d.get("lady_holder"): raise GameError("只有湖中仙女持有者可以查验")
        target = by_id(room, body.get("target"))
        if not target or target["id"] == me["id"]: raise GameError("请选择其他玩家查验")
        if target["id"] in d.get("lady_past", []):
            raise GameError("不能查验曾经持有过湖中仙女的玩家")
        me.setdefault("lady_results", []).append(
            {"name": target["name"], "alignment": av_alignment(target)})
        d["lady_holder"] = target["id"]; d.setdefault("lady_past", []).append(target["id"])
        room["phase"] = "propose"
        log(room, f"{me['name']} 查验了 {target['name']}，湖中仙女传给 {target['name']}。"
                  f"进入第 {d['quest_idx'] + 1} 次任务，队长是 {leader['name']}。")
        return
    if action == "assassinate":
        if ph != "assassinate": raise GameError("当前阶段不能刺杀")
        if me.get("role") != "assassin": raise GameError("只有刺客可以刺杀梅林")
        target = by_id(room, body.get("target"))
        if not target or target["id"] == me["id"]: raise GameError("请选择要刺杀的玩家")
        d["assassin_target"] = target["id"]
        if target.get("role") == "merlin":
            av_end(room, "evil", f"刺客 {me['name']} 刺中了梅林 {target['name']}，邪恶阵营逆转获胜！")
        else:
            av_end(room, "good", f"刺客 {me['name']} 刺杀了 {target['name']}，但对方不是梅林，正义阵营获胜！")
        return
    raise GameError("未知操作")

# ---------- view ----------
def view(room, me):
    g = room["game"]; d = room["data"]
    players = []
    for p in room["players"]:
        v = {"id": p["id"], "name": p["name"], "alive": p["alive"],
             "score": p["score"], "is_host": p["id"] == room["host"],
             "is_me": p["id"] == me["id"]}
        if g == "werewolf":
            v["ready"] = bool(p.get("ready"))
            if p["id"] == me["id"] and p["role"]:
                v["role"] = WW_ROLES[p["role"]][0]
                v["role_desc"] = WW_ROLES[p["role"]][1]
            if me["role"] == "wolf" and p["role"] == "wolf" and p["id"] != me["id"]:
                v["teammate"] = True
            if room["phase"] == "ended" and p["role"]:
                v["role"] = WW_ROLES[p["role"]][0]
        elif g == "undercover":
            if p["id"] == me["id"]: v["word"] = p["word"]
            if not p["alive"] or room["phase"] == "ended":
                v["role"] = UC_LABELS.get(p["role"])
            if room["phase"] == "ended":
                v["word"] = p["word"]
        elif g == "heart":
            if p["id"] != me["id"] or room["phase"] == "ended": v["card"] = p["card"]
            v["revision"] = d.get("card_changes", {}).get(p["id"], 0)
            v["reminded"] = me["id"] in d.get("reminders", {}).get(p["id"], [])
        elif g == "score":
            v["delta"] = p["score"] - d.get("opening", {}).get(p["id"], 0)
        elif g == "avalon":
            d_ = d
            v.update(ready=bool(p.get("ready")),
                     is_leader=(room["players"].index(p) == d_.get("leader_idx")
                                and room["phase"] not in ("lobby", "ended")),
                     has_voted=p["id"] in d_.get("votes", {}),
                     has_quest_voted=p["id"] in d_.get("quest_votes", {}),
                     in_proposal=p["id"] in d_.get("proposal", []),
                     is_lady_holder=(p["id"] == d_.get("lady_holder")
                                     and av_settings(room).get("lady")
                                     and room["phase"] != "lobby"))
            if p["id"] == me["id"] and p.get("role"):
                v["role"] = AV_ROLE_INFO[p["role"]][0]
                v["alignment"] = av_alignment(p)
            if room["phase"] == "ended" and p.get("role"):
                v["role"] = AV_ROLE_INFO[p["role"]][0]
                v["alignment"] = av_alignment(p)
        elif g == "poker":
            v.update(chips=p.get("chips", 0), bet=p.get("bet", 0),
                     blind="小盲" if p["id"] == d.get("sb_id") else "大盲" if p["id"] == d.get("bb_id") else "",
                     in_hand=bool(p.get("in_hand")), folded=bool(p.get("folded")),
                     allin=bool(p.get("allin")),
                     net=p.get("chips", 0) - p.get("buyin", 0),
                     hands_won=p.get("hands_won", 0),
                     is_dealer=(room["players"].index(p) == d.get("dealer_idx")
                                and room["phase"] != "lobby"),
                     is_turn=(d.get("turn") == p["id"] and d.get("hand_active")))
            if p["id"] == me["id"] and p.get("hole"):
                v["hole"] = p["hole"]
                if d.get("hand_active") and len(d.get("board", [])) >= 3:
                    v["private_hand"] = pk_eval(p["hole"] + d["board"])[1]
                    v["private_best"] = pk_best_five(p["hole"] + d["board"])
            reveals = (d.get("result") or {}).get("reveals", {})
            if p["id"] in reveals:
                v["hole"] = reveals[p["id"]]["hole"]
                v["hand_name"] = reveals[p["id"]]["hand"]
            if d.get("result") and p.get("in_hand"):
                v["hand_delta"] = v["net"] - p.get("at_deal", 0)
        players.append(v)
    out = {"code": room["code"], "game": g, "game_name": GAMES[g]["name"],
           "phase": room["phase"], "day": room.get("day", 1),
           "winner": room.get("winner"), "log": room["log"][-30:],
           "players": players, "me_id": me["id"],
           "is_host": me["id"] == room["host"],
           "min": GAMES[g]["min"], "max": GAMES[g]["max"]}
    if g in ("werewolf", "undercover"):
        out["last_ballot"] = d.get("last_ballot")
        out["ballots"] = d.get("ballots", [])
        out["runoff"] = d.get("runoff", [])
        out["votes_count"] = len(d.get("votes", {}))
        out["alive_count"] = len(alive_players(room))
        if me["id"] in d.get("votes", {}):
            out["my_vote"] = d["votes"][me["id"]]
    if g == "werewolf":
        if room["phase"] == "lobby" and GAMES[g]["min"] <= len(players) <= GAMES[g]["max"]:
            lineup = ww_setup(len(players))
            out["lineup"] = [{"role": WW_ROLES[role][0], "count": lineup.count(role)}
                             for role in dict.fromkeys(lineup)]
        if me["role"] == "guard": out["last_guard"] = d.get("last_guard")
        out["dawn"] = d.get("dawn", [])
        if me["role"] == "seer":
            out["seer_result"] = d.get("seer_result")
            out["checks"] = d.get("checks", [])[-12:]
        if me["role"] == "witch":
            out["witch"] = {"save": d.get("witch_save"), "poison": d.get("witch_poison"),
                            "can_save": bool(d.get("witch_save") and d["night"].get("wolf_target")
                                             and (room["day"] == 1 or d["night"]["wolf_target"] != me["id"])),
                            "tonight_target": (by_id(room, d.get("night", {}).get("wolf_target")) or {}).get("name")
                            if room["phase"] == "night_witch" else None}
        if me["role"] == "wolf" and room["phase"] == "night_wolf":
            out["pack"] = dict(d.get("night", {}).get("wolf_votes", {}))
            out["wolf_votes"] = {by_id(room, k)["name"]: (by_id(room, v) or {}).get("name")
                                 for k, v in d.get("night", {}).get("wolf_votes", {}).items()}
        out["hunter_id"] = d.get("hunter") if room["phase"] == "hunter" else None
    if g == "undercover":
        out["round"] = d.get("round", 1)
        out["clues"] = d.get("clues", [])
        if room["phase"] == "describe":
            order = uc_speakers(room)
            out["speaker"] = order[d["speaker"]]["id"]
            out["up_next"] = [p["id"] for p in order[d["speaker"]+1:]]
            out["spoken"] = d["speaker"]
        if room["phase"] == "last_guess":
            out["guesser"] = d["guesser"]
    if g == "truth":
        out["current"] = d.get("current"); out["card"] = d.get("card"); out["kind"] = d.get("kind")
        out["round"] = d.get("round", 0)
        out["drawn"] = d.get("drawn", [])
        out["completed"] = d.get("completed", 0)
        out["memories"] = d.get("memories", [])
        if d.get("question"):
            out["sync"] = {"question": d["question"], "can_answer": me["id"] in d["voters"],
                           "mine": d["choices"].get(me["id"]), "count": len(d["choices"]),
                           "can_reveal": bool(d["current"] in d["choices"] and len(d["choices"]) >= 2)
                                         if me["id"] == room["host"] else False,
                           "size": len(d["voters"]), "result": d.get("reveal"),
                           "synced": d["synced"], "answered": d["answered"]}
    if g == "heart":
        out["last_hit"] = d.get("last_hit")
        out["hits"] = d.get("hits", [])
        start = d.get("dismissed", {}).get(me["id"], 0)
        out["reminders"] = d.get("reminders", {}).get(me["id"], [])[start:]
        out["can_swap"] = (d.get("settings", {}).get("redraw") == "once"
                           and me["id"] not in d.get("swapped", set()))
    if g in ("heart", "truth", "score", "undercover", "werewolf"):
        out["settings"] = d.get("settings", {})
    if room["phase"] == "ended" and "winner_key" in d:
        out["winner_key"] = d["winner_key"]
    if g == "score":
        out["round"] = d.get("round", 1)
        out["rounds"] = d.get("rounds", [])[-8:]
        out["archive"] = d.get("rounds", [])[:-8]
        out["version"] = d.get("version", 0)
        out["undo_label"] = d["history"][-1]["label"] if d.get("history") else None
    if g == "avalon":
        n = len(room["players"])
        out["avalon"] = {
            "settings": av_settings(room),
            "pending": av_pending(room),
            "quest_idx": d.get("quest_idx", 0),
            "team_sizes": AV_TEAM_SIZES.get(n, []),
            "team_size": (AV_TEAM_SIZES[n][d.get("quest_idx", 0)]
                          if n in AV_TEAM_SIZES and room["phase"] not in ("lobby", "ended") else None),
            "fails_needed": av_fails_needed(room) if n >= 5 else 1,
            "reject_count": d.get("reject_count", 0),
            "proposal": d.get("proposal", []),
            "decisions": d.get("decisions", []),
            "quest_results": d.get("quest_results", []),
            "win_reason": d.get("win_reason"),
            "evil_count": AV_EVIL_COUNT.get(n),
            "knowledge": av_knowledge(room, me),
            "my_role_key": me.get("role"),
            "lady_results": me.get("lady_results", []),
            "lady_holder": d.get("lady_holder"),
            "lady_past": d.get("lady_past", []),
        }
    if g == "poker":
        s = pk_settings(room)
        out["poker"] = {
            "settings": s, "board": d.get("board", []),
            "street": d.get("street"), "street_cn": PK_STREET_CN.get(d.get("street"), ""),
            "pot": pk_pot(room), "current_bet": d.get("current_bet", 0),
            "min_raise_to": d.get("current_bet", 0) + d.get("min_raise", s["bb"]),
            "hand_no": d.get("hand_no", 0), "hand_active": bool(d.get("hand_active")),
            "hand_id": d.get("hand_id"), "step": d.get("step", 0),
            "paused": bool(d.get("paused")), "turn": d.get("turn"),
            "turn_name": (by_id(room, d.get("turn")) or {}).get("name"),
            "turn_elapsed": now() - d.get("turn_started", now()) if d.get("hand_active") else 0,
            "last_action": d.get("last_action", ""),
            "result": ({"pots": d["result"]["pots"]} if d.get("result") else None),
            "to_call": max(0, d.get("current_bet", 0) - me.get("bet", 0)),
            "my_chips": me.get("chips", 0), "my_bet": me.get("bet", 0),
            "can_raise": bool(d.get("turn") == me["id"] and pk_can_raise(room, me)),
        }
    return out

def handle_action(room, me, action, body):
    if action == "start":
        if me["id"] != room["host"]: raise GameError("只有房主能开始")
        if room["phase"] not in ("lobby", "ended"): raise GameError("游戏进行中")
        start_game(room); return
    if action == "back_lobby":
        if me["id"] != room["host"]: raise GameError("只有房主能操作")
        room["phase"] = "lobby"; room["winner"] = None
        room["data"] = {"settings": room["data"]["settings"]} if "settings" in room["data"] else {}
        room["log"] = []
        for p in room["players"]:
            p.update(alive=True, role=None, word=None, card=None, ready=False, lady_results=[],
                     chips=0, buyin=0, bet=0, total_bet=0, hole=[], in_hand=False,
                     folded=False, allin=False, hands_won=0, score=0)
        return
    if room["game"] == "avalon" and action in ("av_settings", "av_kick"):
        av_action(room, me, action, body); return
    if room["game"] == "poker" and action in ("poker_settings", "kick", "pause", "rebuy", "next_hand"):
        pk_action(room, me, action, body); return
    if room["phase"] in ("lobby", "ended"):
        raise GameError("游戏还没开始")
    if room["game"] == "avalon": av_action(room, me, action, body)
    elif room["game"] == "poker": pk_action(room, me, action, body)
    elif room["game"] == "werewolf": ww_action(room, me, action, body)
    elif room["game"] == "undercover": uc_action(room, me, action, body)
    else: other_action(room, me, action, body)
