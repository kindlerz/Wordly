import { fold } from "./fold"

export type Ex = { t: string; b: [number, number][]; r: string }
export type Sense = { i: string; g: string[]; l: string[]; ex: Ex[] }
export type Rel = { w: string; s: string; l?: string[] }
export type Entry = {
  word: string; pos: string; gender: string[]; ipa: string[]; audio: string | null; hyph: string
  senses: Sense[]; forms: Record<string, string>
  syn: Rel[]; ant: Rel[]; en: Rel[]; expr: { w: string; n: string; s: string }[]; derived: string[]; etym: string[]; ot: string[]
}
/** A search key row. pos "" means: an inflected form of `word`. */
export type Key = { shown: string; word: string; pos: string }
export type Manifest = {
  version: string; sources: { wiktionary: string; openthesaurus: string }
  e: string[]; k: string[]; en: string[]; files: number; bytes: number
}
type Row = Key & { key: string }

export const DATA = "/data"
const PROPER = /Nachname|Toponym|Eigenname|Vorname/
export const PIN = "wordly-offline" // localStorage: version whose full offline download finished
const PER_GROUP = 8
const MAX_SPILL = 3 // chunks a prefix search may read

/** Index of the last chunk whose first key <= key, or -1. */
export function chunkIndex(starts: string[], key: string): number {
  let lo = 0, hi = starts.length - 1, ans = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (starts[mid] <= key) { ans = mid; lo = mid + 1 } else hi = mid - 1
  }
  return ans
}

function rank(q: string, k: string) {
  return (a: Row, b: Row) =>
    +(a.shown !== q) - +(b.shown !== q) || +(a.key !== k) - +(b.key !== k) ||
    +(a.pos === "") - +(b.pos === "") || a.key.length - b.key.length || a.shown.localeCompare(b.shown, "de")
}

