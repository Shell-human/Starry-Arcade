"""Ball layouts, aiming geometry and the three offline opponents."""

import math
import random

POCKETS = [(x, y) for x in (0, 420, 840) for y in (0, 420)]
SPOTS = {16: (166, 303), 17: (166, 117), 18: (166, 210), 19: (420, 210), 20: (575, 210), 21: (765, 210)}
DRILLS = {
    "straight": [(0, 290, 145), (1, 710, 355), (2, 570, 135), (3, 136, 315)],
    "line": [(0, 205, 180), (1, 471, 88), (2, 471, 149), (3, 471, 210), (4, 471, 271), (5, 471, 332)],
    "rail": [(0, 179, 264), (1, 687, 34), (2, 808, 281), (3, 576, 399), (4, 196, 73)],
}


def layout(mode, drill="rack"):
    if mode == "practice" and drill in DRILLS:
        return [list(item) for item in DRILLS[drill]]
    balls = [[0, 207, 210]]
    if mode == "snooker":
        # Leave both the blue and the baulk colors out of the opening line.
        balls = [[0, 132, 150]] + [[n, *v] for n, v in SPOTS.items()]
    rack = {
        "nine": [1, 4, 7, 6, 9, 3, 8, 2, 5],
        "short": [1, 2, 3],
        "snooker": [1, 2, 3, 4, 5, 6],
    }.get(mode, [1, 9, 2, 10, 8, 3, 4, 12, 5, 11, 6, 13, 7, 14, 15])
    rows = {"nine": [1, 2, 3, 2, 1], "short": [1, 2], "snooker": [1, 2, 3]}.get(mode, [1, 2, 3, 4, 5])
    for i, k in enumerate(rows):
        for j in range(k):
            balls.append([rack.pop(0), 608 + 17.55 * i, 210 + 20.2 * (j - (k - 1) * 0.5)])
    return balls


def free(balls, x, y, omit=0):
    return (
        10 <= x <= 830
        and 10 <= y <= 410
        and not any((x - u) ** 2 + (y - v) ** 2 < 20.05**2 for n, u, v in balls if n != omit)
        and all((x - u) ** 2 + (y - v) ** 2 >= 25**2 for u, v in POCKETS)
    )


def respot(balls, n, where=None):
    spot = where or SPOTS[n]
    spots = [spot]
    if n > 15:
        spots.extend(v for v in reversed(SPOTS.values()) if v != spot)
    x, y = spot
    for p, q in spots:
        if free(balls, p, q, -1):
            balls.append([n, p, q])
            return
    # Reproducible fallback rather than throwing the ball to a random location.
    for i in range(1, 830):
        for px in (x + i, x - i):
            if free(balls, px, y, -1):
                balls.append([n, px, y])
                return
    raise ValueError("no space to reset ball")


def white(balls):
    return next((x, y) for n, x, y in balls if n == 0)


def blocked(balls, p, q, x, y, n):
    dx = x - p
    dy = y - q
    scale = max(0.01, dx * dx + dy * dy)
    for m, bx, by in balls:
        if m and m != n:
            t = min(1, max(0, ((bx - p) * dx + (by - q) * dy) / scale))
            if (p + t * dx - bx) ** 2 + (q + t * dy - by) ** 2 < 20.0**2:
                return True
    return False


def paths(balls, allowed, cue=None):
    """Rank reachable pocket lines. Score is a cost; under 2000 is a direct pot."""
    cx, cy = cue or white(balls)
    opts = []
    for n, x, y in balls:
        if n not in allowed:
            continue
        span = math.hypot(x - cx, y - cy)
        direct = math.atan2(y - cy, x - cx)
        vx, vy = math.cos(direct), math.sin(direct)
        contact = (x - 20 * vx, y - 20 * vy)
        obstruction = blocked(balls, cx, cy, *contact, n)
        opts.append(
            ((5400 if obstruction else 2500) + span, direct, min(0.83, 0.55 + span / 3000), n, None)
        )
        # Mirror the target for a one-rail escape when straight contact is blocked.
        if obstruction:
            for center, edge in ((0, 10), (0, 830), (1, 10), (1, 410)):
                c = (cx, cy)
                aim = [x, y]
                # The rail retains 78% of normal velocity. Tangential
                # velocity is preserved on a centre-ball safety shot.
                aim[center] = edge + (edge - aim[center]) / 0.78
                div = aim[center] - c[center]
                if abs(div) < 1:
                    continue
                v = (edge - c[center]) / div
                tx, ty = cx + (aim[0] - cx) * v, cy + (aim[1] - cy) * v
                if (
                    not free(balls, tx, ty)
                    or blocked(balls, cx, cy, tx, ty, n)
                    or blocked(balls, tx, ty, x, y, n)
                ):
                    continue
                a = math.atan2(ty - cy, tx - cx)
                opts.append((3600 + math.dist((tx, ty), (x, y)), a, 0.86, n, None))
        for px, py in POCKETS:
            dist = math.hypot(px - x, py - y) or 1
            ux, uy = (px - x) / dist, (py - y) / dist
            gx, gy = x - 20 * ux, y - 20 * uy
            if not (10 <= gx <= 830 and 10 <= gy <= 410):
                continue
            a = math.atan2(gy - cy, gx - cx)
            cosine = math.cos(a) * ux + math.sin(a) * uy
            if cosine < 0.32 or blocked(balls, cx, cy, gx, gy, n) or blocked(balls, x, y, px, py, n):
                continue
            if px == 420 and abs(uy) < 0.44:
                continue
            length = math.hypot(gx - cx, gy - cy)
            # A half-ball cut transfers less energy than a straight pot.
            power = min(0.95, 0.24 + length / 2850 + (math.sqrt(dist) / 91 + 0.028) / max(0.42, cosine))
            score = 0.85 * length + dist + (1 - cosine) * 560 + (110 if px == 420 else 0)
            opts.append((score, a, power, n, (px, py)))
    return sorted(opts, key=lambda row: row[0])


