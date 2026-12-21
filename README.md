# Twiggy Genie

AI-powered food ordering. A simple monorepo with two independently deployable apps.

| Folder | What it is | Deploys to |
|---|---|---|
| `client/` | Next.js, React, TypeScript, Tailwind. Chat UI, restaurants, cart, checkout, tracking, voice. | Vercel (or Docker) |
| `server/` | FastAPI. Commerce API, MCP server at `/mcp`, Genie agent, AI providers (Sarvam, Gemini). PostgreSQL. | Render, Railway, Fly.io (or Docker) |
| `docs/` | Architecture, database, API, MCP, security, deployment, evaluation. | |

The client talks to the server only over HTTP, at the URL in `NEXT_PUBLIC_API_URL`. They share no files and no code. AI provider keys exist only on the server.

## Quick start (Docker Compose, local only)

```bash
docker compose up --build
```

- Client: http://localhost:3000
- Server health: http://localhost:8000/api/health
- Interactive API docs: http://localhost:8000/docs

## Run each app without Docker

Client (Node 20+):

```bash
cd client
cp .env.example .env.local
npm install
npm run dev          # http://localhost:3000
```

Server (Python 3.11+, PostgreSQL running):

```bash
cd server
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Start only the database with `docker compose up db`. More detail is in [client/README.md](client/README.md), [server/README.md](server/README.md) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Repository layout

```
client/   Next.js app (own package.json, Dockerfile, .env.example)
server/   FastAPI app (own requirements.txt, Dockerfile, .env.example, migrations, data, tests)
docs/     Design docs
docker-compose.yml   Local development only
```

## Status

This is the foundation stage: runnable skeletons, health checks, the `/mcp` mount, config and docs. Commerce logic, the eight MCP tools, the agent, the database models and the dataset import are not built yet. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#status).
