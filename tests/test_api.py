import unittest, tempfile, os
from pathlib import Path
from unittest.mock import patch, Mock
from fastapi.testclient import TestClient
import app
class API(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.db=patch.object(app,"DB",Path(self.tmp.name)/"test.sqlite3")
        self.db.start()
        self.key=patch.dict(os.environ,{"SARVAM_API_KEY":""})
        self.key.start()
        self.client=TestClient(app.APP)
    def tearDown(self): self.key.stop(); self.db.stop(); self.tmp.cleanup()
    def test_profiles(self):
        r=self.client.get("/api/temples");self.assertEqual(r.status_code,200)
        self.assertEqual(len(r.json()),2)
        self.assertTrue(all(p["url"].startswith("https://") for t in r.json() for p in t["profile"]))
    def test_index(self): self.assertIn("Kshetra",self.client.get("/").text)
    def test_key_missing(self):
        self.assertEqual(self.client.post("/api/ask",json={"temple_id":"birla","question":"history"}).status_code,503)
    def test_invalid_temple(self):
        self.assertEqual(self.client.post("/api/ask",json={"temple_id":"x","question":"history"}).status_code,404)
    def test_invalid_language(self):
        self.assertEqual(self.client.post("/api/narrate",json={"temple_id":"birla","language":"x"}).status_code,422)
    def test_budget(self):
        with patch.object(app,"LIMIT",.1):
            app.reserve(.08)
            with self.assertRaises(app.HTTPException):app.reserve(.03)
    def test_cache(self):
        with patch.dict(os.environ,{"SARVAM_API_KEY":"test"}),patch("app.httpx.post") as post:
            post.return_value=Mock(status_code=200,json=lambda:{"ok":True})
            app.call("/fake",{"a":1},.01);app.call("/fake",{"a":1},.01)
            self.assertEqual(post.call_count,1)
    def test_grounded_chat_contract(self):
        with patch("app.call",return_value={"choices":[{"message":{"content":"Built in 1976 [B1]."}}]}) as fake:
            r=self.client.post("/api/ask",json={"temple_id":"birla","question":"When?"})
            self.assertEqual(r.status_code,200);self.assertIn("B1",r.json()["answer"])
            self.assertIn("Never invent",fake.call_args.args[1]["messages"][0]["content"])
if __name__=="__main__":unittest.main()
