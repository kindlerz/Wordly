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
  const getManifest = () => manifest ??= (pinned() ? Promise.resolve({ version: pinned() }) : getJson(`${base}/latest.json`))
    .then(l => getJson(`${base}/${l.version}/manifest.json`))
    .catch(err => { manifest = undefined; throw err })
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
    return out.sort(rank(q, k)).slice(0, PER_GROUP).map(({ shown, word, pos }) => ({ shown, word, pos }))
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

    /** Lemmas a word is an inflected form of ("ging" → ["gehen"]); [] for lemmas and unknown words. */
    async lemmasOf(word: string): Promise<string[]> {
      const k = fold(word.trim())
      const i = chunkIndex((await getManifest()).k, k)
      if (i < 0) return []
      return [...new Set((await rows("k", i)).filter(r => r.key === k && r.pos === "").map(r => r.word))]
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
