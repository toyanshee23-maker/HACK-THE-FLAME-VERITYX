from __future__ import annotations

import json
import logging
import math
import os
import re
import sqlite3
import urllib.error
import urllib.request
from contextlib import contextmanager
from datetime import date
from pathlib import Path
from typing import Any, Iterator

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = Path(os.getenv("AGENT_SEARCH_DB", ROOT / "data" / "search.sqlite3"))
FIXTURES_PATH = ROOT / "data" / "pages.json"
FRONTEND_DIST = ROOT / "frontend" / "dist"
TOKEN_RE = re.compile(r"[a-z0-9]+")
LOGGER = logging.getLogger(__name__)

app = FastAPI(title="Agent Search MVP", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class PageInput(BaseModel):
    url: str
    title: str
    date: str
    trust_score: float = Field(ge=0, le=1)
    role: str = "general"
    sections: list[dict[str, Any]]


def connect_db(path: Path | str | None = None) -> sqlite3.Connection:
    db_path = Path(path or DB_PATH)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(db_path)
    connection.row_factory = sqlite3.Row
    connection.execute(
        """CREATE TABLE IF NOT EXISTS pages (
            url TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            published TEXT NOT NULL,
            trust_score REAL NOT NULL,
            role TEXT NOT NULL,
            sections_json TEXT NOT NULL,
            content_hash TEXT NOT NULL
        )"""
    )
    return connection


@contextmanager
def database(path: Path | str | None = None) -> Iterator[sqlite3.Connection]:
    connection = connect_db(path)
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def _hash_sections(sections: list[dict[str, Any]]) -> str:
    import hashlib

    return hashlib.sha256(
        json.dumps(sections, sort_keys=True, ensure_ascii=False).encode("utf-8")
    ).hexdigest()


def save_page(page: PageInput, db_path: Path | str | None = None) -> None:
    sections_json = json.dumps(page.sections, ensure_ascii=False)
    with database(db_path) as db:
        db.execute(
            """INSERT INTO pages
               (url, title, published, trust_score, role, sections_json, content_hash)
               VALUES (?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(url) DO UPDATE SET title=excluded.title,
                 published=excluded.published, trust_score=excluded.trust_score,
                 role=excluded.role, sections_json=excluded.sections_json,
                 content_hash=excluded.content_hash""",
            (
                page.url,
                page.title,
                page.date,
                page.trust_score,
                page.role,
                sections_json,
                _hash_sections(page.sections),
            ),
        )


def ensure_fixtures() -> None:
    with database() as db:
        count = db.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
    if count:
        return
    pages = json.loads(FIXTURES_PATH.read_text(encoding="utf-8"))
    for page in pages:
        save_page(PageInput(**page))


def tokenize(text: str) -> list[str]:
    return TOKEN_RE.findall(text.lower())


def bm25(query: list[str], documents: list[list[str]]) -> list[float]:
    if not documents or not query:
        return [0.0] * len(documents)
    average_length = sum(map(len, documents)) / len(documents) or 1
    doc_freq = {
        term: sum(term in set(document) for document in documents)
        for term in set(query)
    }
    scores = []
    for document in documents:
        length = len(document)
        score = 0.0
        for term in query:
            frequency = document.count(term)
            if not frequency:
                continue
            inverse_frequency = math.log(
                1 + (len(documents) - doc_freq[term] + 0.5) / (doc_freq[term] + 0.5)
            )
            score += inverse_frequency * (
                frequency * 2.2
                / (frequency + 1.2 * (0.25 + 0.75 * length / average_length))
            )
        scores.append(score)
    return scores


def _tavily_search(query: str, limit: int) -> list[dict[str, Any]]:
    api_key = os.getenv("TAVILY_API_KEY")
    if not api_key:
        return []
    payload = json.dumps(
        {"api_key": api_key, "query": query, "max_results": limit}
    ).encode("utf-8")
    request = urllib.request.Request(
        "https://api.tavily.com/search",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            results = json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
        raise HTTPException(status_code=502, detail=f"Tavily search failed: {error}") from error
    pages = []
    for result in results.get("results", []):
        url = result.get("url")
        if not url:
            continue
        snippet = result.get("content", "")
        markdown = _firecrawl_scrape_markdown(url)
        content = markdown or snippet
        page = PageInput(
            url=url,
            title=result.get("title") or url,
            date=result.get("published_date") or "Unknown",
            trust_score=0.5,
            role="general",
            sections=[
                {
                    "id": "firecrawl-markdown" if markdown else "search-snippet",
                    "title": "Page content" if markdown else "Search result snippet",
                    "type": "text",
                    "content": content,
                }
            ],
        )
        save_page(page)
        pages.append(
            {
                "url": url,
                "title": page.title,
                "date": page.date,
                "trust_score": page.trust_score,
                "role": page.role,
                "sections": page.sections,
            }
        )
    return pages


def _firecrawl_scrape_markdown(url: str) -> str | None:
    api_key = os.getenv("FIRECRAWL_API_KEY")
    if not api_key:
        return None
    payload = json.dumps(
        {
            "url": url,
            "formats": [{"type": "markdown"}],
            "timeout": 15000,
        }
    ).encode("utf-8")
    request = urllib.request.Request(
        "https://api.firecrawl.dev/v2/scrape",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            result = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        LOGGER.warning(
            "Firecrawl scrape failed for %s (HTTP %s); using Tavily snippet.",
            url,
            error.code,
        )
        return None
    except (urllib.error.URLError, TimeoutError, ValueError, UnicodeDecodeError) as error:
        LOGGER.warning(
            "Firecrawl scrape failed for %s (%s); using Tavily snippet.",
            url,
            type(error).__name__,
        )
        return None
    if not isinstance(result, dict) or not result.get("success"):
        LOGGER.warning("Firecrawl scrape failed for %s; using Tavily snippet.", url)
        return None
    data = result.get("data")
    markdown = data.get("markdown") if isinstance(data, dict) else None
    if not isinstance(markdown, str) or not markdown.strip():
        LOGGER.warning("Firecrawl scrape returned no Markdown for %s; using Tavily snippet.", url)
        return None
    return markdown


@app.on_event("startup")
def startup() -> None:
    ensure_fixtures()


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "search_mode": "tavily" if os.getenv("TAVILY_API_KEY") else "fixtures"}


@app.get("/api/find")
def find(
    query: str = Query(min_length=1, max_length=300),
    role: str = "general",
    freshness: int | None = Query(default=None, ge=0, le=3650),
    limit: int = Query(default=10, ge=1, le=50),
) -> dict[str, Any]:
    ensure_fixtures()
    remote_pages = _tavily_search(query, limit) if os.getenv("TAVILY_API_KEY") else []
    with database() as db:
        rows = db.execute("SELECT * FROM pages").fetchall()
    pages = [
        {
            "url": row["url"],
            "title": row["title"],
            "date": row["published"],
            "trust_score": row["trust_score"],
            "role": row["role"],
            "sections": json.loads(row["sections_json"]),
        }
        for row in rows
    ]
    for page in remote_pages:
        if all(existing["url"] != page["url"] for existing in pages):
            pages.append(page)
    query_terms = tokenize(query)
    page_text = [
        " ".join(
            [page["title"]]
            + [str(section.get("content", "")) for section in page["sections"]]
        )
        for page in pages
    ]
    page_tokens = [tokenize(text) for text in page_text]
    lexical_scores = bm25(query_terms, page_tokens)
    max_lexical = max(lexical_scores, default=0) or 1
    today = date.today()
    ranked = []
    for page, lexical, terms in zip(pages, lexical_scores, page_tokens):
        try:
            published = date.fromisoformat(page["date"][:10])
        except ValueError:
            if freshness is not None:
                continue
            published = today
        age_days = max(0, (today - published).days)
        if freshness is not None and age_days > freshness:
            continue
        role_match = role.lower() in ("", "general", "any") or role.lower() in page["role"].lower()
        recency = math.exp(-age_days / 365)
        score = 0.65 * (lexical / max_lexical) + 0.2 * page["trust_score"] + 0.1 * recency + 0.05 * role_match
        matching = [term for term in dict.fromkeys(query_terms) if term in terms]
        reason = "Matches " + (", ".join(matching[:4]) if matching else "the query context")
        if role_match and role.lower() not in ("", "general", "any"):
            reason += f"; relevant to {role}"
        if age_days:
            reason += f"; dated {age_days} days ago"
        ranked.append(
            {
                "url": page["url"],
                "title": page["title"],
                "date": page["date"],
                "trust_score": round(float(page["trust_score"]), 2),
                "score": round(score, 4),
                "why_fits": reason,
            }
        )
    ranked.sort(key=lambda result: result["score"], reverse=True)
    return {
        "results": ranked[:limit],
        "provider": "tavily" if os.getenv("TAVILY_API_KEY") else "fixtures",
    }


def inspect_page(url: str, query: str = "", db_path: Path | str | None = None) -> dict[str, Any]:
    with database(db_path) as db:
        row = db.execute("SELECT * FROM pages WHERE url=?", (url,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="URL is not indexed. Search or add it first.")
    sections = json.loads(row["sections_json"])
    try:
        age_days = (date.today() - date.fromisoformat(row["published"][:10])).days
    except ValueError:
        age_days = 0
    warnings = []
    try:
        date.fromisoformat(row["published"][:10])
    except ValueError:
        warnings.append("Publication date is unavailable.")
    if row["trust_score"] < 0.6:
        warnings.append("Low source trust score; verify against a primary source.")
    if age_days > 365:
        warnings.append(f"Source is {age_days} days old.")
    if any(section.get("id") == "search-snippet" for section in sections):
        warnings.append("Only the Tavily search-result snippet is indexed; full page content is unavailable.")
    query_terms = set(tokenize(query))
    outline = []
    for section in sections:
        content = str(section.get("content", ""))
        matched = len(query_terms.intersection(tokenize(section.get("title", "") + " " + content)))
        outline.append(
            {
                "id": section["id"],
                "title": section["title"],
                "type": section.get("type", "text"),
                "relevance": matched,
            }
        )
    outline.sort(key=lambda item: item["relevance"], reverse=True)
    return {
        "url": row["url"],
        "title": row["title"],
        "date": row["published"],
        "trust_score": row["trust_score"],
        "outline": outline,
        "warnings": warnings,
    }


@app.get("/api/inspect")
def inspect(url: str, query: str = "") -> dict[str, Any]:
    ensure_fixtures()
    return inspect_page(url, query)


def get_slice(url: str, slice_id: str, db_path: Path | str | None = None) -> dict[str, Any]:
    with database(db_path) as db:
        row = db.execute("SELECT sections_json FROM pages WHERE url=?", (url,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="URL is not indexed.")
    sections = json.loads(row["sections_json"])
    section = next((item for item in sections if item["id"] == slice_id), None)
    if section is None:
        raise HTTPException(status_code=404, detail="Slice not found.")
    return {"url": url, "slice": section}


@app.get("/api/open")
def open_slice(url: str, slice_id: str) -> dict[str, Any]:
    return get_slice(url, slice_id)


@app.post("/api/pages", status_code=201)
def add_page(page: PageInput) -> dict[str, Any]:
    save_page(page)
    return {"url": page.url, "content_hash": _hash_sections(page.sections)}


@app.get("/", include_in_schema=False, response_model=None)
def frontend() -> FileResponse | dict[str, str]:
    index = FRONTEND_DIST / "index.html"
    if not index.is_file():
        return {"message": "Frontend is not built. Run: npm --prefix frontend run build"}
    return FileResponse(index)


if (FRONTEND_DIST / "assets").is_dir():
    app.mount(
        "/assets",
        StaticFiles(directory=FRONTEND_DIST / "assets"),
        name="frontend-assets",
    )
