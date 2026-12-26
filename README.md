# Scout — Agent Search MVP

Local-first search that returns ranked sources, a compact page outline, and only the selected content slice. SQLite stores indexed pages; BM25 plus source trust, role relevance, and recency ranks results. No LLM is used, so fixture answers are deterministic and need no keys.

## Run locally

1. Install Python dependencies: `python -m pip install -r requirements.txt`
2. With Node.js 20.19+, install and build the frontend: `npm --prefix frontend install; npm --prefix frontend run build`
3. Start the integrated app from the repository root: `python -m uvicorn backend.app:app --reload`
4. Open `http://127.0.0.1:8000` for the UI and API on one local server.

For frontend hot reload during development, use a second terminal to run `npm --prefix frontend run dev`, then open `http://127.0.0.1:5173`. Vite proxies `/api` requests to FastAPI.

Fixture pages are loaded into `data/search.sqlite3` on first request. Set `AGENT_SEARCH_DB` to use another SQLite file. Set `TAVILY_API_KEY` to use Tavily search; without it, search uses only the bundled fixtures.

Set `FIRECRAWL_API_KEY` to enable Firecrawl v2 page extraction for URLs discovered by Tavily. Firecrawl extracts Markdown for each Tavily result and stores it in the existing SQLite page structure. If the key is missing, Firecrawl fails, or scraping is unavailable, the original Tavily snippet is retained and search continues normally. The local fixture mode remains fully usable offline.

## API

- `GET /api/find?query=...&role=...&freshness=...` — ranked links with date, trust, and fit reason. `freshness` is an optional maximum age in days.
- `GET /api/inspect?url=...&query=...` — outline and warnings, never section bodies.
- `GET /api/open?url=...&slice_id=...` — one selected section/table/chart.
- `POST /api/pages` — add or update an indexed page with `url`, `title`, ISO `date`, `trust_score` from 0 to 1, optional `role`, and `sections` (`id`, `title`, `type`, `content`).

## Deterministic benchmark

Run from the repository root: `python backend/benchmark.py`. It writes 100 synthetic pages to a temporary SQLite database (a modeled minute at 100 uploads/minute), then measures ingestion throughput, BM25 search latency/throughput, exact-answer and citation checks, and returned token reduction against the matched full page. Values are local-machine measurements, not production capacity claims.

Run focused tests with: `python -m unittest discover -s backend`.
