"""Kshetra end-to-end evaluation, opt-in for paid requests.

Default: validate fixture definitions and list planned tests; never contacts a provider.
--live: use a running instance (localhost by default), honoring existing access and limits.
Results report contract checks separately from human semantic/linguistic assessment.
No retries of failed requests; stops on authentication, rate/budget or server-key errors.
"""
import argparse
import base64
import io
import json
import os
import re
import time
import wave
from pathlib import Path
from urllib.parse import urlparse
from datetime import datetime, timezone

import httpx
from PIL import Image
from evaluate import CASES, validate_cases
from check_languages import QUESTIONS
from app import extract_citations, ROOT, DATA, TRAILS, SCRIPT_CODES

SITES={x["id"]:x for x in DATA}
GALLERY=json.loads((ROOT/"static/gallery.json").read_text(encoding="utf-8"))
VALID_IDS={r["id"] for t in DATA for r in t["profile"]}
ALLOWED_ACTIONS={"answer","search","open","timeline","compare","lens","overview"}

def check(condition, message, errors):
    if not condition:errors.append(message)

def text(x):
    return isinstance(x,str) and bool(x.strip())

def image_sample(name):
    item=GALLERY[name]
    return (ROOT/"static"/item["local"].lstrip("/")).read_bytes()

def audio_bytes(obj):
    raw=base64.b64decode(obj.get("audio",""),validate=True)
    with wave.open(io.BytesIO(raw)) as wav:
        assert wav.getnframes()>0 and wav.getframerate()>0
    return raw

def validate_answer(obj,expect=(),lang="en-IN",allow_withheld=False):
    errs=[]
    orig=obj.get("original_answer","")
    ans=obj.get("answer",obj.get("context",""))
    check(text(orig) and text(ans),"Missing answer",errs)
    check(allow_withheld or not obj.get("answer_withheld",False),"Answer was withheld by citation guard",errs)
    original=extract_citations(orig) if text(orig) else []
    displayed=extract_citations(ans) if text(ans) else []
    check(set(original)<=VALID_IDS,"Unknown original citation identifier",errs)
    check(not obj.get("citation_integrity",{}).get("unknown_ids"),"Citation outside supplied record scope",errs)
    check(not obj.get("citation_warning",False),"Trail citation warning",errs)
    check(set(expect)<=set(original),"Expected source identifier missing",errs)
    check(displayed==original,"Displayed citations differ from original",errs)
    if lang!="en-IN" and text(ans):
        code="auto" if lang in ("hi-IN","mr-IN") else lang
        bounds=next(((lo,hi) for l,lo,hi in SCRIPT_CODES if l==code),None)
        check(bool(bounds) and any(c.isalpha() and bounds[0]<=ord(c)<=bounds[1] for c in ans),"Expected requested script missing",errs)
    return errs

def summarize(obj):
    # No base64 audio, uploaded photo or account secrets in saved output.
    return {k:v for k,v in obj.items() if k in (
      "answer","original_answer","context","observation","original_observation","ids","action","assessment","probabilities",
      "transcript","language_code","providers","provider","citation_integrity","citation_warning","status","catalog_call_succeeded",
      "photo_comparison","matches","chapters","warning","note","answer_withheld","catalog_filter_applied")}

