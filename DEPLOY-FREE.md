# Deploy for FREE (₹0) — Chat with your PDF

You do **not** need money to put this online. Use **Render's free tier**:
$0/month, no credit card. Your `render.free.yaml` blueprint is ready.

## The two free-tier catches (know them, plan around them)
1. **Sleep:** after 15 min idle the app sleeps; the next visit takes ~1 min
   to wake ("spinning up"). Normal for free hosting — recruiters understand.
2. **Database wipes on restart:** free instances have no persistent disk, so
   uploaded PDFs/history reset whenever the app redeploys or restarts.
   The app itself, sample PDF, chat, quiz, flashcards, exam all work —
   just don't promise users their library will survive forever. (Fix later:
   switch to the $7 plan in `render.yaml`, same repo, 2 clicks.)

## Steps (~10 minutes)
1. **GitHub:** create a repo, upload this folder (`.gitignore` excludes
   `.venv`, `node_modules`, the DB and any keys — double-check nothing
   secret is committed).
2. **render.com → Sign up free** (login with GitHub is fastest).
3. **New → Blueprint →** connect your repo. Render reads `render.yaml` —
   **rename `render.free.yaml` to `render.yaml` first** (or set the plan to
   Free manually in the form: Plan = Free, Region = Singapore).
4. When prompted, set **`OPENAI_API_KEY`** = your AI key (secret field).
   Leave `LLM_MODEL=gpt-6-luna` as-is.
5. **Apply.** Wait ~5–10 min for the first build. Open your
   `chat-with-your-pdf-xxxx.onrender.com` link.
6. Test: *Try the sample PDF* → ask by typing and by 🎤 → tap a page tag.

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
- AI calls: billed to **your** API key per message (fractions of a cent
  each). Set a low spend limit in your provider dashboard before sharing
  the link publicly. No key yet? Most providers give small free credits
  to start; the app also runs retrieval/eval without any key.
