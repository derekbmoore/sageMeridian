# Sage Meridian

**The Chief Storyteller** — an open-source AI agent that transforms technical topics into compelling narratives with hero images, architectural diagrams, and shareable permalinks.

Sage writes a story, generates a [Nano Banana](schemas/nano-banana-v1.json) diagram specification, then renders that JSON into a visual — in that order — all orchestrated by [Temporal](https://temporal.io) for durable, retryable execution.

## Architecture

```
User (mobile/desktop)
  │  avatar · voice · chat
  ▼
┌─────────────────────┐
│   Next.js Frontend   │  ← mobile-first, glassmorphism dark UI
└──────────┬──────────┘
           │ REST
┌──────────▼──────────┐
│   FastAPI Backend    │  ← story routes, admin panel, share links
└──────────┬──────────┘
           │ Temporal gRPC
┌──────────▼──────────┐
│   Story Workflow      │  ← 5-step pipeline
│  1. Generate Story    │     Claude / GPT-4o / Gemini / Foundry
│  2. Generate Diagram  │     → Nano Banana JSON spec
│  3. Render Diagram    │     JSON → SVG (pure Python renderer)
│  4. Generate Image    │     DALL-E 3 / Imagen 3 / fallback
│  5. Save Artifacts    │     → Azure Files (permalinks)
└───────────────────────┘
```

## Quick Start

```bash
cp .env.example .env
# Add at least one LLM provider key to .env

docker compose up
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| API | http://localhost:8000 |
| API Docs | http://localhost:8000/docs |
| Temporal UI | http://localhost:8088 |

## LLM Providers

Sage supports four providers — configure as many as you like. Switch the active provider from the admin panel or per-request.

| Provider | Models | Images | Env Vars |
|----------|--------|--------|----------|
| **Anthropic** | claude-sonnet-4 | — | `ANTHROPIC_API_KEY` |
| **OpenAI** | gpt-4o + DALL-E 3 | Yes | `OPENAI_API_KEY` |
| **Google Vertex** | gemini-2.5-pro + Imagen 3 | Yes | `GEMINI_API_KEY` or `GOOGLE_CLOUD_PROJECT` |
| **Azure Foundry** | Any deployed model | — | `AZURE_FOUNDRY_ENDPOINT`, `AZURE_FOUNDRY_API_KEY` |

## Nano Banana Schema

Diagrams are specified as JSON following the [Nano Banana v1 schema](schemas/nano-banana-v1.json):

```json
{
  "$schema": "https://nano-banana.pro/schema/v1/diagram.json",
  "title": "System Architecture",
  "type": "architecture",
  "theme": "dark",
  "nodes": [
    { "id": "api", "label": "API Gateway", "type": "rect", "color": "#f59e0b" },
    { "id": "db", "label": "PostgreSQL", "type": "cylinder", "color": "#3b82f6" }
  ],
  "edges": [
    { "source": "api", "target": "db", "label": "queries", "style": "solid" }
  ]
}
```

The workflow generates JSON first, then renders it to SVG/PNG — ensuring the diagram spec is always the source of truth.

## Frontend

Mobile-first with three interaction modes:

- **Avatar** — animated Sage orb with speech synthesis output and voice input
- **Voice** — tap-to-speak with Web Speech API, real-time transcription
- **Chat** — standard text conversation

### Admin Panel

Accessible at `/admin` on desktop. Authenticate with `ADMIN_SECRET_KEY`, then:

- Paste API keys for each provider
- Set the default provider
- View and manage stories

### Story Sharing

Every story gets a permalink (`/story/{id}`) with all assets hosted on Azure Files. Users can copy-paste the link to share stories with full hero images and interactive diagrams.

## Project Structure

```
sageMeridian/
├── docker-compose.yml          # Temporal + PostgreSQL + API + Worker + Frontend
├── schemas/
│   └── nano-banana-v1.json     # Canonical diagram schema
├── backend/
│   ├── sage/
│   │   ├── main.py             # FastAPI app
│   │   ├── config.py           # Pydantic Settings
│   │   ├── auth.py             # JWT admin auth
│   │   ├── models.py           # Request/response models
│   │   ├── renderer.py         # Nano Banana → SVG renderer
│   │   ├── storage.py          # Azure Files + local fallback
│   │   ├── llm/
│   │   │   ├── base.py         # Abstract provider + system prompts
│   │   │   └── providers.py    # Anthropic, OpenAI, Vertex, Foundry
│   │   ├── workflows/
│   │   │   ├── story_workflow.py   # 5-step Temporal workflow
│   │   │   ├── activities.py       # Workflow activities
│   │   │   ├── worker.py          # Temporal worker
│   │   │   └── client.py         # Workflow client helper
│   │   └── routes/
│   │       ├── stories.py      # Story CRUD + asset proxy
│   │       ├── admin.py        # Provider management
│   │       └── share.py        # Permalink sharing
│   └── tests/
└── frontend/
    └── src/
        ├── app/                # Next.js app router pages
        ├── components/         # React components
        └── lib/                # API client + types
```

## Development

### Backend only

```bash
cd backend
pip install -e ".[dev]"
uvicorn sage.main:app --reload
```

### Frontend only

```bash
cd frontend
npm install
npm run dev
```

### Running the Temporal worker

```bash
cd backend
python -m sage.workflows.worker
```

## License

[MIT](LICENSE) — Derek B. Moore
