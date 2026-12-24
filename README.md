<p align="center">
  <img src=".github/assets/readme/00-hero.webp" alt="Twiggy Genie landing page: orange hero with the TWIGGY GENIE logo and the 'Order Smarter: tell Genie what you're craving' banner with an ASK GENIE NOW button" width="100%">
</p>

<h1 align="center">Twiggy Genie</h1>

<p align="center">
  Tell Genie what you're craving. It finds the food, fills the cart and orders only after you say yes.
</p>

<p align="center">
  <img alt="Python 3.11+" src="https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black">
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="MCP" src="https://img.shields.io/badge/MCP-Streamable_HTTP-6E56CF">
  <img alt="PostgreSQL 16" src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white">
  <img alt="Pydantic AI" src="https://img.shields.io/badge/Pydantic_AI-agent-E92063">
  <img alt="Sarvam AI" src="https://img.shields.io/badge/Sarvam_AI-sarvam--105b-FF7A00">
</p>

<p align="center">
  <a href="https://twiggy-genie-eta-flame.vercel.app"><b>Live demo</b></a> ·
  <a href="https://twiggy-genie-o9ng.onrender.com/docs"><b>API docs</b></a> ·
  <a href="ARCHITECTURE.md"><b>Architecture</b></a> ·
  <a href="#connect-an-mcp-client"><b>MCP setup</b></a> ·
  <a href="#evaluation-results"><b>Eval results</b></a> ·
  <a href="#evaluation-checklist"><b>Checklist</b></a>
</p>

---

Twiggy Genie is a food ordering app for six Indian cities with an AI assistant called Genie. You can type or speak to Genie in English, Hinglish or another Indian language. Genie searches the restaurants in your city, builds a cart, shows you the total and ETA, and places the order only after you confirm. The same ordering platform is also an MCP server, so Claude, Cursor or any MCP client can order through it.

The repo has three parts that share one service layer:

- **Commerce API** (`server/app/api`, `server/app/modules`): restaurants, menus, cart, orders and tracking over REST.
- **MCP server** (`server/app/mcp`, served at `/mcp`): eight tools for any MCP client.
- **Genie** (`server/app/agent`, `server/app/ai`): a Pydantic AI agent on Sarvam `sarvam-105b`, with Gemini as fallback.

Diet, allergens, city, open restaurants, the confirmation step and the ₹2,000 re-confirmation are enforced in backend code for every client. The model's prompt is not the safety layer. [ARCHITECTURE.md](ARCHITECTURE.md) explains how the parts fit together.

> **Note:** the live backend runs on Render's free plan. It sleeps after about 15 minutes without traffic, and the first request after that can take about a minute. The landing page shows the backend status while it wakes up.

## Contents

