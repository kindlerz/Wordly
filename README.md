# Wordly

A modern German dictionary for the browser that also works offline. Meanings,
examples, forms, synonyms, etymology and English, built from Wiktionary and
OpenThesaurus.

## Requirements
- Python 3.10+ (data build, stdlib only)
- Node.js 22+

## Getting started
```sh
# build the data from the raw dumps
python3 tools/build_data.py <dewiktionary-YYYY-MM-DD.jsonl.gz> <openthesaurus.zip> web/public/data
cd web && npm install && npm run dev
```

## License
Code: GPL-3.0 ([LICENSE](LICENSE)). Data: CC BY-SA 4.0 ([LICENSE-DATA](LICENSE-DATA)).
