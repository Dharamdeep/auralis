import json
import unittest
import httpx
from unittest.mock import AsyncMock, patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from assistant_api import router, MODEL, Case, analyse


class AssistantTest(unittest.IsolatedAsyncioTestCase):
    async def test_evidence_and_permissions(self):
        client = AsyncMock()
        result = {"summary": "Test", "buying_quote": "Invented"}
        for extra in ({}, {"approve": True}):
            client.post.return_value = httpx.Response(
                200, request=httpx.Request("POST", "http://localhost"),
                json={"done": True, "model": MODEL,
                      "message": {"content": json.dumps(result | extra)}})
            if extra:
                with self.assertRaises(ValueError):
                    await analyse(Case(message="Help"), client)
            else:
                self.assertEqual((await analyse(Case(message="Help"), client))["buying_quote"], "")

    def test_local_only_and_offline(self):
        app = FastAPI()
        app.include_router(router)
        client = TestClient(app, base_url="http://localhost")
        request = {"message": "Test"}
        self.assertEqual(client.post("/desk/qwen", json=request).status_code, 403)
        with patch("assistant_api.analyse", side_effect=httpx.ConnectError("offline")):
            response = client.post("/desk/qwen", headers={"X-Auralis": "demo"}, json=request)
            self.assertEqual(response.status_code, 503)
