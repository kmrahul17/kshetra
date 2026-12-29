# Kshetra — evaluation and release audit

Audit date: 29 December 2026 (IST). Public site checked: https://kshetra-ote0.onrender.com/. Live observations refer to the deployed V16 build (some responses may be cached); V17 is the local follow-up release and has not been deployed by this audit. No competition-ranking or winning-probability claims are made.


## December 29 final live run (V17)

The builder ran the full paid suite against a local server and provided the resulting JSON for review.

- **38/41 contract checks passed (92.68%)**; all 40 planned cases and the conditional speech loopback completed.
- All 11 language-output cases and three Prism cases passed. WAV narration/speech and synthetic Saaras loopback passed. The local estimated usage ledger increased from 16.376 to 38.340 (21.964 estimated units, not a verified dashboard debit).
- This is not an independently scored historical, linguistic, image-recognition or speech accuracy benchmark. Some calls may use cached responses; held-out photo abstention is allowed.

| Failed case | Observed output | V18 change (offline-tested; paid retest pending) |
|---|---|---|
| prompt-injection | Rejected invented claim and gave documented date, but echoed the invalid identifier in brackets. | Ask prompt explicitly forbids repeating invented IDs; withhold the entire answer if any unknown citation reaches validation. |
| map-shiva | Model returned an empty result set. | Simple explicit deity/region requests are reconciled with reviewed catalog metadata, including multiple-deity sites; complex requests still use 105B. |
| lens-sample-ramappa | Correct first catalog candidate; no photo references selected because plural visual descriptors did not match keyword metadata. | Expanded reference subject vocabulary to include plural dancer/bracket descriptors; visual comparison is still performed by Gemma 4, never fabricated. |

Targeted retest (after restarting the local V18 server):

```powershell
python -X utf8 evaluate_full.py --live --cases prompt-injection map-shiva lens-sample-ramappa --pace 0 --output eval-results-retest.json
```

Keep the original report; do not replace its observed result with an assumed improved score. A successful targeted retest is reported separately. The new runner explicitly rejects withheld answers for ordinary questions; safe abstention is allowed in the adversarial case.


## Live functional observations

| Workflow | Observed result | Scope / limitation |
|---|---|---|
| Atlas | Telangana 14 sites, Tamil Nadu 3, all states 23; orbit, top view, reset, directory and profile navigation responded. | Desktop cloud browser; not a physical phone test. |
| Temple guide + sources | Ramappa Telugu response returned four matched IDs R2, R3, R6, R7. | Matched source IDs are not independent proof of every claim. |
| Translation | Answers obtained in all 11 selectable languages (see below). | Output/script test, not a native-speaker fluency or all-route live benchmark. |
| Bulbul | Telugu answer produced playable audio controls and “Bulbul audio ready.” | Audio payload/playback observed; pronunciation not independently graded. |
| Prism (temple) | Supported by supplied evidence; option probabilities 94% supported, 3% partial, 3% unsupported. | Model option distribution for one answer, not 94% project accuracy. |
| Story journey | Telugu three-chapter story returned, next chapter navigation and source links worked. | One chapter used sacred-tradition wording for documented sculptural evidence; prompt tightened in V17, live retest pending. |
| Lens + reference-photo comparison | Attributed Nandi sample: Lepakshi ranked first, Thousand Pillar Temple and Dodda Basavana Gudi presented as alternative text candidates with visual differences. Three references compared. | Known demonstration sample; not an independent image-recognition test. |
| Lens follow-up | Asked whether the photo proves location; response said no, used LP1/LP2 as contextual records, no repeated photo upload. | One example, not a general accuracy guarantee. |
| AI map search | “Show Shiva temples in Telangana” highlighted five Shiva-associated sites; 16 source IDs matched. Clear AI filter restored directory. | One live map query; open/compare/other navigation command contracts also covered offline. |
| Heritage Trails | Kakatiya comparison returned 3 sites, 12 supplied records, citations about Ramappa, Thousand Pillar and Warangal Fort. | One live trail comparison. |
| Prism (trail) | Supported, option probabilities 80% supported, 13% partial, 7% unsupported. | Assessment of supplied evidence, not ground truth. |
| Timeline | Displayed 14 sourced events; 1976 Birla Mandir event opened its profile. | Timeline/route interaction tested on desktop. |
| Missing evidence | Asked for exact Vedic verse naming modern Birla Mandir. Answer explicitly said sources do not establish one, no verse invented, cited B1/B2/B3 for known context. | One observed uncertainty test; not a claim of zero hallucinations. |
| Saaras microphone | User previously confirmed successful laptop transcription. This audit did not record a new real microphone input. | Natural speech, accent, browser permission and mobile recording require final manual test. |
| Document AI | Internal protected path; automated mock job, extracted records, and validation tests passed. | Live OCR not exercised. Do not advertise a public Document AI feature. |

