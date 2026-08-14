# Signal Clone

A functional clone of Signal's desktop app: real-time 1:1 and group messaging
with a Signal-like dark UI, mocked auth (fixed OTP), mocked E2E encryption, and
live delivery/read receipts, presence, typing indicators, and group admin tools.

Built in a ~24h budget. Everything below is optimized for a working, evaluable
app — not production hardening.

## Features

- **Real-time messaging** — send/receive 1:1 and group messages over WebSocket
  with no page refresh. Optimistic UI (your message renders instantly with a
  "sending" tick, reconciled against the server echo).
- **Delivery & read receipts** — single tick = sent, double tick = delivered,
  filled double tick = read. Group read receipts count as "read" only when all
  other participants have read the message.
- **Typing indicators** — "X is typing" shown live, aggregated across group
  members.
- **Presence** — online/last-seen shown in the chat header and as a green dot
  in the conversation list, driven live by WebSocket connect/disconnect.
- **Group chat** — create groups, view members, add/remove members (admin
  only). Member changes propagate live to every participant; removed members
  are dropped from the conversation in real time.
- **Conversation list** — sorted by last activity, with last-message preview,
  unread badge, and inline search filter.
- **Placeholder surfaces** — Calls, Stories, Settings (account / privacy /
  linked devices) render "Coming soon" UI, per the non-goals.
- **Seed data** — the app boots with users, contacts, direct chats and a
  5-person group full of message history, so unread counts, previews and
  scrolling are visible immediately.

## Tech stack

| Layer    | Choice                                   |
| -------- | ---------------------------------------- |
| Frontend | Next.js 16 (App Router, TypeScript, Tailwind CSS v4) |
| Backend  | FastAPI + SQLAlchemy 2 (async) + SQLite  |
| Real-time| Native WebSockets (FastAPI)              |
| Auth     | Mocked — fixed OTP `000000`, opaque bearer token |

## Getting started

Requirements: Node 20+, Python 3.11+.

### 1. Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows (PowerShell)
# .venv/bin/activate             # macOS/Linux
pip install -r requirements.txt
```

The tables are created automatically on startup. To seed demo data:

```bash
python seed.py                   # idempotent — safe to re-run
```

Start the API:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

It listens on `http://localhost:8000`. Docs at `/docs`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. The API base is `http://localhost:8000` by
default — override with `NEXT_PUBLIC_API_BASE_URL` and
`NEXT_PUBLIC_WS_BASE_URL` for a deployed setup.

### 3. Log in

Pick a seeded user (log in by username):

- `alice` — Alice Johnson
- `bob` — Bob Chen
- `carol` — Carol Nguyen
- `dave` — Dave Patel
- `erin` — Erin Walsh

Registration uses phone number + a fixed OTP `000000` (the verify screen shows
the accepted code). There is no real SMS.

## Project layout

```
frontend/
  app/                 App Router pages (chats, contacts, calls, stories, settings, auth)
  components/          UI + feature components (layout, ui, contacts)
  contexts/            Auth, WebSocket, Presence, Conversations providers
  lib/                 api client, websocket client, types, auth, utils
backend/
  app/
    models/            SQLAlchemy models (user, session, contact, conversation, message)
    schemas/           Pydantic request/response schemas
    routers/           auth, users, contacts, conversations, ws
    services/          business logic (kept out of routers)
    ws/                connection manager + event envelope builders
    main.py            app factory, CORS, router registration
  seed.py              idempotent demo-data seeder
```

Routers stay thin (parse → call service → return schema); business logic lives
in `services/`.

## Architecture

### API

REST under `/api/...`, JSON, mutating routes require `Authorization: Bearer <token>`
(except `/auth/register`, `/auth/verify-otp`, `/auth/login`).

```
POST   /api/auth/register       {username, phone_number, display_name}
POST   /api/auth/verify-otp     {phone_number, otp}          -> {token, user}
POST   /api/auth/login          {username}                   -> {token, user}
POST   /api/auth/logout
GET    /api/users/me
PATCH  /api/users/me            {display_name?, avatar_url?, status_message?}
GET    /api/contacts
POST   /api/contacts            {contact_username}
GET    /api/contacts/search?q=
GET    /api/conversations                  sorted by updated_at desc
POST   /api/conversations                  {type, participant_ids[], name?}
GET    /api/conversations/{id}
GET    /api/conversations/{id}/messages?before=<msg_id>&limit=50
POST   /api/conversations/{id}/read
POST   /api/conversations/{id}/members     {user_id}   (group, admin only)
DELETE /api/conversations/{id}/members/{user_id}        (group, admin only)
WS     /ws?token=<token>
```

### WebSocket write path

Messages are **sent over WebSocket**, not REST (one code path, lower latency):

```
client ->  { type: "message:new", payload: { temp_id, conversation_id, content } }
server ->  persists the row (and bumps conversation.updated_at in the same tx),
           echoes { type: "message:new" } with the real id back to the sender,
           broadcasts the same event (temp_id stripped) to other participants
server ->  separately pushes message:status (sent/delivered/read) and
           typing:start/typing:stop and presence:update events
```

Other server→client events: `conversation:new` (new/updated conversation),
`conversation:removed` (you were removed from a group), `message:error`.

### Database

SQLite via async SQLAlchemy, WAL mode, tables created at startup. Key tables:

