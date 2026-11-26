import gzip
import json
import os
import shutil
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_data as bd  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIX = os.path.join(ROOT, "tests", "fixtures")


def fixture_lines():
    with open(os.path.join(FIX, "mini.jsonl"), encoding="utf-8") as f:
        return [json.loads(line) for line in f]


def chunk_for(starts, key):
    """Index of the last chunk whose start key <= key (what the client does)."""
    i = 0
    for n, st in enumerate(starts):
        if st <= key:
            i = n
    return i


class FoldTest(unittest.TestCase):
    def test_fold_vectors(self):
        with open(os.path.join(ROOT, "tests", "fold_vectors.json"), encoding="utf-8") as f:
            for raw, want in json.load(f):
                self.assertEqual(bd.fold(raw), want, raw)


class MapTest(unittest.TestCase):
    def test_map_entry_noun(self):
        e = bd.map_entry(fixture_lines()[0])
        self.assertEqual(e["word"], "Haus")
        self.assertEqual(e["gender"], ["das"])
        self.assertEqual(e["ipa"], ["[haʊ̯s]"])
        self.assertEqual(e["audio"], "https://example.org/De-Haus.mp3")
        self.assertEqual(e["forms"], {"ns": "Haus", "np": "Häuser", "gs": "Hauses"})
        self.assertEqual(e["en"], [{"w": "house", "s": "1"}, {"w": "family", "s": "2"}])
        self.assertEqual(e["senses"][1]["l"], ["ugs."])
        self.assertEqual(e["senses"][0]["ex"][0], {"t": "Das Haus steht.", "b": [[4, 8]], "r": ""})
        self.assertEqual(e["etym"], ["althochdeutsch hūs"])

    def test_gloss_markers_stripped(self):
        d = dict(fixture_lines()[0], senses=[{"sense_index": "2", "glosses": ["eine Straße ^([1]), mit Gehwegen"]}])
        self.assertEqual(bd.map_entry(d)["senses"][0]["g"], ["eine Straße, mit Gehwegen"])

    def test_form_of_skipped(self):
        lines = fixture_lines()
        self.assertIsNone(bd.map_entry(lines[1]))           # Häusern, form-of
        self.assertIsNone(bd.map_entry(lines[8]))           # no glosses
        self.assertIsNone(bd.map_entry(lines[9]))           # English entry
        self.assertEqual(bd.redirects(lines[1]), ["Haus"])

    def test_read_ot(self):
        with open(os.path.join(FIX, "ot.txt"), encoding="utf-8") as f:
            ot = bd.read_ot(f.read().splitlines())
        self.assertEqual(ot["Haus"], ["Gebäude", "Bau", "Bauwerk"])
        self.assertEqual(ot["schön"], ["hübsch", "ansehnlich"])
        self.assertEqual(ot["gehen"], ["laufen", "bewegen"])


class ChunkTest(unittest.TestCase):
    def test_chunks_split_by_size(self):
        items = {"ab%03d" % i: "x" * 20 for i in range(300)}
        out = bd.chunk(items, 2000)
        self.assertGreater(len(out), 3)
        starts = [st for st, _ in out]
        self.assertEqual(starts, sorted(starts))
        for k in items:
            self.assertIn(k, out[chunk_for(starts, k)][1])
        for st, part in out:
            self.assertLessEqual(len(json.dumps(part)), 2000 + 100, st)

    def test_collisions_share_chunk(self):
        items = {"st%03d" % i: "x" * 20 for i in range(300)}
        items.update({"Straße": "y" * 1500, "Strasse": "z" * 1500})
        out = bd.chunk(items, 2000, key=bd.fold)
        part = out[chunk_for([st for st, _ in out], "strasse")][1]
        self.assertIn("Straße", part)
        self.assertIn("Strasse", part)

    def test_form_whitelist(self):
        d = dict(fixture_lines()[0])
        d["forms"] = d["forms"] + [{"form": "schöner", "tags": ["positive", "nominative", "strong", "singular", "masculine"]}]
        fs = bd.map_entry(d)["forms"].values()
        self.assertIn("Häuser", fs)
        self.assertNotIn("schöner", fs)
        self.assertNotIn("Haues", fs)

    def test_verb_and_audio_codes(self):
        e = bd.map_entry(fixture_lines()[2])
        self.assertEqual(e["forms"], {"p1": "gehe", "pt": "ging", "is": "geh!"})
        d = dict(fixture_lines()[0], sounds=[{"mp3_url": bd.COMMONS + "transcoded/7/7e/x.mp3"}])
        self.assertEqual(bd.map_entry(d)["audio"], "transcoded/7/7e/x.mp3")


class CliTest(unittest.TestCase):
    def test_cli_tree(self):
        tmp = tempfile.mkdtemp()
        try:
            raw = os.path.join(tmp, "dewiktionary-2026-11-01.jsonl.gz")
            with open(os.path.join(FIX, "mini.jsonl"), "rb") as src, gzip.open(raw, "wb") as dst:
                dst.write(src.read())
            out = os.path.join(tmp, "out")
            bd.main([raw, os.path.join(FIX, "ot.txt"), out])

            with open(os.path.join(out, "latest.json")) as f:
                version = json.load(f)["version"]
            self.assertRegex(version, r"^2026-11-01-[0-9a-f]{8}$")
            base = os.path.join(out, version)
            with open(os.path.join(base, "manifest.json")) as f:
                man = json.load(f)
            self.assertEqual(man["version"], version)
            self.assertEqual(man["sources"]["wiktionary"], "2026-11-01")

            # different input, same date: a different version, so cached chunks never mix
            ot2 = os.path.join(tmp, "ot2.txt")
            with open(ot2, "w", encoding="utf-8") as f:
                f.write("Haus;Heim\n")
            bd.main([raw, ot2, os.path.join(tmp, "out2")])
            with open(os.path.join(tmp, "out2", "latest.json")) as f:
                self.assertNotEqual(json.load(f)["version"], version)
            for kind in ("e", "k", "en"):
                for i in range(len(man[kind])):
                    self.assertTrue(os.path.exists(os.path.join(base, kind, "%d.json" % i)))

            def load(kind, key):
                with open(os.path.join(base, kind, "%d.json" % chunk_for(man[kind], key)), encoding="utf-8") as f:
                    return json.load(f)

            mann = load("e", "mann")["Mann"]
            self.assertEqual([x["pos"] for x in mann], ["Substantiv", "Nachname"])  # names last
            self.assertEqual(load("e", "haus")["Haus"][0]["ot"], ["Bau", "Bauwerk"])  # Gebäude already in syn
            rows = load("k", "haeuser")
            self.assertIn(["Haus", "Haus", "Substantiv"], rows)
            self.assertIn(["Häuser", "Haus", ""], rows)
            self.assertIn(["Häusern", "Haus", ""], load("k", "haeusern"))
            self.assertIn(["ging", "gehen", ""], load("k", "ging"))
            self.assertIn(["geh", "gehen", ""], load("k", "geh"))
            self.assertFalse(any(r[0] in ("Haues", "gegangen sein") for r in rows))
            self.assertIn(["house", "Haus", "Substantiv"], load("en", "house"))
            self.assertEqual(man["files"], sum(len(man[k]) for k in ("e", "k", "en")))
        finally:
            shutil.rmtree(tmp)


if __name__ == "__main__":
    unittest.main()
