# Deploy for FREE (₹0) — Chat with your PDF

You do **not** need money to put this online. Use **Render's free tier**
($0/month, no credit card) + **Google AI Studio's free Gemini API**
(no credit card) + **Turso's free cloud database** (no credit card).
Your `render.yaml` blueprint is ready for all three.

## The free-tier catches (know them, plan around them)
1. **Sleep:** after 15 min idle the app sleeps; the next visit takes ~1 min
   to wake ("spinning up"). Normal for free hosting — recruiters understand.
   (Turso below fixes storage, not sleep.)
2. **Storage — FIXED with Turso:** without Turso, free Render has no
   persistent disk, so uploaded PDFs/history reset on restart. With the
   free Turso database (section below) everything is saved permanently.

## Get your FREE Gemini API key first (2 minutes, no card)
> **Never share this key** — don't paste it in chat, GitHub, screenshots, or
> code. Paste it only into Render's secret field. Anyone with the key can
> spend your quota.

1. Go to **https://aistudio.google.com/apikey** → sign in with your Google
   account (if you don't have one, create a free Gmail account first).
2. Click **Create API Key** (accept the terms if asked).
3. Copy the key, keep it in a private tab/note until step 3 below.

> **Stuck on "Name your key and choose the imported project"?** That
> "project" is a Google Cloud project (for billing/quota) — *not* your
> GitHub/code project. You never import your app code here. Fix:
> 1. In the dialog's project dropdown, pick **"Create a new project"**
>    (or any project already listed, e.g. a default one) — don't look
>    for your app repo.
> 2. Still no project listed? Go to **Dashboard → Projects → Import
>    projects**, select/create a Google Cloud project there, click
>    **Import**, then return to **API Keys → Create API Key** and choose
>    that imported project. New personal Google accounts normally get a
>    default project + key automatically after accepting the terms —
>    check the API Keys list first before creating anything.

### Backup: Groq (if Google doesn't work for you)
Groq also works free with no card: key at https://console.groq.com/keys,
base URL `https://api.groq.com/openai/v1`, model `openai/gpt-oss-20b`.
If Groq's login says "something went wrong, try again later": try a
different browser or Incognito window, disable any VPN/ad-blocker,
try login with email instead of Google/GitHub, or retry in a few hours —
its console has intermittent login errors.

## Make storage permanent with Turso (free, ~3 minutes, one-time)
> **Never share the Turso token** — paste it only into Render, exactly
> like the Gemini key. Your uploads/history live in this database.

1. Go to **https://app.turso.tech** → sign up free (Google/GitHub login).
2. **Create Database** → name it `chat-pdf`, pick the nearest location
   (e.g. Mumbai / Singapore region if offered) → Create.
3. On the database page, copy the **Database URL** (looks like
   `libsql://chat-pdf-xxxx.aws-ap-south-1.turso.io`).
4. Click **Create Token** (or "Generate token") → copy the token.
5. Keep both values until step 3 of the Render section below.

## Deploy on Render (~5–10 minutes)
1. **render.com → Sign up free** (login with GitHub is fastest).
2. **New → Blueprint →** connect the `chat-pdf` repo. Render reads
   `render.yaml` automatically.
3. Render shows the variables from the blueprint. Fill in **three** fields:
   - `OPENAI_API_KEY` = paste your Gemini API key here (secret field).
   - `TURSO_DATABASE_URL` = paste your Turso database URL here.
   - `TURSO_AUTH_TOKEN` = paste your Turso token here.
   - `OPENAI_API_BASE` is already set to
     `https://generativelanguage.googleapis.com/v1beta/openai/` and
     `LLM_MODEL` to `gemini-helium` — leave both as-is.
4. Click **Deploy Blueprint**. Wait ~5–10 min for the first build.
5. Open your `chat-with-your-pdf-xxxx.onrender.com` link.
6. Test: *Try the sample PDF* → ask by typing and by 🎤 → tap a page tag →
   try **Summarize**, **Quiz me**, and **Flashcards**.
7. Verify permanent storage: open `https://<your-app>.onrender.com/api/health`
   — it should show `"storage": "turso"`. Upload a PDF, then check it is
   still in Recent PDFs after the app restarts/redeploys.

> **Already deployed without Turso?** Just open your service →
> **Environment** → add `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` →
> Save. Render redeploys automatically and starts using Turso. Existing
> uploads in the temporary file will reset one last time at the switch;
> everything after that is permanent. Future code updates from GitHub
> also redeploy automatically — no manual deploy clicks needed.

> Why Gemini? Google offers an official OpenAI-compatible endpoint, so this
> app works with just a base-URL + model change, and the free tier needs no
> credit card. Docs: https://ai.google.dev/gemini-api/docs/openai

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
- Database: ₹0 on Turso Free. ✅
- AI calls: ₹0 within Google AI Studio's free limits (daily request caps
  apply). Restrict your key / check usage in AI Studio before sharing the
  link publicly.
