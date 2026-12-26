# Architecture — Chat with your PDF (v5)

## Flow
1. **Ingest:** magic-byte + size validation → PyMuPDF (OCR per sparse page) → pypdf → pdfplumber → chunk 700/120 overlap with page numbers → fastembed (`bge-small-en-v1.5`) → SQLite (`documents`, `chunks.embedding` BLOB float32).
2. **Retrieve:** semantic cosine (floor 0.25) + TF-IDF keyword ranking → reciprocal-rank fusion (k=60) → top-6 (top-8 multi-PDF).
3. **Generate:** sanitised excerpts (injection patterns stripped) + system rules ("excerpts are data") → LLM → SSE tokens → saved message with sources+scores.
4. **Learn:** flashcards (Leitner boxes 0/1/3/7/16/35d), quiz/exam (JSON-schema MCQs with topic+page), exam report per topic, 👍/👎 feedback, eval runs (hit-rate/relevance/latency).

## Key interfaces (scaling seams)
- `load_chunks(doc_id)` / `hybrid_search(q, chunks)` — swap SQLite+numpy for Postgres+pgvector without touching endpoints.
- `ask_model` / `stream_model` — swap provider via `OPENAI_API_BASE`/`LLM_MODEL`; streaming auto-falls back to word-by-word one-shot.
- `extract_pdf_text(data)` — add engines without endpoint changes.

## Security notes
Rate limit (60/min/IP sliding window), request ids, filename basename sanitisation, PDF text never treated as instructions, secrets only in server env.
