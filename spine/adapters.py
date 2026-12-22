"""Demo adapter. The ledger and the sandbox account share a PostgreSQL transaction."""

import httpx
from psycopg.types.json import Jsonb
from execution_contract import Outcome, reconcile, require_authorization

TARGET = {
    "release": ("slots", 1),
    "restore": ("active", True),
    "cleanup": ("cache", 0),
    "reverse": ("charges", 1),
}


async def suggest(base_url, model, text):
    # Optional extraction only. Caller supplies trusted local config. No tools or writes.
    import json
    import asyncio

    try:
        async with asyncio.timeout(0.35), httpx.AsyncClient(trust_env=False) as client:
            res = await client.post(
                base_url.rstrip("/") + "/chat/completions",
                json={
                    "model": model,
                    "max_tokens": 32,
                    "temperature": 0,
                    "messages": [
                        {
                            "role": "system",
                            "content": "Return JSON with intent only: release, restore, cleanup, reverse, move or unknown.",
                        },
                        {"role": "user", "content": text},
                    ],
                },
            )
            intent = json.loads(res.json()["choices"][0]["message"]["content"])[
                "intent"
            ]
            return intent if intent in (*TARGET, "move") else "unknown"
    except (httpx.HTTPError, TimeoutError, ValueError, IndexError, KeyError, TypeError):
        return "unknown"


def read(db, sid):
    return db.execute(
        "SELECT data FROM sandbox_accounts WHERE session_id=%s FOR UPDATE", (sid,)
    ).fetchone()["data"]


def change(db, sid, step, fault, rollback=None, *, authorized=False):
    require_authorization(identity=authorized, approval=authorized, release_valid=authorized)
    key = f"{sid}:{step}"
    before = read(db, sid)
    expected = (
        rollback
        if rollback is not None
        else {**before, TARGET[step][0]: TARGET[step][1]}
    )
    new = db.execute(
        """INSERT INTO idempotency_ledger(op_key,session_id,step,status,before_state,expected)
        VALUES(%s,%s,%s,'reserved',%s,%s) ON CONFLICT DO NOTHING RETURNING op_key""",
        (key, sid, step, Jsonb(before), Jsonb(expected)),
    ).fetchone()
    if not new:
        return db.execute(
            "SELECT * FROM idempotency_ledger WHERE op_key=%s", (key,)
        ).fetchone()
    db.execute("UPDATE idempotency_ledger SET status='inflight' WHERE op_key=%s", (key,))
    if fault not in ("false-success", "timeout", "unavailable"):
        db.execute(
            "UPDATE sandbox_accounts SET data=%s WHERE session_id=%s",
            (Jsonb(expected), sid),
        )
    actual = read(db, sid)
    # The local provider is in the SAME PostgreSQL transaction. This proves
    # local consistency, not independent external acknowledgement loss.
    # Here a scripted pre-commit timeout is definitively absent.
    outcome = reconcile(expected=expected, observed=actual,
                        receipt_valid=fault not in ("timeout", "unavailable"),
                        fresh=fault != "unavailable",
                        final_absence=fault == "timeout")
    status = {Outcome.VERIFIED: "verified", Outcome.NOT_APPLIED: "uncertain",
              Outcome.MISMATCH: "mismatch", Outcome.UNKNOWN: "unknown"}[outcome]
    db.execute("UPDATE idempotency_ledger SET provider_evidence=%s WHERE op_key=%s",
               (Jsonb({"source": "local_transaction", "outcome": outcome.value,
                       "fresh": fault != "unavailable",
                       "acknowledgement": "lost" if fault == "lost-ack" else "simulated"}), key))
    return db.execute(
        "UPDATE idempotency_ledger SET status=%s,actual=%s WHERE op_key=%s RETURNING *",
        (status, Jsonb(actual), key),
    ).fetchone()
