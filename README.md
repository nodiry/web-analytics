# Web Analytics

Open-source, self-hostable web analytics platform. Drop one script tag into your website and get a full analytics dashboard — page views, sessions, bounce rate, geo distribution, device breakdown, referrers, and more.

---

## Architecture

```
analytics/
├── traffic/       Bun HTTP server — receives tracking beacons from websites
├── server/        Elysia.js API server — serves the dashboard frontend
├── mobile/        Elysia.js API server — old, do not deploy
└── client/        React/Vite frontend — the analytics dashboard UI
```

### Data flow

```
User visits tracked site
       ↓
Script fires navigator.sendBeacon → POST https://api.example.com/t/:uniqueKey
       ↓
traffic/ server stores raw event in MongoDB (Track collection)
       ↓
Every 15 minutes: cron job in server/ aggregates Track → Metric documents
       ↓
Dashboard user fetches GET /metric/:uniqueKey/:period
       ↓
Charts & stats rendered in client/
```

---

## Services

### traffic/: receives the visits

Bun server. Serves `embed.js` and accepts `POST /:uniqueKey` from it. It turns the address of the visitor into a country and then forgets the address. Query strings are cut from links, because they can hold tokens and emails.

| Env | Meaning |
|---|---|
| `DB` | MongoDB address |
| `PORT` | `3001` |
| `MAX_VISITS_PER_DAY` | Visits kept for one website per day, `10000` |

`bun run geo` downloads the country database (`geoip.mmdb`, [DB-IP](https://db-ip.com) Lite). The Dockerfile does it for you.

---

### server/: dashboard API

Elysia and Mongoose. Login with a code by email, websites, and metrics. Every 15 minutes it turns the raw visits into metrics and deletes them.

| Env | Meaning |
|---|---|
| `DB` | MongoDB address |
| `PORT` | `3003` |
| `ORIGIN` | Address of the UI |
| `APP_NAME` | Product name in the emails |
| `RESEND_API_KEY` | Sends the codes. Without it the code is printed in the terminal, and production does not start |
| `EMAIL_FROM` | Sender of the emails |
| `MAX_WEBSITES` | Websites for one account, `5` |
| `MAX_CODES_PER_DAY` | Emails sent per day in total, `50` |
| `DATA_DAYS` | Days that metrics are kept, `90` |

| Method | Path | Login | |
|---|---|---|---|
| POST | /auth/signup | | Sends a code to a new email |
| POST | /auth/signin | | Sends a code to a known email |
| POST | /auth/verify | | Checks the code and starts a session |
| POST | /auth/logout | | Ends the session |
| PUT | /auth/user | yes | Changes the name |
| DELETE | /auth/user | yes | Deletes the account and all its data |
| GET, POST, PUT, DELETE | /web/ | yes | Websites of the account |
| PUT | /web/renew | yes | Recalculates the totals |
| GET | /metric/:key/:period | yes | 1 = 24 hours, 2 = 7 days, 3 = 30 days, 4 = all |

A code works once, for 10 minutes and 5 tries. An account gets 5 codes an hour. Sessions end after 72 hours away. The server stores only hashes of codes and sessions.

Tests need a MongoDB: `TEST_MONGO=mongodb://127.0.0.1:27017 bun test`.

---

### mobile/: old mobile API

> Not updated yet. It still has the old password login and does not check who owns an account or a website. Do not deploy it.

---

### client/ — Dashboard UI (React + Vite)

React 19, Vite, Tailwind CSS v4, shadcn/ui, Framer Motion.

**Routes:**
- `/` — Landing page
- `/auth/signin` — Sign in
- `/auth/signup` — Sign up
- `/dashboard` — Website list
- `/metrics/:uniqueKey/:period` — Analytics for a specific website
- `/profile` — User profile

**Config:** copy `.env.example` to `.env`, see "Make it yours".

**Start:**
```bash
cd client && bun install && bun run dev
```

---

## Embed script

```html
<script async src="https://api.example.com/t/embed.js?key=YOUR_UNIQUE_KEY"></script>
```

The dashboard shows this line with your key after you add a website.

---

## Make it yours

1. Clone it and copy `client/.env.example` to `client/.env`. On Vercel, add the same names in the project settings.
2. Fill in the values. They are read at build time, so rebuild after a change:

| Variable | What it changes |
|---|---|
| `VITE_BASE` | Address of `server`, with a slash at the end |
| `VITE_TRACK_URL` | Address of `traffic`. Empty uses `/t` on the API |
| `VITE_APP_NAME` | Product name, in the header and the page title |
| `VITE_COMPANY_NAME` | Name before the product name and in the footer. Empty hides the footer |
| `VITE_COMPANY_URL` | Link to your main site. Empty hides it |
| `VITE_REPO_URL` | GitHub link in the header. Empty hides it |
| `VITE_LOGO_URL` | Logo and tab icon. Empty uses `client/public/logo.svg` |
| `VITE_SITE_URL` | Public address of the UI, for search engines and link previews |
| `VITE_ANALYTICS_URL` | Address of an analytics script. Empty loads nothing |

In `server/.env`, `APP_NAME` is the name in the emails and `EMAIL_FROM` is the sender.

`cd client && bun run check:brand` builds the app as "Acme" and fails if the original brand is still in it.

## Self-hosting

1. Clone it, then copy `server/.env.example` to `server/.env` and fill it in. You need a [Resend](https://resend.com) key for the emails. `docker compose` sets `DB` and `PORT` itself.
2. Run `docker compose up -d --build`. It starts MongoDB, the API on port 3003 and the receiver on port 3001, open only to the machine itself.
3. Put nginx or another proxy with HTTPS in front: `/t/` goes to port 3001 with `/t` removed, everything else to port 3003. Set `X-Real-IP` to the address of the visitor, and add your rate limits there.
4. Host `client` on the same main domain as the API, or the browser does not send the login cookie. See "Make it yours".

---

## License

MIT
