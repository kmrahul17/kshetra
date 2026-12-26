# Kshetra — The Living Heritage of Bharat

Open Initiative | Sarvam Year-End Hackathon 2026

An evidence-first interactive temple atlas. Explore temple locations and source-backed profiles, distinguish historical evidence from sacred traditions, and reconstruct documented events. The initial Chola exhibit illustrates livestock allocation for a temple lamp, using South Indian Inscriptions II.63–64.

## Checkpoint prototype
- Two curated profiles: Birla Mandir, Hyderabad; Brihadisvara Temple, Thanjavur.
- Leaflet map, local search, evidence links and a small historical relationship visualization.
- Live integration code for Sarvam 105B, Saaras v4, Sarvam Translate and Bulbul v4 Flash, plus a separately runnable one-page Document AI parser.
- API calls require your own configured key. No mock AI answers are shown in the actual UI. No real API calls were made during automated tests.
- No claim of direct scriptural references or festival dates until verified. No claim of exhaustive map coverage.

## Run on laptop
```bash
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
# Copy .env.example to .env, then enter the key privately in .env
python -m uvicorn app:APP --host 127.0.0.1 --port 8000
```
Open http://127.0.0.1:8000. Select a temple, ask a question, then test alternate language and narration. Click Record to test a short microphone question.
Keep the API key private; do not commit .env. The server binds to localhost by default. Do not expose this prototype publicly with the key until request limits and authorization are implemented.

## Document AI
Run `python parse_document.py one-page-document.pdf` with a permitted source PDF that has exactly one page. Review the result before adding records. This script is not yet wired into the website ingestion flow.

## Budget
Local SQLite caches successful deterministic requests and reserves conservative estimated rupee-equivalent costs before API calls. Default local cap: 100. This is an estimate only; the dashboard is authoritative and the whole account shares a balance. Live traffic must be protected before publication. No retries by default. Check key and balance at https://indus.sarvam.ai/. Document parse script checks whether saved results exist and includes an idempotency key.

## Tests
```bash
python -m unittest discover -s tests -v
```
Offline tests examine local endpoints, evidence links, missing credentials, budget enforcement, cache and mocked chat contract. They do not prove live Sarvam API access.

## Remaining
Verify individual services with the user's key, add more sourced temples and dynamic city coverage, build richer historical timeline and source-grounded map search, integrate document ingestion, add API abuse controls, publish repository and send hackathon update. Initial frontend uses vanilla JavaScript rather than React to minimize checkpoint setup. Leaflet and map tiles require internet access.
