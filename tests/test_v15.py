"""Offline multilingual API contracts; no live provider calls."""
import io, json, os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from PIL import Image
import app

QUESTIONS={
"en-IN":"What is special about Ramappa?",
"te-IN":"రామప్ప ఆలయం ప్రత్యేకత ఏమిటి?",
"hi-IN":"रामप्पा मंदिर की क्या विशेषता है?",
"ta-IN":"ராமப்பா கோயிலின் சிறப்பு என்ன?",
"kn-IN":"ರಾಮಪ್ಪ ದೇವಾಲಯದ ವಿಶೇಷತೆ ಏನು?",
"ml-IN":"രാമപ്പ ക്ഷേത്രത്തിന്റെ പ്രത്യേകത എന്താണ്?",
"mr-IN":"रामप्पा मंदिराचे वैशिष्ट्य काय?",
"bn-IN":"রামাপ্পা মন্দিরের বিশেষত্ব কী?",
"gu-IN":"રામપ્પા મંદિરની વિશેષતા શું છે?",
"pa-IN":"ਰਾਮੱਪਾ ਮੰਦਰ ਦੀ ਵਿਸ਼ੇਸ਼ਤਾ ਕੀ ਹੈ?",
"od-IN":"ରାମପ୍ପା ମନ୍ଦିରର ବିଶେଷତା କଣ?"
}

class V15(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.db=patch.object(app,"DB",Path(self.tmp.name)/"db.sqlite3");self.db.start()
        self.env=patch.dict(os.environ,{"SARVAM_API_KEY":"","RENDER":"","KSHETRA_PUBLIC_MODE":"","KSHETRA_PUBLIC_DEMO":"","KSHETRA_ACCESS_CODE":""});self.env.start()
        self.client=TestClient(app.APP)
    def tearDown(self):
        self.env.stop();self.db.stop();self.tmp.cleanup()

    def test_all_languages_input_contract(self):
        for lang,q in QUESTIONS.items():
            with self.subTest(lang=lang),patch("app.call",return_value={"translated_text":"Question in English"}) as call:
                result=app.normalize_question(q)
                if lang=="en-IN":self.assertEqual(result,q);call.assert_not_called();continue
                self.assertEqual(result,"Question in English")
                body=call.call_args.args[1]
                expected="auto" if lang in ("hi-IN","mr-IN") else lang
                self.assertEqual(body["source_language_code"],expected)
                self.assertEqual(body["model"],"mayura:v1" if expected=="auto" else "sarvam-translate:v1")
                self.assertEqual(body["target_language_code"],"en-IN")
    def test_all_languages_all_feature_routes(self):
        def provider(path,body,cost,**kwargs):
            if path=="/translate":
                self.assertLessEqual(len(body["input"]),1000 if body["model"]=="mayura:v1" else 2000)
                if body["model"]=="sarvam-translate:v1":self.assertNotEqual(body["source_language_code"],"auto")
                return {"translated_text":"Mock translation"}
            if path=="/text-to-speech":
                self.assertEqual(body["language_code"],lang);return {"audios":["mock"]}
            if path=="/v2/chat/completions" and body["model"]=="gemma4":
                return {"choices":[{"message":{"content":"A carved pillar."}}]}
            raise AssertionError(path)
        def model(system,payload,**kwargs):
            if "museum audio-tour" in system:
                return json.dumps([{"title":"Origins","narration":"Construction began in 1213.","ids":["R1"]},{"title":"Roof","narration":"The roof uses lightweight bricks.","ids":["R2"]}])
            if "map controller" in system:return json.dumps({"action":"answer","ids":["ramappa"],"answer":"Features [R1, R2]."})
            if "catalog search assistant" in system:return '{"matches":[]}'
            return "Features [R1, R2]."
        image=io.BytesIO();Image.new("RGB",(300,300),"white").save(image,format="PNG")
        for lang,q in QUESTIONS.items():
            with self.subTest(lang=lang),patch("app.call",side_effect=provider),patch("app.chat",side_effect=model):
                for path,payload,field in [
                    ("/api/ask",{"temple_id":"ramappa","question":q},"answer"),
                    ("/api/atlas/chat",{"city":"telangana","question":q},"answer"),
                    ("/api/trail",{"trail_id":"kakatiya","question":q},"answer"),
                    ("/api/lens/followup",{"temple_id":"ramappa","question":q,"observation":"A carving."},"answer"),
                    ("/api/story",{"temple_id":"ramappa"},"chapters"),
                    ("/api/narrate",{"temple_id":"ramappa"},"audio"),
                    ("/api/speak",{"text":q},"audio")]:
                    r=self.client.post(path,json={**payload,"language":lang})
                    self.assertEqual(r.status_code,200,(path,r.text))
                    self.assertTrue(r.json()[field],path)
                    if field=="answer" and lang!="en-IN":self.assertEqual(r.json()[field],"Mock translation [R1, R2]")
                for site in ("ramappa","auto"):
                    r=self.client.post("/api/lens",data={"language":lang,"question":q,"temple_id":site,"permission":"true"},files={"file":("test.png",image.getvalue(),"image/png")})
                    self.assertEqual(r.status_code,200,r.text)
                    if lang!="en-IN":self.assertEqual(r.json()["observation"],"Mock translation")
    def test_grouped_citations_across_routes(self):
        msg="Features [R1, R2; R3] and [R2]. Unknown [ZZ9, R4]."
        self.assertEqual(app.extract_citations(msg),["R1","R2","R3","ZZ9","R4"])
        with patch("app.chat",return_value=msg):
            for path,payload in [("/api/ask",{"temple_id":"ramappa"}),("/api/lens/followup",{"temple_id":"ramappa","observation":"A carving."}),("/api/trail",{"trail_id":"kakatiya"})]:
                r=self.client.post(path,json={**payload,"question":"What features?"}).json()
                if path=="/api/ask":
                    self.assertTrue(r["answer_withheld"])
                    self.assertEqual(r["sources"],[])
                else:
                    self.assertEqual({p["id"] for p in r["sources"]},{"R1","R2","R3","R4"})
        with patch("app.chat",return_value=json.dumps({"action":"answer","ids":["ramappa"],"answer":msg})):
            r=self.client.post("/api/atlas/chat",json={"question":"Features?"}).json()
            self.assertEqual(set(r["citation_integrity"]["valid_ids"]),{"R1","R2","R3","R4"})
            self.assertEqual(r["citation_integrity"]["unknown_ids"],["ZZ9"])
    def test_long_ambiguous_script_uses_bounded_requests(self):
        with patch("app.call",return_value={"translated_text":"chunk"}) as call:
            self.assertEqual(app.normalize_question("हिंदी "*220),"chunk chunk")
            self.assertTrue(all(len(c.args[1]["input"])<=1000 for c in call.call_args_list))
