# Wordly — design

Date: 2026-11-26. Status: approved approach and look (spike in `spike/app`).

## Why
DWDS has the best-known German dictionary, but its UI feels decades old. Wordly offers the same core content
(meanings, examples, forms, synonyms, etymology) from public data, with a modern, fast UI that works offline.
It's the same data family as `wort` (terminal) and Kindler's `/dictionary`, but its own web/mobile product.

## Goals
- Look up any German word (also inflected forms and spellings without umlauts: "Häuser", "ging", "strasse") and see
  a clean entry page: article in colour, IPA, audio, meanings with examples, synonyms/antonyms/English
  per meaning, a forms table, idioms, etymology and derived words.
- English → German reverse lookup (as in wort).
- Runs in any modern browser on desktop and phone. Installable (PWA) and fully usable offline after a one-tap
  data download.
- Static hosting on Cloudflare Pages: no server and no running cost.

## Non-goals (v1)
- Corpus features (Leipzig Corpora: frequency, more real sentences): deferred, not dropped.
- App store builds (Capacitor): later, on the same code.
- Browser add-on, user accounts, sync, ads.
- Search-engine indexing of every entry. A plain SPA is not indexed well. A later step could add a Cloudflare Pages
  Function that renders entry HTML from the same shards. *(My call: deferred; it changes hosting from purely
  static.)*

## Anti-goals
- A UI that looks dated or hand-rolled. Stick to shadcn/ui components and Tailwind, as in the spike.
- Slow first lookups: a lookup must not wait on a big download.
- Silent data loss offline: a half-finished download must not leave the app broken.

## Approaches considered
1. **Static site + JSON shards + PWA on Cloudflare Pages: chosen.** One codebase for web and mobile, nothing to run
   server-side, cached at the edge, works offline.
2. SQLite in the browser over HTTP range requests: better querying, but splitting the database around the 25 MiB
   per-file limit and storing it offline (OPFS) is complex. Not needed.
3. API on Workers + D1: quick, but offline would need a second data path. Rejected.

Framework: React + Vite + Tailwind v4 + shadcn/ui, chosen by the user over SvelteKit and over Web Awesome with
hand-written CSS.

## Decided
- **Hosting:** Cloudflare Pages, free plan (20,000 files per deployment, 25 MiB per file).
- **UI:** as in the spike (`spike/app/src/App.tsx`), the user approved this look: radix-nova preset, Geist +
  Newsreader serif, indigo primary, logo "Word**ly**" with "ly" in the primary colour, der/die/das in
  sky/rose/emerald, tabs Bedeutungen / Formen / Wendungen / Herkunft, "Auf einen Blick" side card, ⌘K and `/`
  search dialog, dark mode toggle.
- **Data sources:** kaikki.org German-edition raw JSONL (Wiktionary, CC BY-SA 4.0) + OpenThesaurus text dump
  (LGPL / CC BY-SA 4.0). Attribution in the footer and an About page.
- **Search key:** `fold()` exactly like wort's (lowercase, ä→ae, ö→oe, ü→ue, ß→ss, other Latin-1 accents
  dropped).

## Design

### Repo layout *(my call)*
```
tools/build_data.py     stdlib-only Python: raw dumps -> public data tree
tools/test_build_data.py
web/                    Vite + React app (moved from spike/app, spike/ deleted afterwards)
  public/data/          build output, git-ignored
.github/workflows/      ci.yml (PRs), deploy.yml (main + monthly)
```
Code licence GPL-3.0 like wort *(my call)*; data keeps its own licences (LICENSE-DATA).

### Data build (`tools/build_data.py <dewiktionary.jsonl.gz> <openthesaurus.zip> <outdir>`)
- Keep German (`lang_code == "de"`) entries that have senses and no `form-of` tag. Store each in the spike's
  compact shape (word, pos, gender, ipa, audio, hyph, senses with all examples, forms, syn, ant, en, expr,
  derived, etym). Use the spike's `build_spike.py` field mapping as the starting point. Only English
  translations are kept.
- OpenThesaurus: for each headword, the words in its synonym groups that are not already in the Wiktionary
  synonyms go into `ot` (shown as "Weitere Synonyme", with no meaning number).
- Proper-noun entries (Nachname, Toponym, Vorname, Eigenname) are kept but sort after common entries of the same
  word.
- Output under `<outdir>/<version>/`, where version = the Wiktionary snapshot date (e.g. `2026-11-01`):
  - `e/<prefix>.json`: entries grouped by `fold(word)`, `{ "<word>": [entry, ...] }`.
  - `k/<prefix>.json`: search keys `[[key, shown, word, note], ...]` for lemmas and their inflected forms
    (forms with spaces and `variant` forms are skipped; trailing `!` stripped). Notes: the POS, or "Form von X".
  - `en/<prefix>.json`: English → German keys, same format.
  - `manifest.json`: `{ version, sources: {wiktionary, openthesaurus}, e: [prefixes], k: [...], en: [...],
    bytes }`.
  - Prefixes are adaptive: start at 1 folded character and split a bucket into longer prefixes while it is
    larger than ~256 KB of JSON. Keys shorter than the prefix length stay in the shorter bucket. The client
    looks up the longest listed prefix of the folded query.
