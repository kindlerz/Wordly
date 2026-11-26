import { expect, test } from "vitest"
import { chunkIndex, createStore } from "./store"

const files: Record<string, unknown> = {
  "/data/latest.json": { version: "v1" },
  "/data/v1/manifest.json": { version: "v1", sources: { wiktionary: "v1", openthesaurus: "v1" }, e: ["haus", "strasse"], k: ["haeuser", "hausz", "strasse"], en: ["house"], files: 6, bytes: 0 },
  "/data/v1/e/0.json": { Haus: [{ word: "Haus", pos: "Substantiv" }] },
  "/data/v1/e/1.json": { Strasse: [{ word: "Strasse", pos: "Substantiv" }], "Straße": [{ word: "Straße", pos: "Substantiv" }] },
  "/data/v1/k/0.json": [["Häuser", "Haus", ""], ["Haus", "Haus", "Substantiv"], ["Hausarzt", "Hausarzt", "Substantiv"], ["hausen", "hausen", "Verb"]],
  "/data/v1/k/1.json": [["Hauszelt", "Hauszelt", "Substantiv"]],
  "/data/v1/k/2.json": [["Strasse", "Strasse", "Substantiv"], ["Straße", "Straße", "Substantiv"], ["Straßen", "Straße", ""]],
  "/data/v1/en/0.json": [["house", "Haus", "Substantiv"]],
}
const fetched: string[] = []
const fake = (async (url: string) => {
  fetched.push(url)
  if (!(url in files)) return new Response("nope", { status: 404 })
  return new Response(JSON.stringify(files[url]))
}) as typeof fetch

test("chunkIndex picks the last start <= key", () => {
  expect(chunkIndex(["b", "d", "f"], "c")).toBe(0)
  expect(chunkIndex(["b", "d", "f"], "d")).toBe(1)
  expect(chunkIndex(["b", "d", "f"], "z")).toBe(2)
})

test("chunkIndex returns -1 before the first chunk", () => {
  expect(chunkIndex(["b", "d"], "a")).toBe(-1)
})

test("lookup finds exact word, then any word with the same fold", async () => {
  const s = createStore(fake)
  expect((await s.lookup("Haus")).map(e => e.word)).toEqual(["Haus"])
  expect((await s.lookup("haus")).map(e => e.word)).toEqual(["Haus"])
  expect((await s.lookup("Unbekannt")).length).toBe(0)
})

test("exact spelling ranks first", async () => {
  const s = createStore(fake)
  const r = await s.search("Straße")
  expect(r.de.map(k => k.shown).slice(0, 2)).toEqual(["Straße", "Strasse"])
})

test("search: lemma before form, spills into the next chunk", async () => {
  const s = createStore(fake)
  const r = await s.search("haus")
  expect(r.de[0]).toEqual({ shown: "Haus", word: "Haus", pos: "Substantiv" })
  expect(r.de.map(k => k.shown)).toContain("Hauszelt")
  expect((await s.search("häuser")).de[0]).toEqual({ shown: "Häuser", word: "Haus", pos: "" })
  expect(r.en).toEqual([])
  expect((await s.search("house")).en[0].word).toBe("Haus")
})

test("search with nothing before the first chunk returns empty, no 404", async () => {
  const s = createStore(fake)
  fetched.length = 0
  const r = await s.search("aaa")
  expect(r.de).toEqual([])
  expect(fetched.some(u => u.endsWith("/-1.json"))).toBe(false)
  expect(await s.search("   ")).toEqual({ de: [], en: [] })
})

test("near returns lemmas around a missing word", async () => {
  const s = createStore(fake)
  const n = await s.near("hausb")
  expect(n.map(k => k.shown)).toContain("Hausarzt")
  expect(n.every(k => k.pos !== "")).toBe(true)
})

test("lemmasOf maps an inflected form to its lemmas", async () => {
  const s = createStore(fake)
  expect(await s.lemmasOf("häuser")).toEqual(["Haus"])
  expect(await s.lemmasOf("Haus")).toEqual([])
  expect(await s.lemmasOf("aaa")).toEqual([])
})
