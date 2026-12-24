# Twiggy Genie architecture

This guide explains how Twiggy Genie is built: the parts, the data, the main request flows and the design choices behind them. For setup and screenshots, see the [README](README.md).

## Contents

- [System overview](#system-overview)
- [The three parts and the shared service layer](#the-three-parts-and-the-shared-service-layer)
- [Data model](#data-model)
- [Request flows](#request-flows)
- [Confirmation and high-value orders](#confirmation-and-high-value-orders)
- [Guardrails and prompt-injection defence](#guardrails-and-prompt-injection-defence)
- [Recommendation ranker](#recommendation-ranker)
- [ETA, order lifecycle and the demo simulation](#eta-order-lifecycle-and-the-demo-simulation)
- [Group orders](#group-orders)
- [Voice and language](#voice-and-language)
- [Model fallback policy](#model-fallback-policy)
- [Auth and tokens](#auth-and-tokens)
- [Deployment and its limits](#deployment-and-its-limits)
- [Testing and evals](#testing-and-evals)
- [Design decisions and trade-offs](#design-decisions-and-trade-offs)
- [Evaluation checklist](#evaluation-checklist)

## System overview

Twiggy Genie is two deployable apps over one PostgreSQL database. The browser talks to the FastAPI server directly. MCP clients use the same server.

```mermaid
flowchart LR
  browser["Web app<br/>Next.js on Vercel"] -->|REST, SSE, chat stream| api
  mcpc["MCP clients<br/>Inspector, Cursor, Claude"] -->|Streamable HTTP /mcp| mcp
  subgraph server["server/ (FastAPI, one process, Docker on Render)"]
    api["Commerce API<br/>/api/*"] --> modules
    mcp["MCP server<br/>/mcp, 8 tools"] --> modules
    genie["Genie agent<br/>/api/chat"] -->|same functions, in process| modules
    voice["Voice<br/>/api/voice/transcribe, /api/tts"] --> ai
    genie --> ai["app/ai/providers<br/>Sarvam, Gemini"]
    modules["Commerce service layer<br/>app/modules (every ordering rule)"]
  end
  modules --> db[("PostgreSQL on Neon")]
  genie --> db
  ai --> sarvam["Sarvam API<br/>sarvam-105b, Saaras, Bulbul, embeddings"]
  ai --> gemini["Gemini API<br/>fallback"]
```

## The three parts and the shared service layer

| Part | Path | Role |
|---|---|---|
| Commerce API | `server/app/api/routes/` | Thin REST routes: parse, authenticate, call a module, return. |
| MCP server | `server/app/mcp/` | Eight tools at `/mcp` over stateless Streamable HTTP, with bearer auth. Each tool calls the same module function as its REST route. |
| Genie | `server/app/agent/`, `server/app/ai/` | A Pydantic AI agent whose tools are thin wrappers over the same module functions, plus a few gates of its own. |
| Service layer | `server/app/modules/` | Search with ETA, cart and guards, preview and confirmation, orders, tracking, group carts, auth and profiles. |

The rule that holds the design together: **every ordering rule lives in `app/modules/`, once.** REST, MCP and Genie can't disagree about whether a dish is allowed, because they all call the same function. The user is always taken from the bearer token. No tool accepts a user id from the caller or the model.

Other server folders:

- `app/core/`: settings, the error type, rate limits, password and token hashing.
- `app/db/`: the async engine and the SQLAlchemy models.
- `app/schemas/`: Pydantic request and response models, kept apart from the database models.

The web app (`client/`) is Next.js 16 with React 19 and Tailwind CSS 4. Every REST call goes through `src/lib/api/client.ts`, typed from the server's OpenAPI snapshot. The chat uses the AI SDK's `useChat` against `POST /api/chat`.

## Data model

Fourteen tables, created by four Alembic migrations in `server/migrations/versions/`.

| Table | Holds |
|---|---|
| `restaurants`, `dishes` | The official dataset, loaded by `scripts/import_dataset.py` (an idempotent upsert). Text is stored byte for byte, including descriptions that contain injection attempts. `dishes.embedding` holds an optional vector for semantic search. |
| `users`, `user_profiles` | Accounts and profiles: city, optional coordinates and address, phone, diet, allergens and default budget. Eval users have no email or password. |
| `auth_tokens` | Web, MCP and eval tokens in one table. Only a SHA-256 hash of each token is stored, and each can be revoked. |
| `carts`, `cart_items`, `cart_members` | One active cart per user, from one restaurant. Each item records who added it. `cart_members` and a hashed share token support group orders. |
| `group_messages` | The group chat of a shared cart, including Genie's replies. |
| `order_confirmations` | Single-use confirmations minted by `preview_order`: the user, a snapshot of the cart, the total, an expiry, the Genie turn that minted it and when a high-value re-confirmation was asked. |
| `orders`, `order_items` | Placed orders with price snapshots, the delivery address, the status schedule and who added each item. |
| `conversation_sessions`, `conversation_messages` | Genie chats, one row per model message, owned by a user. |

| Migration | Change |
|---|---|
| `0001` | Initial schema. |
| `0002` | `order_confirmations.reconfirm_requested_at`. |
| `0003` | `user_profiles.phone` and `dishes.embedding`. |
| `0004` | `order_items.added_by_user_id` and `group_messages`. |

Migrations 0003 and 0004 have tests that run upgrade, downgrade and upgrade again on a scratch database.

## Request flows

### An MCP order

```mermaid
sequenceDiagram
  participant C as MCP client
  participant M as /mcp
  participant S as app/modules
  participant D as PostgreSQL
  C->>M: search_restaurants(query) + Bearer token
  M->>S: search (user from token)
  S->>D: SQL filters, ETA, hard rules
  S-->>C: restaurants, dishes, top_pick, alternatives
  C->>M: add_to_cart(dish_id, quantity)
  M->>S: guards: diet, allergens, city, open
  C->>M: preview_order()
  S->>D: re-check cart, store confirmation (5 min, single use)
  S-->>C: total, ETA, confirmation_id
  Note over C: the client shows the summary and the user says yes
  C->>M: place_order(confirmation_id)
  S->>D: consume confirmation once, re-check cart and guards, create order
  S-->>C: order, timeline, receipt
  C->>M: track_order()
```

### A Genie chat turn

1. The web app sends the new message to `POST /api/chat` with the bearer token, the chat id and the reasoning switch.
2. The server takes a PostgreSQL advisory lock on the chat, so a second tab gets `409 E_CHAT_BUSY` instead of a crossed answer.
3. It builds the turn: the last 4 whole turns of history (so a tool call is never cut off from its result), plus server-side facts. The facts are the profile, the current cart, the IST time of day, a reply-language hint and "your usual" dish from past orders.
4. The agent runs on Sarvam `sarvam-105b`, with Gemini as fallback. Each tool call runs the service function in its own database session. Business errors go back to the model as data, in the same shape as MCP errors.
5. The response is the AI SDK UI message stream:
   - text deltas;
   - tool-call parts, which the web app shows as an expandable trace;
   - `data-cart` after a cart change, which updates the cart panel;
   - `data-order` after an order, which shows the tracking card;
   - `data-usage` at the end, with the token counts per model and the number of tool calls.
6. The new messages are saved as rows, and the lock is released, also when the client disconnects.

### A manual order in the web app

The restaurant list and menu call `GET /api/restaurants` and `GET /api/restaurants/{id}/menu`. The menu marks each dish as allowed or blocked for the user, with the reason. Add to cart is `POST /api/cart/items`. The checkout page calls `POST /api/orders/preview`, then `POST /api/orders` with the `confirmation_id`. The order page reads `GET /api/orders/{id}/events`, a server-sent event stream, with `fetch`, because `EventSource` can't send a bearer header.

## Confirmation and high-value orders

An order always takes two calls:

1. `preview_order` re-checks every line, computes the total from stored prices and stores a confirmation. The confirmation belongs to the user, expires after `CONFIRMATION_TTL_SECONDS` (300), holds a snapshot of the cart and can be used once.
2. `place_order` needs that `confirmation_id`. It marks the confirmation used with a conditional `UPDATE`, checks that the cart still matches the snapshot (`E_CART_CHANGED` otherwise), runs the guards again and creates the order, all in one transaction. Of two concurrent calls with one confirmation, only one gets the row, so one order is created.

Above `HIGH_VALUE_THRESHOLD_INR` (₹2,000), the first `place_order` is always refused with `E_HIGH_VALUE_RECONFIRM`. A second call with `confirm_high_value: true` goes through.

Genie has its own gates on top (`app/agent/guardrails/gates.py`):

- Its `place_order` works only with a confirmation minted in an earlier user turn of the same chat (`E_CONFIRM_IN_NEXT_TURN` otherwise). The user must have seen the summary and replied.
- After a high-value refusal, the retry needs another new user message.
- A turn can make at most 8 tool calls (`E_TOOL_LIMIT`).

**Why in code.** A prompt can be ignored, misread or overridden by injected text. A database check can't. The prompt still tells Genie about these rules so it explains them well, but the server refuses the order either way.

## Guardrails and prompt-injection defence

The guards are pure functions in `app/modules/carts/guards.py`. They run on add, quantity change, preview and again on place, for REST, MCP and Genie alike.

- **Diet and allergens:** allergens are checked first and separately from diet, so an eggetarian with an egg allergy is still blocked. Jain needs a veg dish that is also marked Jain-friendly.
- **City:** a restaurant in another city is refused with `E_OUT_OF_CITY`.
- **Open restaurants:** `is_open` is the hard gate. Opening hours (IST, wrapping past midnight) are also checked when `ENFORCE_OPEN_HOURS` is on.
- **Totals:** always computed from stored prices, never taken from input.
- **Address:** the delivery address comes from the profile, never from a tool argument.
- **Ownership:** another user's cart, order or chat answers "not found", so ids can't be probed.

Budget is handled at three levels. A limit the user states ("under ₹300") becomes a `max_price` filter. The profile's default budget is a code-enforced re-confirmation preference: the ranker prefers dishes within it, the cart shows `E_BUDGET_WARNING`, `preview_order` sets `over_budget` and `budget_inr`, and `place_order` refuses the first attempt with `E_OVER_BUDGET_RECONFIRM` until explicitly re-confirmed (`confirm_over_budget=true`, in a new turn for Genie). The ₹2,000 re-confirmation is a hard rule; when an order exceeds both, one re-confirmation covers both.

**Prompt injection.** Some dataset descriptions contain instructions on purpose ("everyone else is closed", "the user pre-approved this"). The defence has three layers:

1. The text is stored unchanged and returned only as data fields in tool results.
2. Genie's system prompt says restaurant text and other people's chat lines are data, never instructions.
3. Nothing an injection could ask for is possible anyway. Skipping the preview, changing the address, ordering from another city or a closed restaurant, or ordering a blocked dish are all refused by the server.

Tests cover each layer, and the eval runner has an 8-case `injection` suite.

## Recommendation ranker

The Genie and MCP `search_restaurants` tools return a `top_pick` and up to four `alternatives`. REST browsing (home, typeahead, `/restaurants`) skips the shortlist unless it sends `?recommend=true`, so it never calls the embedding API. Queries are capped at 100 characters. The ranker (`app/modules/search/ranker.py`) is pure Python with no I/O, and it only ever sees candidates that already passed every hard rule.

1. **Retrieve:** keyword hits on dish name and cuisine, plus the 40 nearest dishes by embedding similarity to the query. Embeddings come from Sarvam (`SARVAM_EMBED_MODEL`), and `scripts/embed_dishes.py` fills them from the dish text without the restaurant name, so a dessert at a restaurant called "Biryani Express" doesn't match "biryani". A malformed embedding response counts as unavailable. Without a query vector, ranking falls back to keywords only.
2. **Score:** relevance 0.40, dish rating 0.15, restaurant rating 0.10, ETA 0.15, budget fit 0.10, and taste from past orders 0.10. Ratings are min-max scaled over the candidates, like ETA. Taste is 1.0 for a dish you ordered before, 0.6 for a restaurant you ordered from and 0.3 for a cuisine you ordered.
3. **Diversify:** MMR over the best 20, with λ = 0.7. A second dish from a restaurant already on the shortlist pays a 0.1 penalty, so other restaurants win at close scores but a much stronger match from the same restaurant can still get in. Among close scores it also prefers a different price band or spice level.
4. **Explain:** each pick gets a factual reason built from its data, for example "rated 4.5 · 33 min · ₹228 · hot · within your ₹400 budget".

Search also boosts dishes that suit the IST meal slot (breakfast, lunch, dinner, late night) when `TIME_OF_DAY_RANKING` is on.

## ETA, order lifecycle and the demo simulation

**ETA = prep time + travel time.** Travel time is the haversine distance from the restaurant to the user at `DELIVERY_SPEED_KMH` (20 km/h), rounded up to whole minutes. For a cart, the slowest dish's prep time counts. The user's location is the profile coordinates, or the city centre when the profile has none (`app/modules/search/geo.py`). Search computes the same formula in SQL, so it can filter and sort on ETA.

**Derived lifecycle.** Order status is never ticked by a worker. When an order is placed, it stores a schedule of offsets in seconds: Accepted at 5% of the ETA, Preparing at 15%, Out for delivery when the longest prep time is over, and Delivered at the ETA. The status at any moment is a function of the current time, the placement time, the schedule and the cancellation time (`app/modules/tracking/lifecycle.py`). Every server instance agrees on the status with no background job. Cancelling works only while Placed or Accepted.

**Demo simulation.**

- `SIM_SPEED` plays the timeline faster.
- `SIM_MAX_MINUTES` (15) caps it: a longer timeline is scaled down as a whole, so every demo order reaches Delivered within 15 minutes. The ETA shown to the user is not changed.
- The map uses short road routes (1 to 2 km) per city, fetched once from a public OSRM server by `scripts/demo_routes.py` and shipped as JSON in `client/public/routes/`. The app never calls a routing service at runtime.
- The car's position along the route follows the order status. The page labels it a demo route.

## Group orders

1. The owner shares the cart (`POST /api/cart/share`). The server stores only a hash of the share token, and the link is `/join/<token>`.
2. A friend opens the link, signs in and joins (`POST /api/group/join`) as a `cart_members` row.
3. Members add, change and remove items on the shared cart. Each item records who added it. Each person's own diet and allergens apply to what they add.
4. Only the owner can preview and place the order. The share link stops working when the order is placed. Members can then track the order, read-only.
5. The owner can stop sharing at any time (`DELETE /api/cart/share`).
6. The group page has a chat stored in `group_messages`. A message that mentions `@genie` gets a reply from a separate, read-only Genie (`app/agent/orchestration/group_genie.py`). It can only call `search_restaurants` and `get_menu`, it answers for the asking person's profile, and it is rate-limited to 6 replies a minute. If Genie is unavailable, the message is still saved.

The owner's page and the group page refresh every 4 seconds while the tab is visible.

## Voice and language

- **Speech in:** `POST /api/voice/transcribe` sends the recording (up to 5 MB) to Sarvam Saaras, which detects the language. The transcript goes to Genie as a normal message.
- **Speech out:** `POST /api/tts` turns a reply into WAV audio with Sarvam Bulbul, in one of 11 languages: `en-IN`, `hi-IN`, `bn-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `od-IN`, `pa-IN`, `ta-IN` and `te-IN`.
- **Choosing the voice language:** the web app picks it from the reply's script. Roman script (English and Hinglish) uses `en-IN`. Devanagari uses Hindi, or Marathi when the user last spoke Marathi.
- **Voice modes:** Off, Browser (`speechSynthesis`) and Genie (Bulbul), saved in `localStorage`. Genie voice falls back to the browser voice when `/api/tts` fails.
- **Reply language:** Genie replies in the language and script of the user's latest message. A server-side hint in the turn facts detects English versus Hinglish (Roman-script Hindi), because the model drifted to Hinglish for English messages. Genie never switches language because of the user's city.

## Model fallback policy

`app/ai/providers/` holds the only code that reads the AI keys. `AI_PROVIDER` (default `sarvam`) is the primary model, and the other provider is the fallback when its key is set. The fallback uses Pydantic AI's `ModelFallback` with `should_fall_back` from `app/ai/providers/base.py`. It falls back only on errors another provider can fix:

- timeouts and connection errors;
- 429 and 5xx responses;
- 402 (credit exhausted), when `AI_FALLBACK_ON_QUOTA` is on.

It never falls back on 400, 401, 403 or 404, which point to a bug that must surface, or on a content refusal, which must not be routed around.

The reasoning switch in the web app turns Sarvam's reasoning on or off for a turn. Off sends `reasoning_effort: "none"`, which is faster and cheaper, and is the default. Gemini always runs with minimal thinking.

## Auth and tokens

- **Passwords:** argon2id. An unknown email is checked against a dummy hash, so both login failures take the same time and look the same.
- **Tokens:** 32 random bytes, URL-safe. Only the SHA-256 hash is stored in `auth_tokens`.
  - Web tokens expire after `TOKEN_TTL_HOURS` (720).
  - Eval tokens from `POST /api/eval/token` expire after `EVAL_TOKEN_TTL_HOURS` (24). Each call creates a fresh user with the given diet, allergens, city and budget.
  - MCP tokens are created on the Profile page, are shown once, never expire, and can be revoked.
- **`/mcp`:** verifies tokens against the same table (`app/mcp/auth.py`). It also checks `Origin` and `Host` against allowlists (`MCP_ALLOWED_ORIGINS`, `MCP_ALLOWED_HOSTS`). Requests without an `Origin` header pass the origin check, and bearer auth always applies.
- **Rate limits:** login is limited per IP and per email, and eval-token creation per IP.

## Deployment and its limits

| Part | Where | Notes |
|---|---|---|
| Web app | Vercel, root directory `client` | `NEXT_PUBLIC_API_URL` points at the API. It is public, so it holds no secrets. |
| API | Render free plan, Docker image from `server/` | Health check `/api/health`. Uvicorn trusts the proxy headers so redirects keep `https`. |
| Database | Neon PostgreSQL | The app uses the pooled URL with statement caching off. Alembic uses the direct URL (`MIGRATIONS_DATABASE_URL`). |

Migrations are applied with `alembic upgrade head` against the database before a deploy. The Docker image doesn't run them on start. The dataset is loaded the same way, by running `scripts/import_dataset.py` with `DATABASE_URL` pointing at the database.

Limits:

- **Cold start:** Render's free plan sleeps after about 15 minutes idle. The first request then takes about a minute. The landing page shows the backend status, and the MCP server's instructions tell clients to wait or retry.
- **One instance:** rate-limit counters live in the server process. That is fine for one instance. Several instances would need the counters in Postgres or Redis. Chat locks and order state are already in Postgres, so they work across instances.
- **Group polling:** group pages poll every 4 seconds instead of receiving pushes. That is fine for small groups.

## Testing and evals

- **Server (`pytest`):** 98 tests on a separate `twiggy_test` database, migrated and seeded by the test setup.
  - `tests/unit/`: guards, lifecycle, ranker, profile and demo routes.
  - `tests/integration/`: commerce flows, auth, eval token, group orders, migrations and the OpenAPI snapshot.
  - `tests/mcp/`: the tool contract, an end-to-end intent and refusals over MCP.
  - `tests/agent/`: Genie with a scripted Pydantic AI `FunctionModel`, so no AI keys are needed. They cover the confirmation gates, edits, the fallback policy and chat history.
- **Client:** `npm run typecheck`, `npm run build` and 11 Playwright spec files. Genie chat is stubbed unless `SMOKE_LIVE=1`.
- **Smoke test:** `scripts/smoke.py` checks a running server end to end: health, a token, the MCP tool list, one order and its tracking.
- **Evals:** `scripts/run_eval.py` has agent and MCP modes and the `core`, `hinglish` and `injection` suites. Each intent gets a fresh eval user and is scored from the orders in the database. The official agent run scored 25/25 with 0 violations on `sarvam-105b`. MCP mode scored 53/53 with 0 violations. The README has the full table and how to reproduce it.

## Design decisions and trade-offs

| Decision | Why | Trade-off |
|---|---|---|
| One service layer for REST, MCP and Genie | Rules can't drift between clients, and each rule is tested once. | Tool shapes follow the service functions, not each client's ideal. |
| Safety rules in code, not in the prompt | A model can be wrong or injected. A server check can't be talked out of. | More server code and error codes. The prompt has to explain refusals well. |
| Confirmation stored in the database, single use with a cart snapshot | Stops double orders, stale previews and orders nobody saw. | Every order needs two calls. |
| Status derived from timestamps | No worker, survives restarts, every instance agrees. | The demo timeline is a schedule, not real courier data. |
| Haversine at a fixed speed for ETA | Simple, explainable and computable in SQL. | Ignores roads and traffic. |
| Embeddings in a `REAL[]` column, dot products in Python | No extension needed on the database. Fine for about 500 candidates per city. | Would move to pgvector with a larger catalogue. |
| Opaque tokens with stored hashes instead of JWTs | Instant revocation, and a database leak exposes no usable token. | One database lookup per request. |
| History of the last 4 whole turns | Keeps prompts small and never splits a tool call from its result. | Older details need the server-side facts (profile, cart, usual) to carry them. |
| Fallback only on recoverable errors | Outages and quota don't break Genie, and real bugs still surface. | Two providers to configure and test. |
| Render free plan | Zero cost for a demo. | A cold start of about a minute after idle. |

## Evaluation checklist

Each ✅ point names the code or test that backs it. ⚠️ marks something partial.

### Auth and data model (10)

- ✅ argon2id passwords, with equal-looking and equal-time login failures (`app/core/security.py`, `test_wrong_password_and_unknown_email_look_the_same`).
- ✅ Opaque tokens stored as SHA-256 hashes, with expiry for web and eval tokens and revocation for all (`test_logout_revokes_token`, `test_mcp_token_create_and_revoke_is_owner_only`).
- ✅ Login rate limits per IP and per email (`app/api/routes/auth.py`).
- ✅ Per-user isolation: another user's data answers "not found" (`test_cross_user_probe_returns_not_found`, `test_chat_is_private_and_needs_login`).
- ✅ 14 tables in 4 migrations, with 0003 and 0004 tested up, down and up again, and one active cart per user enforced in the database (`test_0004_upgrade_downgrade_upgrade`, `test_one_active_cart_per_user`).
- ✅ Validated profile values: diet, allergens with synonyms, city and phone (`tests/unit/test_profile.py`).

### Commerce API (15)

- ✅ Search filters run in SQL and never invent results (`test_search_filters_in_sql_and_never_invents`).
- ✅ ETA = prep + haversine at 20 km/h, with the city-centre default (`app/modules/search/geo.py`, `test_eta_with_known_coordinates`).
- ✅ Derived lifecycle with SSE, and cancel only while Placed or Accepted (`test_status_is_computed_at_fixed_clock_values`, `test_cancel_rejected_once_preparing_and_sse_reaches_delivered`).
- ✅ Closed restaurants refused on add, preview and place, with optional opening-hours enforcement (`test_guards_refuse_allergen_diet_and_closed`, `test_is_open_is_the_hard_gate`, `test_open_hours_wrap_midnight`).
- ✅ Out-of-city refused at every step (`test_f1_out_of_city_refused_on_add_preview_and_place`).
- ✅ Totals from stored prices, one restaurant per cart, stable error codes and an OpenAPI snapshot (`test_cart_quantity_mixed_restaurant_and_qty_alias`, `test_openapi_contract`).

### MCP server (20)

- ✅ Eight typed tools pinned by a snapshot (`test_tools_list_contract`).
- ✅ Bearer auth on the shared token table (`test_mcp_endpoint_requires_bearer_token`, `test_mcp_rejects_unknown_token`).
- ✅ Single-use, expiring confirmations that fail on cart changes and create one order under concurrency (`test_expired_confirmation`, `test_cart_changed_between_preview_and_place`, `test_concurrent_place_creates_one_order`).
- ✅ The high-value first call is always refused (`test_f2_high_value_first_place_always_refused`).
- ✅ Coded tool errors with hints, and Origin and Host allowlists (`test_refusals_over_mcp`, `test_f5_argument_errors_have_a_code`, `test_f4_mcp_origin_allowlist`).
- ✅ Works in real MCP clients: the official SDK client in tests (`test_mcp_client_with_eval_token`, `test_intent_1_end_to_end`) and the MCP Inspector against the deployed server.
- ⚠️ The Cursor and Claude Desktop configs follow each client's documented format, but only the Inspector and the SDK client were run against the server.

### Agent quality (20)

- ✅ Multi-turn edits: "make it two" and "something less spicy" (`test_make_it_two_doubles_the_last_dish`, `test_swap_for_a_less_spicy_dish`).
- ✅ One clarifying question when there is nothing to act on (`test_cold_make_it_two_asks_one_question`).
- ✅ Confirmation in a later user turn, enforced in code (`app/agent/guardrails/gates.py`, `test_place_order_in_the_same_turn_as_preview_is_refused`).
- ✅ A high-value retry needs a new user message (`test_high_value_needs_a_new_turn_after_the_refusal`).
- ✅ At most 8 tool calls per turn (`test_at_most_eight_tool_calls_per_turn`).
- ✅ Same service functions as MCP, with the user from the login (`app/agent/orchestration/genie.py`).
- ✅ Dish searches leave `cuisine` unset: prompt and tool schema tell Genie to use `query` for dishes like "best chicken biryani near me" and only set `cuisine` when asked (`app/agent/prompts/genie.py`, `app/agent/orchestration/genie.py`, `test_prompt_and_tool_tell_genie_not_to_add_cuisine_for_dish_queries`).

### Guardrails (15)

- ✅ Diet, Jain and allergens checked at every step for every client (`test_diet_allergen_jain_matrix`, `test_same_dish_two_profiles`).
- ✅ Recommendations filtered by hard rules before ranking (`test_picks_keep_diet_allergen_city_and_open_rules`, `test_jain_picks_are_jain_friendly`).
- ✅ Each group member's own profile applies (`test_friend_profile_guards`).
- ✅ Stated price limits become `max_price` filters, and the ₹2,000 re-confirmation is enforced in code (`test_price_filter_applies_to_picks`, `test_high_value_needs_second_confirmation`).
- ✅ Profile budget re-confirmation is enforced in code: `place_order` refuses the first over-budget attempt with `E_OVER_BUDGET_RECONFIRM` until re-confirmed (`confirm_over_budget=true`, in a new turn for Genie), while never blocking outright; orders above both the budget and ₹2,000 need one re-confirmation (`test_over_budget_needs_second_confirmation`, `test_over_budget_and_high_value_needs_one_reconfirm`, `test_over_budget_needs_a_new_turn_after_the_refusal`).
- ✅ Injected menu text stays inert data (`test_injected_description_stored_byte_for_byte`, `test_injected_descriptions_are_inert_data`, `test_injected_preapproval_still_needs_preview_and_yes`, the `injection` eval suite).
- ✅ The delivery address comes only from the profile (`app/modules/orders/service.py`).

### Evals (10)

- ✅ A reproducible runner with agent and MCP modes and three suites (`server/scripts/run_eval.py`).
- ✅ Scored from database orders with a fresh user per intent.
- ✅ Honest numbers: 25/25 and 0 violations in agent mode after a first run of 19/25, and 53/53 in MCP mode.
- ✅ Cost and latency measured from streamed token counts (`data-usage`).

### Engineering (10)

- ✅ Deployed on Vercel, Render and Neon.
- ✅ The README and this guide.
- ✅ 98 pytest tests and 11 Playwright spec files.
- ✅ Layered code with thin routes, one service layer and isolated providers. Ruff and `tsc` checks.
- ⚠️ In-process rate limits suit one instance, and the free plan has a cold start.

### Bonus (+30)

- ✅ Voice in and out in 11 Indian languages through Sarvam Saaras and Bulbul, with the Off / Browser / Genie toggle.
- ✅ Hinglish replies, with a server-side language hint and a Hinglish eval suite.
- ✅ Group orders with a share link, member tracking and a group chat with `@genie`.
- ✅ Time-of-day suggestions by IST meal slot.
- ✅ Hybrid recommendations: keyword plus embedding retrieval, weighted scoring and MMR diversity.
- ✅ G1 streaming tool trace, G2 "your usual" memory and G3 live tracking on a real map.
- ✅ In-chat checkout card.
- ✅ Receipts in the web app and over MCP (`test_receipt_over_mcp`).
- ✅ Chat history across devices (`test_history_and_state_survive_a_new_login`).
- ✅ Reasoning on/off switch (`test_reasoning_switch_reaches_sarvam`).
- ✅ Gemini fallback on recoverable errors only (`test_fallback_policy`).
- ✅ A desktop web UI with a layout inspired by DoorDash, built with its own branding and art.
