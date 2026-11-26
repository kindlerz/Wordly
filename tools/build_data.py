#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Build Wordly's static data tree from the raw dumps.

usage: build_data.py <dewiktionary-YYYY-MM-DD.jsonl[.gz]> <openthesaurus.zip|.txt> <outdir>

Writes <outdir>/latest.json and <outdir>/<version>/{manifest.json, e/, k/, en/}:
  e/<n>.json   {"<word>": [entry, ...]}     entries (audio is relative to COMMONS unless it starts with http)
  k/<n>.json   [[shown, word, pos], ...]    German search keys; pos "" = inflected form of word
  en/<n>.json  [[shown, word, pos], ...]    English -> German keys
Each kind is sorted by fold(key) and cut into chunks of about LIMIT bytes, never
between equal keys. manifest[kind] lists each chunk's first folded key; the client
loads the last chunk whose first key <= its folded query.
"""
import gzip
import hashlib
import json
import os
import re
import shutil
import sys
import zipfile

LIMIT = 256 * 1024
MAX_FILES = 15000
MAX_FILE = 20 * 1024 * 1024

GENDER = {"masculine": "der", "feminine": "die", "neuter": "das"}
TAGS = {  # from wort's build-db.py
    "colloquial": "ugs.", "transitive": "transitiv", "intransitive": "intransitiv",
    "figurative": "übertragen", "outdated": "veraltend", "archaic": "veraltet",
    "Austrian German": "österr.", "historical": "historisch", "reflexive": "reflexiv",
    "derogatory": "abwertend", "pejorative": "abwertend", "no-plural": "ohne Plural",
    "regional": "regional", "rare": "selten", "Swiss Standard German": "schweiz.",
    "literary": "literarisch", "gehoben": "gehoben", "casual": "salopp",
    "jargon": "Jargon", "Germany": "bundesdt.", "humorous": "scherzhaft",
    "jocular": "scherzhaft", "formal": "förmlich", "North German": "norddt.",
    "South German": "süddt.", "South-German": "süddt.", "Bavarian": "bairisch",
    "Swabian": "schwäbisch", "Alemannic": "alemannisch", "impolite": "derb",
    "vulgar": "vulgär", "impersonal": "unpersönlich", "plural-only": "nur Plural",
    "poetic": "dichterisch", "slang": "Slang", "with-dative": "mit Dativ",
    "with-accusative": "mit Akkusativ", "geography": "Geografie", "physics": "Physik",
    "geometry": "Geometrie", "finance": "Finanzwesen", "law": "Recht",
}
CASES = {"nominative": "n", "genitive": "g", "dative": "d", "accusative": "a"}
FORM_CODES = {("past",): "pt", ("subjunctive-ii",): "k2", ("imperative", "singular"): "is",
              ("imperative", "plural"): "ip", ("participle-2", "perfect"): "pp", ("auxiliary", "perfect"): "aux",
              ("participle", "present", "active"): "pa", ("positive",): "pos", ("comparative",): "cmp",
              ("superlative",): "sup"}
PERSON = {"ich": "p1", "du": "p2", "er": "p3"}


def form_code(x):
    """Code of a form the entry page shows (ns..ap = case+number, p1-p3 = present tense, ...), else None.
    The other forms only go into the search keys."""
    t, pron = tuple(x.get("tags", [])), x.get("pronouns", [])
    if t == ("present",):
        return next((PERSON[p] for p in pron if p in PERSON), None)
    if len(t) == 2 and t[0] in CASES and t[1] in ("singular", "plural"):
        return CASES[t[0]] + t[1][0]
    return FORM_CODES.get(t)


def forms_table(d):
    out = {}
    for x in d.get("forms", []):
        c = form_code(x)
        if c and x.get("form"):
            vals = out.setdefault(c, [])
            if x["form"] not in vals:
                vals.append(x["form"])
    return {c: " / ".join(v) for c, v in out.items()}


COMMONS = "https://upload.wikimedia.org/wikipedia/commons/"


PROPER = re.compile(r"Nachname|Toponym|Eigenname|Vorname")

FOLD_LAT = ["a", "a", "a", "a", "ae", "a", "ae", "c", "e", "e", "e", "e", "i", "i", "i", "i",
            "d", "n", "o", "o", "o", "o", "oe", None, "o", "u", "u", "u", "ue", "y", "th", "y"]


def fold(s):
    """Search key, same as wort's: lowercase, ä/ö/ü -> ae/oe/ue, ß -> ss, other Latin-1 accents dropped."""
    out = []
    for c in s:
        if "A" <= c <= "Z" or ("\xc0" <= c <= "\xde" and c != "\xd7"):
            c = chr(ord(c) + 32)
        if c == "\xdf":
            c = "ss"
        elif "\xe0" <= c <= "\xff" and FOLD_LAT[ord(c) - 0xE0]:
            c = FOLD_LAT[ord(c) - 0xE0]
        out.append(c)
    return "".join(out)


