"""Consume verified outcomes only."""

import hashlib


def account_lock(db, s):
    db.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s,0))", (s["customer"],))


def suppressed(db, s):
    st = s["state"]
    return (
        st["hold"]
        or st["repeat"]
        or not st["consent"]
        or bool(
            db.execute(
                """SELECT 1 FROM lead_register
        WHERE customer=%s AND session_id<>%s AND (suppressed_at>now()-interval '30 days'
        OR callback_at>now()-interval '30 days' OR (decision='offer' AND consent_at>now()-interval '30 days'))""",
                (s["customer"], s["session_id"]),
            ).fetchone()
        )
    )


def evaluate(db, s, advance):
    account_lock(db, s)
    holdout = int(hashlib.sha256(s["customer"].encode()).hexdigest(), 16) % 10 == 0
    # Transparent prioritization points, never a calibrated probability.
    score = 0
    if s["state"]["signal"]:
        score = (
            60
            + 10 * int(s["intent"] in ("restore", "move", "release"))
            + 10 * int(not s["state"]["repeat"])
        )
    decision = (
        "suppressed"
        if suppressed(db, s) or score < 60
        else "holdout"
        if holdout
        else "offer"
    )
    db.execute(
        """INSERT INTO lead_register(session_id,customer,decision,score,holdout,consent_at,suppressed_at)
        VALUES(%s,%s,%s,%s,%s,CASE WHEN %s THEN now() END,CASE WHEN %s THEN now() END)""",
        (
            s["session_id"],
            s["customer"],
            decision,
            score,
            holdout,
            s["state"]["consent"],
            decision == "suppressed",
        ),
    )
    s["state"]["commercial"] = dict(decision=decision, score=score, holdout=holdout)
    advance(db, s, "offer" if decision == "offer" else "closed", decision.upper())
