# ModBot – Setup Guide (run on any PC)

Follow these steps to run the ModBot demo on your own computer.
It takes about 10 minutes the first time.

---

## 1. Install the tools (one time only)

### Node.js
Open **PowerShell** and run:

    winget install OpenJS.NodeJS.LTS --source winget

If that fails, download the **LTS** installer from https://nodejs.org and click Next on everything.

### VS Code
Download from https://code.visualstudio.com and install.

### Git (only if you will clone from GitHub)
    winget install Git.Git --source winget

**After installing, close and reopen PowerShell / VS Code**, then check:

    node -v
    npm -v

Both must show a version number.

---

## 2. Get the project

**Option A – From GitHub (recommended)**

    git clone https://github.com/YOUR-USERNAME/modbot.git
    cd modbot

**Option B – From a zip / pen drive**
Copy the `fcom-moderator` folder anywhere on your PC (e.g. `D:\modbot`).
Do **not** copy the `node_modules` folders – they are installed fresh in step 4.

---

## 3. Open in VS Code

File → Open Folder → select the project folder (the one that has `client`, `server` and `README.md`).

Recommended extensions (Ctrl + Shift + X): **ES7+ React snippets**, **Prettier**, **Thunder Client**.

---

## 4. Run the project

You need **two terminals** (Terminal → New Terminal, then click **+** for the second).

**Terminal 1 – backend**

    cd server
    npm start

You should see: `Server running on http://localhost:5000`

**Terminal 2 – frontend**

    cd client
    npm install
    npm run dev

`npm install` is only needed the first time. Then open the link shown (usually **http://localhost:5173**).

Keep **both terminals running** during the demo.

---

## 5. Demo script for the evaluation

Type these in the chat one by one (as a customer):

1. `hi`
2. `panjabi lagbe`
3. `L size 2 ta`
4. `name: Rahim Uddin`
5. `01711111111`
6. `address: House 12, Road 5, Agrabad, Chattogram`
7. `confirm`

→ Order appears in the dashboard as **HIGH risk** (this number has past COD returns). Bot asks for advance bKash.

Then click **New customer** and order again:

1. `price koto`
2. `tshirt M`
3. `name: Karim`
4. `01912345678`
5. `address: Mirpur 10, Dhaka, road 3 house 7`
6. `confirm`

→ **LOW risk** order. Click **Book courier** → status becomes **Booked** with a tracking number.

**Fresh start:** stop the server (Ctrl + C), delete `server/db.json`, run `npm start` again, refresh the page.

---

## 6. Common problems

| Problem | Fix |
|---|---|
| `node` or `npm` is not recognized | Close and reopen VS Code / PowerShell. If still not working, restart the PC. |
| "running scripts is disabled on this system" | Run once in PowerShell: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| winget error about `msstore` | Add `--source winget` to the command |
| Dashboard stays at 0 / chat gives no reply | The backend is not running. Start Terminal 1 (`cd server`, `npm start`). |
| `EADDRINUSE: port 5000` | Server is already running in another terminal. Close it, or restart VS Code. |
| `npm install` fails | Check internet, then delete `client/node_modules` and `client/package-lock.json` and run `npm install` again. |
| Page is blank | Check you opened http://localhost:5173 and Terminal 2 is still running. |

---

## What each part does

- `server/bot.js` – the AI moderator logic (reads messages, takes orders, fraud check)
- `server/index.js` – the API (chat, orders, stats, courier booking)
- `client/src/App.jsx` – the React UI (Messenger chat + seller dashboard)
- `client/src/App.css` – styling
