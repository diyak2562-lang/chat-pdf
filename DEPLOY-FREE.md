# Deploy for FREE (₹0) — Chat with your PDF

You do **not** need money to put this online. Use **Render's free tier**
($0/month, no credit card) + **Groq's free AI API** (no credit card).
Your `render.yaml` blueprint is ready for both.

## The two free-tier catches (know them, plan around them)
1. **Sleep:** after 15 min idle the app sleeps; the next visit takes ~1 min
   to wake ("spinning up"). Normal for free hosting — recruiters understand.
2. **Database wipes on restart:** free instances have no persistent disk, so
   uploaded PDFs/history reset whenever the app redeploys or restarts.
   The app itself, sample PDF, chat, quiz, flashcards, exam all work —
   just don't promise users their library will survive forever. (Fix later:
   switch to the $7 starter plan with a persistent disk, same repo.)

## Get your FREE Groq API key first (2 minutes, no card)
> **Never share this key** — don't paste it in chat, GitHub, screenshots, or
> code. Paste it only into Render's secret field. Anyone with the key can
> spend your quota.

1. Go to **https://console.groq.com** → sign up (Google/GitHub login is fastest).
2. Open **https://console.groq.com/keys** → **Create API Key**.
3. Name it anything (e.g. `chat-pdf`), copy the `gsk_...` key, keep it in a
   private tab/note until step 4 below.

## Deploy on Render (~5–10 minutes)
1. **render.com → Sign up free** (login with GitHub is fastest).
2. **New → Blueprint →** connect the `chat-pdf` repo. Render reads
   `render.yaml` automatically.
3. Render shows the variables from the blueprint. You only need to fill
   **one** field:
   - `OPENAI_API_KEY` = paste your Groq `gsk_...` key here (secret field).
   - `OPENAI_API_BASE` is already set to `https://api.groq.com/openai/v1`
     and `LLM_MODEL` to `openai/gpt-oss-20b` — leave both as-is.
4. Click **Deploy Blueprint**. Wait ~5–10 min for the first build.
5. Open your `chat-with-your-pdf-xxxx.onrender.com` link.
6. Test: *Try the sample PDF* → ask by typing and by 🎤 → tap a page tag →
   try **Summarize**, **Quiz me**, and **Flashcards**.

> Why Groq? It's free to start, needs no card, and its API is
> OpenAI-compatible, so this app works with just a base-URL + model change.
> The old `llama-3.3-70b-versatile` / `llama-3.1-8b-instant` models were
> retired by Groq in 2026 — that's why the blueprint now uses
> `openai/gpt-oss-20b` (fast, 131k context). If a future model is retired,
> check https://console.groq.com/docs/models and update `LLM_MODEL`.

## Other free paths (when you're ready to level up)
- **Railway Free:** $5/month of usage credits, no card. Sleeps after
  5–10 min; 0.5 GB volume included — but volumes need the Hobby plan in
  practice, so treat as another test-drive tier. Uses your `Dockerfile`.
- **Oracle Cloud Always Free:** a real always-on VM (up to 24 GB RAM ARM)
  — genuinely free forever, but signup + capacity roulette + you run
  Docker yourself (`docker compose up -d --build`). Best free *permanent*
  option if you have an evening to spare.
- **Hugging Face Spaces:** ⚠️ Docker Spaces now need a paid plan
  (free accounts only get 2 Gradio ZeroGPU spaces) — skip for this app.

## Keep the free Render app awake-ish (optional trick)
A free uptime pinger (e.g. UptimeRobot's free plan pinging
`https://<your-app>.onrender.com/api/health` every 5 min) keeps it warm
during the day. Polite, free, and totally normal for demo apps.

## Costs that remain ₹0 vs paid
- Hosting: ₹0 on Render Free. ✅
- AI calls: ₹0 within Groq's free limits (daily request/token caps apply).
  Set limits in your Groq dashboard before sharing the link publicly.
