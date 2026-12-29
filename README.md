# Kshetra — The Living Heritage of Bharat

**Open Initiative | Sarvam Year-End Hackathon 2026**

> Every temple has a story.

Kshetra is an evidence-first Indian temple atlas. It combines geographic discovery with historical facts, scriptural connections, sacred traditions, and multilingual AI. Instead of generating speculative histories, the guide answers from reviewed source records.

## Final demo & evaluation

**December 29, 2026 live evaluation (V17, local server): 38/41 automated contract checks passed (92.68%).** All 11 language-output checks passed, as did three Prism checks, Bulbul narration/speech, and the conditional Saaras synthetic speech loopback. Three failures were recorded: fake citation echoed in a refusal, empty Shiva map results, and unavailable Ramappa reference-photo comparison despite a correct first catalog candidate. V18 includes fixes and regression tests; targeted paid retest is pending. This is a contract-test pass rate, not independently verified historical accuracy or model accuracy. See [EVALUATION.md](EVALUATION.md).

Open the [deployed atlas](https://kshetra-ote0.onrender.com/). Select **Try demo** for the six guided Sarvam workflows. The atlas is the entry screen: no extra landing page is needed. See [EVALUATION.md](EVALUATION.md) for actual V16 live observations and the V17 test plan, including 11/11 answer-language outputs, Lens reference comparison, Telugu audio/story and Prism on temple and trail answers. Earlier checkpoint status notes below are historical, not the latest audit.

V17 adds visible Lens steps and sample photos, contextual Prism help, and a citation-preservation fix for translations (e.g. Hindi IDs). It also tightens the story prompt to respect evidence types. V17 is a local release until deployed; live observations do not certify every possible query or prove historical accuracy. The full paid evaluation is opt-in.

```bash
python -m unittest discover -s tests -q
python evaluate_full.py           # lists the full suite without API calls
python -X utf8 evaluate_full.py --live --suite full --pace 0  # local running server; uses credits
# Targeted retest of the three observed failures (separate output file):
python -X utf8 evaluate_full.py --live --cases prompt-injection map-shiva lens-sample-ramappa --pace 0 --output eval-results-retest.json
```

## Current build

- **23 curated sites and 69 sourced records**, including 14 Telangana sites, two historic forts, and sites across Karnataka, Tamil Nadu and Andhra Pradesh.
- Original interactive Canvas 3D-style atlas, city filters, and optional OpenStreetMap location discovery with geographic attribution and caching. The overview is a schematic silhouette; temple precinct blocks are conceptual models, not surveyed layouts or actual architecture. Mapped-only sites are explicitly distinguished from researched profiles; exhaustive coverage is not claimed.
- Dedicated history, architecture, festivals, scripture and inscription sections. Exact festival dates require official confirmation. The Srisailam profile identifies two edition-specific Shiva Purana passages without treating them as construction dates.
- Evidence-based timeline and interactive reconstruction of Chola livestock endowments (South Indian Inscriptions II.63–64).
- Sarvam-powered natural-language atlas commands (search, open, compare, timeline, Lens, overview), restricted to allowlisted IDs; source-grounded Q&A, multilingual guides and voice input.
- Kshetra Lens: image interpretation with Gemma 4 on Sarvam Token Factory, followed by separately source-grounded context from 105B. Upload or mobile camera, regional language output, and Bulbul narration.
- Optional Prism support assessment on AI answers, explicitly not independent historical verification.
- Source-backed Chola and Kakatiya relationship panels and side-by-side comparison.
- Period-filterable historical timeline, dedicated UNESCO Chola collection, twelve linked Wikimedia Commons photo references with licence and attribution checked at display time.
- Internal Document AI: parse a single historical PDF page and draft proposed records for manual review using CLI or protected API. No public Archive Lab UI.
- Local cache and conservative estimated usage cap.

| Sarvam product | Purpose | Status |
|---|---|---|
| Sarvam 105B Conversations / Token Factory | Source-grounded guide and map search | Guide verified in checkpoint on laptop; navigation commands mocked, live verification pending |
| Saaras v4 | Voice questions and voice map search | Checkpoint microphone verified on laptop |
| Bulbul v4 Flash | Audio narration | Checkpoint narration verified on laptop |
| Sarvam Translate | Regional language explanations | Telugu verified on laptop; other language choices require testing |
| Document AI | Internal parsing of historical source pages | API + CLI; live verification pending |
| Token Factory (Gemma 4) | Lens image observations | Mocked contract; live verification pending |
| Sarvam Prism | Assess answer support from curated evidence | Mocked contract; live verification pending |

## Run locally

```bash
pip install -r requirements.txt
# Create .env from .env.example and set your key privately
python -m uvicorn app:APP --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000. Choose a region, load additional mapped places, and click a researched temple. The schematic atlas is rendered locally without online map tiles. The miniature precinct is conceptual, not a real-world reconstruction. Browser internet is needed for credited photos and optional OpenStreetMap data. Additional OSM data is fetched from a fixed bounded Overpass query and cached for 24 hours. If the service fails, curated sites remain visible. No credits are consumed by ordinary map browsing.

## Kshetra Lens and map agent

Click a temple to enter its schematic precinct, then **Read more** to open the guide. The India button returns to the overview. Use the directory if markers overlap. Say or type a command such as “Compare the Kakatiya temples”, “Open Ramappa Temple”, or “Open Lens”. The model returns a constrained structured action; the app validates IDs and action names before navigating.

Open **Kshetra Lens**, select a researched temple, upload a JPEG/PNG/WebP or use the mobile camera, choose a language and confirm consent. The backend limits upload size, resizes to 960 pixels and removes photo metadata. It calls Gemma 4 through Sarvam Token Factory to describe visual traits, followed by 105B for curated-source context. These are separated in the UI; visual guesses are not identities or verified facts. Original photos are not persisted by the app; AI response text is cached. Optional Bulbul playback and Prism assessment are explicit user actions. The new endpoints are covered by the shared-code gate and estimated budget cap. New APIs require live testing with your own key.

API references: https://docs.sarvam.ai/api/token-factory/models/gemma-4-31b and https://docs.sarvam.ai/api-reference/decisions/systemone.

## Internal Document AI workflow

Document AI is kept as an internal research tool; the public Archive Lab interface was removed. Use the scripts as before: `python parse_document.py samples/ramappa-source-note.pdf` and `python draft_records.py parsed-<hash>.json https://whc.unesco.org/en/list/1570/`. The private API remains available for a one-page PDF and review-only drafts. The included Ramappa demo note is an authored **test fixture**, not an original or official UNESCO document. Review every claim and source before publication. The CLI and API do not share the same job cache, so avoid duplicate processing.

Document AI API contract: https://docs.sarvam.ai/api-reference/doc-ai/job/parse and https://docs.sarvam.ai/doc-ai/parse/response-format.

## Security, budget and tests

Never commit .env, API keys, usage.sqlite3 or private recordings. The default binding is localhost; optional KSHETRA_PUBLIC_MODE=1 disables live AI endpoints unless KSHETRA_ACCESS_CODE is configured. This is a simple shared-code gate, not production identity management or rate limiting. Do not expose paid endpoints or private documents publicly without additional controls. SQLite's cumulative estimated cap defaults to 100; Indus is authoritative for the actual balance. The hackathon allocated 1000 credits, but remaining balance depends on prior usage. Map and evidence browsing do not call paid APIs.

```bash
python -m unittest discover -s tests -v
```

Automated tests cover profiles, source metadata, safe AI map result validation, the mock chat contract, empty result cache handling, audio MIME normalization, city cache/failure and budget controls. They are offline tests, not evidence of live provider availability.

Source links are attached to each record in data.json. OpenStreetMap location data is attributed. This is an independently built prototype; it is not an official temple or government service.

## Roadmap

More verified source records and photographs, precise festival calendars, deeper inscription timelines, extended language verification, protected deployment and final demo.

## V5 — Telangana Sacred Geography
The default view is a warm, full-screen illustrated Telangana diorama with six curated temples, miniature symbolic temple models, orbit, top view, zoom and a floating directory. The terrain, models and outline are intentionally schematic, not surveyed, architectural replicas or for navigation. Other state and city filters access the remaining collection. Select a temple to open its compact card, then **Read more** for source records and a temple-specific multilingual chat with History, Significance, Story, Special events, Architecture and Scriptures prompts. The **AI Map Guide** calls `/api/atlas/chat` using Sarvam 105B to answer a question, highlight curated sites, open a profile, compare temples, open a timeline or Lens. It supports bounded conversation context, Saaras microphone input, Sarvam Translate and optional Bulbul voice output. Existing Lens, Prism and credit safeguards remain. New endpoint tests use mocked provider responses; a live API key is necessary for real answers.

## V6 — Full temple pages and Sarvam Guide
The reference-inspired atlas features a pale low-poly diorama, compact photographic directory cards (Wikimedia Commons photos load only with recognized license metadata and attribution), a photo preview with optional Bulbul tour, and suggested map commands. If photographs cannot be loaded, symbolic shrine placeholders remain. The atlas begins with six researched Telangana sites. Selecting **Read More** opens a dedicated hash-routed temple view (`/#temple/ramappa`, for example); browser Back and the Back to atlas link return to the map. Connections has its own view, as do comparisons. The temple guide has selectable Quick answer, Storyteller, Historical deep dive and Explain simply modes; record-specific questions, optional per-answer narration, per-answer Prism review, voice input, multilingual translation, and bounded conversation history. Provider labels identify the services actually used for a returned answer. The Prism assessment is not independent verification. All AI actions remain opt-in and locally budget-gated; no new automatic API calls are triggered by visiting a temple.

## V7 — conversation-first redesign
The Telangana model uses a layered ivory base, rounded rivers, more detailed terrain, six individually styled symbolic temple miniatures, hover/click targeting, a compass, and an explicit Focus temple camera control. Symbolic geometry and decorative terrain are not navigational or exact replicas; tightly clustered temple markers may be separated visually with a tether to their stored coordinate. Read More now opens a compact overview beside the larger multilingual Sarvam chat. Full historical records and related heritage are available via expandable sections instead of occupying the page. Audio tours, Lens, reply narration, Prism checks, and source-specific questions remain available. No new API calls occur automatically.
Optional canvas smoke test: install `@napi-rs/canvas` and run `node tests/test_atlas_render.js`. It checks the rendered six Telangana temple targets and camera actions. Full browser layout and live API behavior still need local testing.


## V8 — expanded atlas & Heritage Trails

- Eleven new profiles: Bhadrachalam, Basara, Vemulawada, Alampur, Kolanupaka, Warangal Fort, Bhuvanagiri Fort, Kondagattu, Hampi Virupaksha, Pattadakal and Lepakshi. New records cite government heritage/tourism and UNESCO sources; approximate locations are labelled as such. The terrain and site models remain illustrative.
- Heritage Trails replaces the old Connections page: Kakatiya, Chalukya, Chola, Vijayanagara and Godavari collections. These are editorial learning themes, not proof of direct links or suggested travel routes. Site cards lead to the existing compact Read More guide. The original documented timeline is still available.
- `GET /api/trails` provides curated collections; `POST /api/trail` uses Sarvam 105B to compare only the records of the selected collection, with cited sources and optional Sarvam Translate. The guide supports Saaras input, Bulbul audio and optional `POST /api/trail/review` with Sarvam Prism. No extra Sarvam requests are made on browsing. Prism evaluates provided evidence rather than independently validating history.
- Site photographs use Wikimedia Commons file metadata, permitted license checks and author attribution in previews, profile cards and trail cards. Internet access is required; any unavailable or unsuitable image remains an illustrative placeholder. Photos have not been live-loaded in the automated test environment.
- 31 offline backend tests cover routes and mock API contracts; the canvas smoke test checks 14 Telangana site targets. Test real API access, browser photos and responsive behavior on your laptop before the final demo. No live Sarvam credits were used to build this version.

## V9 — voice-led exploration, Story Journey and evidence checks

- **Voice-led atlas:** Open AI Map Guide or press the map microphone. With “Match voice language” enabled, a supported language returned by Saaras becomes the reply language. Review the transcript, then press Explore. “Search all researched sites” lets the guide select sites beyond the currently displayed region; it switches the map to show those results. “Speak replies automatically” is opt-in and adds a Bulbul request for in-map answers. The language is carried to the temple guide.
- **Story Journey:** Open a researched profile and choose Story journey. Sarvam 105B builds two or three compact chapters from the profile's reviewed evidence. The backend validates the returned chapter source IDs, and Sarvam Translate optionally translates the chapter scripts. Listen to a chapter with Bulbul on demand. The chapter source links are not independent factual verification; chapter titles stay in English.
- **Lens follow-up:** Upload or capture an image, explicitly approve sending it, and select the relevant temple context. The visual observation is kept distinct from historical context. Follow-up questions use the bounded, unverified observation text and reviewed records, without sending the image again. Lens does not identify a photographed monument or authenticate a sculpture from an image alone.
- **Evidence checks:** Temple chat, atlas chat and Lens expose citation identifier integrity: matched, unknown or absent. A matched ID is not proof of historical accuracy. Optional Prism assessments remain separate. No automatic Prism calls or audio calls occur when browsing.
- **Testing:** 38 offline backend tests and the 14-site canvas smoke test passed. JS syntax checks passed. Backend tests mock Sarvam requests. Full browser and live API tests still need to be performed on a machine with a working browser and configured API key.

### Small evaluation suite

```bash
python evaluate.py
# Optional paid live evaluation (up to eight chat requests, existing cache and local cap):
python evaluate.py --live --limit 3
```

The first command only validates eight hand-authored test definitions, without spending credits. The live command is opt-in, saves a local `eval-results.json`, and does not report semantic accuracy. Review each answer against the provided criterion and source; reference matching alone is not fact verification. Do not commit private evaluation results, credentials or the usage database.

### Recommended judging demo (approximately two minutes)

1. Open the Telangana atlas and record a Telugu request to open Ramappa. Review the Saaras transcript, submit and show the map selection and language handoff.
2. Ask about Ramappa's lightweight roof. Reveal the reviewed architectural source; listen to the Telugu answer with Bulbul. Optionally check with Prism.
3. Open Story Journey to show short, source-linked chapters; listen to one chapter rather than generating every audio track.
4. Use a permitted photograph of an architectural detail in Lens. Show the distinction between Gemma 4 via Token Factory visual observation and 105B source-grounded context, then ask a text follow-up without uploading the photo again.
5. Ask a question about an undocumented verse or live festival time. Explain why the guide should admit uncertainty. Run the small live evaluation separately before presenting any results.

For an honest demo, test all selected services with your own key and actual balance before recording. Do not claim a live service worked based solely on these offline tests. Document AI remains a separately runnable reviewed ingestion workflow.

## V10 — photo-first Kshetra Lens

Open Kshetra Lens from the header, upload a permitted image, leave the site on **Not sure — identify automatically**, select an answer language, confirm permission, and press **Identify & explain**. No prior temple name or question is required.

- Gemma 4 through Sarvam Token Factory reads visible features and may suggest tentative iconographic or landmark clues (not confirmed identity).
- Sarvam 105B compares that unverified visual reading against the text records of the 23 curated sites. The backend validates candidate IDs and their site-specific source IDs. At most three possible matches are displayed with sources, catalog reference photos, and links to profiles. This is not reference-image similarity search or geolocation; a matching source ID does not prove the uploaded photograph depicts that location.
- Generic statues, unclear images and sites outside the catalog can produce no specific match. The visual reading remains useful; matching failures preserve the observation rather than inventing a location.
- Choose a possible site as historical context, or select any known site in the follow-up selector. Ask follow-up questions without uploading the photo again. The original known-site workflow remains available.
- Sarvam Translate and optional Bulbul narration support the explanation. All AI requests remain explicit and subject to the existing local budget cap. The catalog matching step adds one 105B call in automatic mode; no requests are made merely by browsing.
- Forty-four offline backend tests and the canvas rendering smoke test passed. New tests cover automatic photo uploads, invalid candidate/source IDs, no-match and malformed responses, provider failure, consent, and follow-up without a selected temple. Real image recognition and the browser UI need live laptop verification; no Sarvam credits were spent during these tests.

Suggested live tests: a recognizable exterior of Ramappa, a distinctive close-up of a bracket figure, a common Ganesha image (possible iconography but exact location should remain uncertain), and an unrelated or unclear photo. Compare possible matches with the actual image source rather than treating the AI guess as proof.


## V11 — evidence-linked artifact recognition

Automatic Lens now includes a small, reviewed artifact index with four distinctive descriptions, including two separately documented Ramappa dancer brackets. The official nomination dossier illustrates the raised-arm dancer in figure 2.36 (printed page 73). Distinctive combinations of visible clues must be present before the backend suggests an artifact. Generic figures do not qualify. This complements the existing 105B catalog search and preserves a source-backed clue match even if the optional catalog call returns no match.

Possible results show the artifact name, site, matched clues, supporting records, and a direct source illustration link. Site overview photographs are not reference-image comparisons. No uploaded photo is added to the catalog, and no new external API calls are added. This is a narrow text-clue retrieval prototype, not general-purpose image similarity or verified geolocation. Test with different photos, including unknown subjects, before relying on it.


## V12 — local photographs, atlas labels and optional visual comparison

- Cormorant Garamond for editorial headings, DM Sans for body and controls, with Noto Serif Telugu and Noto Sans Telugu fallbacks; Google Fonts loads these when online.
- Atlas labels are placed in non-overlapping rectangles with leader lines, avoiding open panels and other markers. In dense areas names that cannot fit are omitted, but all map markers remain selectable from the map or directory. Zoom in to reveal more labels.
- All 23 curated sites have a bundled, attributed Wikimedia Commons photo. The 34-image gallery includes site overviews, alternate views and Nandi/Ramappa sculpture references. See PHOTO_CREDITS.md and each photograph's original source link. Images are resized and compressed; the user-provided test photograph is not included.
- For automatic Lens, enable **Compare with reference photos when available** before choosing Identify & explain. The existing Gemma 4 observation and 105B catalog shortlist run first. A single in-memory contact sheet combines the upload and up to three local references. Gemma 4 then compares the actual visible details, and the backend validates the response and sorts possible matches by reported visual resemblance. For Nandi, references from three different sites are compared; Ramappa dancer references cover several views. Exterior photos can use the catalog shortlist. Unknown subjects without references do not make a comparison call.
- The new comparison reserves an estimated 0.45 local credit units per uncached request, plus any optional translation; confirm the real balance in Sarvam Studio. No image is persisted, and local reference photos require no downloads at runtime. The additional comparison is off by default and errors preserve the existing results. Qualitative similarity is AI interpretation, not geographic provenance, probability, or an accuracy benchmark.
- Automated API tests cover the comparison contract, invalid IDs, no comparable references, attribution, ranking and the existing flows. JavaScript canvas smoke tests check nonoverlapping label rectangles. The new multimodal comparison requires live verification with the user's key.


## V13 — guided demo and reliability

Use **Try demo** in the header to open a short guide to the five working flows: Lens, voice/text map exploration, a Telugu temple question, story narration, and heritage trails. Actions navigate to the actual feature and prefill a prompt or load an attributed sample, but do not trigger a Sarvam request automatically. A single dismissible welcome hint and a one-time temple hint help visitors discover features; the guide can be reopened at any time. The five-product panel records output received in the current page session, including cached output; it does not claim an API connection is verified just because a key is present.

The Lens sample picker uses alternate licensed gallery photographs that are not the first comparison references. These are curated demos, not an independent recognition benchmark. User consent and an explicit Identify action remain required. Reference shortlist keywords now live in `reference_photos.json`; new sites and subject references can be added via data, without branching for individual monuments. This remains bounded, keyword-based retrieval plus optional Gemma 4 comparison, not general-purpose nationwide image recognition. Failed catalog responses are not displayed as successful 105B output. Photo-comparison differences are marked on the candidate cards and detailed reference comparisons can be expanded.

UI polish includes compact map camera controls, a desktop guide with a visible composer, and better trail-photo cropping. The prior features and local estimated credit cap remain unchanged. Run the offline API tests, `node tests/test_demo.js` (stubbed frontend contract), and the optional canvas smoke test. Live browser testing and a separate unseen-image benchmark remain necessary.

## V14 — final reliability and deployment

- Native-script questions are translated to English with Sarvam Translate before the 105B/Gemma reasoning steps (response language is independent). Prior turns keep original English answers for consistent follow-ups. Roman-script code-mixed questions still rely on model interpretation. This fixes the input path that produced an irrelevant Telugu answer during public V13 testing; live retesting is still required.
- Prism displays a categorical assessment and validated option probabilities when returned; this is a model judgement about supplied evidence, not independent historical verification.
- Public demo: Render defaults to restricted AI access. For an intentionally anonymous demo, set `KSHETRA_PUBLIC_MODE=1` and `KSHETRA_PUBLIC_DEMO=1`. The public gate has shared request quotas (default 8/minute and 100/rolling day), 3 concurrent requests per process, a request size check, and the existing estimated cumulative API reserve. Document ingestion stays owner-only; set a strong `KSHETRA_ACCESS_CODE` for owner document endpoints. If a budget limit is not configured on the provider account, prefer code-gated access instead of anonymous demo. To restrict it again, set `KSHETRA_PUBLIC_DEMO=0`. Public quotas are shared, not per-person; abuse may cause temporary denial of service.
- Free Render instances can lose the SQLite file at restarts, so local quotas and reserve can reset. The only authoritative usage information is the Sarvam dashboard. Persistent volume support is optional via `KSHETRA_DB_PATH` and a writable existing parent directory. Do not call this a guaranteed financial/spend cap.
- Lens submission panel is more compact, error messages are clearer, and the header uses the new temple emblem and matching favicon. The standalone wordmark is available at `/kshetra-brand.svg`.
- Offline regression tests cover translation, public access and request limits, Prism response validation, the original API contracts, front-end routing and canvas tests. No paid API calls during tests.

### Redeploy on Render
Before pushing, configure `SARVAM_API_KEY` privately and choose the access mode above. Keep the existing start command `uvicorn app:APP --host 0.0.0.0 --port $PORT` (single worker). Verify each feature with a fresh private/incognito browser, including Telugu, Lens, audio, and the access settings; monitor the Sarvam balance. Do not share your API key or access code in the repository.

## V15 — multilingual reliability and guided Prism

- Shared, persistent language selection across temple chat, map guide, Lens, trails, story journeys and audio tours. English UI; AI answers and narration are selectable in English plus ten Indian languages. A dismissible first-visit hint highlights this. Voice questions can match the detected language in the temple guide and trails; the map retains its existing opt-in setting.
- Native-script input uses explicit source language codes for unique scripts (including Telugu). Shared Devanagari and mixed Indic scripts use Mayura's auto detection, not unsupported auto detection on Sarvam Translate v1. Output translation continues to use Sarvam Translate v1. No automatic paid retries.
- Grouped references such as `[R1, R2; R3]` are validated for all evidence-backed answer routes and omitted from speech where possible. Citation identifiers are not a factual verification.
- A sixth guided demo step makes Prism discoverable. Press Ask on the prefilled Ramappa question and then Check with Prism. This is an optional, separate request reviewing claims against the supplied records, not a claim of independent historical verification.
- Offline multilingual tests exercise all 11 language codes with mocked Sarvam responses across the temple, map, trail, Lens, story and narration endpoints. They do not establish live provider availability or translation/audio quality.

### Final language smoke test (optional paid live calls)
Start the app locally with your private key configured. Run:

```bash
python check_languages.py --live --languages te-IN hi-IN ta-IN
python check_languages.py --live --languages te-IN --audio --full
python check_languages.py --live
```

The final command checks all 11 temple Q&A languages; `--audio` adds speech and `--full` adds more routes (maximum three languages per full run). The script uses the running app's existing budget and stops on 429. It does not retry. Start with Telugu to conserve credits. Read the returned snippets and listen manually; an HTTP success is not proof of language quality. Test Lens photo upload and live microphone separately in the browser. The live V14 Telugu request returned 400, while English and Prism returned results. V15 requires live retesting after deployment.

## V16 — mobile-friendly atlas and AI workflows

The existing desktop layout is preserved. At widths of 850px and below, the map controls, atlas canvas, AI map composer, selected site card and directory flow vertically instead of covering one another. A Browse sites shortcut opens the directory; map selections bring the site card into view. Touch targets are enlarged, vertical scrolling is allowed over the atlas, and its +/− controls handle zoom. Longer names may be omitted on smaller canvases to avoid overlapping labels; the directory still lists the sites. The temple guide, Lens and story journey use single-column layouts and larger input text on phones. No new paid API calls are introduced.

Offline checks: `python -m unittest discover -s tests -q`, `node tests/test_demo.js`, `node tests/test_language_ui.js`, `node tests/test_mobile_ui.js`, and the optional `node tests/test_atlas_render.js` (requires @napi-rs/canvas, includes three phone canvas sizes). These are code/renderer tests, not a complete browser or mobile-device test. After deploying, verify the atlas, language selector, microphone permission, camera upload, narration and Prism on a real mobile browser.