- `<outdir>/latest.json` = `{ "version": "<date>" }` (the only file that isn't cached forever).
- The script prints counts and total size. Expected: a few thousand files, well under 20,000. It fails the build
  if any file exceeds 20 MiB or the count exceeds 15,000.

### App
- **Routing:** path URLs `/w/<Wort>` (shareable), plus `/` (home) and `/about`. Cloudflare Pages SPA fallback via
  `public/_redirects`: `/* /index.html 200`. *(My call; the spike used `#/`.)*
- **Data access** (`src/lib/data.ts`): fetch `latest.json`, then `manifest.json`. `lookup(word)` loads the right
  `e/` shard (memory cache per shard). Search loads the `k/` shard (and `en/` in the English group) for the
  typed prefix: the German group first, then "Englisch → Deutsch". Exact key matches go first, then lemmas
  before forms, then shorter keys; 8 results per group. Unknown word: "Nichts gefunden" plus the nearest keys
  from the shard.
- **Entry page:** as in the spike. Fixes: on phones the "Auf einen Blick" card goes directly under the
  headword; OpenThesaurus "Weitere Synonyme" at the end of the Bedeutungen tab; strip ` ^(→ xx)` markers from
  the etymology; homograph switcher as in the spike.
- **Home:** hero + big search as in the spike. The chips become a fixed list of ~24 common words.
- **About page:** sources, snapshot dates (from the manifest), licences, offline download control.

### Offline (PWA)
- `vite-plugin-pwa` (Workbox, `generateSW`) precaches the app shell. A web manifest with name, icons and
  theme colour makes it installable.
- Runtime caching: `/data/<version>/**` cache-first (immutable); `latest.json` network-first.
- **"Offline verfügbar machen"** (About page and a header menu): reads the manifest, then fetches every shard into
  the Cache Storage cache `wordly-data-<version>` with 6 parallel requests. It shows progress (files and MB),
  skips files already cached (so it resumes) and calls `navigator.storage.persist()`. State is shown as "Offline
  bereit · Stand <date>".
- **Data updates:** when `latest.json` names a new version and the user had downloaded offline data, show a
  toast "Neue Daten verfügbar" → download the new version → then delete the old cache. Until then the old
  version keeps working.
- iOS note on the About page: add to the home screen, or Safari may delete offline data after 7 days unused.

### Headers (`public/_headers`)
- `/data/*/*`: `Cache-Control: public, max-age=31536000, immutable`
- `/data/latest.json`: `Cache-Control: no-cache`

### Build & deploy
- `deploy.yml`: on push to main, a monthly schedule and manual runs. It downloads fresh kaikki + OpenThesaurus;
  if a download fails, it falls back to the newest asset of wort's public `data-snapshots` GitHub release. Then it
  runs the build script, `npm ci && npm run build`, and `wrangler pages deploy web/dist` (secrets
  `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`). An `actions/cache` keyed on the raw files' sha256 skips the
  data rebuild when the dumps haven't changed.
- `ci.yml` on PRs: Python tests, `npm run lint`, `tsc`, vitest, `npm run build` on a small fixture data set.

### Testing
- Python: `fold()` vectors, sharding (splitting, the size limit, short keys), entry mapping on 3–4 fixture lines
  (noun, verb, adjective, form-of).
- One shared `fold` test-vector JSON used by both the Python tests and vitest (keeps JS and Python identical).
- vitest: shard choice for a query, search ranking, `senseSet`, forms-table helpers.
- Manual check before the first deploy: lookups in a production preview (`vite preview`), offline download, a
  lookup in airplane mode.

## Left to the builder
Exact Tailwind classes, component split, icons, the PWA icon artwork (simple "W" mark in the primary colour),
error and loading states, the exact prefix size threshold.

## Open (ask before first push/deploy)
- GitHub repo name/owner and the Cloudflare project name (wordly.pages.dev may be taken).
- "Wordly" is also used by an existing translation company (wordly.ai); fine for now, revisit before app stores.

## Change 2026-11-26: Workers static assets instead of Pages
The Cloudflare dashboard now lists Pages as legacy. Wordly deploys as a Worker with static assets only
(`web/wrangler.jsonc`, `wrangler deploy`): same free plan, file limits and custom domains, and the first deploy creates
the Worker. SPA fallback comes from `not_found_handling: "single-page-application"`, so `_redirects` was removed;
`_headers` works unchanged.
