// THROWAWAY spike: whole data.json in memory. The real app loads prefix shards.
export type Ex = { t: string; b: [number, number][]; r: string }
export type Sense = { i: string; g: string[]; l: string[]; ex: Ex[] }
export type Rel = { w: string; s: string; l?: string[] }
export type Entry = {
  word: string; pos: string; gender: string[]; ipa: string[]; audio: string | null; hyph: string
  senses: Sense[]; forms: { f: string; t: string[]; p: string[] }[]
  syn: Rel[]; ant: Rel[]; en: Rel[]; expr: { w: string; n: string; s: string }[]; derived: string[]; etym: string[]
}
export type Key = { key: string; shown: string; word: string; note: string }

const LAT = ["a","a","a","a","ae","a","ae","c","e","e","e","e","i","i","i","i","d","n","o","o","o","o","oe",null,"o","u","u","u","ue","y","th","y"]
// same rule as wort's fold(): lowercase, ä→ae, ß→ss, other Latin-1 accents dropped
export function fold(s: string) {
  let o = ""
  for (let c of s) {
    let n = c.charCodeAt(0)
    if ((n >= 65 && n <= 90) || (n >= 0xc0 && n <= 0xde && n !== 0xd7)) { n += 32; c = String.fromCharCode(n) }
    if (n === 0xdf) c = "ss"
    else if (n >= 0xe0 && n <= 0xff && LAT[n - 0xe0]) c = LAT[n - 0xe0]!
    o += c
  }
  return o
}
console.assert(fold("Häuser") === "haeuser" && fold("Straße") === "strasse")

const PROPER = /Nachname|Toponym|Eigenname|Vorname/
export async function load() {
  const data: Entry[] = await (await fetch("data.json")).json()
  data.sort((a, b) => +PROPER.test(a.pos) - +PROPER.test(b.pos))
  const byWord = new Map<string, Entry[]>()
  for (const e of data) byWord.set(e.word, [...(byWord.get(e.word) ?? []), e])
  const keys: Key[] = [], seen = new Set<string>()
  const add = (shown: string, word: string, note: string) => {
    const k = fold(shown) + "\t" + word
    if (!seen.has(k)) { seen.add(k); keys.push({ key: fold(shown), shown, word, note }) }
  }
  for (const e of data) add(e.word, e.word, e.pos)
  for (const e of data) for (const f of e.forms)
    if (!f.f.includes(" ") && !f.t.includes("variant")) add(f.f.replace(/!$/, ""), e.word, "Form von " + e.word)
  return { byWord, keys }
}

export function searchKeys(keys: Key[], q: string) {
  const k = fold(q.trim())
  if (!k) return []
  return keys.filter(x => x.key.startsWith(k))
    .sort((a, b) => +(a.key !== k) - +(b.key !== k) || +(a.note.startsWith("Form")) - +(b.note.startsWith("Form")) || a.key.length - b.key.length)
    .slice(0, 8)
}

// "1, 2" / "1–3" → {1,2,3}
export function senseSet(s: string) {
  const out = new Set<number>()
  for (const p of s.split(",")) {
    const [a, b] = p.split(/[–-]/).map(x => parseInt(x))
    if (!isNaN(a)) for (let i = a; i <= (isNaN(b) ? a : b); i++) out.add(i)
  }
  return out
}
console.assert(senseSet("1, 3–4").size === 3)
export const forSense = (list: Rel[], i: string) => [...new Set(list.filter(x => senseSet(x.s).has(parseInt(i))).map(x => x.w))]
