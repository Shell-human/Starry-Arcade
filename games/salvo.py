"""Physics shared by artillery shots and aim search. See static/js/art_path.js.

Paths are sampled at 50 Hz. Between two samples we sweep the terrain and
nearby units, so high power shots still collide with a narrow crest.
"""

from __future__ import annotations

import math
import random

W, H = 800, 440
GRAVITY = 260.0
SHEAR = 124
AMMO_INFO = {
    "normal": {"name": "普通炮弹", "dmg": 32, "radius": 34, "count": 999},
    "triple": {"name": "三叉散弹", "dmg": 20, "radius": 24, "count": 3},
    "nuke": {"name": "超级核弹", "dmg": 55, "radius": 64, "count": 1},
    "drill": {"name": "穿地弹", "dmg": 30, "radius": 44, "count": 2},
}


def terrain(mode, rng=random):
    if mode == "lunar":
        pits = [(x + rng.randint(-18, 18), rng.randint(54, 80)) for x in (98, 255, 410, 555, 710)]
        phase = rng.random() * math.tau
        result = []
        for x in range(W):
            y = 265 + 18 * math.sin(x * 0.019 + phase)
            for cx, radius in pits:
                d = abs(x - cx) / radius
                if d < 1:
                    y += (1 - d * d) * 44
                y -= math.exp(-(((d - 1) / 0.21) ** 2)) * 17
            result.append(int(y))
        return result
    a, b, c = (rng.random() * math.tau for _ in range(3))
    result = []
    for x in range(W):
        if mode == "aurora":
            # Staggered flanks of a mountain pass with a high central ridge.
            y = (
                288
                - 76 * math.exp(-(((x - 400) / 93) ** 2))
                + 27 * math.cos(x * 0.022 + a)
                + 10 * math.cos(x * 0.047 + b)
            )
            y += 11 * math.sin(x * 0.008 + c)
        elif mode == "tide":
            # A low inlet in the middle is the first area to flood.
            y = (
                267
                + 64 * math.exp(-(((x - 400) / 151) ** 2))
                + 27 * math.sin(x * 0.019 + b)
                + 10 * math.sin(x * 0.034 + a)
            )
            y += 10 * math.sin(x * 0.0085 + c)
        else:
            y = (
                265
                + math.sin(x * 0.0085 + a) * 60
                + math.sin(x * 0.021 + b) * 26
                + math.sin(x * 0.044 + c) * 9
            )
        result.append(int(max(158, min(380, y))))
    return result


def trace(land, units, gravity, wind, upper, sx, sy, angle, power, ammo, *, record=True):
    rad = math.radians(angle)
    speed = 140 + 4.9 * power
    vx, vy = math.cos(rad) * speed, -math.sin(rad) * speed
    x, y = float(sx), float(sy) - 14
    pts = [[round(x, 1), round(y, 1)]] if record else []
    left = 31.0 if ammo == "drill" else 0.0
    exploded = gone = False
    direct = None
    active = [(p["id"], p["x"], p["y"] - 10, p["x"] == sx) for p in units if p["alive"]]
    low = min(min(land), min((p[2] - 16 for p in active), default=H))
    outside = False
    for _ in range(450):
        vx += (upper if y < SHEAR else wind) * 0.02
        vy += gravity * 0.02
        dx, dy = vx * 0.02, vy * 0.02
        if max(y, y + dy) < low:
            x += dx
            y += dy
            outside = True
        else:
            n = max(1, math.ceil(max(abs(dx), abs(dy))))
            ix, iy = dx / n, dy / n
            dist = math.hypot(ix, iy)
            nearby = [
                p for p in active if abs(p[1] - x) < 16 + abs(dx) and abs(p[2] - y) < 16 + abs(dy)
            ]
            for _ in range(n):
                x += ix
                y += iy
                if not outside and (x - sx) ** 2 + (y - sy + 14) ** 2 > 22**2:
                    outside = True
                for pid, ux, uy, own in nearby:
                    if (not own or outside) and (ux - x) ** 2 + (uy - y) ** 2 <= 16**2:
                        exploded = True
                        direct = pid
                        break
                if exploded:
                    break
                if 0 <= x < W and y >= land[int(x)]:
                    left -= dist
                    if left <= 0:
                        exploded = True
                        break
                if y > H + 40:
                    gone = True
                    break
        if record:
            pts.append([round(x, 1), round(y, 1)])
        if gone or exploded or x < -25 or x > W + 25:
            break
    return dict(
        pts=pts,
        exploded=exploded,
        hx=round(x, 1),
        hy=round(y, 1),
        ammo=ammo,
        rad=AMMO_INFO[ammo]["radius"],
        direct=direct,
    )


def choose_shot(game, pid, level, chooser=random):
    """A coarse range search, followed by a few small adjustments. The same
    shot budgets, team damage, gravity and inventory apply to human and AI."""
    me = game.units[pid]
    sx, sy = me["x"], me["y"]
    candidates = [p for p in game.units.values() if p["alive"] and p["side"] != me["side"]]
    target = min(
        candidates, key=lambda p: p["hp"] * 0.35 + abs(p["x"] - sx) * 0.04 + chooser.random() * 25
    )
    left = target["x"] < sx
    dist = abs(target["x"] - sx)
    choose = chooser.random()
    if dist > 102 and me["ammo"]["nuke"] and choose < 0.29:
        ammo = "nuke"
    elif dist < 390 and me["ammo"]["triple"] and choose < 0.5:
        ammo = "triple"
    elif me["ammo"]["drill"] and choose < 0.62:
        ammo = "drill"
    else:
        ammo = "normal"

    allies = [p for p in game.units.values() if p["alive"] and p["side"] == me["side"]]

    def score(a, v):
        res = trace(
            game.terrain,
            game.units.values(),
            game.gravity,
            game.wind,
            game.upper,
            sx,
            sy,
            a,
            v,
            ammo,
            record=False,
        )
        x, y = res["hx"], res["hy"]
        cost = math.hypot(x - target["x"], y - target["y"] + 9)
        if not res["exploded"]:
            cost += 500
        if res.get("direct") in [p["id"] for p in candidates]:
            cost -= 55
        if any(math.hypot(x - q["x"], y - q["y"] + 10) < res["rad"] + 14 for q in allies):
            cost += 150
        return cost

    trials = []
    for _ in range({"easy": 12, "club": 20, "pro": 30}[level]):
        a = chooser.uniform(24, 78)
        v = chooser.uniform(15, 100)
        if chooser.random() < 0.7:
            # Use the flat-ground range as a starting point; still judge by
            # the simulated wind and the terrain in front of the barrel.
            speed = math.sqrt(dist * game.gravity / max(0.1, math.sin(2 * math.radians(a))))
            v = min(100, max(15, (speed - 140) / 4.9 + chooser.uniform(-14, 13)))
        if left:
            a = 180 - a
        trials.append((score(a, v), a, v))
    best, a, v = min(trials)
    for i in range({"easy": 0, "club": 4, "pro": 10}[level]):
        f = 1.0 - i / 13
        angle = max(4, min(176, a + chooser.uniform(-6, 6) * f))
        power = max(15, min(100, v + chooser.uniform(-9, 9) * f))
        cost = score(angle, power)
        if cost < best:
            best, a, v = cost, angle, power
    jitter = {"easy": 5, "club": 2.4, "pro": 1.05}[level]
    return dict(
        ammo=ammo,
        angle=round(a + chooser.uniform(-jitter, jitter), 1),
        power=round(max(15, min(100, v + chooser.uniform(-jitter, jitter))), 1),
    )
