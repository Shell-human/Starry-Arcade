"""Game catalog registry mapping game_id -> metadata & factory (all games and tools unified natively)."""
from __future__ import annotations
from typing import Any, Callable, Dict, List, Optional

from games.base import BaseGame

CATEGORIES: List[Dict[str, str]] = [
    {"id": "cards", "name": "棋牌益智", "icon": "🃏", "desc": "棋牌与策略桌游，支持 AI 补位和好友对局"},
    {"id": "party", "name": "脑洞派对", "icon": "🎨", "desc": "远程语音开黑神作，画画/猜词/互坑笑果拉满"},
    {"id": "arcade", "name": "实时动作", "icon": "🕹️", "desc": "60fps 流畅对战，同时适配 PC 键鼠与手机触屏摇杆"},
    {"id": "classic", "name": "线下聚会 & 推理", "icon": "🎭", "desc": "原版阿瓦隆、狼人杀、谁是卧底等已原生融合进统一大厅"},
]

CATALOG: List[Dict[str, Any]] = [
    {'id': 'webracing', 'cat': 'arcade', 'icon': '🏎️', 'name': '桌面飞车', 'desc': '六张赛道，竞速、集星和淘汰', 'min': 1, 'max': 4, 'ai': False, 'fresh': True},
    {'id': 'mahjong', 'cat': 'cards', 'icon': '🀄', 'name': '四川麻将', 'desc': '换三张，定缺，血战到底', 'min': 4, 'max': 4, 'ai': True, 'fresh': True},
    {'id': 'drones', 'cat': 'arcade', 'icon': '🚁', 'name': '无人机前线', 'desc': '陆空编队，迷雾侦察与占点', 'min': 1, 'max': 4, 'ai': True, 'fresh': True},
    {'id': 'billiards', 'cat': 'arcade', 'icon': '🎱', 'name': '3D 台球', 'desc': '瞄准、控力，挑战花式走位', 'min': 1, 'max': 2, 'ai': True, 'fresh': True},
    {'id': 'guandan', 'cat': 'cards', 'icon': '🃏', 'name': '掼蛋', 'desc': '两两搭档，逢人配，争上游', 'min': 4, 'max': 4, 'ai': True, 'fresh': True},
    {'id': 'encrypto', 'cat': 'party', 'icon': '📻', 'name': '暗号截听', 'desc': '编暗号，截听对方频道', 'min': 4, 'max': 8, 'ai': False, 'fresh': True},
    {'id': 'webtennis', 'cat': 'arcade', 'icon': '🎾', 'name': '街机网球', 'desc': '三种球场，隔网对决或合作连拍', 'min': 1, 'max': 2, 'ai': False, 'fresh': True},
    {'id': 'websoccer', 'cat': 'arcade', 'icon': '⚽', 'name': '像素足球', 'desc': '直塞破门、抢金球或点球决胜', 'min': 1, 'max': 2, 'ai': False, 'fresh': True},
    {'id': 'hex', 'cat': 'cards', 'icon': '🔷', 'name': '六贯棋', 'desc': '突破封锁，连通同色两边', 'min': 2, 'max': 2, 'ai': True, 'fresh': True},
    {'id': 'icepop', 'cat': 'arcade', 'icon': '\U0001fae7', 'name': '冰泡对决', 'desc': '同色消除，连锁进攻', 'min': 1, 'max': 20, 'ai': True, 'fresh': True},
    {'id': 'fibfinder', 'cat': 'party', 'icon': '🎭', 'name': '真假答案', 'desc': '编个假答案，骗过所有人', 'min': 3, 'max': 12, 'ai': False, 'fresh': True},
    {'id': 'pitparty', 'cat': 'arcade', 'icon': '🏁', 'name': '分屏卡丁车', 'desc': '漂移蓄能，冲向终点', 'min': 1, 'max': 4, 'ai': True, 'fresh': True},
    {'id': 'chess', 'cat': 'cards', 'icon': '♞', 'name': '国际象棋', 'desc': '王车易位，识破对手的杀招', 'min': 2, 'max': 2, 'ai': True, 'fresh': True},
    {'id': 'magic', 'cat': 'cards', 'icon': '🔮', 'name': '魔法出包', 'desc': '看对方的石头，猜自己的咒语', 'min': 2, 'max': 5, 'ai': True, 'fresh': True},
    {'id': 'island', 'cat': 'cards', 'icon': '🏝️', 'name': '卡旦岛', 'desc': '修路建村，交换资源拓荒', 'min': 2, 'max': 4, 'ai': True, 'fresh': True},
    {'id': 'gems', 'cat': 'cards', 'icon': '💎', 'name': '宝石商会', 'desc': '积累宝石，经营你的商会', 'min': 2, 'max': 4, 'ai': True, 'fresh': True},
    # 1. 棋牌益智
    {
        "id": "uno", "cat": "cards", "icon": "🟥", "name": "UNO",
        "desc": "2–10人 · +2/+4 互坑反转，可加 AI", "min": 2, "max": 10, "ai": True,
    },
    {
        "id": "doudizhu", "cat": "cards", "icon": "🀄", "name": "斗地主",
        "desc": "3人 · 叫分/炸弹/王炸/春天，可加 AI 补位", "min": 3, "max": 3, "ai": True,
    },
    {
        "id": "poker", "cat": "cards", "icon": "🃏", "name": "德州扑克",
        "desc": "2–9人 · 虚拟筹码，可选涨盲和 AI 补位", "min": 2, "max": 9, "ai": True,
    },
    {
        "id": "blackjack", "cat": "cards", "icon": "🂡", "name": "21点 Blackjack",
        "desc": "1–7人 · 同桌下注要牌加倍，虚拟筹码", "min": 1, "max": 7, "ai": False,
    },
    {
        "id": "board", "cat": "cards", "icon": "♟️", "name": "经典棋类大厅",
        "desc": "2人 · 五子棋/中国象棋/四子棋/黑白棋/海战棋 房内一键切换",
        "min": 2, "max": 2, "ai": True,
        "subgames": ["gomoku", "xiangqi", "connect4", "othello", "battleship"],
    },
    {
        "id": "minesweeper", "cat": "cards", "icon": "💣", "name": "多人联机扫雷",
        "desc": "1–12人 · 合作排雷 / 竞速抢分双模式", "min": 1, "max": 12, "ai": False,
    },

    # 2. 脑洞派对
    {
        "id": "draw_guess", "cat": "party", "icon": "🎨", "name": "你画我猜",
        "desc": "2–12人 · 实时同步笔迹 + 自定义朋友梗词库", "min": 2, "max": 12, "ai": False,
    },
    {
        "id": "gartic", "cat": "party", "icon": "📞", "name": "画画传声筒",
        "desc": "2–12人 · 写句→画画→猜句，放映厅回放歪楼", "min": 2, "max": 12, "ai": False,
    },
    {
        "id": "codenames", "cat": "party", "icon": "🕵️", "name": "行动代号",
        "desc": "2–12人 · 红蓝对抗，队长提示词避开杀手", "min": 2, "max": 12, "ai": False,
    },
    {
        "id": "bombparty", "cat": "party", "icon": "🧨", "name": "词语拆弹",
        "desc": "2–10人 · 限时打词/成语接龙，超时引爆", "min": 2, "max": 10, "ai": True,
    },
    {
        "id": "wavelength", "cat": "party", "icon": "📡", "name": "波长",
        "desc": "2–12人 · 光谱仪猜队友心意，极其适合互杠", "min": 2, "max": 12, "ai": False,
    },

    # 3. 实时动作
    {
        "id": "tetris", "cat": "arcade", "icon": "🧱", "name": "俄罗斯方块大逃杀",
        "desc": "1–8 人 · 消行对战、竞速和挖掘，可挑战今日同题", "min": 1, "max": 8, "ai": True,
    },
    {
        "id": "bomberman", "cat": "arcade", "icon": "💥", "name": "泡泡堂 / 炸弹人",
        "desc": "2–6人 · 过弯辅助/连锁引爆/道具/螺旋缩圈，可加 AI", "min": 2, "max": 6, "ai": True,
    },
    {
        "id": "snake", "cat": "arcade", "icon": "🐍", "name": "贪吃蛇竞技场",
        "desc": "2–8人 · 自由转向，经典竞技、星核追逐、珍珠速递", "min": 2, "max": 8, "ai": True,
    },
    {
        "id": "tank", "cat": "arcade", "icon": "🛡️", "name": "联机坦克大战",
        "desc": "2–6人 · 三种战车、四片战场，反弹射击与能量护送", "min": 2, "max": 6, "ai": True,
    },
    {
        "id": "artillery", "cat": "arcade", "icon": "🎯", "name": "弹弹堂炮战",
        "desc": "2–6 人 · 四种战场，个人或组队炮战，可切换瞄准辅助", "min": 2, "max": 6, "ai": True,
    },

    # 4. 线下聚会 & 推理（原生集成，无需跳 legacy）
    {
        "id": "avalon", "cat": "classic", "icon": "🏰", "name": "阿瓦隆",
        "desc": "5–10人 · 梅林/派西维尔/莫甘娜/刺客/湖中仙女 完整版", "min": 5, "max": 10, "ai": False,
    },
    {
        "id": "werewolf", "cat": "classic", "icon": "🐺", "name": "狼人杀",
        "desc": "6–15人 · 系统当法官，守卫/狼人/女巫/预言家/猎人", "min": 6, "max": 15, "ai": False,
    },
    {
        "id": "undercover", "cat": "classic", "icon": "🔎", "name": "谁是卧底",
        "desc": "4–15人 · 发词轮流描述，投票揪出卧底", "min": 4, "max": 15, "ai": False,
    },
    {
        "id": "heart", "cat": "classic", "icon": "💘", "name": "害你在心口难开",
        "desc": "3–15人 · 头顶隐藏题卡，诱导别人中招", "min": 3, "max": 15, "ai": False,
    },
    {
        "id": "truth", "cat": "classic", "icon": "🎲", "name": "真心话大冒险",
        "desc": "2–20人 · 抽人选卡，真心话/大冒险", "min": 2, "max": 20, "ai": False,
    },
    {
        "id": "score", "cat": "classic", "icon": "🏆", "name": "通用记分板",
        "desc": "2–20人 · 麻将/扑克/桌游 实时同步记分", "min": 2, "max": 20, "ai": False,
    },
    {
        "id": "tools", "cat": "classic", "icon": "🧰", "name": "聚会小工具",
        "desc": "骰子 · 抛硬币 · 大转盘 · 抽签分组（免建房即用）", "min": 1, "max": 20, "ai": False,
        "client_only": True,
    },
]

