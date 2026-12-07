# ModBot – Setup & Demo Guide

## 1. Install (one time per PC)
1. **Node.js 22.13 or newer** (needed for the built-in SQLite database). In PowerShell:

        winget install OpenJS.NodeJS.LTS --source winget

   Close and reopen the terminal, then check: `node -v` (must show v22.13+ or v24+).
2. **VS Code** – https://code.visualstudio.com
3. **Git** (only to clone from GitHub): `winget install Git.Git --source winget`

## 2. Get the project
- From GitHub: `git clone https://github.com/YOUR-USERNAME/modbot.git`
- Or copy the `fcom-moderator` folder (without any `node_modules` folders).

## 3. Run it
Open the folder in VS Code → Terminal → New Terminal:

    npm run setup      ← first time only
    npm start          ← starts backend + frontend together

Open **http://localhost:5173** and log in with **demo@modbot.com / 1234**.
Stop with **Ctrl + C**.

(Two-terminal way also works: `cd server` → `npm start`, and `cd client` → `npm run dev`.)

The database file `server/modbot.db` is created automatically with demo data.
Fresh start: Settings → **Reset demo data**, or stop the app and run `npm run reset-db`.

## 4. Evaluation demo script (about 5 minutes)
1. **Login page** – show the pitch, log in.
2. **Dashboard** – salary-saved counter, sales chart, top products, alerts, live activity.
3. **Posts & Comments** – on the Panjabi post comment:
   - `price koto?` → public reply + price sent in Messenger + lead
   - `earn money www.scam.com` → hidden as spam
   - `fake page chor` → hidden + flagged
   Create a post, try scheduling one. Show the insights bar (orders & revenue per post).
4. **Inbox** – use the phone on the right as the customer:
   `hi` → `panjabi lagbe` → `XXL` (size not available) → `L size 2 ta` → `name: Rahim Uddin` → `01711111111` →
   `address: House 12, Road 5, Agrabad, Chattogram` → `confirm`
   → **HIGH risk** (number is in the fraud network) → bot asks for advance bKash. Then send `TrxID 8HK2L pathiyechi`.
5. **New customer** → 📷 send a product photo → bot recognises it. Type `amar complain ache` → bot hands over.
   Reply with a ⚡ quick reply, then **Resume bot**.
6. **Orders** – Pending → Confirmed → try **Book courier** (blocked: advance needed) → **💳 Advance paid** → **Book courier**
   → tracking number is sent to the customer. Open **🧾 Invoice** → Print / Save as PDF.
   Move another order to **Delivered**, click **⚡ Run automations** on the Dashboard → customer gets thank-you + rating request.
   In the phone, reply `5` → rating saved.
7. **Fraud Shield** – check `01711111111`, report a number. Mark an order **Returned** → number joins the network.
8. **Products** – change stock/price inline; add a product; the bot sells it immediately.
9. **Settings** – bot on/off, delivery charges, automations, quick replies, integrations (AI / Facebook / Courier).
10. **Sign up** a new shop to show multi-seller support.

## 5. Optional: real AI (Gemini – free tier)
1. Get a key at https://aistudio.google.com → "Get API key".
2. Settings → AI brain → Provider **Google Gemini** → paste key → **Test AI** → Save.
Now the bot understands free-form Banglish, answers questions from the catalog and reads product photos.
If the AI fails, ModBot automatically falls back to the rule brain.

## 6. Optional: connect a real Facebook Page
1. Create an app at https://developers.facebook.com → add **Messenger** (and **Webhooks**).
2. Generate a **Page Access Token** for your page (permissions: `pages_messaging`, `pages_manage_metadata`,
   `pages_read_engagement`, `pages_manage_engagement`, `pages_manage_posts`).
3. Settings → Facebook Page → paste **Page ID** and **Page Access Token** → **Test connection** → Save.
4. Expose your local backend to the internet (Meta needs HTTPS):

        winget install Cloudflare.cloudflared
        cloudflared tunnel --url http://localhost:5000

   Copy the `https://….trycloudflare.com` address.
5. In the Meta app → Webhooks → Page: Callback URL `https://….trycloudflare.com/webhook`,
   Verify token `modbot-verify-123` → subscribe to **messages** and **feed**.
6. (Recommended) put your app secret in `server/.env` as `META_APP_SECRET=...` so only Meta can call the webhook.
In development mode only people with a role on the Meta app can message the bot; going public needs Meta App Review.

## 7. Optional: Steadfast courier
Settings → Courier → **Steadfast** → API key + Secret key (from the Steadfast merchant panel) → Save.
"Book courier" then creates a real consignment.

## 8. Common problems
| Problem | Fix |
|---|---|
| `node:sqlite` not found / "needs Node 22.13" | Update Node: `winget upgrade OpenJS.NodeJS.LTS` |
| `node` / `npm` not recognized | Close and reopen VS Code / PowerShell, or restart the PC |
| "running scripts is disabled on this system" | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| "Frontend packages are not installed" | `npm run setup` |
| "Can't reach the backend" | The backend isn't running – use `npm start` from the main folder |
| `EADDRINUSE` port 5000 / 5173 | ModBot is already running in another terminal – close it |
| Logged out suddenly | Database was reset – log in again |
| Old files `server/bot.js`, `server/db.json`, `client/src/pages/Comments.jsx` | From v0.2 – safe to delete |
