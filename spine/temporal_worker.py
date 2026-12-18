"""Optional durable coordinator. Run with AURALIS_TEMPORAL=1 on API replicas."""

import asyncio
from datetime import timedelta
from temporalio import workflow, activity
from temporalio.common import RetryPolicy


@workflow.defn
class RestoreEntitlement:
    @workflow.run
    async def run(self, sid: str) -> str:
        for name in ("identity", "release", "restore", "verify"):
            status = await workflow.execute_activity(
                "checked_step",
                args=[sid, name],
                start_to_close_timeout=timedelta(seconds=10),
                retry_policy=RetryPolicy(maximum_attempts=3),
            )
            if status == "handoff":
                return "compensated or held for review"
        return "waiting for customer confirmation"


class Steps:
    def __init__(self, pool):
        self.pool = pool

    @activity.defn(name="checked_step")
    def checked_step(self, sid: str, name: str) -> str:
        from spine.runtime import execute, handoff, read

        with self.pool.connection() as db:
            s = db.execute(
                "SELECT * FROM sessions WHERE session_id=%s FOR UPDATE", (sid,)
            ).fetchone()
            if s["intent"] != "restore":
                raise ValueError("Wrong plan")
            st = s["state"]
            if s["stage"] != "running" and not (
                name == "verify" and s["stage"] == "confirmation"
            ):
                return s["stage"]
            if not st.get("identity") or not st.get("approved"):
                return handoff(db, s, "approval missing")["stage"]
            if name in ("release", "restore"):
                i = int(name == "restore")
                if len(st["attempts"]) == i:
                    execute(db, s, i)
                    db.execute(
                        "UPDATE outbox_events SET processed_at=now() WHERE session_id=%s AND kind=%s",
                        (sid, f"STEP_{i}"),
                    )
            if name == "verify" and read(db, sid) != st["attempts"][-1]["expected"]:
                return handoff(db, s, "final mismatch")["stage"]
            return db.execute(
                "SELECT stage FROM sessions WHERE session_id=%s", (sid,)
            ).fetchone()["stage"]


async def main():
    import os
    from concurrent.futures import ThreadPoolExecutor
    from temporalio.client import Client
    from temporalio.common import WorkflowIDReusePolicy
    from temporalio.exceptions import WorkflowAlreadyStartedError
    from temporalio.worker import Worker
    from spine.service import connect

    pool = connect(os.environ["AURALIS_DSN"])
    client = await Client.connect(os.getenv("TEMPORAL_ADDRESS", "localhost:7233"))
    with ThreadPoolExecutor(8) as executor:
        async with Worker(
            client,
            task_queue="repairs",
            workflows=[RestoreEntitlement],
            activities=[Steps(pool).checked_step],
            activity_executor=executor,
        ):
            while True:
                with pool.connection() as db:
                    ids = db.execute("""SELECT session_id FROM sessions WHERE intent='restore' AND stage='running'
                        ORDER BY session_id LIMIT 100""").fetchall()
                for row in ids:
                    sid = str(row["session_id"])
                    try:
                        await client.start_workflow(
                            RestoreEntitlement.run,
                            sid,
                            id="restore-" + sid,
                            task_queue="repairs",
                            id_reuse_policy=WorkflowIDReusePolicy.REJECT_DUPLICATE,
                        )
                    except WorkflowAlreadyStartedError:
                        pass
                await asyncio.sleep(0.5)


if __name__ == "__main__":
    asyncio.run(main())
