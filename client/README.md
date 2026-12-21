# Twiggy Genie client

Next.js (App Router), React, TypeScript, Tailwind CSS v4.

## Run

```bash
npm install
cp .env.example .env.local     # set NEXT_PUBLIC_API_URL
npm run dev                    # http://localhost:3000
npm run typecheck
npm run build && npm start     # production mode
```

Requires Node 20+.

## Screens

| Route | Content |
|---|---|
| `/` | Chat with Genie (`useChat`, AI SDK UI message stream from `/api/chat`), tool steps, live cart, order summary with Confirm (sends "yes"), live order status, voice input and the voice output selector (Off, Browser, Genie voice; saved in `localStorage`). |
| `/login`, `/signup` | Email and password, plus the profile on signup. |
| `/restaurants`, `/restaurants/[id]` | Search with filters and menus. |
| `/orders/[id]` | Live order timeline from the SSE stream. |
| `/profile` | Profile editing, MCP token create and revoke, setup snippets for Claude, Cursor and MCP Inspector. |

## Smoke test

```bash
npm run build
npx playwright test          # uses installed Edge; PW_CHANNEL=chrome for Chrome
SMOKE_LIVE=1 npx playwright test   # real Genie, needs AI keys in server/.env
```

It starts the API (`../server/.venv`) and the client unless they already run, and needs Postgres up. Without `SMOKE_LIVE`, `/api/chat` is stubbed; the cart, order and tracking data are real.

## Environment

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | Base URL of the deployed server. Public and baked in at build time. |

Only `NEXT_PUBLIC_*` values reach the browser. Do not put secrets here. AI keys live on the server.

## Layout (`src/`)

| Path | Responsibility |
|---|---|
| `app/` | Routes and layouts only. |
| `components/ui/` | Generic, reusable UI with no business logic. |
| `components/{chat,restaurants,dishes,cart,checkout,tracking,voice}/` | Feature components. |
| `hooks/` | React hooks. |
| `lib/api/` | The single API client (`apiFetch`) and typed endpoint functions. |
| `lib/{auth,ai,streaming,utils}/` | Auth helpers, chat/voice helpers, stream parsing, small utilities. |
| `services/` | Calls that combine API functions into use cases. |
| `stores/` | Client state (cart, chat, session). |
| `types/` | Request/response types matching `docs/API.md`. |
| `styles/` | Global CSS. |

Empty folders hold a `.gitkeep` so the layout exists in git. Delete it when you add a real file.

## Deploy

**Vercel:** import the repo, set **Root Directory** to `client`, add `NEXT_PUBLIC_API_URL` (the deployed server URL), deploy. Add the Vercel domain to the server's `CORS_ORIGINS`.

**Docker:**

```bash
docker build --build-arg NEXT_PUBLIC_API_URL=https://your-server.example.com -t twiggy-client .
docker run -p 3000:3000 twiggy-client
```
