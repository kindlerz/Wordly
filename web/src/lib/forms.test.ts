import { expect, test } from "vitest"
import { forSense, glance, formRows, senseSet } from "./forms"
import type { Entry } from "./store"

const base: Entry = { word: "x", pos: "Substantiv", gender: [], ipa: [], audio: null, hyph: "", senses: [], forms: {}, syn: [], ant: [], en: [], expr: [], derived: [], etym: [], ot: [] }

test('senseSet "1, 3–4"', () => {
  expect([...senseSet("1, 3–4")]).toEqual([1, 3, 4])
  expect([...senseSet("")]).toEqual([])
})

test("forSense dedups per sense", () => {
  expect(forSense([{ w: "a", s: "1" }, { w: "a", s: "1, 2" }, { w: "b", s: "2" }], "1")).toEqual(["a"])
})

test("glance for a noun and a verb", () => {
  expect(glance({ ...base, forms: { gs: "Hauses", np: "Häuser" } })).toEqual([["Genitiv", "Hauses"], ["Plural", "Häuser"]])
  expect(glance({ ...base, pos: "Verb", forms: { p3: "geht", pt: "ging", pp: "gegangen", aux: "sein" } })).toEqual(
    [["Präsens", "geht"], ["Präteritum", "ging"], ["Partizip II", "gegangen"], ["Hilfsverb", "sein"]])
})

test("glance empty for names", () => {
  expect(glance({ ...base, pos: "Nachname" })).toEqual([])
  expect(formRows({ ...base, pos: "Nachname" })).toEqual(null)
})

test("formRows noun table", () => {
  const r = formRows({ ...base, forms: { ns: "Haus", np: "Häuser", ds: "Haus / Hause" } })
  expect(r).toEqual({ kind: "cases", rows: [["Nominativ", "Haus", "Häuser"], ["Genitiv", "—", "—"], ["Dativ", "Haus / Hause", "—"], ["Akkusativ", "—", "—"]] })
})
