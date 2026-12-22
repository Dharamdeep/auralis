import tempfile
import unittest
from execution_contract import Outcome, reconcile, require_authorization, may_retry, may_compensate
from assurance import Lab
from genesis_gate import GenesisGate, candidate_for

class ContractTests(unittest.TestCase):
    def test_unknown_not_retry_or_compensate(self):
        for fresh in (True, False):
            result = reconcile(expected=1, observed=0, fresh=fresh)
            self.assertEqual(result, Outcome.UNKNOWN)
            self.assertFalse(may_retry(result))
            self.assertFalse(may_compensate(result))

    def test_fresh_receipt_and_absence(self):
        self.assertEqual(reconcile(expected=1, observed=1, fresh=True, receipt_valid=True), Outcome.VERIFIED)
        self.assertEqual(reconcile(expected=1, observed=1, fresh=False, receipt_valid=True), Outcome.UNKNOWN)
        self.assertEqual(reconcile(expected=1, observed=2, fresh=True, receipt_valid=True), Outcome.MISMATCH)
        self.assertTrue(may_retry(reconcile(expected=1, observed=0, fresh=True, final_absence=True)))

    def test_policy(self):
        for bad in ("identity","approval","release_valid"):
            args = dict(identity=True, approval=True, release_valid=True)
            args[bad] = False
            with self.assertRaises(PermissionError):
                require_authorization(**args)
        with self.assertRaises(PermissionError):
            require_authorization(identity=True, approval=True, release_valid=True, paused=True)

class GenesisTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.lab = Lab(tmp.name)
        self.gate = GenesisGate(self.lab)
        self.ids = []
        for _ in range(2):
            cid = self.lab.create("normal")
            self.lab.dispatch(cid)
            self.lab.confirm(cid)
            self.ids.append(cid)

    def test_negative_gate(self):
        for candidate in (candidate_for(self.ids[:1]), candidate_for(self.ids) | {"steps":["raw_code"]},
                          candidate_for(self.ids) | {"risk":"high"}):
            with self.assertRaises(ValueError):
                self.gate.qualify(candidate)

    def test_review_and_dedup(self):
        result = self.gate.qualify(candidate_for(self.ids))
        self.assertEqual(result["state"], "qualified")
        self.assertTrue(all(result["tests"].values()))
        digest = result["digest"]
        with self.assertRaises(ValueError):
            self.gate.approve(digest, "risk", "eng-01")
        self.assertEqual(self.gate.approve(digest, "engineering", "eng-01")["state"], "qualified")
        result = self.gate.approve(digest, "risk", "risk-02")
        self.assertEqual(result["state"], "reviewed")
        self.assertFalse(result["published"])
        cid = self.lab.create("normal"); self.lab.dispatch(cid); self.lab.confirm(cid)
        with self.assertRaises(ValueError):
            self.gate.qualify(candidate_for([self.ids[0], cid]))

class LocalAPITests(unittest.TestCase):
    def test_boundary_and_qualification(self):
        from fastapi import FastAPI
        from fastapi.testclient import TestClient
        from unittest.mock import patch
        from assurance_api import router
        from local_guard import local_only
        with tempfile.TemporaryDirectory() as tmp, patch.dict("os.environ", {"AURALIS_ASSURANCE_DIR": tmp, "AURALIS_TEST_CLIENT": "1"}):
            app = FastAPI()
            app.middleware("http")(local_only)
            app.include_router(router)
            client = TestClient(app)
            ids = []
            for scenario in ("normal", "lost_ack"):
                response = client.post("/assurance-api/cases", params={"scenario": scenario})
                self.assertEqual(response.status_code, 200)
                cid = response.json()["id"]
                base = "/assurance-api/cases/" + cid
                self.assertEqual(client.post(base + "/dispatch").status_code, 200)
                if scenario == "lost_ack":
                    self.assertEqual(client.post(base + "/dispatch").status_code, 409)
                    self.assertEqual(client.post(base + "/reconcile").json()["provider_effects"], 1)
                self.assertEqual(client.post(base + "/confirm").status_code, 200)
                ids.append(cid)
            result = client.post("/assurance-api/genesis/qualify", json={"cases": ids}).json()
            self.assertEqual(result["state"], "qualified")
            for role in ("engineering", "risk"):
                result = client.post("/assurance-api/genesis/" + result["digest"] + "/review/" + role).json()
            self.assertEqual(result["state"], "reviewed")
            self.assertFalse(result["published"])
            with patch.dict("os.environ", {"AURALIS_TEST_CLIENT": "0"}):
                self.assertEqual(client.post("/assurance-api/cases?scenario=normal").status_code, 403)

if __name__ == "__main__":
    unittest.main()