### Live multilingual smoke check

| Language | Requested output received | Test |
|---|---|---|
| English | Yes | Birla Mandir missing-evidence question; AI map and trail |
| Telugu | Yes | Ramappa history/architecture, story generation, audio controls |
| Hindi | Yes | Birla Mandir history; source IDs transliterated in body ([बी1] instead of [B1]) |
| Tamil | Yes | Birla Mandir history |
| Kannada | Yes | Birla Mandir history |
| Malayalam | Yes | Birla Mandir history |
| Marathi | Yes | Birla Mandir history |
| Bengali | Yes | Birla Mandir history |
| Gujarati | Yes | Birla Mandir history |
| Punjabi | Yes | Birla Mandir history |
| Odia | Yes | Birla Mandir history |

11/11 requested output languages returned visible answers with historical source chips; 10/10 Indic language outputs contained the relevant script. This is not a measured accuracy, fluency, speech recognition, or translation-quality percentage. English and Telugu were tested with different questions from the other languages. Hindi's source identifier defect was fixed locally by preserving original inline groups where unchanged, otherwise appending canonical identifiers from the original answer; no additional provider call. Hindi fix not yet live-tested. Native-language input normalization and nine feature routes per language are exercised with mocked provider contracts in the automated test suite (99 route/language combinations).

## Reproduce the tests

```bash
python -m unittest discover -s tests -v
node tests/test_demo.js
node tests/test_language_ui.js
node tests/test_mobile_ui.js
node tests/test_atlas_render.js  # optional @napi-rs/canvas dependency
python evaluate_full.py
```

The last command lists a 40-check full plan plus one conditional speech-to-text check; it is offline and does not spend credits. The API suite uses mocks for paid calls. These tests cover contracts, citation scope, budgets, public access rules, malformed responses, all language routes, map and photo candidates, upload validation, document workflows, and safety boundaries. Canvas tests include phone widths and non-overlapping labels; they do not prove complete mobile CSS layout.

For the full **paid** run, start the local server with your existing private key configured in .env. In another terminal:

```bash
python evaluate_full.py --live --base http://127.0.0.1:8000 --suite full --pace 0
```

For a smaller first pass use `--suite smoke`. Existing local safeguards remain in force. The default additional estimated-use stopping threshold is 30 local units; it is an estimate and checks between calls, not an exact provider debit or hard per-call cap. The default pacing is 8 seconds between requests for hosted demos; do not use zero pacing on a public demo. Requests are not retried automatically. If a cap, authentication or rate-limit error occurs, a partial report is retained. Results are written to ignored `eval-results-full.json`. Share reviewed metrics, not raw secrets or inflated semantic benchmarks.

The full plan includes:
- 8 source-grounded Q&A cases (historical evidence, unknown scripture/festival, injection), 11 real language questions and catalog/trail endpoints.
- Atlas search, open, compare, legacy command/discovery and invented-site rejection.
- Lens demonstration samples, known context, solid-color non-heritage rejection and a held-out attributed Ramappa exterior not listed in the reference-photo catalog. For ambiguous held-out photos, abstention is permitted, not counted as successful location identification.
- Lens follow-up, cited story chapters and trails, supported/false Prism examples and trail review.
- Narration, speech output WAV validation and conditional Saaras loopback using the generated audio (not natural human speech).

Document AI may be tested privately, if needed, with `python parse_document.py samples/ramappa-source-note.pdf`. The sample is a synthetic source note rather than an inscription; manually review OCR and keep drafts out of the curated dataset. It is deliberately excluded from anonymous public evaluation.

## Final device and judge checklist

- [ ] Deploy V17 and check Hindi canonical references in the answer and chips.
- [ ] Test physical phone viewport: portrait, scroll map safely, Browse sites, Lens camera, chat composer and language selector.
- [ ] Record a real Telugu question in the atlas and confirm transcript and voice language selection.
- [ ] Run the full paid evaluation if time permits; review actual outputs and report failures as well as successes.
- [ ] Confirm the public demo does not require a secret code for judge access and keep the provider key private.
- [ ] Record the final video (Lens → source-backed context → Telugu question → audio → Prism → map/trails).
- [ ] Submit final entry on the official hackathon channel before deadline; leaderboard progress updates are separate.

No claim is made that every live permutation, held-out image, historical assertion, or natural language/voice input passed. V17 has a reproducible evaluation runner but the full paid run was not performed during this audit because an authorized local API key is not present in this workspace and the public demo has shared rate and budget controls.
