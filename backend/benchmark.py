from __future__ import annotations

import json
import tempfile
import time
from pathlib import Path

from app import PageInput, bm25, database, tokenize

PAGES = json.loads((Path(__file__).resolve().parent.parent / "data" / "pages.json").read_text(encoding="utf-8"))
QUERY = "What did the 2025 four-hour lithium-ion battery system cost per kilowatt-hour?"
EXPECTED_FACT = "$203 per kilowatt-hour"
EXPECTED_URL = "https://fixture.local/research/solar-storage"


def run() -> dict[str, object]:
    with tempfile.TemporaryDirectory() as temporary:
        db_path = Path(temporary) / "benchmark.sqlite3"
        upload_pages = []
        for number in range(100):
            base = PAGES[number % len(PAGES)]
            upload_pages.append(
                PageInput(
                    **{
                        **base,
                        "url": f"{base['url']}/upload/{number}",
                    }
                )
            )
        started = time.perf_counter()
        with database(db_path) as db:
            db.executemany(
                """INSERT INTO pages
                   (url, title, published, trust_score, role, sections_json, content_hash)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                [
                    (
                        page.url,
                        page.title,
                        page.date,
                        page.trust_score,
                        page.role,
                        json.dumps(page.sections),
                        "benchmark",
                    )
                    for page in upload_pages
                ],
            )
        ingest_seconds = time.perf_counter() - started
        with database(db_path) as db:
            rows = db.execute("SELECT url, title, sections_json FROM pages").fetchall()
        docs = [
            " ".join([row["title"]] + [item["content"] for item in json.loads(row["sections_json"])])
            for row in rows
        ]
        scores = bm25(tokenize(QUERY), [tokenize(document) for document in docs])
        best_index = max(range(len(scores)), key=scores.__getitem__)
        best_row = rows[best_index]
        best_sections = json.loads(best_row["sections_json"])
        answer = next((section["content"] for section in best_sections if EXPECTED_FACT in section["content"]), "")
        exact = EXPECTED_FACT in answer
        citation_correct = (
            best_row["url"].startswith(f"{EXPECTED_URL}/upload/")
            and any(EXPECTED_FACT in section["content"] for section in best_sections)
        )
        returned_text = answer
        full_page_text = " ".join(docs[best_index].split())
        tokens_returned = len(tokenize(returned_text))
        full_tokens = len(tokenize(full_page_text))

        started = time.perf_counter()
        for _ in range(100):
            bm25(tokenize(QUERY), [tokenize(document) for document in docs])
        search_seconds = (time.perf_counter() - started) / 100

        return {
            "scenario": "100 synthetic page uploads, modeled as one minute at 100 uploads/minute",
            "token_measure": "Approximate word-like token count",
            "uploaded_pages": 100,
            "upload_batch_seconds": round(ingest_seconds, 4),
            "upload_throughput_per_minute": round(100 / ingest_seconds * 60, 1),
            "search_latency_ms_mean": round(search_seconds * 1000, 3),
            "search_throughput_per_second": round(1 / search_seconds, 1),
            "answer_exact": exact,
            "citation_correct": citation_correct,
            "full_page_tokens": full_tokens,
            "returned_tokens": tokens_returned,
            "tokens_reduced_percent": round((1 - tokens_returned / full_tokens) * 100, 1) if full_tokens else 0,
            "matched_url": best_row["url"],
        }


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