GAME_MAP: Dict[str, Dict[str, Any]] = {g["id"]: g for g in CATALOG}
CLASSIC_IDS = {"avalon", "werewolf", "undercover", "poker", "heart", "truth", "score"}


def get_factory(game_id: str) -> Callable[[Any, Optional[Dict[str, Any]]], BaseGame]:
    if game_id == "webracing":
        from games.sports import WebRacingGame
        return WebRacingGame
    if game_id == "mahjong":
        from games.desk import MahjongGame
        return MahjongGame
    if game_id == "drones":
        from games.arena import DronesGame
        return DronesGame
    if game_id == "billiards":
        from games.arena import PoolGame
        return PoolGame
    if game_id == "guandan":
        from games.desk import GuandanGame
        return GuandanGame
    if game_id == "encrypto":
        from games.partyplus import EncryptoGame
        return EncryptoGame
    if game_id == "webtennis":
        from games.sports import WebTennisGame
        return WebTennisGame
    if game_id == "websoccer":
        from games.sports import WebSoccerGame
        return WebSoccerGame
    if game_id == "hex":
        from games.arena import HexGame
        return HexGame
    if game_id == "icepop":
        from games.arena import IceGame
        return IceGame
    if game_id == "fibfinder":
        from games.partyplus import FibFinderGame
        return FibFinderGame
    if game_id == "pitparty":
        from games.partyplus import PitPartyGame
        return PitPartyGame
    if game_id == "chess":
        from games.desk import ChessGame
        return ChessGame
    if game_id == "magic":
        from games.desk import MagicGame
        return MagicGame
    if game_id == "island":
        from games.desk import IslandGame
        return IslandGame
    if game_id == "gems":
        from games.desk import GemsGame
        return GemsGame
    if game_id in CLASSIC_IDS:
        from games.classic_party import make_classic_factory
        return make_classic_factory(game_id)
    if game_id == "uno":
        from games.uno import UnoGame
        return UnoGame
    if game_id == "doudizhu":
        from games.desk import LandlordGame
        return LandlordGame
    if game_id == "blackjack":
        from games.blackjack import BlackjackGame
        return BlackjackGame
    if game_id == "board":
        from games.boards import BoardHallGame
        return BoardHallGame
    if game_id == "minesweeper":
        from games.minesweeper import MinesweeperGame
        return MinesweeperGame
    if game_id == "draw_guess":
        from games.draw_guess import DrawGuessGame
        return DrawGuessGame
    if game_id == "gartic":
        from games.gartic import GarticGame
        return GarticGame
    if game_id == "codenames":
        from games.codenames import CodenamesGame
        return CodenamesGame
    if game_id == "bombparty":
        from games.bombparty import BombPartyGame
        return BombPartyGame
    if game_id == "wavelength":
        from games.wavelength import WavelengthGame
        return WavelengthGame
    if game_id == "tetris":
        from games.tetris import TetrisGame
        return TetrisGame
    if game_id == "bomberman":
        from games.bomberman import BombermanGame
        return BombermanGame
    if game_id == "snake":
        from games.snake import SnakeGame
        return SnakeGame
    if game_id == "tank":
        from games.tank import TankGame
        return TankGame
    if game_id == "artillery":
        from games.artillery import ArtilleryGame
        return ArtilleryGame
    raise ValueError(f"Unknown game_id: {game_id}")


def public_catalog() -> Dict[str, Any]:
    return {"categories": CATEGORIES, "games": CATALOG}
