import tempfile
import unittest
from assurance import Lab

class AssuranceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.lab = Lab(self.temp.name)

    def case(self, scenario):
        cid = self.lab.create(scenario)
        self.lab.dispatch(cid)
        return cid

    def state(self, cid):
        return self.lab.snapshot(cid)

    def test_normal(self):
        cid = self.case("normal")
        self.assertEqual(self.state(cid)["state"], "verified")
        self.assertEqual(self.state(cid)["provider_effects"], 1)

    def test_lost_ack(self):
        cid = self.case("lost_ack")
        self.assertEqual(self.state(cid)["state"], "unknown")
        self.assertEqual(self.state(cid)["provider_effects"], 1)
        with self.assertRaises(ValueError):
            self.lab.dispatch(cid)
        self.lab.reconcile(cid)
        self.assertEqual(self.state(cid)["state"], "verified")
        self.assertEqual(self.state(cid)["provider_effects"], 1)

    def test_crash_reopen(self):
        cid = self.case("crash")
        self.assertEqual(self.state(cid)["state"], "inflight")
        self.lab = Lab(self.temp.name)
        self.lab.reconcile(cid)
        self.assertEqual(self.state(cid)["provider_effects"], 1)
        self.assertEqual(self.state(cid)["state"], "verified")

    def test_absence_then_retry(self):
        cid = self.case("no_apply")
        self.assertEqual(self.state(cid)["provider_effects"], 0)
        self.lab.reconcile(cid)
        self.assertEqual(self.state(cid)["state"], "not_applied")
        self.lab.dispatch(cid)
        self.assertEqual(self.state(cid)["provider_effects"], 1)
        self.assertEqual(self.state(cid)["attempts"], 2)

    def test_unreachable_and_escalation(self):
        cid = self.case("unavailable")
        self.lab.reconcile(cid)
        state = self.state(cid)
        self.assertEqual(state["state"], "handoff")
        self.assertIsNone(state["owner"])
        self.lab.escalate(cid, state["deadline"] + 1)
        with self.assertRaises(ValueError):
            self.lab.acknowledge(cid, "specialist-01")
        self.lab.acknowledge(cid, "oncall-02")
        self.assertEqual(self.state(cid)["owner"], "oncall-02")
        self.assertEqual(self.state(cid)["commercial"], "suppressed")

    def test_conflict(self):
        cid = self.case("conflict")
        self.lab.reconcile(cid)
        self.assertEqual(self.state(cid)["state"], "handoff")
        with self.assertRaises(ValueError):
            self.lab.confirm(cid)

    def test_consent_revocation(self):
        cid = self.case("normal")
        self.lab.consent(cid, True)
        self.assertEqual(self.state(cid)["commercial"], "suppressed")
        self.lab.confirm(cid)
        self.assertIn(self.state(cid)["commercial"], ("evaluate_only", "holdout"))
        self.lab.consent(cid, False)
        self.assertEqual(self.state(cid)["commercial"], "suppressed")

    def test_reviews(self):
        cid = self.case("normal")
        with self.assertRaises(ValueError):
            self.lab.review(cid, "qa", "qa-01")
        self.lab.confirm(cid)
        self.lab.review(cid, "qa", "qa-01")
        with self.assertRaises(ValueError):
            self.lab.review(cid, "risk", "qa-01")
        self.assertEqual(self.state(cid)["genesis"], "not_released")
        self.lab.review(cid, "risk", "risk-02")
        self.assertEqual(self.state(cid)["genesis"], "candidate_reviewed_not_published")

    def test_provider_replay(self):
        cid = self.case("normal")
        self.lab._provider(cid, "normal")
        self.assertEqual(self.state(cid)["provider_effects"], 1)

if __name__ == "__main__":
    unittest.main()
