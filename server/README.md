# Twiggy Genie server

FastAPI, SQLAlchemy 2 (async), Alembic, PostgreSQL, the official MCP Python SDK and Pydantic AI. Python 3.11+. See the [root README](../README.md) for the full setup and [ARCHITECTURE.md](../ARCHITECTURE.md) for the design.

Three systems share this codebase: the **Commerce API** (`app/api`, `app/modules`), the **MCP server** (`app/mcp`, served at `/mcp`) and the **Genie agent** (`app/agent`, `app/ai`). The MCP tools and the agent call the same service layer in `app/modules/`. Ordering rules live there, never in the LLM.

## Install and run

```bash
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt                 # runtime only: requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

- Health: `GET /api/health` (liveness) and `GET /api/health/ready` (checks PostgreSQL).
- API docs: `/docs`.
- Tests: `pytest` (uses a separate `twiggy_test` database) and `ruff check .`.

## Database

```bash
docker compose up -d db         # from the repo root; PostgreSQL on localhost:5432
alembic upgrade head            # migrations 0001 to 0004
alembic revision --autogenerate -m "describe change"
```

`DATABASE_URL` accepts `postgres://` and `postgresql://` URLs from managed hosts and converts them to the asyncpg driver. On a Neon pooled host, statement caching is turned off. Alembic uses `MIGRATIONS_DATABASE_URL` when it is set.

## Dataset

The official files are in `data/raw/` (see `data/README.md`).

```bash
python scripts/validate_dataset.py   # check the files, no database needed
python scripts/import_dataset.py     # upsert into PostgreSQL; safe to run again
python scripts/embed_dishes.py       # optional: Sarvam embeddings for semantic search
```

The import reports invalid records and stores values unchanged, including adversarial descriptions. To load a deployed database, run it locally with `DATABASE_URL` pointing at that database. The Docker image does not contain `data/`.

## MCP endpoint

Streamable HTTP at `/mcp`, bearer-token auth, stateless, with eight tools. Get a token from `POST /api/eval/token` and connect a client as shown in the [root README](../README.md#connect-an-mcp-client).

## Environment

See `.env.example`. `SARVAM_API_KEY` and `GEMINI_API_KEY` stay on the server. `AI_PROVIDER` selects the primary chat provider (`sarvam` or `gemini`), and the other one is the fallback when its key is set. Fallback happens only on timeouts, connection errors, 429 and 5xx, and on 402 when `AI_FALLBACK_ON_QUOTA=true` (see `app/ai/providers/base.py`).

## Scripts

- `scripts/smoke.py --base-url <url>`: health, eval token, MCP tool list, one order and its tracking.
- `scripts/run_eval.py --mode mcp|agent --suite core|hinglish|injection|all`: the eval runner. See the [root README](../README.md#evaluation-results).
- `scripts/demo_routes.py`: fetches the demo road routes for the tracking map once into `client/public/routes/`.

## Layout (`app/`)

| Path | Responsibility |
|---|---|
| `main.py` | App assembly: routers, CORS, MCP mount. |
| `api/` | HTTP routes and dependencies. Thin: no business rules. |
| `core/` | Settings, logging, errors, rate limits, password and token hashing. |
| `db/` | Engine and session, declarative base, models. |
| `schemas/` | Pydantic request and response models, separate from the database models. |
| `modules/` | The commerce service layer per domain: the single home of business rules. |
| `mcp/` | MCP server, token verifier and the tool definitions. |
| `agent/` | Genie: orchestration, prompts, conversation store, memory and gates. |
| `ai/providers/` | Sarvam and Gemini clients and the fallback policy. |

Other folders: `migrations/` (Alembic), `scripts/`, `data/`, `evals/` (Hinglish and injection cases) and `tests/{unit,integration,mcp,agent}`.

## Deploy

Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips='*'` (the Dockerfile uses it). Health check path: `/api/health`. Set the variables from `.env.example` on the host, add the deployed domain to `MCP_ALLOWED_HOSTS` and the web app's origin to `CORS_ORIGINS`. Run `alembic upgrade head` against the database before deploying new migrations, because the image does not run them on start.

```bash
docker build -t twiggy-server .
docker run -p 8000:8000 --env-file .env twiggy-server
```
