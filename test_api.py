import tempfile
import unittest
from pathlib import Path
from fastapi.testclient import TestClient
import server


class Sessions(unittest.TestCase):
    def test_replay(self):
        with tempfile.TemporaryDirectory() as path:
            old = server.DB
            self.addCleanup(setattr, server, 'DB', old)
            server.DB = Path(path) / "test.db"
            client = TestClient(server.app)
            uri = '/api/sessions'
            sid = client.post(uri, json={'id': 'dev'}).json()['sid']
            url = uri + '/' + sid
            for version, event in enumerate(['message', 'verify', 'approve']):
                data = dict(version=version, event=event, text='double charge')
                self.assertEqual(client.post(url, json=data).status_code, 200)
            self.assertEqual(client.post(url, json=data).status_code, 409)
            self.assertEqual(client.get(url).json()['profile']['charges'], 1)
            self.assertEqual(client.get('/sessions.sqlite3').status_code, 404)
