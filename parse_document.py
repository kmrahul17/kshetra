"""One-page, explicit Document AI smoke test. Usage: python parse_document.py path.pdf"""
import sys, os, time, hashlib
from pathlib import Path
import httpx
from pypdf import PdfReader
from app import reserve, ROOT
if len(sys.argv)!=2: raise SystemExit(__doc__)
p=Path(sys.argv[1])
if not os.getenv("SARVAM_API_KEY"): raise SystemExit("Configure SARVAM_API_KEY locally first.")
if p.suffix.lower()!=".pdf" or len(PdfReader(p).pages)!=1 or p.stat().st_size>5_000_000:
    raise SystemExit("Use one PDF page under 5 MB only.")
digest=hashlib.sha256(p.read_bytes()).hexdigest()
out=ROOT/("parsed-"+digest[:12]+".json")
if out.exists(): raise SystemExit(f"Already parsed: {out.name}")
headers={"api-subscription-key":os.environ["SARVAM_API_KEY"]}
base="https://api.sarvam.ai/doc-ai/v1/job"
reserve(.50)
with p.open("rb") as f:
    r=httpx.post(base+"/parse",headers={**headers,"Idempotency-Key":digest},files={"file":(p.name,f,"application/pdf")},data={"language":"en-IN","output_format":"md"},timeout=60)
    r.raise_for_status()
job=r.json()["job_id"]
print("Submitted job",job)
for _ in range(30):
    r=httpx.get(base+"/"+job+"/status",headers=headers,timeout=30)
    r.raise_for_status()
    status=r.json()["status"]
    if status in ("completed","partially_completed"): break
    if status in ("failed","rejected"): raise SystemExit(status)
    time.sleep(3)
else: raise SystemExit("Job not complete; inspect dashboard, do not resubmit.")
r=httpx.get(base+"/"+job+"/results",headers=headers,timeout=60)
r.raise_for_status()
out.write_text(r.text,encoding="utf-8")
print("Document AI result:",out.name,"Review before adding claims.")
