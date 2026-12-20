# Deploying SENSE on Render (free)

You get two services from one repository:

| Service | What it is | Free-tier behaviour |
|---|---|---|
| `sense-web` | The website (static files) | Always on. |
| `sense-api` | The server that holds your Adaption key | Falls asleep after 15 minutes without visitors and takes about a minute to wake. Files it wrote are lost when it sleeps. |

Cost: Render's free plan. The only thing that spends money is your Adaption credits.

## Before you start
- A GitHub account and a Render account (sign in to Render with GitHub).
- Your Adaption API key. Optional: a Supabase project (see README) if you want sign-in.

## 1. Put the project on GitHub
In a terminal, inside the SENSE folder (the one that contains `web`, `server` and `extension`):

```
git init
git add .
git commit -m "SENSE"
git ls-files | findstr /i ".env"
```
The last command must show only `server/.env.example` and `web/.env.example`. If it lists a plain `.env` file, stop: your key would be public. (On Mac/Linux use `git ls-files | grep -i env`.)

Create an empty repository on github.com (private is fine), then:
```
git remote add origin https://github.com/YOUR-NAME/sense.git
git branch -M main
git push -u origin main
```

## 2. Create both services on Render
1. In the Render dashboard choose **New**, then **Blueprint**, and pick your repository. Render reads `render.yaml` and shows `sense-api` and `sense-web`.
2. Fill in the values it asks for:

| Where | Name | Value |
|---|---|---|
| sense-api | `ADAPTION_API_KEY` | your key (paste it only here) |
| sense-api | `ALLOWED_ORIGINS` | `https://sense-web.onrender.com` |
| sense-api | `SUPABASE_URL`, `SUPABASE_ANON_KEY` | leave empty unless you use sign-in protection |
| sense-web | `VITE_API_BASE_URL` | `https://sense-api.onrender.com` |
| sense-web | `SENSE_SERVER_URL` | `https://sense-api.onrender.com` |
| sense-web | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | your Supabase values, or leave empty |

3. Choose **Apply**. The first build takes a few minutes.

## 3. Check the real addresses
Render names services after `name:` in the file, but adds letters if the name is taken. Open each service and read its URL.
If either differs from the ones above, change the values in the table (`ALLOWED_ORIGINS`, `VITE_API_BASE_URL`, `SENSE_SERVER_URL`), then redeploy. The website needs a rebuild to pick up changes: open `sense-web`, then **Manual Deploy**, then **Clear build cache and deploy**.

## 4. If you use sign-in (Supabase)
Supabase, Authentication, URL Configuration: set **Site URL** to your website address and add it under Redirect URLs.

## 5. Test it
1. Open `https://YOUR-API.onrender.com/api/health`. The first visit may take a minute. You should see `"ok":true,"aiConfigured":true`.
2. Open your website. In the footer the status line should say the server is running.
3. Add a small text file, ask a question, and accept the permission dialog.
4. Open the Extension page, download the zip and follow the steps. The download is already set to your server.

Put your website address in the README and your submission as the public prototype link.

## Protect your credits (read this)
A public server can be called by anyone. CORS only stops other websites, not scripts. What protects you here:
- `MAX_AI_CALLS_PER_DAY` (default 100) and `RATE_LIMIT_PER_10_MIN` (default 60 per visitor) are both kept in memory. **They reset whenever the free server sleeps or restarts**, so they slow abuse but do not guarantee a limit.
- Keep the address private until the demo, and watch your Adaption balance.
- For stronger protection set `REQUIRE_AUTH` to `true` on `sense-api` (and fill `SUPABASE_URL` and `SUPABASE_ANON_KEY`). Only signed-in people can then use the AI. The Chrome extension cannot sign in, so it will be refused.
- After the hackathon, delete the Adaption key from Render or rotate it, or suspend the service.

## Before a demo
The server sleeps when idle. Open `/api/health` a few minutes beforehand, or the first question will wait about a minute. Keeping it awake all month would use almost all of Render's 750 free hours.

## Updating
Push to GitHub and Render redeploys. To change settings, edit the environment variables on the service. For the website, redeploy after changing any `VITE_` value.