def clean(s):
    return " ".join(s.split())


def labels(x):
    out = [TAGS[t] for t in x.get("tags", []) if t in TAGS] + [r for r in x.get("raw_tags", []) if r]
    return list(dict.fromkeys(out))


def strip_refs(t):
    """Drop wiktextract's superscript markers: "Straße ^([1])" -> "Straße", "hūs ^(→ goh)" -> "hūs"."""
    return clean(re.sub(r"\s*\^\([^)]*\)", "", t))


def rel(items):
    return [{"w": clean(i["word"]), "s": i.get("sense_index", ""), "l": labels(i)} for i in items if i.get("word")]


def map_entry(d):
    """Compact entry for a German lemma, or None (other language, form-of, no glosses)."""
    if d.get("lang_code") != "de" or "form-of" in d.get("tags", []):
        return None
    senses = [s for s in d.get("senses", []) if s.get("glosses")]
    if not senses:
        return None
    snd = d.get("sounds", [])
    return {
        "word": d["word"],
        "pos": d.get("pos_title") or d.get("pos", ""),
        "gender": [GENDER[t] for t in d.get("tags", []) if t in GENDER],
        "ipa": [s["ipa"] for s in snd if s.get("ipa")][:2],
        "audio": next((s["mp3_url"].removeprefix(COMMONS) for s in snd if s.get("mp3_url")), None),
        "hyph": "·".join(d["hyphenations"][0].get("parts", [])) if d.get("hyphenations") else "",
        "senses": [{"i": s.get("sense_index", ""), "g": [strip_refs(g) for g in s["glosses"]], "l": labels(s),
                    "ex": [{"t": e["text"], "b": e.get("bold_text_offsets", []), "r": e.get("ref", "")}
                           for e in s.get("examples", []) if e.get("text")]}
                   for s in senses],
        "forms": forms_table(d),
        "syn": rel(d.get("synonyms", [])),
        "ant": rel(d.get("antonyms", [])),
        "en": [{"w": t["word"], "s": t.get("sense_index", "")}
               for t in d.get("translations", []) if t.get("lang_code") == "en" and t.get("word")],
        "expr": [{"w": x["word"], "n": x.get("note", ""), "s": x.get("sense_index", "")}
                 for x in d.get("expressions", []) if x.get("word")],
        "derived": [x["word"] for x in d.get("derived", []) if x.get("word")],
        "etym": [strip_refs(t) for t in d.get("etymology_texts", [])],
        "ot": [],
    }


def redirects(d):
    """Lemmas a form-of / alt-of record points to."""
    out = []
    for s in d.get("senses", []):
        for f in s.get("form_of", []) + s.get("alt_of", []):
            if f.get("word") and clean(f["word"]) not in out:
                out.append(clean(f["word"]))
    return out


def ot_norm(term):
    return clean(re.sub(r"\([^)]*\)", " ", term))


def read_ot(lines):
    """OpenThesaurus text lines -> word -> other words of its synonym groups (labels dropped)."""
    out = {}
    for line in lines:
        if not line or line.startswith("#"):
            continue
        terms = [t for t in (ot_norm(x) for x in line.split(";")) if t]
        for t in terms:
            lst = out.setdefault(t, [])
            for o in terms:
                if o != t and o not in lst:
                    lst.append(o)
    return out


def chunk(items, limit, key=lambda k: k):
    """{item_key: value} -> [(first folded key, {item_key: value})], sorted by key(item_key),
    each part about limit bytes, equal keys never split."""
    out, part, size, last = [], {}, 0, None
    for k in sorted(items, key=lambda k: (key(k), k)):
        fk = key(k)
        n = len(json.dumps({k: items[k]}, ensure_ascii=False).encode())
        if part and size + n > limit and fk != last:
            out.append((key(next(iter(part))), part))
            part, size = {}, 0
        part[k] = items[k]
        size += n
        last = fk
    if part:
        out.append((key(next(iter(part))), part))
    return out


