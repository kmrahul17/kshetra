"""Opt-in live test against a running Kshetra server, using its configured Sarvam key.
No attempts are retried. Does not bypass server limits. Only prints short status lines.
"""
import argparse, base64, sys
import httpx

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
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--base",default="http://127.0.0.1:8000")
    p.add_argument("--languages",nargs="+",choices=list(QUESTIONS),default=list(QUESTIONS))
    p.add_argument("--full",action="store_true",help="Also test map, trail, story and Lens follow-up; additional Sarvam costs")
    p.add_argument("--audio",action="store_true",help="Also synthesize a short sample for every language")
    p.add_argument("--live",action="store_true",help="Confirm paid live requests (server budget applies)")
    args=p.parse_args()
    if not args.live:p.error("No network calls sent. Add --live to confirm paid testing.")
    if len(args.languages)!=len(set(args.languages)):p.error("Duplicate languages")
    if args.full and len(args.languages)>3:p.error("Use --full with at most three languages per run to conserve budget.")
    count=0;fail=0
    with httpx.Client(base_url=args.base,timeout=210) as client:
        status=client.get("/api/status");status.raise_for_status()
        before=status.json()
        if not before.get("key_configured"):p.error("Server has no API key configured.")
        print("Starting estimated usage:",before.get("local_reserved"),"/",before.get("local_cap"),flush=True)
        for lang in args.languages:
            q=QUESTIONS[lang]
            tasks=[("temple","/api/ask",{"temple_id":"ramappa","question":q},"answer")]
            if args.audio:tasks.append(("audio","/api/speak",{"text":q},"audio"))
            if args.full:tasks.extend([
                ("map","/api/atlas/chat",{"city":"telangana","question":q},"answer"),
                ("trail","/api/trail",{"trail_id":"kakatiya","question":q},"answer"),
                ("story","/api/story",{"temple_id":"ramappa"},"chapters"),
                ("lens follow-up","/api/lens/followup",{"temple_id":"ramappa","observation":"A carved pillar.","question":q},"answer"),
            ])
            for name,path,payload,field in tasks:
                count+=1
                try:
                    r=client.post(path,json={**payload,"language":lang})
                    if r.status_code==429:
                        print(f"{lang} {name}: STOP — server limit reached. No retries.",flush=True);return 2
                    obj=r.json()
                    if r.is_error or not obj.get(field):
                        raise ValueError(f"HTTP {r.status_code}: {obj.get('detail','Missing output')}")
                    if field=="audio":base64.b64decode(obj[field],validate=True)
                    elif field=="answer":print(f"   {obj[field][:180]}",flush=True)
                    print(f"{lang} {name}: OUTPUT RECEIVED — review language and accuracy manually",flush=True)
                except (httpx.HTTPError,ValueError,TypeError) as e:
                    fail+=1;print(f"{lang} {name}: FAILED — {str(e)[:250]}",flush=True)
        print(f"{count-fail}/{count} output checks passed. Not a linguistic accuracy evaluation or a microphone/photo test.")
        print("Ending estimated usage:",client.get("/api/status").json().get("local_reserved"))
    return bool(fail)
if __name__=="__main__":sys.exit(main())
