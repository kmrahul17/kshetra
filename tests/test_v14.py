import unittest, os, tempfile
from unittest.mock import patch
from pathlib import Path
from fastapi.testclient import TestClient
import app

class V14(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.db=patch.object(app,"DB",Path(self.tmp.name)/"usage.sqlite3");self.db.start()
        self.env=patch.dict(os.environ,{"SARVAM_API_KEY":"","RENDER":"","KSHETRA_PUBLIC_MODE":"","KSHETRA_PUBLIC_DEMO":"","KSHETRA_ACCESS_CODE":""});self.env.start()
        self.client=TestClient(app.APP)
    def tearDown(self):
        self.env.stop();self.db.stop();self.tmp.cleanup()
    def test_telugu_question_normalized_before_105b(self):
        with patch("app.call",return_value={"translated_text":"What is special about Ramappa Temple?"}) as translation,patch("app.chat",return_value="Lightweight bricks [R2].") as chat,patch("app.translate",return_value="తేలికపాటి ఇటుకలు [R2]."):
            r=self.client.post("/api/ask",json={"temple_id":"ramappa","question":"రామప్ప ఆలయం ప్రత్యేకత ఏమిటి?","language":"te-IN"})
            self.assertEqual(r.status_code,200)
            self.assertEqual(chat.call_args.args[1]["question"],"What is special about Ramappa Temple?")
            self.assertEqual(translation.call_args.args[1]["source_language_code"],"te-IN")
            self.assertEqual(r.json()["sources"][0]["id"],"R2")
    def test_english_skips_extra_translation(self):
        with patch("app.call") as provider:
            self.assertEqual(app.normalize_question("What is special about Ramappa?"),"What is special about Ramappa?")
            provider.assert_not_called()
    def test_translation_failure_does_not_call_chat(self):
        with patch("app.call",return_value={}),patch("app.chat") as chat:
            r=self.client.post("/api/ask",json={"temple_id":"ramappa","question":"తెలుగు"})
            self.assertEqual(r.status_code,502);chat.assert_not_called()
    def test_render_defaults_to_restricted(self):
        with patch.dict(os.environ,{"RENDER":"true"}):
            self.assertEqual(self.client.get("/api/temples").status_code,200)
            self.assertEqual(self.client.post("/api/ask",json={"temple_id":"ramappa","question":"History"}).status_code,503)
    def test_opt_in_demo_limits_and_private_documents(self):
        with patch.dict(os.environ,{"RENDER":"true","KSHETRA_PUBLIC_DEMO":"1","KSHETRA_PUBLIC_MINUTE_REQUESTS":"1","KSHETRA_PUBLIC_DAILY_REQUESTS":"5"}),patch("app.chat",return_value="Construction [R1]."):
            payload={"temple_id":"ramappa","question":"History"}
            self.assertEqual(self.client.post("/api/ask",json=payload).status_code,200)
            self.assertEqual(self.client.post("/api/ask",json=payload).status_code,429)
            self.assertEqual(self.client.get("/api/documents/sample").status_code,503)
    def test_prism_distribution_checks(self):
        with patch("app.call",return_value={"answers":{"support":{"choice":"supported","confidence":.8,"probabilities":{"supported":.8,"partial":.15,"unsupported":.05}}}}):
            r=self.client.post("/api/evidence/check",json={"temple_id":"ramappa","answer":"Construction [R1]"})
            self.assertEqual(r.json()["probabilities"]["supported"],.8)
