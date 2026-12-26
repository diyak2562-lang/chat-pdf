# Chat with your PDF — AI study assistant (v5)

A mobile-first web app for students: upload any PDF (text-based, scanned, image-only, mixed or damaged — max 10 MB), then **ask questions by typing or speaking**, get a summary, flashcards, a practice quiz or a full exam — every answer is grounded only in your PDF and cites the exact page.

**Live demo:** open the app, tap *Try the sample PDF*, then ask *"What does chlorophyll absorb?"* — watch the answer stream in, tap the page tag to see the highlighted source text.

## What's inside

### AI / RAG quality
- **Hybrid retrieval** — local semantic embeddings (`fastembed`, `BAAI/bge-small-en-v1.5`, no extra API key) fused with TF-IDF keyword ranking via reciprocal-rank fusion. Handles large textbooks far better than keyword-only search.
- **Grounded answers** — the model may only use retrieved excerpts; if nothing relevant passes the similarity floor it says so instead of guessing.
- **Streaming (SSE)** — answers appear word-by-word (`/api/chat/stream`) with an automatic one-shot fallback for providers that ignore `stream=True`.
- **Explainable retrieval** — every page tag shows a relevance %, the source sheet highlights the exact words that matched your question, and 👍/👎 feedback is saved server-side.
- **Evaluation harness** — one tap runs a question set against a document's retrieval and reports hit-rate, average relevance and latency (dashboard on Home; stored runs in SQLite). Sample doc: **100% hit-rate, ~80% avg relevance, ~10 ms/query** after warm-up.

### Student features
- **Robust PDF ingestion** — layered engines (PyMuPDF → pypdf → pdfplumber) with RapidOCR for scanned pages; damaged headers, encrypted-with-empty-password, mixed text+image PDFs all handled.
- **Flashcards** — generated decks with Leitner spaced repetition (Again → 10 min, Know → next box: 1/3/7/16/35 days), persisted per device.
- **Exam Mode** — 10 questions with a score + per-topic weak-area report.
- **Multi-PDF chat** — one question across your whole library, citing *filename · page*.
- **Voice questions** — mic button beside the question box (Web Speech API; graceful "type instead" fallback where unsupported).
- **Persistence** — anonymous device sessions (localStorage, no login): library, chat history, quiz picks, decks survive reloads. PWA-installable, dark mode.

### Engineering
- **Security** — PDF magic-byte validation, 10 MB + page/OCR caps, per-IP sliding-window rate limiting, filename sanitisation, prompt-injection guard (PDF text is treated as data, never instructions), request-id structured logging. API key lives only in server env vars.
- **Tests + CI** — 22 pytest tests (normal/corrupted/scanned PDFs, OCR path, size limits, hybrid retrieval, injection sanitiser, flashcards/exam/multi/stream with a mocked LLM) + GitHub Actions (backend tests + frontend build).
- **Production-style setup** — single-container `Dockerfile` + `docker-compose.yml` (persistent volume for SQLite), Render blueprint included. Scaling path: swap SQLite → Postgres + pgvector behind the same `load_chunks`/`hybrid_search` interface.

## Architecture

```
Phone browser (React PWA)
  │  upload / ask (type or 🎤) / quiz / cards / exam
  ▼
FastAPI  ──► PDF engines (PyMuPDF→pypdf→pdfplumber, OCR fallback)
  │           → chunk (700 chars, page-tagged) → fastembed embeddings
  │           → SQLite (docs, chunks+vectors, sessions, messages, quizzes, decks, feedback, eval)
  ▼
Hybrid retrieval: cosine(semantic) ⊕ TF-IDF(keywords) → RRF fusion → top-6
  ▼
LLM (server-side key only) — grounded prompt → streamed SSE answer + page citations
```

## Run it locally

```bash
# Backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill OPENAI_API_KEY (server-side only!)
set -a; source .env; set +a
uvicorn main:app --reload --port 8000

# Frontend (new terminal)
cd ../frontend && npm install && npm run dev   # http://localhost:5173

# Tests
cd ../backend && pip install -r requirements-dev.txt && python -m pytest tests -q
```

Or with Docker: `OPENAI_API_KEY=... docker compose up --build` → http://localhost:8000

> First upload downloads the embedding model (~130 MB) once; afterwards embeddings run locally. First scanned page loads OCR similarly.

## Deploy
- **Docker:** `docker compose up --build` (SQLite on a named volume).
- **Render:** `render.yaml` included — set `OPENAI_API_KEY` as a secret and attach a persistent disk (`CHATPDF_DB=/var/data/chatpdf.db`).
- **Anywhere:** build frontend (`npm run build`), set env vars, run `uvicorn backend.main:app`.

## Resume bullets (copy-paste ready)
- Built a production-style RAG study app (React + FastAPI): hybrid semantic+TF-IDF retrieval with RRF over local `bge-small` embeddings, grounded/cited answers, SSE streaming.
- Engineered robust PDF ingestion for text/scanned/corrupted/mixed PDFs via layered parsers + OCR fallback; 10 MB limits, magic-byte validation, rate limiting, prompt-injection defence.
- Shipped spaced-repetition flashcards, exam mode with weak-topic analytics, multi-document chat, voice input (Web Speech API) and a retrieval evaluation harness (100% hit-rate on sample).
- Added 22 automated tests + GitHub Actions CI, Docker Compose deployment, SQLite persistence with anonymous device sessions — no-login PWA, mobile-first.

## Limits
- 10 MB per PDF; OCR capped at 60 image-only pages. One session keeps its 25 most recent PDFs.
- Voice input needs a browser with the Web Speech API (Chrome/Edge/Safari); elsewhere the mic explains the fallback.
