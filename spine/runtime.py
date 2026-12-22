import os

"""Durable sandbox. Each worker commits one short local operation per outbox claim."""
import hashlib
import re
from uuid import uuid4, UUID
from typing import Literal
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from psycopg.types.json import Jsonb
from .adapters import change, read
from .catalog import verified
from .commercial import account_lock, evaluate, suppressed
from execution_contract import require_authorization, Outcome, may_compensate

router = APIRouter()
manifest, signature = verified()


class Turn(BaseModel):
    session_id: UUID | None = None
    expected_version: int = Field(ge=0)
    customer: str = Field(default="demo", pattern="^[a-zA-Z0-9_-]{1,48}$")
    channel: Literal["Voice", "Chat", "Web", "Email"] = "Chat"
    action: Literal[
        "start",
        "verify",
        "approve",
        "confirm",
        "decline",
        "human",
        "callback",
        "optout",
        "dispute",
    ] = "start"
    text: str = Field(default="", max_length=500)
    consent: bool = False
    fault: Literal["none", "false-success", "timeout", "outage", "lost-ack", "unavailable"] = "none"


def classify(text):
    for word, intent in [
        ("restore|entitlement", "restore"),
        ("move|migration", "move"),
        ("cache|storage", "cleanup"),
        ("duplicate|twice", "reverse"),
        ("activate|activation|device|laptop", "release"),
    ]:
        if re.search(word, text, re.I):
            return intent
    return "unknown"


def emit(db, s, kind):
    db.execute(
        "INSERT INTO outbox_events(session_id,kind,payload) VALUES(%s,%s,%s) ON CONFLICT DO NOTHING",
        (s["session_id"], kind, Jsonb({"version": s["version"] + 1})),
    )


def advance(db, s, stage, event):
    sid = s["session_id"]
    updated = db.execute(
        """UPDATE sessions SET stage=%s,state=%s,version=version+1
        WHERE session_id=%s AND version=%s RETURNING *""",
        (stage, Jsonb(s["state"]), sid, s["version"]),
    ).fetchone()
    if not updated:
        raise HTTPException(409, "Stale version")
    db.execute(
        "INSERT INTO session_events(session_id,version,event,payload) VALUES(%s,%s,%s,%s)",
        (sid, updated["version"], event, Jsonb({"stage": stage})),
    )
    return updated


def handoff(db, s, reason):
    state = s["state"]
    state["handoff"] = {
        "reason": reason,
        "transcript": state["transcript"],
        "attempts": state["attempts"],
        "intent": s["intent"],
        "channel": s["channel"],
    }
    if reason in ("mismatch", "uncertain", "unknown", "disputed"):
        db.execute(
            """INSERT INTO defects(intent,reason) VALUES(%s,%s)
            ON CONFLICT(intent,reason) DO UPDATE SET occurrences=defects.occurrences+1,
            status=CASE WHEN defects.occurrences>=2 THEN 'product review' ELSE defects.status END""",
            (s["intent"], reason),
        )
    emit(db, s, "HUMAN_QUEUE")
    return advance(db, s, "handoff", reason)


def stopped(db, intent):
    return db.execute(
        "SELECT 1 FROM switches WHERE disabled AND intent IN ('*',%s)", (intent,)
    ).fetchone()


