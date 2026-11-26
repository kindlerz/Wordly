import { expect, test } from "vitest"
import { createOffline } from "./offline"
import { createStore } from "./store"

const server: Record<string, unknown> = {
  "/data/latest.json": { version: "v2" },
  "/data/v2/manifest.json": { version: "v2", e: ["a"], k: ["a", "m"], en: ["a"], files: 4 },
  "/data/v2/e/0.json": {}, "/data/v2/k/0.json": [], "/data/v2/k/1.json": [], "/data/v2/en/0.json": [],
  "/data/v1/manifest.json": { version: "v1", e: ["a"], k: ["a"], en: [], files: 2 },
}

function setup(missing: string[] = [], htmlFor: string[] = []) {
  const fetched: string[] = []
  const fetcher = (async (url: string) => {
    fetched.push(url)
    if (!(url in server) || missing.includes(url)) return new Response("no", { status: 404 })
    if (htmlFor.includes(url)) return new Response("<!doctype html>", { headers: { "content-type": "text/html" } })
    return new Response(JSON.stringify(server[url]), { headers: { "content-type": "application/json" } })
  }) as typeof fetch
  const store = new Map<string, Response>()
  const cache = {
    match: async (u: string) => store.get(u)?.clone(),
    put: async (u: string, r: Response) => { store.set(u, r) },
    keys: async () => [...store.keys()].map(url => ({ url }) as Request),
    delete: async (r: Request) => store.delete(r.url),
  }
  const caches = { open: async () => cache, delete: async () => { store.clear(); return true } } as unknown as CacheStorage
  const kv = new Map<string, string>()
  const storage = { getItem: (k: string) => kv.get(k) ?? null, setItem: (k: string, v: string) => kv.set(k, v), removeItem: (k: string) => kv.delete(k) } as unknown as Storage
  return { fetched, store, storage, off: createOffline({ caches, fetch: fetcher, storage }) }
}

test("download skips cached", async () => {
  const { fetched, off } = setup()
  const seen: number[] = []
  await off.download("v2", done => seen.push(done))
  expect(fetched.length).toBe(5)
  expect(seen.at(-1)).toBe(5)
  fetched.length = 0
  await off.download("v2", () => {})
  expect(fetched).toEqual([])
})

test("download pins the version and drops older versions", async () => {
  const { store, storage, off } = setup()
  store.set("/data/v1/manifest.json", new Response("{}"))
  await off.download("v2", () => {})
  expect(storage.getItem("wordly-offline")).toBe("v2")
  expect([...store.keys()].some(u => u.includes("/v1/"))).toBe(false)
  expect(await off.status()).toEqual({ pinned: "v2", latest: "v2", cached: 5, total: 5 })
})

test("a failed file leaves the version unpinned and keeps what was fetched", async () => {
  const { store, storage, off } = setup(["/data/v2/k/1.json"])
  await expect(off.download("v2", () => {})).rejects.toThrow()
  expect(storage.getItem("wordly-offline")).toBe(null)
  expect(store.has("/data/v2/e/0.json")).toBe(true)
})

test("a pinned store reads the pinned version", async () => {
  const fetcher = (async (url: string) => new Response(JSON.stringify(server[url] ?? {}))) as typeof fetch
  const s = createStore(fetcher, "/data", () => "v1")
  expect((await s.getManifest()).version).toBe("v1")
})

test("status before any download reports nothing cached", async () => {
  const { store, off } = setup()
  expect(await off.status()).toEqual({ pinned: null, latest: "v2", cached: 0, total: 5 })
  expect(store.size).toBe(0)
})

test("an HTML page served for a data file is not cached and fails the download", async () => {
  const { store, storage, off } = setup([], ["/data/v2/k/1.json"])
  await expect(off.download("v2", () => {})).rejects.toThrow()
  expect(store.has("/data/v2/k/1.json")).toBe(false)
  expect(storage.getItem("wordly-offline")).toBe(null)
})