- `users`, `sessions` (mock auth tokens)
- `contacts` (owner → contact_user)
- `conversations` + `conversation_participants` (with `role`, `last_read_message_id`, `is_muted`)
- `messages`, `message_status` (per-recipient sent/delivered/read), `message_reactions`

Unread count = messages with `id > participant.last_read_message_id` in that
conversation — no denormalized counter to keep in sync. Typing and presence are
**not** persisted; they live only in the in-memory connection manager.

### Realtime client

One `SignalSocket` wraps the app's single WebSocket. It queues messages while
connecting and reconnects with backoff; the `WebSocketProvider` exposes
`send`/`subscribe`, and the `ConversationsProvider`/`PresenceProvider` consume
events to keep the UI in sync.

## Security hardening

- **Rate limiting** — auth routes are limited per-IP **and** per-account with
  exponential backoff on repeated failures (no hard lockout); other endpoints
  get looser per-user limits. Every threshold is configurable via env vars
  (`AUTH_RATE_LIMIT`, `AUTH_BACKOFF_*`, `AUTHED_RATE_LIMIT`, ...). In-memory,
  single-process (see `app/security/rate_limit.py`).
- **Strict input validation** — every request body is validated by schema
  (type, length, format — e.g. username/phone/OTP patterns, `HttpUrl` for
  avatar, content-length caps on messages including over WebSocket). Invalid
  input is rejected with 422/`message:error`, never silently sanitized.
- **Secrets** — no hardcoded keys. `SECRET_KEY` comes from the environment; a
  random value is generated if unset (see `.env.example`).
- **Error handling** — full errors/tracebacks are logged server-side; clients
  only ever receive generic messages (`{"detail": "..."}`), never stack traces,
  internal paths, or raw DB errors.
- **File uploads** — none exist yet (attachments are text-only). When added,
  uploads should be stored outside the web root in `backend/uploads/` (already
  gitignored) with content sniffing + size caps, and served with
  non-executable headers. `avatar_url` is restricted to `http(s)` URLs.
- **Dependency audit** — `pip-audit -r requirements.txt` and `npm audit`
  currently report **0 known vulnerabilities**; run both before shipping
  changes.

## Deployment

Monorepo: point each platform at its subdirectory — Railway at `/backend`,
Vercel at `/frontend`.

### Backend → Railway

Railway auto-detects Python (via `requirements.txt`) and runs the `Procfile`
(`web: uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips=*`).
Keep a **single worker** — the connection manager and rate limiter are
in-memory, so multi-worker would break presence and rate limiting.

1. Push the repo to GitHub and create a new Railway service from it.
2. Set the service **Root Directory** to `backend`.
3. Add these environment variables (Railway → Variables):
   - `SECRET_KEY` — a random 64-hex string (a random one is generated if unset).
   - `CORS_ORIGINS` — your Vercel frontend origin, e.g. `https://yourapp.vercel.app` (comma-separated or JSON array).
   - `SEED_ON_STARTUP=true` — on first deploy, loads the demo users/chat data so the app isn't empty. Re-seeds (wipes) on every start — set to `false` once you're live.
   - `DATABASE_URL` — optional. Default is SQLite, which is stored on Railway's ephemeral disk and **lost on redeploy/restart**. For persistence, either attach a [Railway Volume](https://docs.railway.com/reference/volumes) mounted at the working directory, or create a Railway Postgres and set `DATABASE_URL=postgresql+asyncpg://<user>:<pass>@<host>:<port>/<db>` (asyncpg is already in `requirements.txt`).
4. Deploy. Your backend is at `https://<service>.up.railway.app` — note this URL for the frontend.

WebSockets work out of the box (Railway proxies `wss://` to the app).

### Frontend → Vercel

Vercel auto-detects Next.js. No build config needed.

1. Import the same repo, set the project **Root Directory** to `frontend`.
2. Add environment variables (Vercel → Settings → Environment Variables, read at **build time**):
   - `NEXT_PUBLIC_API_BASE_URL=https://<your-backend>.up.railway.app`
   - `NEXT_PUBLIC_WS_BASE_URL=wss://<your-backend>.up.railway.app`
3. Deploy. The API and WebSocket base URLs are only read from env at build time (`frontend/lib/api.ts`, `frontend/lib/ws.ts`), so re-deploy after changing them.

### Post-deploy checks

- Open the frontend and log in as a seeded user (`alice` / `bob` / …).
- Watch the browser console for CORS errors → fix `CORS_ORIGINS` on Railway.
- If messages don't send, confirm the WebSocket connects (`wss://…/ws`) and that `NEXT_PUBLIC_WS_BASE_URL` was set before the Vercel build.

## Assumptions / simplifications

- **Auth is mocked** — fixed OTP `000000`, token stored in `localStorage`
  (not httpOnly cookies) for speed. Tokens are opaque, 30-day sessions.
- **E2E encryption is mocked** — no real crypto. The "Signal-style" framing is
  UI/UX only.
- **Calls, stories, linked devices, reactions, disappearing messages** are out
  of scope and rendered as inert "Coming soon" surfaces.
- **Group read receipts** — read ticks fill only when all other participants
  have read the message.
- **Attachments** are text-only for now (type `image`/`file` is modelled but
  content is plain text).

## What's next (if there were more time)

Dark/light mode toggle, responsive single-pane mobile layout, message
reactions, quoted replies, attachments, disappearing messages, real E2E
encryption, real OTP/SMS, voice & video calls, stories.
