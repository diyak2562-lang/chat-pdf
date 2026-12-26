# Deploy — Chat with your PDF (v5)

Your app is **one service**: FastAPI serves the built React frontend + API.
It needs (1) ~1 GB RAM (embeddings + OCR), (2) a **persistent disk** for SQLite,
(3) env vars `OPENAI_API_KEY`, `LLM_MODEL=gpt-6-luna`, `CHATPDF_DB`.

## Option A — Render (recommended, easiest) ~$7.25/mo
1. Push this folder to GitHub (`.gitignore` already excludes venv/db/keys).
2. render.com → **New → Blueprint** → pick the repo. `render.yaml` creates the
   service (Singapore, starter $7/mo, 512 MB) + 1 GB disk ($0.25/mo).
3. When prompted, set **`OPENAI_API_KEY`** (secret — never commit it). Leave
   `LLM_MODEL` and `CHATPDF_DB=/var/data/chatpdf.db` as-is.
4. Deploy takes ~5–10 min (installs deps + builds frontend). Open your
   `*.onrender.com` URL → *Try the sample PDF* → ask a question.
5. Auto-deploys on every `git push`.

> ⚠️ Don't use Render **Free**: it sleeps after 15 min idle AND wipes the DB
> (no persistent disks on free). The $7 starter never sleeps and keeps data.
> If 512 MB feels tight under heavy OCR, upgrade to the $25 / 2 GB plan.

## Option B — Railway ~$5–10/mo
1. Push to GitHub → railway.com → **New Project → Deploy from GitHub repo**.
2. It auto-detects `Dockerfile` (or `railway.toml`). Set variables:
   `OPENAI_API_KEY`, `LLM_MODEL=gpt-6-luna`, `CHATPDF_DB=/data/chatpdf.db`.
3. **Settings → Volumes → Add volume** mounted at `/data` (0.5 GB free /
   $0.15 per GB after). Generate a public domain under **Networking**.
4. Hobby ($5/mo) runs always-on; memory is billed per GB actually used.

## Option C — Your own VPS (cheapest at scale) ~€4–6/mo
Hetzner CX22/CPX21 (2 vCPU, 4 GB) + Docker:
```bash
git clone <your-repo> && cd chat-pdf
export OPENAI_API_KEY=...   # or put it in a .env file, never commit
docker compose up -d --build
```
Put Caddy/Nginx with HTTPS in front for a custom domain. Most work, best value.

## Option D — Free test drive (5 minutes, data won't persist)
Render Free or Railway Free ($5 credits): deploy the same way, skip the disk.
Perfect for checking the live URL works — but uploads/history vanish on restart
and the app sleeps when idle. Upgrade to A/B when ready to share it.

## After deploying — checklist
- [ ] Open the URL on your phone → upload a PDF → ask by typing **and** 🎤
- [ ] Tap a page tag → source highlights show
- [ ] Try Cards + Exam + *Ask across all PDFs* on Home
- [ ] Run the evaluation on Home (expect ~100% hit-rate on the sample)
- [ ] Add the URL to your resume/LinkedIn + pin the GitHub repo

## Cost reality check
Hosting above excludes AI usage: each answer/quiz/exam calls `gpt-6-luna`
via your key (fractions of a cent per call at student volumes). Set a spend
alert/limit in your AI provider dashboard.
