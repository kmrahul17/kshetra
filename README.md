<div align="center">
  <img src="static/kshetra-brand.svg" alt="Kshetra — The Living Heritage of Bharat" width="480" />

  # Kshetra — The Living Heritage of Bharat

  **An AI-powered, evidence-first interactive heritage atlas**

  Sarvam Year-End Hackathon 2026 · Open Initiative · Final submission (V19)

  [Explore Kshetra live](https://kshetra-ote0.onrender.com/) · [Evaluation & audit](EVALUATION.md) · [Photo credits](PHOTO_CREDITS.md)

  *Every temple has a story. Discover it in the language you think in.*
</div>

## The problem

India's temples and historic monuments preserve centuries of architecture, engineering, art, inscriptions and living sacred traditions. Yet that knowledge is often fragmented across government websites, scholarly publications and archival records, and is not always accessible in a visitor's own language. Conventional maps tell us **where** a monument is; generic AI answers do not necessarily tell us **what evidence supports its story**.

As a resident of Telangana, I started with my home state and built Kshetra for curious visitors, pilgrims, students and heritage enthusiasts. The goal is to make cultural discovery interactive, multilingual and grounded in traceable evidence.

## Kshetra at a glance

| Coverage | Current prototype |
| --- | --- |
| Researched heritage sites | **23** (including two historic forts) |
| Telangana sites | **14** |
| States | **4** — Telangana, Karnataka, Tamil Nadu and Andhra Pradesh |
| Curated evidence records | **69** |
| Heritage trails | **5** |
| Detailed artifact records | **4** |
| Attributed gallery photographs | **34** |
| Sarvam integrations | **6** live-tested product/model workflows |
| Answer and narration languages | **11** — English plus ten Indian languages |

The atlas is a curated collection, not an exhaustive directory of India's temples.

## What Kshetra does

### 1. Sacred Geography — Interactive atlas

An original, illustrated 3D-style Canvas diorama makes heritage sites discoverable through miniature monuments, geographic labels, camera orbit, zoom, top view and a searchable directory. Filter by state, city, dynasty or deity; select a site to see an attributed photograph, concise overview and audio narration. **Read More** opens a dedicated temple guide.

The default atlas focuses on Telangana. The remaining researched sites can be explored with the state filters. Terrain and architectural models are schematic, not surveyed reconstructions or a navigation service.

### 2. Kshetra Guide — Ask about a temple

Ask about historical events, significance, architecture, sacred stories, special events or scriptures. Sarvam 105B reasons over the selected temple's reviewed records and returns answers with source IDs and links. Users can choose a concise answer, storyteller mode, historical detail or a simple explanation.

Questions can be typed or recorded. Responses can be translated, read aloud and reviewed with Prism. The guide distinguishes documented history from sacred tradition and admits when the available sources do not establish a claim.

### 3. Kshetra Lens — Discover heritage through photographs

Upload a permitted photograph or use a mobile camera to explore a temple, sculpture or carving, even without knowing the site name.

1. Gemma 4 via Sarvam Token Factory interprets the visible features.
2. Sarvam 105B compares these visual clues with the curated site and artifact records.
3. Optional Gemma 4 reference-photo comparison examines the uploaded image alongside up to three attributed local references.
4. Kshetra presents possible matches, visual similarities/differences, evidence links and an option to open a related temple profile.
5. Users can ask follow-up questions and listen to the explanation without uploading the photo again.

Try the included **stone bull sculpture** or **temple carving** sample. A distinctive Nandi image can surface Lepakshi as a possible match while comparing other Nandi references. A match is a suggestion, not proof of location, identity or authenticity. Unfamiliar or ambiguous images may receive no match.

### 4. AI Map Guide — Explore with natural language

The guide turns text or voice questions into source-grounded answers and validated atlas actions, including highlighting matching sites, opening a profile and comparing monuments.

Try:

- "Show me Shiva temples in Telangana."
- "Open Ramappa Temple."
- "Compare the Kakatiya temples."

The backend constrains returned actions and checks site IDs against the curated collection before the frontend changes the map.

### 5. Story Journeys and audio tours

Sarvam 105B transforms reviewed source records into short, museum-style chapters with supporting citations. Sarvam Translate generates regional-language chapter scripts, and Bulbul narrates them on demand. Users can also listen to a site's overview or an individual chatbot answer.

### 6. Heritage Trails

Explore five editorial learning collections: the Kakatiya legacy, Chalukya architecture, the Great Living Chola Temples, the Vijayanagara heritage and the Godavari traditions. Compare architecture, patronage and documented cultural connections across multiple monuments through source-backed AI explanations.

The project also includes a historical timeline and a small exhibit based on documented Chola temple lamp endowments. These collections are interpretive learning themes rather than travel routes or proof of direct historical connections.

### 7. Evidence assessment with Sarvam Prism

Select **Check with Prism** beside an answer to assess whether its claims are supported by the supplied historical records. Results may indicate supported, partially supported or unsupported evidence. This is a separate model assessment, not independent historical verification.

The welcome experience and **Try demo** panel help judges discover the working AI features, with output indicators for the current session. No paid API calls are triggered simply by opening the atlas.

## Sarvam products and models

| Product | How Kshetra uses it |
| --- | --- |
| **Sarvam 105B Conversations** | Evidence-grounded temple Q&A, structured map commands, catalog matching, story generation and cross-site heritage comparisons. |
| **Sarvam Token Factory — Gemma 4** | Multimodal interpretation of uploaded images and optional comparison with actual reference photographs in Kshetra Lens. |
| **Saaras v4** | Speech-to-text for microphone questions, including language detection and optional matching of reply language. |
| **Bulbul v4 Flash** | Natural spoken responses, temple audio tours, Lens explanations and chapter narration. |
| **Sarvam Translate / Mayura** | Input normalization for Indic-language questions and multilingual answer, story and narration scripts. |
| **Sarvam Prism** | Optional evidence-support review for temple and trail answers using the supplied records. |

An additional **Document AI** research workflow is implemented as a protected API and a local CLI for one-page PDFs and review-only draft records. It is not part of the six live-tested public integrations; live OCR was not exercised in the final evaluation.

### Supported languages

English, Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi and Odia.

The interface is primarily English; AI explanations and narration are selectable in all 11 languages. All 11 answer-language cases passed in the live contract evaluation. This does not establish native-speaker fluency or speech quality in every language.

## How it works

```mermaid
flowchart TD
    U["User: text, voice or photo"] --> UI["Interactive atlas and heritage guide"]
    UI --> API["FastAPI backend"]
    API --> S["Saaras: voice to text"]
    S --> T["Sarvam Translate / Mayura: input normalization"]
    API --> T
    T --> L["Sarvam 105B: grounded reasoning and map actions"]
    API --> V["Token Factory: Gemma 4 visual interpretation"]
    V --> L
    D["Curated evidence, artifacts, trails and photographs"] --> L
    D --> V
    L --> G["Validated citations and allowed map actions"]
    G --> O["Translated answer / map selection / story"]
    O --> UI
    O --> B["Bulbul: optional spoken narration"]
    G --> P["Prism: optional support assessment"]
    B --> UI
    P --> UI
    API <--> C["SQLite: response cache, usage and request limits"]
```

### Implementation and design decisions

- **Frontend:** HTML, CSS and vanilla JavaScript; custom Canvas atlas with collision-aware labels and responsive layouts. Cormorant Garamond and DM Sans with Indic-script font fallbacks.
- **Backend:** Python, FastAPI, Uvicorn, Pydantic and HTTPX. The server holds the Sarvam API key and validates requests and model outputs.
- **Evidence layer:** JSON files store reviewed records with stable source IDs, source names, evidence types and URLs. Relevant records are supplied directly to the model; citation IDs are checked against the supplied records. This is bounded, curated-data grounding rather than nationwide retrieval or a trained heritage model.
- **Vision pipeline:** Pillow validates and resizes photos, strips metadata and creates an in-memory reference contact sheet for optional visual comparison. Original uploads are not persisted by the application.
- **Persistence:** SQLite caches usable responses and optional map data, and records estimated API usage and public request quotas.
- **Deployment:** Render hosts the frontend and FastAPI service together. API credentials are kept server-side; no user-supplied key is required for the shared hosted demo while its quota is available.

## Evaluation and reliability

### Live final evaluation — 29 December 2026

| Test run | Observed result |
| --- | --- |
| Full suite (V17) | **38/41 automated contract checks passed (92.68%)** |
| Language outputs | **11/11 passed** |
| Prism evidence checks | **3/3 passed** |
| Bulbul narration and speech | Passed |
| Conditional Saaras synthetic speech loopback | Passed |
| Targeted retest after V18 fixes | **3/3 passed** |

The original full run reported three contract failures:

| Case | Fix | Targeted retest |
| --- | --- | --- |
| Prompt injection | Reject answers with unknown citation IDs; avoid echoing fabricated IDs. | Pass |
| Shiva map query | Reconcile simple deity and region filters with reviewed catalog metadata. | Pass |
| Ramappa Lens sample | Expand subject descriptors for reference-photo selection. | Pass |

The three cases were rerun separately and all passed. The original full-run metric is preserved; a new 41/41 full run is **not** claimed. These contract tests check output structure and expected behavior, not independently measured historical, recognition or translation accuracy. See [EVALUATION.md](EVALUATION.md) for the original audit and detailed test scope; its pending-retest notes predate the successful targeted rerun.

## Run locally

Prerequisites: Python 3 and a Sarvam API key for live AI calls.

```bash
git clone https://github.com/kmrahul17/kshetra.git
cd kshetra
python -m venv .venv
```

Activate the virtual environment:

```powershell
# Windows PowerShell
.venv\Scripts\Activate.ps1
Copy-Item .env.example .env
```

```bash
# macOS / Linux
source .venv/bin/activate
cp .env.example .env
```

Open the new `.env` and enter your own key privately:

```dotenv
SARVAM_API_KEY=your_key_here
KSHETRA_BUDGET=100
```

```bash
pip install -r requirements.txt
python -m uvicorn app:APP --host 127.0.0.1 --port 8000
```

Visit [http://127.0.0.1:8000](http://127.0.0.1:8000). The local atlas can be browsed without paid AI calls. Use **Try demo** to discover the interactive workflows.

### Test commands

```bash
# Offline tests (no paid API calls)
python -m unittest discover -s tests -v
node tests/test_demo.js
node tests/test_language_ui.js
node tests/test_mobile_ui.js
python -X utf8 evaluate_full.py
```

The optional Canvas rendering test, `node tests/test_atlas_render.js`, requires `@napi-rs/canvas`.

To reproduce live results with your own key, run the server first, then:

```bash
# Paid calls; uses your configured account and local estimated cap
python -X utf8 evaluate_full.py --live --suite full --pace 0
python -X utf8 evaluate_full.py --live --cases prompt-injection map-shiva lens-sample-ramappa --pace 0 --output eval-results-retest.json
```

Use zero pacing only against your own local server. Review generated answers and sources manually; automated checks are not semantic accuracy measurements.

## Repository structure

```text
kshetra/
├── app.py                    # FastAPI, Sarvam calls, validation, caching
├── data.json                 # 23 site profiles and historical evidence
├── artifacts.json            # Reviewed artifact clues
├── reference_photos.json     # Lens reference selection
├── trails.json               # Five curated heritage trails
├── static/
│   ├── index.html            # Application shell
│   ├── app.js                # Interactive workflows and routing
│   ├── atlas3d.js            # Original Canvas atlas renderer
│   ├── style.css             # Responsive visual design
│   ├── gallery.json          # Image metadata and attribution
│   └── photos/               # Attributed compressed reference images
├── tests/                    # Backend and frontend regression checks
├── evaluate_full.py          # Full and targeted AI contract evaluation
├── check_languages.py        # Language smoke tests
├── parse_document.py         # Private Document AI parsing helper
├── draft_records.py          # Review-only source-record drafts
├── EVALUATION.md             # Test methodology and original audit
├── PHOTO_CREDITS.md          # Image sources and licenses
└── .env.example              # Environment configuration template
```

## Responsible AI, privacy and deployment

- Separate historical evidence, sacred tradition and visual AI interpretation.
- Return uncertainty when evidence is missing; never treat a reference ID as proof by itself.
- Require photo consent, bound file sizes and input lengths, remove photo metadata, and avoid persisting original uploads. AI response text may be cached; avoid uploading private material.
- Keep `.env`, access codes, API keys and local usage databases out of Git.
- Cache reusable outputs and reserve estimated usage before paid calls; no automatic paid retries.
- Hosted anonymous AI is opt-in. Shared quotas default to 8 paid requests per minute, 100 per rolling day and 3 concurrent requests per process. The atlas remains browsable if AI access is restricted.

For Render, install with `pip install -r requirements.txt` and use `uvicorn app:APP --host 0.0.0.0 --port $PORT` as the start command. Configure credentials through environment variables. See [.env.example](.env.example) for optional owner-only access and public-demo configuration. The local estimate is not an authoritative Sarvam billing cap; on ephemeral hosting storage, usage records can reset. Monitor the provider dashboard and use stronger controls for production.

## Sources and limitations

Historical records point to their individual sources, including UNESCO World Heritage records and nomination documentation, government heritage and tourism sources, and published inscriptions. Photographs are attributed in the UI and [PHOTO_CREDITS.md](PHOTO_CREDITS.md); optional OpenStreetMap geographic data is separately attributed.

The prototype is not an official temple, government or navigation service. It does not claim exhaustive coverage, exact festival schedules, confirmed visual geolocation or independent historical verification. The private Document AI sample is an authored test fixture, not an original UNESCO document.

Future work includes expanding the curated catalog across India, deeper inscription and manuscript research, independent expert review, a broader held-out image evaluation, and more language and mobile accessibility testing.

## Built for Sarvam Year-End Hackathon 2026

**Karanam Mohan Rahul** · Hyderabad, Telangana · Open Initiative

[Live application](https://kshetra-ote0.onrender.com/) · [GitHub repository](https://github.com/kmrahul17/kshetra)

*Preserving India's past through Indian artificial intelligence, for the generations of tomorrow.*