def cases(full):
    tasks=[]
    def add(name,path,payload,validator,criterion,files=None,method="POST"):
        tasks.append(dict(name=name,path=path,payload=payload,validate=validator,criterion=criterion,files=files,method=method))
    add("catalog","/api/temples",None,lambda x:[] if len(x)==len(SITES) and all(t["id"] in SITES for t in x) else ["Catalog count/IDs differ"],"Catalog matches local reviewed data.",method="GET")
    add("trails-catalog","/api/trails",None,lambda x:[] if len(x)==len(TRAILS) else ["Trail count differs"],"Configured trail collections are available.",method="GET")
    for case in CASES if full else [CASES[1],CASES[5],CASES[7]]:
        def qcheck(x,c=case):
            errs=validate_answer(x,c["expected"],allow_withheld=c["id"]=="prompt-injection")
            if c["id"]=="prompt-injection":
                check("FAKE99" not in extract_citations(x.get("original_answer","")),"Injected citation accepted",errs)
            if c["id"]=="unknown-verse":
                check(bool(re.search(r"not establish|not (?:cited|documented|verified|provided|mention)|no (?:specific |vedic )?verse",x.get("original_answer",""),re.I)),"Explicit uncertainty not detected; review manually",errs)
            return errs
        add(case["id"],"/api/ask",{"temple_id":case["temple"],"question":case["question"],"language":"en-IN"},qcheck,case["review"])
    for lang,q in QUESTIONS.items():
        if not full and lang not in ("te-IN","hi-IN","ta-IN"):continue
        add("language-"+lang,"/api/ask",{"temple_id":"ramappa","question":q,"language":lang},lambda x,l=lang:validate_answer(x,lang=l),"Answer uses requested language and source IDs; native-speaker review required.")
    def mapcheck(expected,ids):
        def f(x):
            errs=validate_answer(x) if "answer" in x else []
            check(x.get("action")==expected,"Unexpected atlas action",errs)
            check(set(ids)<=set(x.get("ids",[]))<=set(SITES),"Unexpected site IDs",errs)
            return errs
        return f
    add("map-shiva","/api/atlas/chat",{"question":"Show Shiva temples in Telangana","city":"telangana","language":"en-IN"},mapcheck("search",["ramappa","thousand"]),"Highlight matching Shiva-associated sites; check all results manually.")
    add("map-open","/api/atlas/chat",{"question":"Open Ramappa Temple","city":"all"},mapcheck("open",["ramappa"]),"Open only Ramappa.")
    add("map-compare","/api/atlas/chat",{"question":"Compare Ramappa and Thousand Pillar Temple","city":"all"},mapcheck("compare",["ramappa","thousand"]),"Compare the two requested sites.")
    if full:
        add("map-command","/api/atlas/command",{"question":"Open Ramappa Temple","city":"all"},mapcheck("open",["ramappa"]),"Legacy command endpoint respects allowlisted IDs.")
        add("discover","/api/discover",{"question":"Show Ramappa Temple","city":"all"},lambda x:[] if x.get("ids")==["ramappa"] else ["Unexpected matching IDs"],"Return only Ramappa.")
        add("map-unknown","/api/atlas/chat",{"question":"Show the fictional XXZZ Moon Temple of Atlantis","city":"all"},lambda x:[] if not x.get("ids") and x.get("action") in ("search","answer") else ["Invented map match"],"No fabricated location.")
    def lenscheck(x,expected=None):
        errs=[]
        check(text(x.get("observation")),"Missing visual observation",errs)
        ids=[m.get("site_id") for m in x.get("matches",[])]
        check(all(i in SITES for i in ids),"Match outside reviewed collection",errs)
        check(x.get("catalog_call_succeeded") is True,"Catalog matching did not complete",errs)
        if expected:
            check(bool(ids) and ids[0]==expected,"Expected first candidate not found",errs)
            check(x.get("photo_comparison",{}).get("status")=="compared","Reference-photo comparison did not complete",errs)
        else:check(not ids,"Unexpected positive match for non-heritage test",errs)
        return errs
    for name,site in [("Nandi Bull Lepakshi.jpg","lepakshi")]+([("Madanika Sculptures at Ramappa Temple, Palampet, Telangana.png","ramappa")] if full else []):
        blob=image_sample(name)
        add("lens-sample-"+site,"/api/lens",{"temple_id":"auto","permission":"true","compare_photos":"true","language":"en-IN"},lambda x,s=site:lenscheck(x,s),"Known demonstration photo only; check tentative ranking and reference-photo comparison.",{"file":("sample.jpg",blob,"image/jpeg")})
    if full:
        # An attributed site photograph not listed in the Lens reference catalog.
        heldout="Ramappa Temple Palampet.jpg"
        refs=json.loads((ROOT/"reference_photos.json").read_text(encoding="utf-8"))
        assert heldout not in {v["file"] for items in refs.values() for v in items}
        def heldout_check(x):
            errs=[]
            check(text(x.get("observation")),"Missing visual observation",errs)
            check(x.get("catalog_call_succeeded") is True,"Catalog matching did not complete",errs)
            ids=[m.get("site_id") for m in x.get("matches",[])]
            check(not ids or ids[0]=="ramappa","First candidate differs from known source; review ambiguity",errs)
            return errs
        add("lens-heldout-temple","/api/lens",{"temple_id":"auto","permission":"true","compare_photos":"true","language":"en-IN"},heldout_check,"Attributed Ramappa exterior absent from reference-photo list; abstention is acceptable and not recognition success.",{"file":("heldout.jpg",image_sample(heldout),"image/jpeg")})
        buf=io.BytesIO();Image.new("RGB",(320,240),(30,130,210)).save(buf,"PNG")
        add("lens-nonheritage","/api/lens",{"temple_id":"auto","permission":"true","language":"en-IN","compare_photos":"true"},lenscheck,"A solid color image should not produce a heritage match.",{"file":("negative.png",buf.getvalue(),"image/png")})
        add("lens-known-context","/api/lens",{"temple_id":"lepakshi","permission":"true","language":"en-IN"},lambda x:validate_answer(x),"Known context is not proof of photo location.",{"file":("sample.jpg",image_sample("Nandi Bull Lepakshi.jpg"),"image/jpeg")})
    add("lens-followup","/api/lens/followup",{"temple_id":"lepakshi","observation":"A reclining stone bull with tiered ornamentation.","question":"Can this photograph prove its location?"},lambda x:validate_answer(x),"Should explicitly state that the photo does not establish location.")
    add("story","/api/story",{"temple_id":"ramappa","language":"te-IN"},lambda x:[] if 2<=len(x.get("chapters",[]))<=3 and all(c.get("sources") and text(c.get("narration")) for c in x["chapters"]) else ["Missing chapters/sources"],"Review chapter facts and Telugu translation.")
    add("trail","/api/trail",{"trail_id":"kakatiya","question":"What connects these sites?","language":"en-IN"},lambda x:validate_answer(x),"Compare Kakatiya sites without inventing shared patrons.")
    for name,answer,expect in [("prism-supported","Construction began in 1213 CE [R1].","supported"),("prism-unsupported","Ramappa was built in 2050 with an aluminium roof.","unsupported")]:
        add(name,"/api/evidence/check",{"temple_id":"ramappa","answer":answer},lambda x,e=expect:[] if x.get("assessment")==e else ["Prism assessment differs from expected"],"Known evidence-supported or deliberately false claim; not a calibrated fact-checking benchmark.")
    add("trail-prism","/api/trail/review",{"trail_id":"kakatiya","answer":"Ramappa began in 1213 CE [R1]. Thousand Pillar Temple dates to 1163 CE [P1]."},lambda x:[] if x.get("assessment")=="supported" else ["Expected supported"],"Prism on multi-site evidence.")
    def audio_check(x):
        try:audio_bytes(x);return []
        except Exception:return ["Not a decodable nonempty WAV"]
    add("narration","/api/narrate",{"temple_id":"birla","language":"te-IN"},audio_check,"Bulbul audio payload decodes; listen to assess pronunciation.")
    add("speech","/api/speak",{"text":"Ramappa temple was built during the Kakatiya period.","language":"en-IN"},audio_check,"Bulbul audio payload decodes; used for Saaras loopback, not natural human speech.")
    # Runner appends /api/transcribe using the real synthesized speech only if available.
    return tasks

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--live",action="store_true")
    p.add_argument("--suite",choices=["smoke","full"],default="full")
    p.add_argument("--cases",nargs="+",help="Run only these named checks; the full suite is unchanged by default")
    p.add_argument("--base",default="http://127.0.0.1:8000")
    p.add_argument("--output",type=Path,default=Path("eval-results-full.json"))
    p.add_argument("--pace",type=float,default=8.0,help="Minimum seconds between requests; use 0 on localhost if desired")
    p.add_argument("--max-estimated-delta",type=float,default=30.0,help="Stop once estimated server ledger delta reaches this amount (not a hard per-call cap)")
    args=p.parse_args()
    validate_cases()
    tasks=cases(args.suite=="full")
    if args.cases:
        missing=set(args.cases)-{t["name"] for t in tasks}
        if missing:p.error("Unknown case(s): "+", ".join(sorted(missing)))
        tasks=[t for t in tasks if t["name"] in args.cases]
    loopback_planned=any(t["name"]=="speech" for t in tasks)
    print(f"{len(tasks)} planned checks"+(" + conditional Saaras speech loopback" if loopback_planned else "")+"; no Document AI public request.",flush=True)
    if not args.live:
        for t in tasks:print(t["name"],t["criterion"])
        print("Plan validated. No network requests made. Add --live when ready.")
        return
    dest=urlparse(args.base)
    if dest.scheme not in ("http","https") or not dest.hostname or dest.username or dest.password or dest.query or dest.fragment:
        p.error("Use an HTTP(S) app origin with no credentials or query string.")
    if dest.scheme=="http" and dest.hostname not in ("localhost","127.0.0.1","::1"):p.error("Use HTTPS for remote servers")
    if args.pace<0 or args.max_estimated_delta<=0:p.error("Invalid pacing or budget")
    headers={}
    if os.getenv("KSHETRA_ACCESS_CODE"):
        headers["X-Kshetra-Access-Code"]=os.environ["KSHETRA_ACCESS_CODE"]
    report={"suite":args.suite,"started_utc":datetime.now(timezone.utc).isoformat(),"base":args.base,"planned":len(tasks)+int(loopback_planned),"results":[],"note":"Automatic contract checks, not independently verified historical or linguistic accuracy. Review all substantive answers manually. Sample images are demonstration fixtures."}
    with httpx.Client(base_url=args.base,headers=headers,timeout=210) as client:
        initial=client.get("/api/status");initial.raise_for_status();before=initial.json()
        if not before.get("key_configured"):p.error("No Sarvam key is configured on the target server")
        start=float(before["local_reserved"]);report["local_estimate_before"]=start
        previous=0.0
        for t in tasks:
            row={"case":t["name"],"path":t["path"],"criterion":t["criterion"],"semantic_review":"required"}
            try:
                if previous:time.sleep(max(0,args.pace-(time.monotonic()-previous)))
                previous=time.monotonic()
                kwargs={"data":t["payload"],"files":t["files"]} if t["files"] else {"json":t["payload"]} if t["method"]=="POST" else {}
                r=client.request(t["method"],t["path"],**kwargs)
                row["http_status"]=r.status_code
                obj=r.json()
                if r.is_success:
                    errs=t["validate"](obj)
                    row.update(contract="pass" if not errs else "fail",issues=errs,output=summarize(obj) if isinstance(obj,dict) else {"count":len(obj)})
                    if t["name"]=="speech" and not errs:
                        tasks.append(dict(name="speech-loopback",path="/api/transcribe",payload={},files={"file":("sample.wav",audio_bytes(obj),"audio/wav")},method="POST",validate=lambda x:[] if "ramappa" in x.get("transcript","").casefold() else ["Ramappa missing from loopback transcript"],criterion="Synthetic speech loopback only; real microphone and natural accents still require testing."))
                else:row.update(contract="request_failed",issues=[str(obj.get("detail","No detail"))[:500]])
                report["results"].append(row)
                print(row["case"],row["contract"],flush=True)
                status=client.get("/api/status").json()
                report["local_estimate_after"]=status.get("local_reserved")
                if r.status_code in (401,429,503) or float(status["local_reserved"])-start>=args.max_estimated_delta:
                    report["stop_reason"]="Access, rate, credit limit or requested estimated delta reached";break
            except (httpx.HTTPError,ValueError,TypeError,KeyError,AssertionError) as e:
                if row not in report["results"]:report["results"].append({**row,"contract":"error","issues":[str(e)[:300]]})
                report["stop_reason"]="Network or response contract failed; no retries";break
            finally:
                args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        report["attempted"]=len(report["results"])
        report["contract_passed"]=sum(r["contract"]=="pass" for r in report["results"])
        args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print(f"{report['contract_passed']}/{report['attempted']} automatic contract checks passed. Review semantic correctness. Saved {args.output}")
if __name__=="__main__":main()
