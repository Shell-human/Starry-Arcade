"""Check the same two DeskPark bundles the browser and room actually use."""
import json
import subprocess
from functools import lru_cache
from pathlib import Path
from games.arena_base import NODE

ROOT = Path(__file__).resolve().parents[1]


def check_patterns():
    # The browser imports ES modules. Read this single self-contained module
    # from disk so older supported Node versions do not infer CommonJS.
    source = (ROOT / "static/packs/desk/landlord.js").read_text()
    script = """
import assert from 'node:assert/strict';
const kind = v => preferredPattern(analyzeValues(v));
for (const [name, ranks] of [
 ['single',[5]],['pair',[5,5]],['trio',[5,5,5]],['trio1',[5,5,5,3]],
 ['trio2',[5,5,5,3,3]],['straight',[3,4,5,6,7]],['pairs',[3,3,4,4,5,5]],
 ['plane',[3,3,3,4,4,4]],['plane1',[3,3,3,4,4,4,5,6]],
 ['plane2',[3,3,3,4,4,4,5,5,6,6]],['four2',[3,3,3,3,4,5]],
 ['four22',[3,3,3,3,4,4,5,5]],['bomb',[7,7,7,7]],['rocket',[16,17]]
]) assert.equal(kind(ranks)?.kind, name);
assert.equal(analyzeValues([11,12,13,14,15]).length,0);
assert.ok(beats(kind([7,7,7,7]),kind([3,4,5,6,7])));
assert.ok(beats(kind([16,17]),kind([15,15,15,15])));
assert.ok(!beats(kind([4,4]),kind([5,5])));
"""
    subprocess.run([NODE, "--input-type=module"], input=source+"\n"+script,
                   text=True, timeout=12, check=True)


def _query(**state):
    request = dict(id="doudizhu", seed=21, count=3, options={}, humans=[0,1,2], **state)
    proc = subprocess.run([NODE, str(ROOT / "vendors/desk/engine.cjs")],
                          input=json.dumps(request)+"\n", text=True, capture_output=True,
                          timeout=12, check=True)
    answer = json.loads(proc.stdout)
    if "views" not in answer:
        raise AssertionError(answer)
    return answer


def _cards(ranks, base=0):
    return [dict(id=base+i, rank=2 if rank==15 else rank, suit="J" if rank>15 else "SHCD"[ranks[:i].count(rank)])
            for i,rank in enumerate(ranks)]


@lru_cache(maxsize=1)
def _initial():
    return _query()["state"]


def hints(ranks, target=()):
    """Deal a fixture to the worker, then replay every suggested move."""
    st = json.loads(json.dumps(_initial()))
    i = st["turn"]
    j = (i + 1) % 3
    st["bottom"] = []
    st["hands"][i] = _cards(ranks) if not target else _cards([*target, 14], 100)
    if target:
        st["hands"][j] = _cards(ranks)
    result = _query(previous=st, seat=i, action=dict(type="bid", score=3))
    if target:
        result = _query(previous=result["state"],seat=i,action=dict(type="play",cards=list(range(100,100+len(target)))))
        i = j
    view = result["views"][str(i)]
    assert view["active"]
    last = view.get("lastPlay")
    moves = view["moves"]
    assert all(len(set(m))==len(m) and set(m)<=set(range(len(ranks))) for m in moves)
    # Each result must pass the production worker's validator, not just
    # appear in the renderer. Batch the cases into one Node process.
    rows = [dict(id="doudizhu",count=3,humans=[],previous=result["state"],seat=i,
                 action=dict(type="play",cards=move)) for move in moves]
    if not rows:
        return [], last
    proc = subprocess.run([NODE,str(ROOT / "vendors/desk/engine.cjs")],
                          input="".join(json.dumps(r)+"\n" for r in rows),
                          capture_output=True,text=True,timeout=12,check=True)
    answers = [json.loads(row) for row in proc.stdout.splitlines()]
    assert len(answers)==len(moves)
    return [(tuple(sorted(ranks[k] for k in m)), a["state"]["lastPlay"]["pattern"])
            for m,a in zip(moves,answers)], last