def setup_hand(balls, allowed):
    options = []
    for n, x, y in balls:
        if n not in allowed:
            continue
        for px, py in POCKETS:
            d = max(1, math.hypot(px - x, py - y))
            if blocked(balls, x, y, px, py, n):
                continue
            for distance in [140, 75]:
                u = x + (x - px) * distance / d
                v = y + (y - py) * distance / d
                if free(balls, u, v) and not blocked(balls, u, v, x, y, n):
                    options.append((d + abs(140 - distance), u, v))
    return min(options)[1:] if options else white(balls)


def plan(balls, allowed, level, opening=False, rng=random, fouls=0):
    options = paths(balls, allowed)
    if not options:
        raise ValueError("missing target ball")
    if opening and len(balls) > 1 and all(n <= 15 for n, _, _ in balls):
        return (rng.uniform(-0.004, 0.004) if level != "pro" else 0), {
            "easy": 0.72,
            "club": 0.84,
            "pro": 1.0,
        }[level]
    chosen = options[0]
    if fouls and len(options) > 1:
        viable = [v for v in options if v[0] < 3400] or options
        chosen = viable[min(len(viable) - 1, fouls)]
    if level == "easy" and len(options) > 1 and rng.random() < 0.54:
        chosen = rng.choice(options[:3])
    err = {"easy": 0.0093, "club": 0.0026, "pro": 0.00042}[level]
    # Two failed escapes in a row can otherwise repeat forever after
    # identical respots. Change the leave AND the contact point.
    if fouls >= 2:
        return chosen[1] + rng.uniform(-0.045, 0.045), rng.uniform(0.56, 0.94)
    power = chosen[2] * (0.81 if fouls and chosen[0] < 2100 else 1)
    return chosen[1] + rng.uniform(-err, err), min(1, power + rng.uniform(-err * 5, err * 5))


def aim_info(balls, allowed, is_start, mode):
    """Give both sides the same initial legal direction; coaching is optional."""
    options = paths(balls, allowed)
    if not options:
        return dict(angle=0)
    target = options[0]
    n = target[3]
    x, y = next((x, y) for i, x, y in balls if i == n)
    cx, cy = white(balls)
    angle = math.atan2(y - cy, x - cx)
    if (
        is_start
        and (cx, cy) == (207, 210)
        and mode != "snooker"
        and len(balls) >= 4
        and any(i == 1 and x == 608 for i, x, y in balls)
    ):
        angle = 0
    elif target[0] >= 3500:
        angle = target[1]
    result = dict(angle=round(angle, 7))
    if mode == "practice":
        # Offer different target balls before showing another pocket on
        # the same ball. Never expose ranked practice lines in a match.
        direct = [row for row in options if row[4]]
        preferred, other, seen = [], [], set()
        for row in direct:
            (other if row[3] in seen else preferred).append(row)
            seen.add(row[3])
        candidates = (preferred + other)[:3] or [target]
        tips = []
        for _, a, power, number, pocket in candidates:
            if pocket:
                # Leave less speed on the white, particularly on short,
                # nearly straight pots where it can follow the ball in.
                px, py = pocket
                u, v = next((u, v) for i, u, v in balls if i == number)
                span = math.hypot(px - u, py - v)
                dot = math.cos(a) * (px - u) + math.sin(a) * (py - v)
                power *= 0.70 if span < 230 and dot > 0.98 * span else 0.80
            tips.append(dict(angle=round(a, 7), power=round(power, 2), number=number, pocket=pocket))
        result.update(tip=tips[0], tips=tips)
    return result
