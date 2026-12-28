"""Optional practice opponents. No turn timers, network calls, or hidden state."""
from __future__ import annotations
from collections import Counter
from random import choice

RAYS = ((0, 1), (1, 0), (1, 1), (1, -1))
CENTER = (3, 2, 4, 1, 5, 0, 6)
WINDOWS = [tuple((r+i*dy)*7+c+i*dx for i in range(4))
           for dy,dx in RAYS for r in range(6) for c in range(7)
           if 0 <= r+3*dy < 6 and 0 <= c+3*dx < 7]


def connect_four(grid, side):
    """Bounded alpha-beta on immutable position masks. Row 0 is the top."""
    masks = [0, 0]
    heights = [-1]*7
    for r, row in enumerate(grid):
        for c,v in enumerate(row):
            if v == -1:
                heights[c] = r
            else:
                masks[v] |= 1 << (r*7+c)
    sections = [sum(1 << index for index in cells) for cells in WINDOWS]
    targets = [[mask for mask in sections if mask & (1 << i)] for i in range(42)]
    middle = sum(1 << (r*7+3) for r in range(6))
    nodes = 0

    def estimate(us, them):
        v = ((us&middle).bit_count()-(them&middle).bit_count())*3
        weights = (0,1,7,50,12000)
        for mask in sections:
            if not them & mask:
                v += weights[(us & mask).bit_count()]
            elif not us & mask:
                v -= weights[(them & mask).bit_count()]
        return v

    def visit(us, them, depth, low, high):
        nonlocal nodes
        nodes += 1
        if not depth or nodes >= 4000:
            return estimate(us, them), None
        best, best_col = -20000, None
        for col in CENTER:
            r = heights[col]
            if r < 0:
                continue
            i = r*7+col
            after = us | (1 << i)
            if any(after & mask == mask for mask in targets[i]):
                return 12000+depth, col
            heights[col] -= 1
            score = -visit(them, after, depth-1, -high, -low)[0]
            heights[col] += 1
            if score > best:
                best, best_col = score, col
            low = max(low, best)
            if low >= high:
                break
        return (best,best_col) if best_col is not None else (0,None)

    return visit(masks[side],masks[1-side],5,-20000,20000)[1]


def gomoku(grid, side, easy=False):
    """Count open ends, interrupted fours and double threats around nearby points."""
    cells = [(r,c) for r,row in enumerate(grid) for c,v in enumerate(row) if v != -1]
    if not cells:
        return (7,7)
    near = {(y,x) for r,c in cells for y in range(max(0,r-2),min(15,r+3))
            for x in range(max(0,c-2),min(15,c+3)) if grid[y][x] == -1}
    if not near:
        return None

    def potential(r,c,who):
        values = []
        for dy,dx in RAYS:
            line = []
            for i in range(-4,5):
                y,x = r+dy*i, c+dx*i
                line.append("1" if i==0 else "x" if not (0<=y<15 and 0<=x<15)
                            else "." if grid[y][x]<0 else "1" if grid[y][x]==who else "x")
            line = "".join(line)
            if "11111" in line:
                return 10**8
            paths = [line[a:a+5] for a in range(5) if "x" not in line[a:a+5]]
            threats = {a+line[a:a+5].index(".") for a in range(5)
                       if line[a:a+5].count("1")==4 and "." in line[a:a+5]}
            if len(threats)>1:
                values.append(100000)
            elif threats:
                values.append(6200)
            elif any(s in line for s in (".111.", ".1.11.", ".11.1.")):
                values.append(1400)
            elif paths:
                values.append(sum((0,1,11,90,0)[s.count("1")] for s in paths))
        groups = sum(v>=1400 for v in values)
        return sum(values)+(26000 if groups>1 else 0)

    def rank(cell):
        a = potential(*cell,side)
        b = potential(*cell,1-side)
        center = 14-abs(cell[0]-7)-abs(cell[1]-7)
        if a>=10**8:
            return 10**10
        if b>=10**8:
            return 10**9
        return a*1.12+b+center*.3

    ranked = sorted(((rank(cell),cell) for cell in near),reverse=True)
    if easy and ranked[0][0]<10**10:
        return choice(ranked[:min(10,len(ranked))])[1]
    return ranked[0][1]


def othello(grid, side):
    """Prefer corners, avoid offering them, look one opponent reply ahead."""
    from games.boards import ot_valid_moves, ot_flips
    moves = ot_valid_moves(grid, side)
    weight = (
        (120,-22,20,6,6,20,-22,120),
        (-22,-52,-5,-5,-5,-5,-52,-22),
        (20,-5,14,4,4,14,-5,20),
        (6,-5,4,2,2,4,-5,6),
    )
    remaining=sum(row.count(-1) for row in grid)

    def play(before, p, point):
        after=[row[:] for row in before]
        for y,x in ot_flips(before,*point,p)+[point]:
            after[y][x]=p
        return after

    def score(pos):
        total = 0
        for y,row in enumerate(pos):
            for x,v in enumerate(row):
                if v==-1:
                    continue
                pts=weight[min(y,7-y)][x] if remaining>8 else 10
                total += pts if v==side else -pts
        return total+5*len(ot_valid_moves(pos,side))

    def worth(point):
        after = play(grid,side,point)
        replies = ot_valid_moves(after,1-side)
        if not replies:
            return 120+score(after)
        return min(score(play(after,1-side,q)) for q in replies)-5*len(replies)
    return max(moves,key=worth) if moves else None


def sonar(shots, sizes):
    """Only use the same hit/miss grid the player sees, never ship coordinates."""
    remaining = {(r,c) for r in range(10) for c in range(10) if f"{r},{c}" not in shots}
    if not remaining:
        return None
    scores = Counter()
    for length in sizes:
        for dy,dx in ((0,1),(1,0)):
            for r in range(10-dy*(length-1)):
                for c in range(10-dx*(length-1)):
                    cells=[(r+i*dy,c+i*dx) for i in range(length)]
                    seen=[shots.get(f"{y},{x}") for y,x in cells]
                    if "sunk" in seen or "miss" in seen:
                        continue
                    hits=seen.count("hit")
                    for p in cells:
                        if p in remaining:
                            scores[p] += 1 + hits*hits*55
    peak = max(scores.values(),default=0)
    return choice([p for p in remaining if scores[p]==peak])