def date_of(path):
    m = re.search(r"\d{4}-\d{2}-\d{2}", os.path.basename(path))
    return m.group(0) if m else "dev"


def read_ot_file(path):
    if path.endswith(".zip"):
        with zipfile.ZipFile(path) as z:
            return read_ot(z.read("openthesaurus.txt").decode("utf-8").splitlines())
    with open(path, encoding="utf-8") as f:
        return read_ot(f.read().splitlines())


def input_hash(*paths):
    """First 8 hex of sha256 over the inputs and this script: new content always gets a new version."""
    h = hashlib.sha256()
    for p in paths:
        with open(p, "rb") as f:
            for block in iter(lambda: f.read(1 << 20), b""):
                h.update(block)
    return h.hexdigest()[:8]


def main(argv):
    raw, ot_path, outdir = argv
    # data URLs are cached as immutable, so the version must change whenever the content can
    version = date_of(raw) + "-" + input_hash(raw, ot_path, os.path.abspath(__file__))
    ot = read_ot_file(ot_path)

    entries, pending, all_forms = {}, [], {}  # word -> [entry]; (form, lemma) from form-of records; word -> forms
    opener = gzip.open if raw.endswith(".gz") else open
    with opener(raw, "rt", encoding="utf-8") as f:
        for line in f:
            if '"lang_code": "de"' not in line and '"lang_code":"de"' not in line:
                continue
            d = json.loads(line)
            if d.get("lang_code") != "de" or not d.get("word"):
                continue
            e = map_entry(d)
            if e:
                entries.setdefault(e["word"], []).append(e)
                forms = all_forms.setdefault(e["word"], [])
                for x in d.get("forms", []):
                    form = x.get("form", "").rstrip("!")
                    if form and " " not in form and "variant" not in x.get("tags", []) and form not in forms:
                        forms.append(form)
            elif "form-of" in d.get("tags", []):
                pending += [(d["word"], w) for w in redirects(d)]

    keys, en = {}, {}
    seen_k, seen_en = set(), set()

    def add(table, seen, row):
        k = fold(row[0])
        if k and (k, row[1]) not in seen:  # one row per key and lemma
            seen.add((k, row[1]))
            table.setdefault(k, []).append(row)

    for word, lst in entries.items():
        lst.sort(key=lambda e: bool(PROPER.search(e["pos"])))
        for e in lst:
            add(keys, seen_k, [word, word, e["pos"]])
            syn = {s["w"] for s in e["syn"]} | {word}
            e["ot"] = [w for w in ot.get(word, []) if w not in syn]
            for t in e["en"]:
                add(en, seen_en, [t["w"], word, e["pos"]])
    for word, forms in all_forms.items():
        for form in forms:
            add(keys, seen_k, [form, word, ""])
    for form, lemma in pending:
        if lemma in entries:
            add(keys, seen_k, [form, lemma, ""])

    base = os.path.join(outdir, version)
    shutil.rmtree(base, ignore_errors=True)
    manifest = {"version": version, "sources": {"wiktionary": date_of(raw), "openthesaurus": date_of(ot_path)}}
    files = total = 0
    for kind, items, keyfn in (("e", entries, fold), ("k", keys, lambda k: k), ("en", en, lambda k: k)):
        parts = chunk(items, LIMIT, key=keyfn)
        os.makedirs(os.path.join(base, kind))
        for i, (_, part) in enumerate(parts):
            body = part if kind == "e" else [r for rows in part.values() for r in rows]
            data = json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode()
            if len(data) > MAX_FILE:
                sys.exit("%s/%d is %d bytes, over %d" % (kind, i, len(data), MAX_FILE))
            with open(os.path.join(base, kind, "%d.json" % i), "wb") as f:
                f.write(data)
            total += len(data)
        manifest[kind] = [st for st, _ in parts]
        files += len(parts)
    if files > MAX_FILES:
        sys.exit("%d files, over %d" % (files, MAX_FILES))
    manifest.update(files=files, bytes=total)
    with open(os.path.join(base, "manifest.json"), "w") as f:
        json.dump(manifest, f, separators=(",", ":"))
    with open(os.path.join(outdir, "latest.json"), "w") as f:
        json.dump({"version": version}, f)
    print("%s: %d words, %d German keys, %d English keys, %d files, %.1f MB"
          % (version, len(entries), sum(map(len, keys.values())), sum(map(len, en.values())), files, total / 1e6))


if __name__ == "__main__":
    main(sys.argv[1:])
