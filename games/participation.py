"""Round credit for server-simulated arcade games.

Only each game's successful play actions call entered.add(). Receiving frames,
keeping a socket open, timeouts, passive physics and client scores never do.
"""

NO_CONTEST = "未实际参赛 · 本局不计分"


def begin_play(game):
    game.entered = {p.id for p in game.room.players if p.is_ai}
    game.no_contest = False


def podium(game, leaders, *, team=False):
    """Keep the actual leaders, without promoting a runner-up to a win."""
    eligible = [pid for pid in leaders if pid in game.entered]
    # A 0–0 tie with an idle rival is not a solo win. A participating member
    # of a team, on the other hand, did earn their team's result.
    if not team and len(leaders) > 1 and len(eligible) == 1:
        eligible = []
    game.no_contest = not game.entered or bool(leaders and not eligible)
    return eligible


def report(game):
    """Extra field for replay cards that otherwise infer a win from rank."""
    return {"cancelled": True} if game.no_contest else {}
