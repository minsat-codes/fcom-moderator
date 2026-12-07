# 🤖 ModBot – AI Moderator for Facebook Shops (v1.0)

ModBot replaces a paid human moderator on a Facebook (F-commerce) shop page.
It replies to customers in Bangla / English / Banglish, takes orders inside Messenger,
answers and moderates comments, blocks fake COD buyers, books the courier and follows up – 24/7.

**Pitch:** a moderator costs ৳10–15k/month. ModBot costs a fraction and never sleeps.

## Quick start
```
npm run setup     (first time only – installs the frontend packages)
npm start         (starts backend + frontend together)
```
Open **http://localhost:5173** → login **demo@modbot.com / 1234**.
Full guide for any PC: **SETUP.md**

## Tech stack
| Part | Technology |
|---|---|
| Frontend | React 18 + Vite, custom dark-glass CSS, SVG charts |
| Backend | Node.js (built-in `http`, small Express-style router) – **zero npm packages** |
| Database | **SQLite** (built into Node 22.13+ as `node:sqlite`) – real SQL tables |
| Auth | scrypt password hashing + bearer-token sessions (Node `crypto`) |
| AI (optional) | Google Gemini or OpenAI – JSON extraction, photo recognition, comment classification |
| Facebook (optional) | Meta Graph API – Messenger, comments, private replies, hide, post publishing, webhook |
| Courier (optional) | Steadfast (Packzy) API |

Without API keys everything runs in **demo mode** (rule-based AI brain, simulated customers, demo courier).

## Features
**AI Inbox (Messenger + Instagram)**
- Auto-replies in Bangla/English/Banglish: price list, product, size check, quantity, stock check
- Order taking in chat → summary → "confirm" → order created
- Delivery charge by area (inside/outside Dhaka keywords)
- FAQ answers (delivery time, payment, exchange, fabric); with AI key: free-form answers from the catalog
- Product photo / screenshot recognition (emoji match in demo, AI vision with a key)
- Human takeover (customer says "complain"/"human" → bot pauses), owner manual reply
- Customer tags: New, Lead, Customer, Repeat, VIP, Risky, Needs human + filters
- Quick replies (saved answers, one click)
- Meta 24-hour messaging window respected
- Customer phone simulator for demos

**Posts & Comments (Facebook page tools)**
- Comment auto-reply: public reply + price sent privately in Messenger → lead created
- Spam / link comments hidden, negative/abusive comments hidden and flagged
- Ad comment monitor (sponsored posts filter + counter)
- Post composer + **scheduler** (auto-publishes on time)
- **Post insights**: comments, leads, hidden, orders and revenue per post

**Orders & delivery**
- Board: Pending → Confirmed → Packed → Shipped → Delivered / Returned / Cancelled
- Courier booking (Steadfast API or demo) + tracking sent to the customer
- Printable **invoice + parcel label** (Print / Save as PDF)
- Order history timeline, search, stock auto-reduce and restock on cancel/return

**Fraud Shield**
- Risk score per order with reasons (past returns, short address, high value, many orders/24h, brand-new chat)
- Advance bKash payment requested for high-risk orders; "TrxID" message flags the owner
- **Shared blacklist network** – a return at one shop protects every ModBot shop
- Check a number, report a fake buyer

**Automations (every 30 seconds)**
- Abandoned-order follow-up (inside the 24h window)
- Thank-you + 1–5 star rating request after delivery (ratings saved on orders)
- Scheduled post publishing

**Dashboard**
- Moderator salary saved (live), orders, revenue, return rate, chats, leads, risky orders
- 7/30-day sales chart, top products, average rating, orders by status, alerts, live activity feed

**Accounts & settings**
- Seller sign-up / login, multiple shops on one server (every table has `shop_id`)
- Bot, delivery, fraud, automation, comment settings; integrations with "Test" buttons; reset demo data

## Project structure
```
start.js                 one-command launcher (backend + frontend)
server/
  index.js               starts the API, creates demo shop on first run
  db.js                  SQLite schema, helpers, demo seed
  lib/                   router, auth (scrypt + tokens), .env loader
  services/              conversation (bot), nlu (rule brain), llm (Gemini/OpenAI),
                         comments, fraud, orders, courier, meta (Facebook), automation, invoice
  routes/                auth, shop (stats/settings), catalog, inbox, posts, orders, webhook
client/src/
  App.jsx, api.js        layout, navigation, API calls
  pages/                 Login, Dashboard, Inbox, Posts, Orders, Products, Fraud, Settings
  components/            Chart, Toast
```

## Main API (all need `Authorization: Bearer <token>` except auth + webhook)
| Method | Path | What |
|---|---|---|
| POST | /api/auth/signup, /api/auth/login | accounts |
| GET | /api/stats?days=7 | dashboard numbers + chart |
| GET/POST/PUT/DELETE | /api/products | catalog |
| GET | /api/chats, /api/chats/:id | inbox |
| POST | /api/chats/:id/reply, /toggle-bot, /tags | owner actions |
| POST | /api/simulate/message | demo customer message |
| GET/POST/PUT/DELETE | /api/posts | posts + scheduler + insights |
| POST | /api/posts/:id/comments | demo comment |
| GET | /api/orders | orders |
| POST | /api/orders/:id/status, /book, /advance | order actions |
| GET | /api/orders/:id/invoice | printable invoice |
| GET/POST/DELETE | /api/blacklist | fraud network |
| GET/PUT | /api/settings | settings + integrations |
| GET/POST | /webhook | Facebook webhook (verify + events) |
