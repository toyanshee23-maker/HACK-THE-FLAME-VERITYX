import sqlite3
import tempfile
import unittest
from pathlib import Path

from app import PageInput, bm25, database, get_slice, inspect_page, save_page, tokenize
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


if __name__ == "__main__":
    unittest.main()
