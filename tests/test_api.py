import unittest, tempfile, os, json, io
from pypdf import PdfWriter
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
        self.assertEqual(len(r.json()),23)
        self.assertTrue(all(p["url"].startswith("https://") for t in r.json() for p in t["profile"]))
    def test_trails_have_valid_members(self):
        trails=self.client.get("/api/trails").json()
        self.assertEqual(len(trails),5)
        self.assertTrue(all(len(t["ids"])>=2 and set(t["ids"])<= {x["id"] for x in app.DATA} for t in trails))
    def test_trail_guide_evidence_scope(self):
        with patch("app.chat",return_value="Ramappa began in 1213 [R1]. Fort gateways [WF2]. Unrelated [B1].") as chat,patch("app.translate",return_value="తెలుగు") as trans:
            r=self.client.post("/api/trail",json={"trail_id":"kakatiya","question":"Compare the monuments","language":"te-IN"})
            self.assertEqual(r.status_code,200)
            self.assertEqual({p["id"] for p in r.json()["sources"]},{"R1","WF2"})
            self.assertEqual(r.json()["answer"],"తెలుగు")
            self.assertEqual({p["site"] for p in chat.call_args.args[1]["records"]},{app.temple(id)["name"] for id in ("ramappa","thousand","warangal-fort")})
            self.assertIn("Sarvam Translate",r.json()["providers"])
    def test_trail_invalid_and_no_key(self):
        self.assertEqual(self.client.post("/api/trail",json={"trail_id":"invalid","question":"Compare"}).status_code,404)
        self.assertEqual(self.client.post("/api/trail",json={"trail_id":"kakatiya","question":"Compare"}).status_code,503)
    def test_trail_prism(self):
        with patch("app.call",return_value={"answers":{"support":{"choice":"partial","confidence":0.8}}}) as call:
            r=self.client.post("/api/trail/review",json={"trail_id":"kakatiya","answer":"Claim [WF2]"})
            self.assertEqual(r.json()["assessment"],"partial")
            self.assertIn("Warangal Fort",{p["site"] for p in call.call_args.args[1]["state"]["reviewed_evidence"]})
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
    def test_temple_chat_style_and_provider_trace(self):
        with patch("app.chat",return_value="Construction began in 1213 [R1].") as mocked, patch("app.translate",return_value="తెలుగు సమాధానం"):
            r=self.client.post("/api/ask",json={"temple_id":"ramappa","question":"tell the story","style":"story","language":"te-IN"})
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json()["style"],"story")
            self.assertEqual(r.json()["original_answer"],"Construction began in 1213 [R1].")
            self.assertEqual(r.json()["sources"][0]["id"],"R1")
            self.assertEqual(r.json()["providers"],["Sarvam 105B Conversations","Sarvam Translate"])
            self.assertIn("never invent dialogue",mocked.call_args.args[0])
            self.assertEqual(mocked.call_args.kwargs["max_tokens"],900)
        r=self.client.post("/api/ask",json={"temple_id":"ramappa","question":"story","style":"invalid"})
        self.assertEqual(r.status_code,422)
    def test_sources_and_sections(self):
        records=[p for t in app.DATA for p in t["profile"]]
        self.assertEqual(len(records),69)
        self.assertEqual(len({p["id"] for p in records}),len(records))
        self.assertTrue(any(p["type"]=="Scriptural reference" for p in records))
        self.assertTrue(all(p["section"] for p in records))
    def test_discover_only_allowlisted_ids(self):
        with patch("app.chat",return_value='["keesara","fake","gavi","keesara"]'):
            r=self.client.post("/api/discover",json={"question":"Shiva","city":"hyderabad"})
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json()["ids"],["keesara"])
    def test_discover_malformed(self):
        with patch("app.chat",return_value="not json"):
            self.assertEqual(self.client.post("/api/discover",json={"question":"Shiva"}).status_code,502)
    def test_map_cache_and_attribution(self):
        elements=[{"type":"node","id":123,"lat":17.5,"lon":78.5,"tags":{"religion":"hindu","amenity":"place_of_worship","name":"Sample marker"}}]
        with patch("app.httpx.post") as post:
            post.return_value=Mock(json=lambda:{"elements":elements})
            first=self.client.get("/api/map/hyderabad").json()
            second=self.client.get("/api/map/hyderabad").json()
            self.assertEqual(first["records"][0]["id"],"osm-node-123")
            self.assertEqual(second["status"],"cached")
            self.assertEqual(post.call_count,1)
    def test_map_failure(self):
        import httpx
        with patch("app.httpx.post",side_effect=httpx.ConnectError("offline")):
            self.assertEqual(self.client.get("/api/map/hyderabad").json()["status"],"unavailable")
    def test_empty_response_not_cached(self):
        with patch.dict(os.environ,{"SARVAM_API_KEY":"test"}),patch("app.httpx.post") as post:
            post.return_value=Mock(status_code=200,json=lambda:{"choices":[{"message":{"content":None}}]})
            for _ in range(2): app.call("/v2/chat/completions",{"model":"test"},.01)
            self.assertEqual(post.call_count,2)
    def test_audio_mime_normalization(self):
        with patch("app.call",return_value={"transcript":"Shiva"}) as fake:
            r=self.client.post("/api/transcribe",files={"file":("a.webm",b"audio","audio/webm;codecs=opus")})
            self.assertEqual(r.status_code,200)
            self.assertEqual(fake.call_args.kwargs["files"]["file"][2],"audio/webm")
    def document_form(self,permission="true"):
        return {"source_url":"https://whc.unesco.org/en/list/1570/","temple_id":"ramappa","permission":permission,"language":"en-IN"}
    def test_document_workflow(self):
        blob=(app.ROOT/"samples"/"ramappa-source-note.pdf").read_bytes()
        response={"documents":[{"pages":[{"blocks":[{"text":"The temple was begun in 1213."}]}]}]}
        with patch.dict(os.environ,{"SARVAM_API_KEY":"test"}),patch("app.doc_request",side_effect=[{"job_id":"job-123"},{"status":"completed"},response]) as doc:
            r=self.client.post("/api/documents/parse",data=self.document_form(),files={"file":("a.pdf",blob,"application/pdf")})
            self.assertEqual(r.status_code,200);job=r.json();self.assertTrue(job["demo_fixture"])
            duplicate=self.client.post("/api/documents/parse",data=self.document_form(),files={"file":("a.pdf",blob,"application/pdf")})
            self.assertEqual(duplicate.json()["id"],job["id"])
            self.assertEqual(doc.call_count,1)
            status=self.client.get("/api/documents/"+job["id"]).json()
            self.assertEqual(status["text"],"The temple was begun in 1213.")
            self.assertEqual(doc.call_count,3)
            self.assertEqual(self.client.get("/api/documents/"+job["id"]).json(),status)
            self.assertEqual(doc.call_count,3)
        proposals=[{"title":"Date","text":"Construction began in 1213.","type":"Historical evidence","evidence_excerpt":"The temple was begun in 1213."},{"title":"False","text":"made up","type":"Historical evidence","evidence_excerpt":"A non-existent sentence."}]
        with patch("app.chat",return_value=json.dumps(proposals)) as chat:
            draft=self.client.post("/api/documents/"+job["id"]+"/draft").json()
            self.assertEqual(len(draft["drafts"]),1)
            self.assertEqual(draft["review_status"],"needs_human_review")
            self.client.post("/api/documents/"+job["id"]+"/draft")
            self.assertEqual(chat.call_count,1)
            self.assertEqual(len(app.DATA),23)
    def test_document_validation(self):
        pdf=PdfWriter();pdf.add_blank_page(width=100,height=100);pdf.add_blank_page(width=100,height=100);buffer=io.BytesIO();pdf.write(buffer)
        with patch("app.doc_request") as doc:
            for blob,permission in [(b"invalid","true"),(buffer.getvalue(),"true"),(b"invalid","false")]:
                r=self.client.post("/api/documents/parse",data=self.document_form(permission),files={"file":("a.pdf",blob,"application/pdf")})
                self.assertEqual(r.status_code,422)
            doc.assert_not_called()
    def test_access_gate(self):
        with patch.dict(os.environ,{"KSHETRA_ACCESS_CODE":"secret","KSHETRA_PUBLIC_MODE":"1"}):
            self.assertEqual(self.client.get("/api/temples").status_code,200)
            self.assertEqual(self.client.get("/api/documents/sample").status_code,401)
            self.assertEqual(self.client.post("/api/ask",json={"temple_id":"birla","question":"When?"}).status_code,401)
            self.assertEqual(self.client.get("/api/documents/sample",headers={"X-Kshetra-Access-Code":"secret"}).status_code,200)
        with patch.dict(os.environ,{"KSHETRA_ACCESS_CODE":"","KSHETRA_PUBLIC_MODE":"1"}):
            self.assertEqual(self.client.get("/api/documents/sample").status_code,503)
    def test_atlas_command_validated(self):
        with patch("app.chat",return_value='{"action":"compare","ids":["ramappa","thousand","invented"]}'):
            r=self.client.post("/api/atlas/command",json={"question":"compare Kakatiya temples","city":"warangal"})
            self.assertEqual(r.status_code,200);self.assertEqual(r.json()["ids"],["ramappa","thousand"])
        with patch("app.chat",return_value='{"action":"execute_shell","ids":[]}'):
            self.assertEqual(self.client.post("/api/atlas/command",json={"question":"bad"}).status_code,502)
    def test_atlas_chat_grounding_and_scope(self):
        with patch("app.chat",return_value='{"action":"search","ids":["ramappa","thousand","bull","invented"],"answer":"Ramappa dates to 1213 [R1]."}') as mocked:
            r=self.client.post("/api/atlas/chat",json={"question":"Kakatiya temples","city":"telangana","history":[{"role":"user","content":"Show history"}]})
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json()["ids"],["ramappa","thousand"])
            self.assertEqual(r.json()["sources"][0]["id"],"R1")
            self.assertEqual(len(mocked.call_args.args[1]["temples"]),14)
            self.assertEqual(len(mocked.call_args.args[1]["history"]),1)
    def test_atlas_explicit_deity_search_recovers_empty_model_result(self):
        with patch("app.chat",return_value='{"action":"search","ids":[],"answer":"No matching sites"}'):
            r=self.client.post("/api/atlas/chat",json={"question":"Show Shiva temples in Telangana","city":"telangana"}).json()
            self.assertEqual(set(r["ids"]),{"keesara","ramappa","thousand","vemulawada","alampur"})
            self.assertTrue(r["catalog_filter_applied"])
            self.assertIn("5 matching sites",r["answer"])
            r=self.client.post("/api/atlas/chat",json={"question":"List Vishnu temples in Telangana","city":"telangana"}).json()
            self.assertEqual(r["ids"],["thousand"])
            r=self.client.post("/api/atlas/chat",json={"question":"List Shiva temples in Tamil Nadu","city":"telangana"}).json()
            self.assertEqual(r["ids"],[])
    def test_complex_deity_queries_not_overridden(self):
        for question in ("Show Shiva temples in Telangana built after 1200","Compare Shiva temples in Telangana","Show Shiva temples in Atlantis"):
            self.assertIsNone(app.explicit_deity_search(question,app.DATA))
    def test_atlas_chat_rejects_invalid_actions(self):
        with patch("app.chat",return_value='{"action":"execute","ids":[],"answer":"bad"}'):
            self.assertEqual(self.client.post("/api/atlas/chat",json={"question":"bad"}).status_code,502)
        self.assertEqual(self.client.post("/api/atlas/chat",json={"question":"bad","city":"invalid"}).status_code,422)
    def test_atlas_chat_key_missing(self):
        self.assertEqual(self.client.post("/api/atlas/chat",json={"question":"history"}).status_code,503)
    def test_lens_vision_grounding(self):
        from PIL import Image
        import base64
        buffer=io.BytesIO();Image.new("RGB",(1200,800),"tan").save(buffer,format="PNG")
        with patch("app.call",return_value={"choices":[{"message":{"content":"A carved stone feature."}}]}) as call,patch("app.chat",return_value="Ramappa construction began in 1213 [R1].") as chat:
            r=self.client.post("/api/lens",data={"temple_id":"ramappa","permission":"true","language":"en-IN","question":"What is this?"},files={"file":("photo.png",buffer.getvalue(),"image/png")})
            self.assertEqual(r.status_code,200);self.assertEqual(r.json()["sources"][0]["id"],"R1")
            body=call.call_args.args[1];self.assertEqual(body["model"],"gemma4")
            uri=body["messages"][0]["content"][1]["image_url"]["url"]
            self.assertTrue(uri.startswith("data:image/jpeg;base64,"))
            im=Image.open(io.BytesIO(base64.b64decode(uri.split(",")[1])))
            self.assertLessEqual(max(im.size),960)
            self.assertIn("unverified",chat.call_args.args[0])
    def lens_photo(self):
        from PIL import Image
        buffer=io.BytesIO()
        Image.new("RGB",(32,32),"tan").save(buffer,format="PNG")
        return {"file":("photo.png",buffer.getvalue(),"image/png")}
    def test_lens_auto_without_temple(self):
        with patch("app.call",return_value={"choices":[{"message":{"content":"Visible polished bracket figure; a possible Kakatiya-style feature."}}]}) as vision,patch("app.chat",return_value=json.dumps({"matches":[{"site_id":"ramappa","reason":"Polished bracket figure is compatible with R3, but the photo location is not established.","source_ids":["R3"]}]})) as chat:
            r=self.client.post("/api/lens",data={"permission":"true"},files=self.lens_photo())
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json()["mode"],"auto")
            self.assertEqual(r.json()["matches"][0]["site_id"],"ramappa")
            self.assertEqual(r.json()["matches"][0]["sources"][0]["id"],"R3")
            self.assertEqual(r.json()["catalog_size"],23)
            self.assertIn("POSSIBLE",vision.call_args.args[1]["messages"][0]["content"][0]["text"])
            self.assertEqual(len(chat.call_args.args[1]["catalog"]),23)
    def test_artifact_clue_match_is_source_specific(self):
        obs="A black stone female dancer on a pillar, with arms lifted above her head, one leg raised. At her feet are two smaller seated figures."
        with patch("app.call",return_value={"choices":[{"message":{"content":obs}}]}),patch("app.chat",return_value='{"matches":[]}'):
            r=self.client.post("/api/lens",data={"permission":"true"},files=self.lens_photo())
        self.assertEqual(r.status_code,200)
        m=r.json()["matches"][0]
        self.assertEqual(m["site_id"],"ramappa")
        self.assertEqual(m["match_basis"],"documented_visual_clues")
        self.assertEqual(m["sources"][0]["id"],"R6")
        self.assertIn("#page=38",m["reference_url"])
        self.assertGreaterEqual(len(m["clues"]),5)
    def test_artifact_clues_require_distinctive_combination(self):
        for obs in ["A dark stone dancing woman on a pillar.", "A dancer with arms raised above her head and one leg bent.", "Black stone woman, both arms lifted above her head holding a snake, one leg bent, two attendants at her feet."]:
            self.assertEqual(app.artifact_clue_matches(obs),[])
    def test_artifact_clues_generalize_beyond_ramappa(self):
        self.assertEqual(app.artifact_clue_matches("A sun disc, moon disc and carved stone umbrella.")[0]["site_id"],"gavi")
        self.assertEqual(app.artifact_clue_matches("Four carved stone gateways in a fort.")[0]["site_id"],"warangal-fort")
        for artifact in app.ARTIFACTS:
            self.assertIn(artifact["source_id"],{p["id"] for p in app.temple(artifact["site_id"])["profile"]})
    def test_bundled_gallery_complete_and_attributed(self):
        for t in app.DATA:
            for photo in t["photos"]:
                item=app.GALLERY[photo]
                self.assertTrue(item["artist"] and item["license"] and item["source"])
                self.assertTrue((app.ROOT/"static"/item["local"].lstrip("/")).is_file())
        for site,refs in app.PHOTO_REFS.items():
            for ref in refs:
                self.assertIn(ref["source_id"],{p["id"] for p in app.temple(site)["profile"]})
                self.assertIn(ref["file"],app.GALLERY)
    def test_reference_shortlist_extendable_without_site_code(self):
        # A synthetic subject tag attached to an existing valid reference is enough
        # to make it retrievable; no site-specific branch is required.
        ref=app.PHOTO_REFS["lepakshi"][0].copy()
        ref["keywords"]=["rare sample motif"]
        with patch("app.PHOTO_REFS",{"lepakshi":[ref]}):
            refs=app.photo_shortlist("A rare sample motif carved in stone.",[])
        self.assertEqual([r["site_id"] for r in refs],["lepakshi"])
    def test_reference_shortlist_handles_generic_plural_bracket_description(self):
        obs="The image shows two carved stone brackets supporting a ceiling. These figures are possible interpretations of celestial nymphs (apsaras)."
        refs=app.photo_shortlist(obs,[])
        self.assertTrue(refs)
        self.assertTrue(all(r["site_id"]=="ramappa" for r in refs))
        self.assertEqual(app.photo_shortlist("A flat blue rectangle",[]),[])
    def test_lens_catalog_failure_not_marked_as_success(self):
        obs="Dark stone female dancer on a pillar, arms lifted above her head, one leg raised and two figures at her feet."
        with patch("app.call",return_value={"choices":[{"message":{"content":obs}}]}),patch("app.chat",side_effect=app.HTTPException(429,"Budget reached")):
            r=self.client.post("/api/lens",data={"permission":"true"},files=self.lens_photo()).json()
        self.assertFalse(r["catalog_call_succeeded"])
        self.assertNotIn("Sarvam 105B Conversations",r["providers"])
        self.assertEqual(r["matches"][0]["site_id"],"ramappa")
    def test_lens_photo_comparison_ranks_distinctive_reference(self):
        obs="A reclining bull, possibly Nandi, with ornamental necklaces."
        response={"comparisons":[{"id":"A","similarity":"distinctive","reason":"Matching neck ornament and pale stone."},{"id":"B","similarity":"different","reason":"Dark stone and different neck pattern."},{"id":"C","similarity":"general","reason":"Same subject but distinctive details differ."}]}
        matches={"matches":[{"site_id":"thousand","reason":"A large Nandi [P3].","source_ids":["P3"]},{"site_id":"lepakshi","reason":"A monolithic Nandi [LP1].","source_ids":["LP1"]}]}
        vision=[{"choices":[{"message":{"content":obs}}]},{"choices":[{"message":{"content":json.dumps(response)}}]}]
        with patch("app.call",side_effect=vision) as call,patch("app.chat",return_value=json.dumps(matches)):
            r=self.client.post("/api/lens",data={"permission":"true","compare_photos":"true"},files=self.lens_photo())
        self.assertEqual(r.status_code,200)
        x=r.json();self.assertEqual(x["matches"][0]["site_id"],"lepakshi")
        self.assertEqual(x["photo_comparison"]["status"],"compared")
        self.assertEqual(call.call_count,2)
        import base64
        from PIL import Image
        uri=call.call_args.args[1]["messages"][0]["content"][1]["image_url"]["url"]
        self.assertEqual(Image.open(io.BytesIO(base64.b64decode(uri.split(",")[1]))).size,(960,960))
    def test_lens_photo_comparison_invalid_response_preserves_text(self):
        vision=[{"choices":[{"message":{"content":"Nandi sculpture."}}]},{"choices":[{"message":{"content":'{"comparisons":[{"id":"Z","similarity":"distinctive","reason":"invented"}]}'}}]}]
        with patch("app.call",side_effect=vision),patch("app.chat",return_value='{"matches":[]}'):
            r=self.client.post("/api/lens",data={"permission":"true","compare_photos":"true"},files=self.lens_photo())
        self.assertEqual(r.json()["photo_comparison"]["status"],"unavailable")
        self.assertEqual(r.json()["matches"],[])
    def test_lens_unknown_photo_skips_additional_call(self):
        with patch("app.call",return_value={"choices":[{"message":{"content":"An unclear object."}}]}) as call,patch("app.chat",return_value='{"matches":[]}'):
            r=self.client.post("/api/lens",data={"permission":"true","compare_photos":"true"},files=self.lens_photo())
        self.assertEqual(r.json()["photo_comparison"]["status"],"unavailable")
        self.assertEqual(call.call_count,1)
    def test_lens_auto_rejects_invalid_matches(self):
        candidates=[{"site_id":"ramappa","reason":"Wrong record","source_ids":["B1"]},{"site_id":"fake","reason":"Invented site","source_ids":["R3"]},{"site_id":"ramappa","reason":"Fake citation [FAKE99]","source_ids":["R3"]}]
        with patch("app.call",return_value={"choices":[{"message":{"content":"Generic stone carving."}}]}),patch("app.chat",return_value=json.dumps({"matches":candidates})):
            r=self.client.post("/api/lens",data={"permission":"true","temple_id":"auto"},files=self.lens_photo())
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json()["matches"],[])
            self.assertEqual(r.json()["status"],"matching_unavailable")
    def test_lens_auto_no_match_preserves_observation(self):
        for raw,status in [('{"matches":[]}',"no_match"),("not JSON","matching_unavailable")]:
            with patch("app.call",return_value={"choices":[{"message":{"content":"A generic pillar."}}]}),patch("app.chat",return_value=raw):
                r=self.client.post("/api/lens",data={"permission":"true"},files=self.lens_photo())
                self.assertEqual(r.json()["status"],status)
                self.assertEqual(r.json()["observation"],"A generic pillar.")
                self.assertEqual(r.json()["matches"],[])
    def test_lens_auto_match_provider_error(self):
        with patch("app.call",return_value={"choices":[{"message":{"content":"A carving."}}]}),patch("app.chat",side_effect=app.HTTPException(429,"Local cap reached")):
            r=self.client.post("/api/lens",data={"permission":"true"},files=self.lens_photo())
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json()["status"],"matching_unavailable")
    def test_lens_auto_followup_without_site(self):
        with patch("app.chat",return_value="The location cannot be established.") as chat:
            r=self.client.post("/api/lens/followup",json={"temple_id":"auto","question":"Which temple?","observation":"A generic carving."})
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json()["sources"],[])
            self.assertIn("No historical records",chat.call_args.args[0])
    def test_lens_auto_permission(self):
        with patch("app.call") as call:
            r=self.client.post("/api/lens",files=self.lens_photo())
            self.assertEqual(r.status_code,422)
            call.assert_not_called()
    def test_lens_rejects_bad_photo_or_permission(self):
        with patch("app.call") as call:
            for consent in ("true","false"):
                r=self.client.post("/api/lens",data={"temple_id":"ramappa","permission":consent},files={"file":("bad.png",b"not an image","image/png")})
                self.assertIn(r.status_code,(415,422))
            call.assert_not_called()
    def test_prism_contract(self):
        with patch("app.call",return_value={"answers":{"support":{"choice":"partial","confidence":.81}}}) as call:
            r=self.client.post("/api/evidence/check",json={"temple_id":"ramappa","answer":"Example answer."})
            self.assertEqual(r.status_code,200);self.assertEqual(r.json()["assessment"],"partial")
            self.assertEqual(call.call_args.args[0],"/v2/systemone");self.assertEqual(call.call_args.args[1]["model"],"sarvam-prism")
    def test_citation_integrity_unknown_and_uncited(self):
        with patch("app.chat",return_value="Claim [R1] and [FAKE99]."):
            r=self.client.post("/api/ask",json={"temple_id":"ramappa","question":"history"}).json()
            self.assertTrue(r["answer_withheld"])
            self.assertEqual(r["citation_integrity"]["status"],"no_citations")
            self.assertEqual(r["sources"],[])
            self.assertNotIn("FAKE99",r["original_answer"])
            self.assertNotIn("Claim",r["answer"])
        with patch("app.chat",return_value="The supplied sources do not establish this."):
            r=self.client.post("/api/ask",json={"temple_id":"ramappa","question":"unknown verse"}).json()
            self.assertEqual(r["citation_integrity"]["status"],"no_citations")
    def test_story_journey_validated_sources(self):
        chapters=[{"title":"Origins","narration":"Construction began in 1213.","ids":["R1"]},{"title":"Roof","narration":"The roof uses lightweight bricks.","ids":["R2"]}]
        with patch("app.chat",return_value=json.dumps(chapters)) as chat,patch("app.translate",side_effect=lambda text,lang:"తెలుగు "+text) as translate:
            r=self.client.post("/api/story",json={"temple_id":"ramappa","language":"te-IN"})
            self.assertEqual(r.status_code,200);self.assertEqual(len(r.json()["chapters"]),2)
            self.assertEqual(r.json()["chapters"][1]["sources"][0]["id"],"R2")
            self.assertEqual(translate.call_count,4)
            self.assertIn("Sarvam Translate",r.json()["providers"])
            self.assertEqual(chat.call_count,1)
    def test_story_rejects_unrelated_sources(self):
        invalid=[{"title":"Origins","narration":"Claim","ids":["B1"]},{"title":"Roof","narration":"Claim","ids":["R2"]}]
        with patch("app.chat",return_value=json.dumps(invalid)),patch("app.translate") as trans:
            r=self.client.post("/api/story",json={"temple_id":"ramappa","language":"te-IN"})
            self.assertEqual(r.status_code,502);trans.assert_not_called()
        with patch("app.chat",return_value="not JSON"):
            self.assertEqual(self.client.post("/api/story",json={"temple_id":"ramappa"}).status_code,502)
    def test_story_no_key_and_invalid_site(self):
        self.assertEqual(self.client.post("/api/story",json={"temple_id":"ramappa"}).status_code,503)
        self.assertEqual(self.client.post("/api/story",json={"temple_id":"fake"}).status_code,404)
    def test_lens_followup_text_only(self):
        with patch("app.chat",return_value="The supplied record dates the start of construction to 1213 [R1].") as chat,patch("app.call") as vision:
            r=self.client.post("/api/lens/followup",json={"temple_id":"ramappa","question":"When was it built?","observation":"A curved carving."})
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json()["citation_integrity"]["valid_ids"],["R1"])
            self.assertIn("unverified",chat.call_args.args[0])
            self.assertEqual(chat.call_args.args[1]["unverified_observation"],"A curved carving.")
            vision.assert_not_called()
    def test_evaluation_case_definitions(self):
        import evaluate
        evaluate.validate_cases()
        self.assertEqual(len(evaluate.CASES),8)
    def test_atlas_cross_region_scope(self):
        with patch("app.chat",return_value='{"action":"open","ids":["hampi"],"answer":"Virupaksha expanded in the early sixteenth century [HM1]."}') as chat:
            r=self.client.post("/api/atlas/chat",json={"city":"all","question":"Open Hampi"})
            self.assertEqual(r.json()["ids"],["hampi"])
            self.assertEqual(len(chat.call_args.args[1]["temples"]),23)
            self.assertEqual(r.json()["citation_integrity"]["valid_ids"],["HM1"])
    def test_lens_speak(self):
        with patch("app.call",return_value={"audios":["audio"]}):
            r=self.client.post("/api/speak",json={"text":"Test narration","language":"en-IN"})
            self.assertEqual(r.status_code,200);self.assertEqual(r.json()["provider"],"Bulbul v4 Flash")
if __name__=="__main__":unittest.main()
