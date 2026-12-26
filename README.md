# Kshetra — The Living Heritage of Bharat

**Sarvam Year-End Hackathon 2026 | Open Initiative**

> Every temple has a story.

Kshetra is an AI-powered interactive temple atlas designed to make India's rich cultural, spiritual and historical heritage accessible through regional languages.

Unlike traditional temple directories, Kshetra aims to bring history to life through source-backed information, scriptural references, historical timelines and interactive visualizations.

## Current Progress

- Interactive temple map using OpenStreetMap and Leaflet.
- Curated profiles of Birla Mandir and Brihadisvara Temple.
- Source-grounded AI heritage guide.
- Multilingual temple explanations.
- AI-generated audio guides.
- Voice-based historical questions.
- Interactive visualization of a documented Chola-era inscription.
- API response caching and estimated credit management.

## Sarvam AI Integration

| Sarvam Product | Application | Status |
|---|---|---|
| Sarvam 105B Conversations | Source-grounded historical Q&A | Working |
| Token Factory | Language model inference | Working |
| Saaras v4 | Voice-based questions | Working |
| Bulbul v4 Flash | Multilingual audio narration | Working |
| Sarvam Translate | Regional-language translations | Working |
| Document AI | Historical document extraction | Implementation pending live verification |

## Tech Stack

Python · FastAPI · JavaScript · Leaflet.js · OpenStreetMap · SQLite · Sarvam AI

## Run Locally

```bash
pip install -r requirements.txt
```

Create a `.env` file using `.env.example` and configure your Sarvam API key.

```bash
python -m uvicorn app:APP --port 8000
```

Open http://localhost:8000.

## Upcoming Features

- Expanded temple atlas across Indian cities.
- Detailed historical timelines.
- Verified references from scriptures and historical literature.
- Temple festivals and cultural significance.
- Interactive inscription-based historical reconstructions.
- Voice-controlled temple discovery.

## Our Vision

To preserve and democratize India's cultural heritage using India's own AI, making centuries of knowledge discoverable, understandable and accessible across languages.

---

**Built for the Sarvam Year-End Hackathon 2026.**

*Currently under active development.*
