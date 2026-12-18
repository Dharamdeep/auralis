"""Bounded per-process autoscaling for locally owned outbox work."""

import asyncio
import logging
import math
import os
from collections import deque
from time import monotonic
from .runtime import process


class Autoscaler:
    def __init__(self, pool):
        self.pool = pool
        self.tasks = set()
        self.closing = False
        self.pending = 0
        self.completed = 0
        self.peak = 0
        self.history = deque(maxlen=60)
        self.target = 1
        self.last_busy = monotonic()

    def depth(self):
        with self.pool.connection() as db:
            return db.execute(
                """SELECT count(*) AS n FROM outbox_events
                WHERE processed_at IS NULL AND (kind LIKE 'STEP_%%' OR kind='RESOLUTION_VERIFIED')
                AND NOT (%s AND kind LIKE 'STEP_%%' AND session_id IN
                   (SELECT session_id FROM sessions WHERE intent='restore'))""",
                (os.getenv("AURALIS_TEMPORAL") == "1",),
            ).fetchone()["n"]

    def claim(self):
        with self.pool.connection() as db:
            return process(db)

    async def consume(self):
        while not self.closing:
            # Retire only between committed transactions, one task at a time.
            if len(self.tasks) > self.target:
                self.tasks.discard(asyncio.current_task())
                return
            try:
                if await asyncio.to_thread(self.claim):
                    self.completed += 1
                else:
                    await asyncio.sleep(0.07)
            except Exception:
                logging.exception("Automation transaction rolled back")
                await asyncio.sleep(0.5)

    def resize(self, depth, now):
        self.pending = depth
        requested = max(1, min(8, math.ceil(depth / 4)))
        if requested >= self.target:
            self.last_busy = now
            self.target = requested
        elif now - self.last_busy >= 3:
            self.target = requested
            self.last_busy = now
        while len(self.tasks) < self.target:
            task = asyncio.create_task(self.consume())
            self.tasks.add(task)
            task.add_done_callback(self.tasks.discard)
        self.peak = max(self.peak, len(self.tasks))
        self.history.append((depth, len(self.tasks), self.completed))

    async def run(self):
        while not self.closing:
            try:
                depth = await asyncio.to_thread(self.depth)
                if not self.closing:
                    self.resize(depth, monotonic())
            except Exception:
                logging.exception("Capacity sample failed")
            await asyncio.sleep(0.2)

    def snapshot(self):
        return dict(
            workers=len(self.tasks),
            pending=self.pending,
            peak=self.peak,
            completed=self.completed,
            history=list(self.history),
        )