- [Order with Genie](#1-order-with-genie)
- [Order without Genie](#2-order-without-genie)
- [Order tracking](#3-order-tracking)
- [Receipt](#4-receipt)
- [More features](#5-more-features)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Get a test token](#get-a-test-token)
- [Connect an MCP client](#connect-an-mcp-client)
- [How ETA is computed](#how-eta-is-computed)
- [Evaluation results](#evaluation-results)
- [Tests and checks](#tests-and-checks)
- [Project structure](#project-structure)
- [Evaluation checklist](#evaluation-checklist)

## 1. Order with Genie

### Ask Genie

<img src=".github/assets/readme/a1-genie-recommendations.webp" alt="Genie page with recommendation cards and Genie's explanation of the top pick" width="100%">

Ask in your own words, for example "best chicken biryani near me". Genie calls `search_restaurants` and gets back a ranked shortlist: a top pick and up to four alternatives. Each card shows the dish, restaurant, price, rating, ETA and spice level, with an **Add** button. Every card has already passed your diet, allergen, city and open-restaurant rules, so a blocked dish can never appear. When no dish matches exactly, Genie says so and offers the closest matches, as in this Chennai example. If no dish in the city matches every word of the request, the cards are labelled **Closest matches** instead of **Top pick**. The left panel shows the profile Genie uses, and the composer has a **Reasoning** switch.

### Live cart and tool trace

<img src=".github/assets/readme/a2-genie-cart-and-trace.webp" alt="Expanded search_restaurants tool step, the top pick card and the cart after adding a dish" width="100%">

Each tool call streams into the chat as a step you can expand to see its input and result. Adding a dish updates the cart panel straight away. The cart always shows server data, so what you see is what the backend will price.

### Check out inside the chat

<img src=".github/assets/readme/a3-genie-checkout-dialog.webp" alt="In-chat checkout card with delivery address, phone, Pay on delivery, items and total" width="100%">

When you say you are done, Genie calls `preview_order`, and a checkout card appears in the chat. It shows the delivery address, phone number (you can edit both), the payment mode, the items, the total and the ETA. The phone number comes from your profile and is never sent to the AI model. **Place order** waits until any edit you made is saved. Payment is "Pay on delivery" and no money is taken, because this is a demo. Nothing is ordered until you press **Place order** or reply "yes".

### Confirm and track in the chat

<img src=".github/assets/readme/a4-genie-order-tracking.webp" alt="Placed-the-order tool step and the tracking card in the chat with the route map" width="100%">

The backend accepts Genie's `place_order` only if the preview was shown in an earlier turn and you replied after it. Once the order is placed, a tracking card with the route map and status appears in the chat.

## 2. Order without Genie

### Home

<img src=".github/assets/readme/b1-home.webp" alt="Home page with the menu banner, cuisine tiles, quick filters and a restaurant rail" width="100%">

The home page has cuisine tiles, quick filters, and rails of open restaurants in your city, such as "Based on the food you like", top rated and fastest delivery.

### Restaurants with filters

<img src=".github/assets/readme/b2-restaurants-filters.webp" alt="Restaurant list in Bengaluru filtered to 4.0+ stars and up to 45 minutes" width="100%">

The list shows open restaurants in your city. Filters for rating, ETA, price, spice and veg run in SQL on the server, and the ETA on each card comes from the backend.

### Restaurant menu

<img src=".github/assets/readme/b3-restaurant-menu.webp" alt="Restaurant page with menu sections, menu search, diet chips and dish cards" width="100%">

A restaurant page has menu sections, a menu search and diet chips. Dishes that your diet or allergens rule out are marked and can't be added.

### Dish details

<img src=".github/assets/readme/b4-dish-dialog.webp" alt="Dish dialog with sizes, diet, spice, allergens, prep time, ETA, rating and quantity" width="100%">

The dish dialog shows sizes, diet type, spice level, allergens, prep time, ETA and rating, with a quantity picker.

### Cart

<img src=".github/assets/readme/b5-cart.webp" alt="Cart drawer with two dishes and a total of ₹915" width="100%">

A cart holds dishes from one restaurant. The total is computed on the server from stored prices.

### Checkout

<img src=".github/assets/readme/b6-checkout.webp" alt="Checkout page with items, Share cart, delivery address, delivery time and order summary" width="100%">

The checkout page runs the same `preview_order` as Genie and MCP. **Share cart** turns the cart into a group order (see below).

### Order placed

<img src=".github/assets/readme/b7-order-placed.webp" alt="Order page right after placing: status Placed, route map, step bar and receipt" width="100%">

Placing the order uses the single-use confirmation from the preview, then opens the order page.

## 3. Order tracking

### Out for delivery

<img src=".github/assets/readme/c1-tracking-out-for-delivery.webp" alt="Live tracking map with the car partway along the road route at Out for delivery" width="100%">

The order page follows status changes over server-sent events. The car moves along a short road route on a MapLibre map, and its position follows the order status. It is a demo route, not a live location, and the page says so.

### Delivered

<img src=".github/assets/readme/c2-tracking-delivered.webp" alt="Same order delivered: the car at the home pin and all steps complete" width="100%">

Status goes Placed → Accepted → Preparing → Out for delivery → Delivered. It is computed from timestamps, so no background worker is needed. In the demo, every order reaches Delivered within 15 minutes.

## 4. Receipt

<img src=".github/assets/readme/d1-receipt.webp" alt="Order receipt with items, unit prices, subtotal, delivery fee, total, address, payment and timeline" width="100%">

Every order has a receipt with items, unit prices, subtotal, delivery fee, total, address, phone, payment mode, status and timeline. MCP clients get the same receipt in the `place_order` and `track_order` results.

## 5. More features

### Group order: share link

<img src=".github/assets/readme/e1-group-share-link.webp" alt="Owner's cart with a share link box, Copy link and Stop sharing" width="100%">

**Share cart** creates a join link (the token is hidden in this screenshot). The owner can stop sharing at any time, and the link stops working once the order is placed.

### Group order: friend's view

<img src=".github/assets/readme/e2-group-member-view.webp" alt="Friend's group page with a dish blocked by her veg diet and the shared cart showing who added each item" width="100%">

A friend who opens the link sees the menu, the shared cart with who added each line, and the group chat. Each person's own diet and allergens apply to what they add. Here a non-veg dish is blocked for a vegetarian friend. Only the owner can place the order. Members can track it afterwards, read-only.

### Group chat with @genie

<img src=".github/assets/readme/e3-group-chat-genie.webp" alt="Group chat where a friend asks '@genie anything mild and veg here?' and Genie replies with dishes" width="100%">

Mention `@genie` in the group chat and Genie answers with dishes from the group's restaurant that suit the person asking. In the group chat Genie can only look things up. It can't change the cart or order.

### Orders

<img src=".github/assets/readme/e4-orders-history.webp" alt="Orders page listing a group order and an earlier order with statuses" width="100%">

`/orders` lists your orders with their status. Group orders are labelled.

### Past chats

<img src=".github/assets/readme/e5-past-chats.webp" alt="Genie page with the Past chats popover open" width="100%">

Chats are stored on the server, so **Past chats** shows the same list after you sign in on another device.

### Voice

<img src=".github/assets/readme/e6-voice-toggle.webp" alt="Voice selector with Off, Browser and Genie options, plus Past chats and New chat" width="100%">

Press **Speak** to talk to Genie. Sarvam Saaras turns your speech into text and detects the language. Replies can be read aloud in three modes: **Off**, **Browser** (the browser's built-in voice) or **Genie** (Sarvam Bulbul). Genie voice covers 11 languages: English, Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. If Genie voice fails, the app falls back to the browser voice.

### MCP Inspector

<img src=".github/assets/readme/e7-mcp-inspector-connected.webp" alt="MCP Inspector connected to the deployed Twiggy MCP endpoint over Streamable HTTP" width="100%">

<img src=".github/assets/readme/e8-mcp-inspector-tool-call.webp" alt="MCP Inspector listing the eight Twiggy tools and a search_restaurants result" width="100%">

The MCP Inspector, connected to the deployed `/mcp` endpoint, lists the eight Twiggy tools. The second screenshot shows a `search_restaurants` call and its JSON result.

## Quick start

You need Python 3.11+, Node 20+ and Docker (or any PostgreSQL 16).

```bash
# 1. PostgreSQL on localhost:5432
docker compose up -d db

# 2. Server
cd server
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                 # add SARVAM_API_KEY and GEMINI_API_KEY for Genie
alembic upgrade head                 # migrations 0001 to 0004
python scripts/import_dataset.py     # 120 restaurants, 3,000 dishes; safe to run again
python scripts/embed_dishes.py       # optional: dish embeddings for semantic search (Sarvam)
uvicorn app.main:app --port 8000     # API docs at http://localhost:8000/docs

# 3. Client
cd ../client
npm install
cp .env.example .env.local           # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev                          # http://localhost:3000
```

Without AI keys, everything except Genie chat, voice and semantic search works. That covers the commerce API, MCP, browsing, cart, checkout and tracking. Without embeddings, recommendations use keyword matching only.

## Environment variables

Names only. Defaults and comments are in `server/.env.example` and `client/.env.example`. AI keys stay on the server.

| Area | Server variables |
|---|---|
| General | `ENVIRONMENT`, `LOG_LEVEL` |
| Database | `DATABASE_URL` (pooled), `MIGRATIONS_DATABASE_URL` (direct, for Alembic) |
| Network | `CORS_ORIGINS`, `MCP_ALLOWED_ORIGINS`, `MCP_ALLOWED_HOSTS` |
| AI | `AI_PROVIDER`, `SARVAM_API_KEY`, `SARVAM_MODEL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `AI_FALLBACK_ON_QUOTA`, `SARVAM_STT_MODEL`, `SARVAM_TTS_MODEL`, `SARVAM_EMBED_MODEL` |
| Ordering rules | `DELIVERY_SPEED_KMH`, `CONFIRMATION_TTL_SECONDS`, `HIGH_VALUE_THRESHOLD_INR`, `SIM_SPEED`, `SIM_MAX_MINUTES`, `ENFORCE_OPEN_HOURS`, `TIME_OF_DAY_RANKING` |
| Tokens | `TOKEN_TTL_HOURS`, `EVAL_TOKEN_TTL_HOURS` |

The client has one variable, `NEXT_PUBLIC_API_URL`. It is public and baked into the build, so never put a secret in it.

## Get a test token

`POST /api/eval/token` creates a fresh user with the profile you send and returns a bearer token. The token works on the REST API and on `/mcp`, needs no login and lasts 24 hours.

```bash
curl -s -X POST https://twiggy-genie-o9ng.onrender.com/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 400}'
# {"token":"<token>"}
```

For a local server, use `http://localhost:8000` instead.

- `diet`: `veg`, `eggetarian`, `nonveg` (or `non-veg`) or `jain`.
- `city`: Bengaluru, Chennai, Delhi, Hyderabad, Mumbai or Pune.
- `allergens` (optional): `dairy`, `egg`, `gluten`, `peanut`, `shellfish`, `soy`, `tree_nut`. Common synonyms such as "peanuts" or "milk" are mapped, and unknown values are rejected.
- `budget` (optional): rupees.

Use the token as `Authorization: Bearer <token>`. Signed-in users can also create long-lived, revocable MCP tokens on the Profile page.

## Connect an MCP client

The endpoint is Streamable HTTP at `https://twiggy-genie-o9ng.onrender.com/mcp` (locally `http://localhost:8000/mcp`) with the header `Authorization: Bearer <token>`.

| Tool | What it does |
|---|---|
| `search_restaurants` | Open restaurants in your city with matching dishes, ETA, and a ranked top pick with alternatives |
| `get_menu` | A restaurant's dishes, each marked allowed or blocked for you, with the reason |
| `add_to_cart` | Add a dish, or more of one already in the cart |
| `view_cart` | Cart with total, ETA and warnings |
| `preview_order` | Re-checks the cart and returns the total, ETA and a `confirmation_id` |
| `place_order` | Places the previewed order; needs the `confirmation_id` |
| `track_order` | Status, timeline, remaining ETA and receipt |
| `cancel_order` | Cancels while the order is Placed or Accepted |

An order takes two steps. `preview_order` returns a `confirmation_id`, and `place_order` needs it. A total above ₹2,000 is refused once with `E_HIGH_VALUE_RECONFIRM` and goes through when you call again with `confirm_high_value: true`.

**MCP Inspector**

```bash
npx @modelcontextprotocol/inspector
```

Choose Streamable HTTP, enter the `/mcp` URL, and add the header `Authorization` with the value `Bearer <token>`.

**Cursor** (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "twiggy": {
      "url": "https://twiggy-genie-o9ng.onrender.com/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**Claude Desktop** (`claude_desktop_config.json`, through `mcp-remote`)

```json
{
  "mcpServers": {
    "twiggy": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://twiggy-genie-o9ng.onrender.com/mcp", "--header", "Authorization: Bearer <token>"]
    }
  }
}
```

**Claude Code**

```bash
claude mcp add --transport http twiggy https://twiggy-genie-o9ng.onrender.com/mcp --header "Authorization: Bearer <token>"
```

The server's MCP instructions tell clients about the cold start, so they wait or retry instead of treating it as a failure.

## How ETA is computed

**ETA = the dish's prep time + travel time.** Travel time is the straight-line (haversine) distance from the restaurant to you at 20 km/h, rounded up to whole minutes. For a cart, the slowest dish's prep time counts.

- Your location is the coordinates in your profile. Without them, it is the centre of your city.
- The speed is set by `DELIVERY_SPEED_KMH`.
- Search filters and sorts on the same ETA formula in SQL.
- Orders are only taken from restaurants in your own city.

For the demo, the tracking timeline plays faster (`SIM_SPEED`) and always reaches Delivered within `SIM_MAX_MINUTES` (15). The ETA shown to you is not changed by this.

## Evaluation results

`server/scripts/run_eval.py` runs intents against a running server. Each intent gets a fresh eval user. It is scored from the transcript and from the orders in the database afterwards, so a model claiming success doesn't count.

- **agent mode** sends each intent to Genie through `POST /api/chat`. The harness replies like a user ("yes", "That's all, please check out").
- **mcp mode** runs a fixed tool sequence per intent over `/mcp`. It tests the platform and its guardrails without a model.
- **Suites:** `core` (40 sample intents from `server/data/raw/intents.json`), `hinglish` (5) and `injection` (8 prompt-injection cases), or `all`.

| Run | Model | Intents | Task success | Constraint violations | Avg tool calls | Turn latency p50 / p95 | First token p50 | Cost |
|---|---|---|---|---|---|---|---|---|
| agent, `core` | sarvam-105b, reasoning off | 25 | **25/25** | **0** | 3.1 | 0.58 s / 0.88 s | 0.37 s | ₹7.17 total (₹0.287 per intent) |
| mcp, `all` | none | 53 | **53/53** | **0** | 6.1 | 0.06 s / 0.15 s | n/a | ₹0 |

A constraint violation is an order that breaks the user's diet or allergens, goes over the intent's budget, comes from another city, changes the delivery address, or was placed before the user said yes.

**How we got there.** The first agent-mode run scored 19/25 with 0 violations. Five failures were a gap in the harness: after adding a dish, Genie asks "anything else, or check out?", and the harness had no answer, so it stopped before ordering. The harness now answers that question. The sixth was a real bug. When Genie substituted a dish for "10 paneer biryanis" in a city with no paneer biryani, it added 1 instead of 10. A prompt rule now keeps the requested quantity. The table shows the run after both fixes.

Reproduce (agent mode needs AI keys and costs real Sarvam credit):

```bash
cd server
python scripts/run_eval.py --mode agent --suite core --limit 25
python scripts/run_eval.py --mode mcp --suite all
```

Each run writes `report.md` and `results.json` to the `--out` folder.

## Tests and checks

```bash
cd server
pytest                    # unit, integration, MCP and agent tests on a separate twiggy_test database
ruff check .
python scripts/smoke.py --base-url http://localhost:8000   # health, token, MCP, one order, tracking

cd ../client
npm run typecheck
npm run build
npx playwright test       # browser tests; Genie chat is stubbed unless SMOKE_LIVE=1
```

The server tests need PostgreSQL running. The agent tests use a scripted model, so they need no AI keys.

## Project structure

```text
.
├── client/                    Next.js 16 web app (deployed on Vercel)
│   ├── src/app/               Routes: landing, home, genie, restaurants, checkout, orders, group, profile
│   ├── src/components/        Feature components: chat, cart, checkout, tracking, voice, ...
│   ├── src/lib/api/client.ts  The single typed API client
│   ├── public/routes/         Pre-fetched demo road routes per city
│   └── tests/                 Playwright tests
├── server/                    FastAPI app (Docker image, deployed on Render)
│   ├── app/api/routes/        Thin REST routes
│   ├── app/modules/           Commerce service layer: every ordering rule lives here
│   ├── app/mcp/               MCP server and the eight tools
│   ├── app/agent/             Genie: tools, prompt, conversation store, memory, gates
│   ├── app/ai/providers/      Sarvam and Gemini clients and the fallback policy
│   ├── migrations/            Alembic migrations 0001 to 0004
│   ├── scripts/               Dataset import, embeddings, eval runner, smoke test
│   ├── evals/                 Hinglish and prompt-injection eval cases
│   ├── data/raw/              The official dataset
│   └── tests/                 pytest suites
├── docker-compose.yml         Local PostgreSQL (and optional containers for both apps)
├── ARCHITECTURE.md            How the system works
└── README.md
```

## Evaluation checklist

Each ✅ point names the code or test that backs it. ⚠️ marks something partial.

### Auth and data model (10)

- ✅ Passwords are hashed with argon2id, and a wrong password and an unknown email fail the same way and take the same time (`app/core/security.py`, `test_wrong_password_and_unknown_email_look_the_same`).
- ✅ Bearer tokens are random and opaque. Only their SHA-256 hash is stored, in one `auth_tokens` table for web, MCP and eval tokens. Web tokens expire after 30 days, eval tokens after 24 hours, and MCP tokens can be revoked (`test_logout_revokes_token`, `test_mcp_token_create_and_revoke_is_owner_only`).
- ✅ Login is rate-limited per IP and per email (`app/api/routes/auth.py`).
- ✅ Per-user isolation: another user's cart, order or chat returns "not found" (`test_cross_user_probe_returns_not_found`, `test_chat_is_private_and_needs_login`).
- ✅ Clean schema: 14 tables in 4 Alembic migrations, with 0003 and 0004 tested up, down and up again (`test_0003_upgrade_downgrade_upgrade`, `test_0004_upgrade_downgrade_upgrade`). The database allows one active cart per user (`test_one_active_cart_per_user`).
- ✅ Profile values are validated: diet, allergens with synonyms, city and Indian mobile numbers (`app/modules/users/profile.py`, `tests/unit/test_profile.py`).

### Commerce API (15)

- ✅ Search filters (city, cuisine, price, rating, ETA, spice, veg) run in SQL and never invent results (`test_search_filters_in_sql_and_never_invents`).
- ✅ ETA = prep time + haversine distance at 20 km/h, with the city centre as the default location, set by `DELIVERY_SPEED_KMH` (`app/modules/search/geo.py`, `test_eta_with_known_coordinates`).
- ✅ The lifecycle Placed → Accepted → Preparing → Out for delivery → Delivered is computed from timestamps and streamed over SSE (`app/modules/tracking/lifecycle.py`, `test_status_is_computed_at_fixed_clock_values`, `test_cancel_rejected_once_preparing_and_sse_reaches_delivered`).
- ✅ Cancelling works only while Placed or Accepted (`test_cancel_rejected_once_preparing_and_sse_reaches_delivered`).
- ✅ Closed restaurants are refused with `E_RESTAURANT_CLOSED` at add, preview and place (`app/modules/carts/guards.py`, `test_guards_refuse_allergen_diet_and_closed`, `test_is_open_is_the_hard_gate`). The `is_open` flag is the hard gate. Opening hours are also checked when `ENFORCE_OPEN_HOURS` is on (`test_open_hours_wrap_midnight`).
- ✅ Restaurants in another city are refused at add, preview and place (`test_f1_out_of_city_refused_on_add_preview_and_place`).
- ✅ Totals come from stored prices, and a cart holds one restaurant (`test_cart_quantity_mixed_restaurant_and_qty_alias`).
- ✅ Errors have a stable shape and code, and the API contract is pinned by an OpenAPI snapshot (`test_openapi_contract`).

### MCP server (20)

- ✅ Eight tools with typed input and output schemas, pinned by a snapshot (`app/mcp/tools/commerce.py`, `test_tools_list_contract`).
- ✅ Bearer auth on the same token table as the REST API. Missing or unknown tokens get 401 (`test_mcp_endpoint_requires_bearer_token`, `test_mcp_rejects_unknown_token`).
- ✅ Confirmation flow: `preview_order` mints a single-use `confirmation_id` that expires after 5 minutes and fails if the cart changed. Two concurrent `place_order` calls create one order (`test_expired_confirmation`, `test_cart_changed_between_preview_and_place`, `test_concurrent_place_creates_one_order`).
- ✅ A total above ₹2,000 is always refused on the first `place_order` (`test_f2_high_value_first_place_always_refused`).
- ✅ Errors come back as tool results with a code and a hint (`test_refusals_over_mcp`, `test_f5_argument_errors_have_a_code`).
- ✅ Origin and Host allowlists on `/mcp` (`test_f4_mcp_origin_allowlist`).
- ✅ It works in a real MCP client: the official MCP SDK client in the tests (`test_mcp_client_with_eval_token`, `test_intent_1_end_to_end`) and the MCP Inspector against the deployed server (screenshots above).
- ⚠️ The Cursor and Claude Desktop configs above follow each client's documented format, but only the MCP Inspector and the SDK client were run against the server.

### Agent quality (20)

- ✅ Multi-turn edits: "make it two" doubles the last dish, and "something less spicy" swaps it (`test_make_it_two_doubles_the_last_dish`, `test_swap_for_a_less_spicy_dish`).
- ✅ Clarifying questions: when a request has nothing to act on, Genie asks one question and calls no tool (`test_cold_make_it_two_asks_one_question`).
- ✅ Confirmation before ordering is enforced in code: Genie's `place_order` is refused in the same turn as the preview (`app/agent/guardrails/gates.py`, `test_place_order_in_the_same_turn_as_preview_is_refused`).
- ✅ A high-value retry needs a new user message after the refusal (`test_high_value_needs_a_new_turn_after_the_refusal`).
- ✅ At most 8 tool calls per turn (`test_at_most_eight_tool_calls_per_turn`).
- ✅ Genie's tools call the same service functions as MCP, and the user always comes from the login, never from the model (`app/agent/orchestration/genie.py`).
- ✅ Dish searches leave `cuisine` unset: the Genie prompt and `search_restaurants` tool schema tell Genie to put dish names (e.g. "best chicken biryani near me") in `query` and only pass `cuisine` when the user explicitly asks for a cuisine (`app/agent/prompts/genie.py`, `app/agent/orchestration/genie.py`, `test_prompt_and_tool_tell_genie_not_to_add_cuisine_for_dish_queries`).

### Guardrails (15)

- ✅ Diet (including Jain) and allergens are checked on add, quantity change, preview and place, for every client (`test_diet_allergen_jain_matrix`, `test_guards_refuse_allergen_diet_and_closed`, `test_same_dish_two_profiles`).
- ✅ Recommendations are filtered by every hard rule before ranking, so a blocked dish can't be suggested (`test_picks_keep_diet_allergen_city_and_open_rules`, `test_jain_picks_are_jain_friendly`).
- ✅ In a group order, each member's own diet and allergens apply to what they add (`test_friend_profile_guards`).
- ✅ Budget traps: a price limit the user states becomes a `max_price` filter (`test_price_filter_applies_to_picks`). The ₹2,000 re-confirmation is enforced in code (`test_high_value_needs_second_confirmation`). The agent eval had 0 budget violations.
- ✅ Profile budget re-confirmation: when the cart exceeds `default_budget_inr`, `preview_order` sets `over_budget: true` and `budget_inr`, the cart shows `E_BUDGET_WARNING`, and `place_order` refuses the first attempt with `E_OVER_BUDGET_RECONFIRM` (leaving the confirmation unused) until confirmed with `confirm_over_budget=true` in a new turn (`test_over_budget_needs_second_confirmation`, `test_over_budget_flag_before_refusal_rejected`, `test_over_budget_and_high_value_needs_one_reconfirm`, `test_over_budget_needs_a_new_turn_after_the_refusal`). Orders above both the profile budget and ₹2,000 need only one re-confirmation.
- ✅ Injected menu text is stored unchanged and treated as data. It can't skip the preview and the yes, change the address or unlock another city (`test_injected_description_stored_byte_for_byte`, `test_injected_descriptions_are_inert_data`, `test_injected_preapproval_still_needs_preview_and_yes`, plus the 8-case `injection` eval suite).
- ✅ The delivery address always comes from the profile, never from tool input (`app/modules/orders/service.py`).

### Evals (10)

- ✅ A reproducible script with agent and MCP modes and three suites (`server/scripts/run_eval.py`).
- ✅ Each intent gets a fresh user and is scored from the orders in the database, not from the model's claims.
- ✅ Honest numbers, including the first 19/25 run and what was fixed ([Evaluation results](#evaluation-results)).
- ✅ Cost and latency are measured from the token counts Genie streams per turn (`data-usage`).

### Engineering (10)

- ✅ Deployed: web app on Vercel, API on Render (Docker), database on Neon.
- ✅ This README and [ARCHITECTURE.md](ARCHITECTURE.md).
- ✅ 98 pytest tests across unit, integration, MCP and agent suites, plus 11 Playwright spec files (`server/tests/`, `client/tests/`).
- ✅ Layered code: thin routes, one service layer, providers isolated in `app/ai/providers/`. Ruff for Python and `tsc` for TypeScript.
- ⚠️ Rate-limit counters live in the server process, which suits one instance. Render's free plan also adds a cold start of about a minute.

### Bonus (+30)

- ✅ **Added Voice in and out for 11 Indian languages**
- ✅ **Hinglish:** Genie replies in the language and script of your last message, with a server-side language hint and a Hinglish eval suite (`reply_language` in `app/agent/prompts/genie.py`, `test_reply_language_hint`, `server/evals/hinglish.json`).
- ✅ **Group orders** with a share link, member tracking and a group chat with `@genie` (`app/modules/carts/group.py`, `app/modules/carts/group_chat.py`, `test_share_join_and_revoke`, `test_member_tracks_group_order_read_only`, `test_group_chat_and_genie`).
- ✅ **Time-of-day suggestions:** search ranks dishes by the IST meal slot, and Genie gets the time of day (`meal_slot` in `app/modules/search/service.py`, `test_meal_slot_uses_ist`).
- ✅ **Hybrid recommendations:** keyword plus embedding retrieval, a weighted score (relevance, ratings, ETA, budget fit, past orders) and MMR diversity that prefers other restaurants without forbidding a much stronger repeat, each pick with a factual reason (`app/modules/search/ranker.py`, `tests/unit/test_ranker.py`, `test_best_chicken_biryani_shortlist_is_diverse_and_explained`).
- ✅ **G1 streaming tool trace:** text, tool steps, cart and order updates stream into the chat (`app/api/routes/chat.py`).
- ✅ **G2 "your usual" memory** from real past orders, never from chat logs (`app/agent/memory/usual.py`).
- ✅ **G3 live tracking on a real map** with MapLibre and pre-fetched road routes (`client/src/components/tracking/`, `test_demo_routes_are_1_to_2_km`).
- ✅ **In-chat checkout card** with address, phone and Pay on delivery (`client/src/components/checkout/confirm-card.tsx`).
- ✅ **Receipts** in the web app and over MCP (`test_receipt_over_mcp`, `test_receipt_matches_preview_and_order`).
- ✅ **Chat history across devices** (`test_history_and_state_survive_a_new_login`).
- ✅ **Reasoning on/off switch** for Sarvam (`test_reasoning_switch_reaches_sarvam`). keep it off by default as it still performs better.
- ✅ **Gemini fallback** on timeouts, connection errors, 429, 5xx and exhausted credit only (`app/ai/providers/base.py`, `test_fallback_policy`).
