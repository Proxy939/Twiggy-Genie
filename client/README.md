# Twiggy Genie client

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4. Requires Node 20+. See the [root README](../README.md) for the full setup and screenshots, and [ARCHITECTURE.md](../ARCHITECTURE.md) for how the parts fit together.

## Run

```bash
npm install
cp .env.example .env.local     # set NEXT_PUBLIC_API_URL
npm run dev                    # http://localhost:3000
npm run typecheck
npm run build && npm start     # production mode
npm run gen:api                # regenerate src/types/api.gen.ts from the server's OpenAPI snapshot
```

## Screens

| Route | Content |
|---|---|
| `/` | Landing page for signed-out visitors, with the backend status while the server wakes up. |
| `/login`, `/signup` | Email and password, plus the profile on signup. |
| `/home` | Cuisine tiles, quick filters and restaurant rails for your city. |
| `/genie` | Chat with Genie: recommendation cards, tool steps, live cart, in-chat checkout dialog, tracking card, past chats, voice input, the voice selector (Off, Browser, Genie) and the reasoning switch. |
| `/restaurants`, `/restaurants/[id]` | Search with filters, menus and the dish dialog. |
| `/checkout` | Order summary, delivery details, Share cart and Place order. |
| `/orders`, `/orders/[id]` | Order list, live tracking on a map over SSE, and the receipt. |
| `/join/[token]`, `/group/[id]` | Join a shared cart, the group order page and the group chat with `@genie`. |
| `/profile` | Profile editing, MCP token create and revoke, and setup snippets for MCP clients. |

## Tests

```bash
npm run build
npx playwright test                # uses installed Edge; PW_CHANNEL=chrome for Chrome
SMOKE_LIVE=1 npx playwright test   # real Genie, needs AI keys in server/.env
```

Playwright starts the API (`../server/.venv`) and the client unless they already run, and needs PostgreSQL up. `PW_API_PORT` and `PW_WEB_PORT` change the ports. Without `SMOKE_LIVE`, `/api/chat` is stubbed, while the cart, order and tracking data are real.

## Environment

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | Base URL of the server. Public and baked in at build time. |

Only `NEXT_PUBLIC_*` values reach the browser. Do not put secrets here. AI keys live on the server.

## Layout (`src/`)

| Path | Responsibility |
|---|---|
| `app/` | Routes and layouts only. |
| `components/ui/` | Generic, reusable UI with no business logic. |
| `components/{landing,home,chat,restaurants,dishes,cart,checkout,tracking,voice,layout}/` | Feature components. |
| `hooks/` | React hooks (add to cart, live order, group sync, current user). |
| `lib/api/client.ts` | The single API client and typed endpoint functions. |
| `lib/ai/` | Voice and reasoning-switch helpers. |
| `lib/utils/` | Formatting, menu and tracking helpers. |
| `stores/` | Client state (cart, Genie, group, toasts). |
| `types/` | Types generated from the server's OpenAPI snapshot (`api.gen.ts`) and their aliases (`api.ts`). |
| `styles/` | Global CSS and fonts. |
| `public/routes/` | Demo road routes per city for the tracking map. |

## Deploy

**Vercel:** import the repo, set **Root Directory** to `client`, add `NEXT_PUBLIC_API_URL` (the deployed server URL) and deploy. Add the Vercel domain to the server's `CORS_ORIGINS`.

**Docker:**

```bash
docker build --build-arg NEXT_PUBLIC_API_URL=https://your-server.example.com -t twiggy-client .
docker run -p 3000:3000 twiggy-client
```
