import json
import os
import sqlite3
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import MagicMock, patch

from app import (
    PageInput,
    _firecrawl_scrape_markdown,
    _tavily_search,
    bm25,
    database,
    get_slice,
    inspect_page,
    save_page,
    tokenize,
)
from benchmark import run as run_benchmark
from fastapi import HTTPException


class SearchTests(unittest.TestCase):
    def test_bm25_prefers_relevant_document(self):
        scores = bm25(tokenize("battery cost"), [tokenize("battery cost fell"), tokenize("web accessibility labels")])
        self.assertGreater(scores[0], scores[1])

    def test_inspect_returns_outline_and_open_returns_only_selected_slice(self):
        with tempfile.TemporaryDirectory() as temporary:
            db_path = Path(temporary) / "test.sqlite3"
            page = PageInput(
                url="https://test.local/page",
                title="Test page",
                date="2026-01-01",
                trust_score=0.9,
                role="test",
                sections=[
                    {"id": "fact", "title": "Fact", "type": "text", "content": "The exact answer is 42."},
                    {"id": "other", "title": "Other", "type": "text", "content": "Not requested."},
                ],
            )
            save_page(page, db_path)
            outline = inspect_page(page.url, "exact answer", db_path)
            self.assertEqual(outline["outline"][0]["id"], "fact")
            self.assertNotIn("content", outline["outline"][0])
            selected = get_slice(page.url, "fact", db_path)
            self.assertEqual(selected["slice"]["content"], "The exact answer is 42.")
            self.assertNotIn("other", selected["slice"]["content"])

    def test_unknown_slice_is_not_returned(self):
        with tempfile.TemporaryDirectory() as temporary:
            db_path = Path(temporary) / "test.sqlite3"
            page = PageInput(
                url="https://test.local/page",
                title="Test page",
                date="2026-01-01",
                trust_score=0.9,
                role="test",
                sections=[{"id": "fact", "title": "Fact", "type": "text", "content": "42"}],
            )
            save_page(page, db_path)
            with self.assertRaises(HTTPException) as error:
                get_slice(page.url, "missing", db_path)
            self.assertEqual(error.exception.status_code, 404)

    def test_database_connections_close_after_query(self):
        with tempfile.TemporaryDirectory() as temporary:
            db_path = Path(temporary) / "test.sqlite3"
            with database(db_path) as db:
                db.execute("SELECT 1")
            with self.assertRaises(sqlite3.ProgrammingError):
                db.execute("SELECT 1")

    def test_benchmark_meets_answer_citation_and_token_reduction_targets(self):
        metrics = run_benchmark()
        self.assertTrue(metrics["answer_exact"])
        self.assertTrue(metrics["citation_correct"])
        self.assertGreaterEqual(metrics["tokens_reduced_percent"], 70)


class FirecrawlTests(unittest.TestCase):
    @staticmethod
    def response(payload):
        response = MagicMock()
        response.__enter__.return_value.read.return_value = json.dumps(payload).encode("utf-8")
        return response

    def test_firecrawl_scrape_returns_markdown(self):
        response = self.response(
            {"success": True, "data": {"markdown": "# Extracted page\n\nUseful content."}}
        )
        with patch.dict(os.environ, {"FIRECRAWL_API_KEY": "fc-test"}):
            with patch("app.urllib.request.urlopen", return_value=response) as urlopen:
                markdown = _firecrawl_scrape_markdown("https://example.com/page")

        self.assertEqual(markdown, "# Extracted page\n\nUseful content.")
        request = urlopen.call_args.args[0]
        self.assertEqual(request.get_header("Authorization"), "Bearer fc-test")
        self.assertEqual(json.loads(request.data)["formats"], [{"type": "markdown"}])
        self.assertEqual(urlopen.call_args.kwargs["timeout"], 20)

    def test_firecrawl_scrape_failure_returns_none(self):
        error = urllib.error.HTTPError(
            "https://api.firecrawl.dev/v2/scrape",
            429,
            "Too Many Requests",
            None,
            None,
        )
        with patch.dict(os.environ, {"FIRECRAWL_API_KEY": "fc-test"}):
            with patch("app.urllib.request.urlopen", side_effect=error):
                markdown = _firecrawl_scrape_markdown("https://example.com/page")

        self.assertIsNone(markdown)

    def test_firecrawl_missing_api_key_returns_none_without_request(self):
        with patch.dict(os.environ, {}, clear=True):
            with patch("app.urllib.request.urlopen") as urlopen:
                markdown = _firecrawl_scrape_markdown("https://example.com/page")

        self.assertIsNone(markdown)
        urlopen.assert_not_called()

    def test_tavily_search_falls_back_to_snippet_when_firecrawl_fails(self):
        tavily_response = self.response(
            {
                "results": [
                    {
                        "url": "https://example.com/page",
                        "title": "Example",
                        "content": "Original Tavily snippet.",
                        "published_date": "2026-01-01",
                    }
                ]
            }
        )
        with patch.dict(os.environ, {"TAVILY_API_KEY": "tvly-test"}):
            with patch("app.urllib.request.urlopen", return_value=tavily_response):
                with patch("app._firecrawl_scrape_markdown", return_value=None):
                    with patch("app.save_page") as save_page_mock:
                        pages = _tavily_search("example", 10)

        saved_page = save_page_mock.call_args.args[0]
        self.assertEqual(saved_page.sections[0]["id"], "search-snippet")
        self.assertEqual(saved_page.sections[0]["content"], "Original Tavily snippet.")
        self.assertEqual(pages[0]["sections"][0]["content"], "Original Tavily snippet.")


if __name__ == "__main__":
    unittest.main()
