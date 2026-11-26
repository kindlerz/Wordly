# Wordly

A modern German dictionary for the browser that also works offline. Meanings,
examples, forms, synonyms, etymology and English, built from Wiktionary and
OpenThesaurus.

Live: https://wordly.kasra-mp.workers.dev

## Requirements
- Python 3.10+ (data build, standard library only)
- Node.js 22+
- `curl`
- About 3 GB free RAM and 1 GB disk for the data build

## Getting started

```sh
git clone https://github.com/kindlerz/Wordly.git
cd Wordly

# 1. Download the two raw dumps (~300 MB) into data/raw/
tools/fetch_raw.sh data/raw

# 2. Build the dictionary data (~4 min) into web/public/data/
python3 tools/build_data.py data/raw/dewiktionary-*.jsonl.gz data/raw/openthesaurus-*.zip web/public/data

# 3. Run the app
cd web
npm install
npm run dev        # open the URL it prints, e.g. http://localhost:5173
```

`tools/fetch_raw.sh` downloads these files and names them with today's date:

| Source | URL |
|---|---|
| Wiktionary (German edition, via kaikki.org) | https://kaikki.org/dewiktionary/raw-wiktextract-data.jsonl.gz |
| OpenThesaurus | https://www.openthesaurus.de/export/OpenThesaurus-Textversion.zip |

You can also download them by hand. `build_data.py` takes the date from the
Wiktionary file name, so keep the `dewiktionary-YYYY-MM-DD.jsonl.gz` pattern.
If a download fails, the script falls back to the last snapshot in
[wort](https://github.com/kasramp/wort)'s `data-snapshots` release; that
fallback needs the [GitHub CLI](https://cli.github.com/) (`gh`).

Offline mode only works in a production build: `npm run build && npx vite preview`.

## Tests
```sh
python3 -m unittest tools/test_build_data.py
cd web && npm test
```

## License
Code: GPL-3.0 ([LICENSE](LICENSE)). Data: CC BY-SA 4.0 ([LICENSE-DATA](LICENSE-DATA)).
