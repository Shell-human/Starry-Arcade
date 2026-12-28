"""Keep the public tile keys, the per-game guides and their code links aligned."""
import re
import unittest
from pathlib import Path
from games import CATALOG

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"


class GameGuides(unittest.TestCase):
    def test_catalog_coverage(self):
        expected = {key for game in CATALOG for key in game.get("subgames", [game["id"]])}
        guides = {p.parent.name for p in (DOCS / "games").glob("*/README.md")}
        lobby = (ROOT / "static/js/lobby.js").read_text(encoding="utf-8")
        tiles = re.findall(r"""^\s*(\w+):\s*\[\s*["']([^"']+)["']""", lobby.split("const icons")[0], re.M)
        self.assertEqual(expected, guides)
        self.assertCountEqual(expected, [key for key, title in tiles])
        index = (DOCS / "README.md").read_text(encoding="utf-8")
        self.assertCountEqual(expected, re.findall(r"\]\(games/(\w+)/README.md\)", index))
        for key, title in tiles:
            with self.subTest(game=key):
                doc = (DOCS / "games" / key / "README.md").read_text(encoding="utf-8")
                self.assertIn(key, doc.splitlines()[0])
                self.assertIn(title, doc.splitlines()[0])
                self.assertIn(f"[{title}](games/{key}/README.md)", index)
                self.assertIn("](../../README.md)", doc)

    def test_local_links(self):
        for doc in [ROOT / "README.md", *DOCS.rglob("*.md")]:
            for link in re.findall(r"\]\(([^)]+)\)", doc.read_text(encoding="utf-8")):
                if link.startswith(("http://", "https://", "#")):
                    continue
                with self.subTest(document=str(doc.relative_to(ROOT)), link=link):
                    target = (doc.parent / link.split("#")[0]).resolve()
                    self.assertTrue(target.is_relative_to(ROOT))
                    self.assertTrue(target.is_file())
