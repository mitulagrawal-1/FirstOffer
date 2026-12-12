# ResumeForge

Frontend (static, Vercel) + Express API (Render) + PostgreSQL (Render).

```
frontend/   index.html, config.js        -> Vercel
backend/    server.js, package.json      -> Render
render.yaml                              -> Render blueprint (API + database)
```

## Run locally
1. Create a local Postgres database, or use a Render/Neon connection string.
2. `cd backend && npm install && cp .env.example .env` (Windows: `copy .env.example .env`), then edit `.env`.
3. `npm run dev` (API on :3000)
4. In another terminal: `cd frontend && npx serve -l 5173` and open http://localhost:5173

## Deploy
### 1. Push to GitHub
Create a repo and push this whole folder.

### 2. Backend + database on Render
- Render dashboard > New > Blueprint > pick the repo. It reads `render.yaml` and creates the web service and the Postgres database, wiring `DATABASE_URL` and a generated `JWT_SECRET`.
- When prompted, enter `FRONTEND_URL` (you can set a placeholder now and update it after step 3). There is no AI key to set: the server has none.
- Wait for the deploy, then open `https://<your-service>.onrender.com/health`. You should see `{"ok":true}`.
- Tables are created automatically on first start.

### 3. Frontend on Vercel
- Edit `frontend/config.js`: `window.API_URL = 'https://<your-service>.onrender.com';` and commit.
- Vercel > Add New Project > import the repo > set **Root Directory** to `frontend`. Framework preset: Other. No build command. Deploy.

### 4. Connect them
- In Render > your service > Environment, set `FRONTEND_URL` to your Vercel URL (e.g. `https://resumeforge.vercel.app`, no trailing slash). Add your custom domain too if you use one, comma separated. Redeploy.

## Notes
- Render free web services sleep when idle, so the first request can take ~30-60 seconds. The page pings `/health` on load to wake it early.
- Free databases have time/size limits that change. Check Render's current terms, or use Neon/Supabase and paste their connection string as `DATABASE_URL`.
- Use a strong `JWT_SECRET`, keep secrets such as `DATABASE_URL` and `JWT_SECRET` only on the server, and set a real domain with HTTPS (Vercel and Render provide this).

## AI: bring your own key
ResumeForge has no AI of its own and never uses a built-in or shared key. AI features stay off until a user adds their own API key (Google Gemini, xAI Grok or Anthropic Claude) under **AI settings** in the app. The key is saved only in that browser, sent with each AI request through the API to the chosen provider, and never stored or logged on the server. Usage is billed to the user's own provider account.
