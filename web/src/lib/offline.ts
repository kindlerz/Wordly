import { DATA, PIN, type Manifest } from "./store"

export const DATA_CACHE = "wordly-data" // also the Workbox runtime cache for /data/<version>/ (vite.config.ts)
const PARALLEL = 6

export type OfflineStatus = { pinned: string | null; latest: string | null; cached: number; total: number }

type Deps = { caches: CacheStorage; fetch: typeof fetch; storage: Storage; base?: string }

export function createOffline({ caches, fetch, storage, base = DATA }: Deps) {
  const open = () => caches.open(DATA_CACHE)
  const files = (m: Manifest) => [
    `${base}/${m.version}/manifest.json`,
    ...(["e", "k", "en"] as const).flatMap(kind => m[kind].map((_, i) => `${base}/${m.version}/${kind}/${i}.json`)),
  ]
  async function get(cache: Cache, url: string): Promise<Response> {
    const hit = await cache.match(url)
    if (hit) return hit
    const r = await fetch(url)
    // Pages answers missing files with index.html (200): never store that as data
    if (!r.ok || !r.headers.get("content-type")?.includes("json")) throw new Error(`${url}: ${r.status} ${r.headers.get("content-type")}`)
    await cache.put(url, r.clone())
    return r
  }
  const manifest = async (cache: Cache, version: string): Promise<Manifest> =>
    (await get(cache, `${base}/${version}/manifest.json`)).json()

  return {
    async status(): Promise<OfflineStatus> {
      const pinned = storage.getItem(PIN)
      const latest = await fetch(`${base}/latest.json`, { cache: "no-store" })
        .then(r => r.ok ? r.json() : null).then(l => l?.version ?? null, () => null)
      const version = pinned ?? latest
      if (!version) return { pinned, latest, cached: 0, total: 0 }
      const cache = await open()
      const keys = (await cache.keys()).filter(r => r.url.includes(`${base}/${version}/`))
      const url = `${base}/${version}/manifest.json`
      const m: Manifest | null = await (await cache.match(url) ?? await fetch(url).then(r => r.ok ? r : null, () => null))?.json() ?? null
      return { pinned, latest, cached: m ? keys.length : 0, total: m ? m.files + 1 : 0 }
    },

    /** Fetches every file of `version` that isn't cached yet, then pins it and drops other versions. */
    async download(version: string, onProgress: (done: number, total: number) => void, signal?: AbortSignal) {
      const cache = await open()
      const urls = files(await manifest(cache, version))
      let done = 0, next = 0
      onProgress(done, urls.length)
      const worker = async () => {
        while (next < urls.length) {
          signal?.throwIfAborted()
          await get(cache, urls[next++])
          onProgress(++done, urls.length)
        }
      }
      await Promise.all(Array.from({ length: PARALLEL }, worker))
      storage.setItem(PIN, version)
      for (const r of await cache.keys())
        if (r.url.includes(`${base}/`) && !r.url.includes(`${base}/${version}/`)) await cache.delete(r)
      await globalThis.navigator?.storage?.persist?.()
    },

    async remove() {
      storage.removeItem(PIN)
      await caches.delete(DATA_CACHE)
    },
  }
}

export const offline = typeof caches === "undefined"
  ? null // no Cache Storage (old browser or plain http): offline mode unavailable
  : createOffline({ caches, fetch: (...a) => fetch(...a), storage: localStorage })
