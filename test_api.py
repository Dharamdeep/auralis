import os
import time
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch
from fastapi.testclient import TestClient
import pgserver
import server


class Sessions(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.pg = pgserver.get_server(cls.tmp.name)
        cls.env = patch.dict(
            os.environ, AURALIS_DSN=cls.pg.get_uri(), AURALIS_TEMPORAL="0", AURALIS_TEST_CLIENT="1"
        )
        cls.env.start()
        cls.client = TestClient(server.app).__enter__()
        cls.pool = server.app.state.pool

    @classmethod
    def tearDownClass(cls):
        cls.client.__exit__(None, None, None)
        cls.env.stop()
        cls.pg.cleanup()
        cls.tmp.cleanup()

    def setUp(self):
        with self.pool.connection() as db:
            db.execute("TRUNCATE outbox_events, sessions, switches, defects CASCADE")

    def start(self, **kwargs):
        args = dict(expected_version=0, text="restore my team access", consent=True)
        return self.client.post("/turn", json=args | kwargs).raise_for_status().json()

    def send(self, s, a):
        return self.client.post(
            "/turn",
            json=dict(
                session_id=s["session_id"], expected_version=s["version"], action=a
            ),
        )

    def wait(self, s):
        for _ in range(100):
            s = self.client.get("/case/" + s["session_id"]).json()
            if s["stage"] not in ("running", "evaluating"):
                return s
            time.sleep(0.03)
        self.fail("worker stalled")

    def repair(self, **kwargs):
        s = self.send(self.start(**kwargs), "verify").json()
        return self.wait(self.send(s, "approve").json())

    def test_race(self):
        s = self.send(self.start(), "verify").json()
        with ThreadPoolExecutor(8) as pool:
            results = list(
                pool.map(lambda _: self.send(s, "approve").status_code, range(12))
            )
        self.assertEqual(results.count(200), 1)
        self.assertEqual(results.count(409), 11)
        self.assertEqual(len(self.wait(s)["state"]["attempts"]), 2)

    def test_failure(self):
        for fault in ("false-success", "timeout"):
            s = self.repair(fault=fault)
            self.assertEqual(s["stage"], "handoff")
            self.assertEqual(
                s["state"]["handoff"]["attempts"][-1]["actual"]["slots"], 2
            )
            self.assertEqual(
                self.client.post(
                    "/evaluate-offer", params=dict(session_id=s["session_id"])
                ).status_code,
                409,
            )

    def test_uncertain_provider_blocks_compensation(self):
        s = self.repair(fault="unavailable")
        self.assertEqual(s["stage"], "handoff")
        attempts = s["state"]["attempts"]
        self.assertEqual(attempts[-1]["status"], "unknown")
        self.assertEqual(attempts[-1]["provider_evidence"]["outcome"], "unknown")
        self.assertFalse(any(a["step"].startswith("undo-") for a in attempts))

    def test_local_lost_ack_receipt(self):
        s = self.repair(fault="lost-ack")
        self.assertEqual(s["stage"], "confirmation")
        self.assertEqual(s["state"]["attempts"][-1]["provider_evidence"]["acknowledgement"], "lost")
        self.assertEqual(s["state"]["attempts"][-1]["status"], "verified")

    def test_offer(self):
        s = self.repair()
        self.assertEqual(s["stage"], "confirmation")
        s = self.wait(self.send(s, "confirm").json())
        self.assertEqual(s["stage"], "offer")
        self.assertEqual(self.send(s, "callback").json()["stage"], "closed")
        t = self.repair(channel="Email")
        self.assertTrue(t["state"]["repeat"])
        self.assertEqual(
            self.wait(self.send(t, "confirm").json())["state"]["commercial"][
                "decision"
            ],
            "suppressed",
        )
        with self.pool.connection() as db:
            self.assertEqual(
                db.execute(
                    "SELECT count(*) AS n FROM lead_register WHERE callback_at IS NOT NULL"
                ).fetchone()["n"],
                1,
            )
            self.assertEqual(
                db.execute(
                    "SELECT repeat_channel FROM repeat_contact_tracking WHERE repeated_at IS NOT NULL"
                ).fetchone()["repeat_channel"],
                "Email",
            )

    def test_breaker(self):
        for _ in range(5):
            self.repair(text="activate", fault="false-success")
        self.assertEqual(self.start()["stage"], "handoff")
        with self.pool.connection() as db:
            self.assertEqual(
                db.execute(
                    "SELECT status FROM defects WHERE reason='mismatch'"
                ).fetchone()["status"],
                "product review",
            )

    def test_controls(self):
        from hashlib import sha256

        customer = next(
            str(i)
            for i in range(100)
            if int(sha256(str(i).encode()).hexdigest(), 16) % 10 == 0
        )
        for ident, consent, decision in [
            (customer, True, "holdout"),
            ("demo", False, "suppressed"),
        ]:
            s = self.repair(customer=ident, consent=consent)
            self.assertEqual(
                self.wait(self.send(s, "confirm").json())["state"]["commercial"][
                    "decision"
                ],
                decision,
            )
        self.assertEqual(self.start(fault="outage")["stage"], "handoff")

    def test_temporal_activities(self):
        try:
            from spine.temporal_worker import Steps
        except ImportError:
            self.skipTest("Install requirements-scale.txt for activity tests")
        with patch.dict(os.environ, AURALIS_TEMPORAL="1"):
            s = self.send(self.start(), "verify").json()
            s = self.send(s, "approve").json()
            activity = Steps(self.pool)
            for name in ["identity", "release", "release", "restore", "verify"]:
                activity.checked_step(str(s["session_id"]), name)
            self.assertEqual(len(self.wait(s)["state"]["attempts"]), 2)

    def test_duplicate_evaluation(self):
        s = self.repair()
        sid = s["session_id"]
        self.send(s, "confirm").raise_for_status()
        for _ in range(2):
            self.assertEqual(
                self.client.post(
                    "/evaluate-offer", params={"session_id": sid}
                ).status_code,
                202,
            )
        with self.pool.connection() as db:
            self.assertEqual(
                db.execute("SELECT count(*) AS n FROM lead_register").fetchone()["n"], 1
            )

    def test_autoscale(self):
        from spine.runtime import Turn, turn

        # Commit a burst together so the monitor can observe a genuine queue.
        with self.pool.connection() as db:
            for _ in range(64):
                case = turn(db, Turn(expected_version=0, text="activate laptop"))
                for action in ("verify", "approve"):
                    case = turn(
                        db,
                        Turn(
                            session_id=case["session_id"],
                            expected_version=case["version"],
                            action=action,
                        ),
                    )
        for _ in range(120):
            stats = self.client.get("/metrics/automation").json()
            if stats["peak"] > 1 and stats["workers"] == 1 and stats["pending"] == 0:
                break
            time.sleep(0.1)
        self.assertGreater(stats["peak"], 1)
        self.assertEqual(stats["workers"], 1)
        with self.pool.connection() as db:
            self.assertEqual(
                db.execute(
                    "SELECT count(*) AS n FROM sessions WHERE stage='confirmation'"
                ).fetchone()["n"],
                64,
            )
            self.assertEqual(
                db.execute("SELECT count(*) AS n FROM idempotency_ledger").fetchone()[
                    "n"
                ],
                64,
            )
        print(
            "Automation workers peaked at",
            stats["peak"],
            "then settled at",
            stats["workers"],
        )
