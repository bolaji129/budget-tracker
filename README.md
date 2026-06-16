# Budget Tracker — Deployment Guide

Stack: React (Vercel) + Express (Render) + PostgreSQL (Neon)
All free tiers. No credit card needed.

---

## Step 1 — Set up the database (Neon)

1. Go to https://neon.tech and create a free account
2. Create a new project → name it `budget-tracker`
3. Copy the **Connection string** — looks like:
   `postgresql://user:password@ep-xxx.us-east-2.aws.neon.tech/neondb`
4. That's it — the server auto-creates tables on first boot

---

## Step 2 — Deploy the backend (Render)

1. Push this whole folder to a GitHub repo (public or private)
2. Go to https://render.com → New → Web Service
3. Connect your GitHub repo
4. Settings:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance type:** Free
5. Add Environment Variables:
   - `DATABASE_URL` → paste your Neon connection string
   - `CLIENT_URL` → leave blank for now (fill in after step 3)
   - `NODE_ENV` → `production`
6. Click Deploy — wait ~2 min
7. Copy your Render URL (e.g. `https://budget-tracker-api.onrender.com`)

---

## Step 3 — Deploy the frontend (Vercel)

1. Go to https://vercel.com → New Project
2. Import the same GitHub repo
3. Settings:
   - **Root Directory:** `client`
   - **Framework:** Create React App
4. Add Environment Variable:
   - `REACT_APP_API_URL` → your Render URL from step 2
5. Click Deploy — wait ~1 min
6. Copy your Vercel URL (e.g. `https://budget-tracker.vercel.app`)

---

## Step 4 — Connect them

1. Go back to Render → your service → Environment
2. Set `CLIENT_URL` → your Vercel URL from step 3
3. Click Save — Render redeploys automatically

---

## Done!

Open your Vercel URL. Data saves to Neon PostgreSQL, accessible from any device.

---

## Local development

```bash
# Terminal 1 — backend
cd server
cp .env.example .env   # fill in your DATABASE_URL
npm install
npm run dev            # runs on :3001

# Terminal 2 — frontend
cd client
cp .env.example .env   # set REACT_APP_API_URL=http://localhost:3001
npm install
npm start              # runs on :3000
```

---

## Notes

- Render free tier sleeps after 15min of inactivity — first load may take ~30s to wake up
- Neon free tier: 512MB storage, plenty for personal budgeting
- Vercel free tier: unlimited for personal projects
