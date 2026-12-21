# Twiggy Genie server

FastAPI, SQLAlchemy 2 (async), Alembic, PostgreSQL, official MCP Python SDK. Python 3.11+.

Three systems share this codebase: the **Commerce API** (`app/api`, `app/modules`), the **MCP server** (`app/mcp`, served at `/mcp`) and the **Genie agent** (`app/agent`, `app/ai`). The MCP tools and the agent must call the same service layer in `app/modules/`. Ordering rules live there, never in the LLM.

## Install and run

```bash
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt                 # runtime only: requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

- Health: `GET /api/health` (liveness), `GET /api/health/ready` (checks PostgreSQL).
- API docs: `/docs`.
- Tests: `pytest`.

## Database

```bash
docker compose up db            # from the repo root; PostgreSQL on localhost:5432
alembic upgrade head            # apply migrations
alembic revision --autogenerate -m "describe change"
```

`DATABASE_URL` accepts `postgres://` and `postgresql://` URLs from managed hosts and converts them to the asyncpg driver.

## Dataset

Official files are in `data/raw/` (see `data/README.md`). Check them without a database:

```bash
python scripts/validate_dataset.py
```

The database import (`scripts/import_dataset.py`) needs the models and is not written yet. It must be repeatable, report invalid records, and leave values (including adversarial descriptions) unchanged. To load a deployed database, run it locally with `DATABASE_URL` pointing at that database. The Docker image does not contain `data/`.

## MCP endpoint

Streamable HTTP at `/mcp`, bearer-token auth, stateless. The mount and auth gate exist. The tools do not. Until the auth module issues tokens, every request gets `401`:

```bash
curl -i -X POST http://localhost:8000/mcp -H "Content-Type: application/json" -d "{}"
```

Once tools exist, test with the MCP Inspector (`npx @modelcontextprotocol/inspector`), choose Streamable HTTP, URL `http://localhost:8000/mcp`, and send `Authorization: Bearer <token>`.

## Environment

See `.env.example`. `SARVAM_API_KEY` and `GEMINI_API_KEY` stay on the server. `AI_PROVIDER` selects the primary provider (`sarvam` or `gemini`). Fallback may only follow a `ProviderError` with `recoverable=True` (see `app/ai/providers/base.py`).

## Layout (`app/`)

| Path | Responsibility |
|---|---|
| `main.py` | App assembly: routers, CORS, MCP mount. |
| `api/` | HTTP routes, dependencies, middleware. Thin: no business rules. |
| `core/` | Settings, logging, errors, security helpers. |
| `db/` | Engine/session, declarative base, models (one module per aggregate). |
| `schemas/` | Pydantic request/response models, separate from DB models. |
| `modules/` | Commerce service layer per domain. The single home of business rules. |
| `mcp/` | MCP server, auth, tool definitions, tool schemas. |
| `agent/` | Orchestration, prompts, conversation, memory, guardrails. |
| `ai/` | Provider interfaces and Sarvam/Gemini implementations, speech, translation. |
| `workers/` | Background jobs (for example order progress). |
| `utils/` | Small shared helpers. |

Other folders: `migrations/` (Alembic), `scripts/`, `data/`, `tests/{unit,integration,mcp,security,evaluation}`.

## Deploy

Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Health check path: `/api/health`. Set the variables from `.env.example` on the host. Run `alembic upgrade head` as a release/pre-deploy command. Details in [../docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md).

```bash
docker build -t twiggy-server .
docker run -p 8000:8000 --env-file .env twiggy-server
```
