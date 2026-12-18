import asyncio
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from psycopg_pool import ConnectionPool
from .runtime import process, manifest, signature

ROOT = Path(__file__).resolve().parent


def connect(dsn):
    pool = ConnectionPool(
        dsn, min_size=1, max_size=10, kwargs={"row_factory": dict_row}, open=True
    )
    with pool.connection() as db:
        db.execute("SELECT pg_advisory_xact_lock(811335)")
        db.execute((ROOT / "schema.sql").read_text())
        db.execute(
            """INSERT INTO automation_catalog VALUES('genesis',%s,%s,%s)
            ON CONFLICT DO NOTHING""",
            (manifest["version"], Jsonb(manifest), signature),
        )
        row = db.execute(
            "SELECT * FROM automation_catalog WHERE name='genesis' AND version=%s",
            (manifest["version"],),
        ).fetchone()
        if row["manifest"] != manifest or row["signature"] != signature:
            raise RuntimeError("Catalog mismatch")
    return pool


async def worker(pool):
    def once():
        with pool.connection() as db:
            return process(db)

    while True:
        try:
            if not await asyncio.to_thread(once):
                await asyncio.sleep(0.07)
        except Exception:
            logging.exception("Worker transaction rolled back")
            await asyncio.sleep(1)


@asynccontextmanager
async def lifespan(app):
    dsn = os.getenv("AURALIS_DSN")
    if not dsn:
        import pgserver

        store = pgserver.get_server(ROOT.parent / ".pgdata")
        dsn = store.get_uri()
    pool = app.state.pool = connect(dsn)
    app.state.cache = None
    if os.getenv("VALKEY_URL"):
        from redis import Redis

        app.state.cache = Redis.from_url(
            os.environ["VALKEY_URL"], socket_timeout=0.12, socket_connect_timeout=0.12
        )
    tasks = [asyncio.create_task(worker(pool)) for _ in range(2)]
    try:
        yield
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        if app.state.cache is not None:
            app.state.cache.close()
        pool.close()