def turn(db, b):
    if b.action == "start":
        if b.session_id or b.expected_version:
            raise HTTPException(409, "New sessions start at version zero")
        sid = uuid4()
        intent = classify(b.text)
        state = dict(
            transcript=[b.text],
            attempts=[],
            fault=b.fault,
            consent=b.consent,
            signal=bool(
                re.search(
                    "employees?|team|colleagues?|seats|more storage", b.text, re.I
                )
            ),
            hold=bool(
                re.search(
                    "complain|angry|refund|no sales|opt out|do not call|twice|duplicate",
                    b.text,
                    re.I,
                )
            ),
            release=manifest["version"],
        )
        s = db.execute(
            """INSERT INTO sessions(session_id,customer,channel,intent,stage,state)
            VALUES(%s,%s,%s,%s,'new',%s) RETURNING *""",
            (sid, b.customer, b.channel, intent, Jsonb(state)),
        ).fetchone()
        db.execute(
            "INSERT INTO sandbox_accounts VALUES(%s,%s)",
            (sid, Jsonb(dict(slots=2, active=False, cache=8, charges=2))),
        )
        if stopped(db, intent) or b.fault == "outage" or intent == "unknown":
            return handoff(
                db, s, "unknown" if intent == "unknown" else "service paused"
            )
        return advance(db, s, "identity", "INTENT_CAPTURED")
    s = db.execute(
        "SELECT * FROM sessions WHERE session_id=%s FOR UPDATE", (b.session_id,)
    ).fetchone()
    if not s or s["version"] != b.expected_version:
        raise HTTPException(409, "Refresh case before retrying")
    sid = s["session_id"]
    state = s["state"]
    stage = s["stage"]
    state["transcript"].append(b.action)
    if stage in ("identity", "approval", "confirmation") and b.action == "optout":
        state["hold"] = True
        state["consent"] = False
        return advance(db, s, stage, "MARKETING_DISABLED")
    if stage in ("identity", "approval", "confirmation") and b.action in (
        "decline",
        "human",
        "dispute",
    ):
        return handoff(db, s, "disputed" if b.action == "dispute" else b.action)
    if (stage, b.action) == ("identity", "verify"):
        account_lock(db, s)
        state["identity"] = "simulated"
        state["repeat"] = bool(
            db.execute(
                """UPDATE repeat_contact_tracking SET repeated_at=now(),repeat_channel=%s
            WHERE customer=%s AND intent=%s AND repeated_at IS NULL AND verified_at>=now()-interval '72 hours'
            RETURNING session_id""",
                (s["channel"], s["customer"], s["intent"]),
            ).fetchall()
        )
        return advance(db, s, "approval", "DEMO_IDENTITY_VERIFIED")
    if (stage, b.action) == ("approval", "approve"):
        if stopped(db, s["intent"]):
            return handoff(db, s, "paused")
        state["approved"] = True
        emit(db, s, "STEP_0")
        return advance(db, s, "running", "REPAIR_APPROVED")
    if (stage, b.action) == ("confirmation", "confirm"):
        if read(db, sid) != state["attempts"][-1]["expected"]:
            return handoff(db, s, "mismatch")
        account_lock(db, s)
        db.execute(
            "INSERT INTO repeat_contact_tracking(session_id,customer,intent,channel) VALUES(%s,%s,%s,%s)",
            (sid, s["customer"], s["intent"], s["channel"]),
        )
        emit(db, s, "RESOLUTION_VERIFIED")
        return advance(db, s, "evaluating", "RESOLUTION_VERIFIED")
    if stage == "offer" and b.action in ("callback", "optout", "decline"):
        account_lock(db, s)
        ok = b.action == "callback" and not suppressed(db, s)
        if ok:
            db.execute(
                """UPDATE lead_register SET callback_at=now(),decision='lead',owner='Sales',
              due_at=now()+interval '24 hours' WHERE session_id=%s""",
                (sid,),
            )
            emit(db, s, "LEAD_ROUTED")
        else:
            db.execute(
                "UPDATE lead_register SET suppressed_at=now(),decision='suppressed' WHERE session_id=%s",
                (sid,),
            )
        return advance(db, s, "closed", "LEAD_ROUTED" if ok else "SUPPRESSED")
    raise HTTPException(409, "Event out of sequence")