/** `pinned` returns the version of a finished offline download; it wins over latest.json until updated. */
export function createStore(fetcher: typeof fetch = (...a) => fetch(...a), base = DATA, pinned: () => string | null = () => null) {
  let manifest: Promise<Manifest> | undefined
  const chunks = new Map<string, Promise<unknown>>()

  const getJson = async (url: string) => {
    const r = await fetcher(url)
    if (!r.ok) throw new Error(`${url}: ${r.status}`)
    return r.json()
  }
  const latest = () => getJson(`${base}/latest.json`).then(l => getJson(`${base}/${l.version}/manifest.json`))
  const getManifest = (): Promise<Manifest> => manifest ??= (async () => {
    const pin = pinned()
    // a pinned version normally comes from the offline cache; if it is gone (cache cleared, hard reload), use latest
    return pin ? getJson(`${base}/${pin}/manifest.json`).catch(latest) : latest()
  })().catch(err => { manifest = undefined; throw err })
  const chunk = <T,>(kind: string, i: number): Promise<T> => {
    const url = `${base}/${kind}/${i}.json`
    let p = chunks.get(url)
    if (!p) {
      p = getManifest().then(m => getJson(`${base}/${m.version}/${kind}/${i}.json`))
      p.catch(() => chunks.delete(url))
      chunks.set(url, p)
    }
    return p as Promise<T>
  }
  const rows = async (kind: "k" | "en", i: number): Promise<Row[]> =>
    (await chunk<[string, string, string][]>(kind, i)).map(([shown, word, pos]) => ({ key: fold(shown), shown, word, pos }))

  async function prefixRows(kind: "k" | "en", q: string, k: string) {
    const starts = (await getManifest())[kind]
    let i = chunkIndex(starts, k)
    if (i < 0) return []
    const out: Row[] = []
    for (let n = 0; n < MAX_SPILL && i < starts.length; n++, i++) {
      out.push(...(await rows(kind, i)).filter(r => r.key.startsWith(k)))
      if (!starts[i + 1]?.startsWith(k)) break
    }
    const forms = new Set<string>() // one "Form von" row per spelling ("sie" is a form of er, es, ihn, ...)
    return out.sort(rank(q, k))
      .filter(r => r.pos !== "" || (!forms.has(r.shown) && !!forms.add(r.shown)))
      .slice(0, PER_GROUP).map(({ shown, word, pos }) => ({ shown, word, pos }))
  }

  return {
    getManifest,

    /** Entries for a word: the exact spelling, else every word with the same fold (Haus for "haus"). */
    async lookup(word: string): Promise<Entry[]> {
      const k = fold(word)
      const i = chunkIndex((await getManifest()).e, k)
      if (i < 0) return []
      const part = await chunk<Record<string, Entry[]>>("e", i)
      return part[word] ?? Object.keys(part).filter(w => fold(w) === k).flatMap(w => part[w])
    },

    /** What /w/<word> shows, best first: entries spelled like the word and lemmas it is a form of.
     * `forms` lists the words that came in as "word is a form of X". */
    async resolve(word: string): Promise<{ entries: Entry[]; forms: string[] }> {
      const q = word.trim(), k = fold(q), lower = q.toLowerCase()
      const m = await getManifest()
      const ei = chunkIndex(m.e, k), ki = chunkIndex(m.k, k)
      const part = ei < 0 ? {} : await chunk<Record<string, Entry[]>>("e", ei)
      const formRows = ki < 0 ? [] : (await rows("k", ki)).filter(r => r.key === k && r.pos === "")
      const ascii = /^[\x00-\x7f]*$/.test(q) // no umlaut keyboard: "strasse" means Straße
      const best = new Map<string, { score: number; form: boolean }>()
      const offer = (w: string, score: number, form: boolean) => {
        if (!best.has(w) || best.get(w)!.score > score) best.set(w, { score, form })
      }
      for (const w of Object.keys(part)) {
        if (w === q) offer(w, 0, false)
        else if (w.toLowerCase() === lower) offer(w, 1, false)
        else if (fold(w) === k) offer(w, ascii ? 1.4 : 2, false)
      }
      for (const r of formRows) offer(r.word, r.shown === q ? 1.5 : r.shown.toLowerCase() === lower ? 2.5 : 3, true)
      // an exact common word ("Haus", "sie") stands alone; a surname-only match ("Busse") keeps the rest
      const exact = best.has(q) && best.get(q)!.score === 0 && (part[q] ?? []).some(e => !PROPER.test(e.pos))
      const words = [...best.keys()].filter(w => !exact || w.toLowerCase() === lower)
      const lists = await Promise.all(words.map(w => part[w] ?? this.lookup(w)))
      const entries = words.flatMap((w, i) => lists[i].map(e => ({ e, key: [+PROPER.test(e.pos), best.get(w)!.score] })))
        .sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1]).map(x => x.e)
      return { entries, forms: words.filter(w => best.get(w)!.form) }
    },

    async search(q: string): Promise<{ de: Key[]; en: Key[] }> {
      const t = q.trim(), k = fold(t)
      if (!k) return { de: [], en: [] }
      const [de, en] = await Promise.all([prefixRows("k", t, k), prefixRows("en", t, k)])
      return { de, en }
    },

    /** Lemmas alphabetically around a word that has no entry. */
    async near(q: string, n = 12): Promise<Key[]> {
      const k = fold(q.trim())
      const i = Math.max(0, chunkIndex((await getManifest()).k, k))
      const lemmas = (await rows("k", i)).filter(r => r.pos !== "").sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
      const at = lemmas.findIndex(r => r.key >= k)
      const mid = at < 0 ? lemmas.length : at
      return lemmas.slice(Math.max(0, mid - n / 2), mid + n / 2).map(({ shown, word, pos }) => ({ shown, word, pos }))
    },
  }
}

export const store = createStore(undefined, DATA, () => globalThis.localStorage?.getItem(PIN) ?? null)
