"""Demo adapter. The ledger and the sandbox account share a PostgreSQL transaction."""

import httpx
from psycopg.types.json import Jsonb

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


def change(db, sid, step, fault, rollback=None):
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
    if fault not in ("false-success", "timeout"):
        db.execute(
            "UPDATE sandbox_accounts SET data=%s WHERE session_id=%s",
            (Jsonb(expected), sid),
        )
    actual = read(db, sid)
    status = (
        "verified"
        if actual == expected
        else ("uncertain" if fault == "timeout" else "mismatch")
    )
    return db.execute(
        "UPDATE idempotency_ledger SET status=%s,actual=%s WHERE op_key=%s RETURNING *",
        (status, Jsonb(actual), key),
    ).fetchone()