def execute(db, s, i):
    sid = s["session_id"]
    st = s["state"]
    plan = manifest["plans"][s["intent"]]
    failed = "paused" if stopped(db, s["intent"]) else None
    if (
        st["release"] != manifest["version"]
        or not st.get("approved")
        or not st.get("identity")
    ):
        failed = "release or approval invalid"
    if not failed and i and read(db, sid) != st["attempts"][-1]["expected"]:
        failed = "mismatch"
    if not failed:
        require_authorization(identity=st.get("identity"), approval=st.get("approved"),
                              release_valid=st["release"] == manifest["version"])
        record = change(db, sid, plan[i], st["fault"] if i == len(plan) - 1 else "none", authorized=True)
        st["attempts"].append(
            {
                k: record[k]
                for k in ("step", "before_state", "expected", "actual", "status", "provider_evidence")
            }
        )
        if record["status"] != "verified":
            failed = record["status"]
    if failed:
        for attempt in reversed(st["attempts"][:]):
            if (may_compensate({"mismatch": Outcome.MISMATCH, "uncertain": Outcome.NOT_APPLIED}.get(failed, Outcome.UNKNOWN))
                and attempt["status"] == "verified" and read(db, sid) == attempt["actual"]):
                undo = change(
                    db, sid, "undo-" + attempt["step"], "none", attempt["before_state"], authorized=True
                )
                st["attempts"].append(
                    {k: undo[k] for k in ("step", "expected", "actual", "status")}
                )
        if failed in ("mismatch", "uncertain", "unknown"):
            for key in (s["intent"], "*"):
                recent = db.execute(
                    """SELECT status FROM idempotency_ledger l JOIN sessions USING(session_id)
                    WHERE step NOT LIKE 'undo-%%' AND (intent=%s OR %s='*') ORDER BY created_at DESC LIMIT 20""",
                    (key, key),
                ).fetchall()
                if (
                    len(recent) >= 5
                    and sum(r["status"] != "verified" for r in recent) / len(recent)
                    >= 0.4
                ):
                    db.execute(
                        "INSERT INTO switches VALUES(%s,true) ON CONFLICT(intent) DO UPDATE SET disabled=true",
                        (key,),
                    )
        return handoff(db, s, failed)
    if i + 1 < len(plan):
        emit(db, s, f"STEP_{i + 1}")
    advance(
        db,
        s,
        "confirmation" if i + 1 == len(plan) else "running",
        "READ_BACK_" + plan[i].upper(),
    )


def process(db, sid=None):
    job = db.execute(
        """SELECT * FROM outbox_events WHERE processed_at IS NULL
        AND (kind LIKE 'STEP_%%' OR kind='RESOLUTION_VERIFIED') AND (%s::uuid IS NULL OR session_id=%s)
        AND NOT (%s AND kind LIKE 'STEP_%%' AND session_id IN (SELECT session_id FROM sessions WHERE intent='restore'))
        ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED""",
        (sid, sid, os.getenv("AURALIS_TEMPORAL") == "1"),
    ).fetchone()
    if not job:
        return False
    s = db.execute(
        "SELECT * FROM sessions WHERE session_id=%s FOR UPDATE", (job["session_id"],)
    ).fetchone()
    if job["payload"]["version"] == s["version"]:
        if job["kind"] == "RESOLUTION_VERIFIED" and s["stage"] == "evaluating":
            evaluate(db, s, advance)
        elif job["kind"].startswith("STEP_") and s["stage"] == "running":
            execute(db, s, int(job["kind"].split("_")[1]))
    db.execute("UPDATE outbox_events SET processed_at=now() WHERE id=%s", (job["id"],))
    return True


@router.post("/turn")
def submit(body: Turn, request: Request):
    cache = request.app.state.cache
    if cache is not None:
        from redis.exceptions import RedisError

        try:
            peer = request.client.host if request.client else "unknown"
            key = "auralis:turn:" + hashlib.sha256(peer.encode()).hexdigest()
            count = cache.eval(
                "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],1) end; return n",
                1,
                key,
            )
            if count > 100:
                raise HTTPException(429, "Rate limit reached")
        except RedisError:
            raise HTTPException(503, "Limiter unavailable")
    with request.app.state.pool.connection() as db:
        return turn(db, body)


@router.get("/case/{sid}")
def inspect_case(sid: UUID, request: Request):
    with request.app.state.pool.connection() as db:
        s = db.execute("SELECT * FROM sessions WHERE session_id=%s", (sid,)).fetchone()
        if not s:
            raise HTTPException(404)
        s["events"] = db.execute(
            "SELECT event,version FROM session_events WHERE session_id=%s ORDER BY version",
            (sid,),
        ).fetchall()
        return s


@router.post("/evaluate-offer", status_code=202)
def evaluate_offer(session_id: UUID, request: Request):
    with request.app.state.pool.connection() as db:
        event = db.execute(
            """SELECT id,processed_at FROM outbox_events WHERE session_id=%s
            AND kind='RESOLUTION_VERIFIED'""",
            (session_id,),
        ).fetchone()
        if not event:
            raise HTTPException(409, "Verified event required")
        if event["processed_at"] is None:
            process(db, session_id)
        return {
            "event_id": event["id"],
            "status": "accepted",
            "result_url": f"/case/{session_id}",
        }
