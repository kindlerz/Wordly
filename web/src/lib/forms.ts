import type { Entry, Rel } from "./store"

/** "1, 2" / "1–3" → {1, 2, 3} */
export function senseSet(s: string): Set<number> {
  const out = new Set<number>()
  for (const p of s.split(",")) {
    const [a, b] = p.split(/[–-]/).map(x => parseInt(x))
    if (!isNaN(a)) for (let i = a; i <= (isNaN(b) ? a : b); i++) out.add(i)
  }
  return out
}

export const forSense = (list: Rel[], i: string) =>
  [...new Set(list.filter(x => senseSet(x.s).has(parseInt(i))).map(x => x.w))]

type Pair = [string, string]
const pairs = (e: Entry, spec: [string, string][]): Pair[] =>
  spec.filter(([, c]) => e.forms[c]).map(([label, c]) => [label, e.forms[c]])

/** The few forms for the "Auf einen Blick" card. */
export function glance(e: Entry): Pair[] {
  if (e.pos === "Substantiv") return pairs(e, [["Genitiv", "gs"], ["Plural", "np"]])
  if (e.pos === "Verb") return pairs(e, [["Präsens", "p3"], ["Präteritum", "pt"], ["Partizip II", "pp"], ["Hilfsverb", "aux"]])
  if (e.pos === "Adjektiv") return pairs(e, [["Komparativ", "cmp"], ["Superlativ", "sup"]])
  return []
}

const CASES: [string, string][] = [["Nominativ", "n"], ["Genitiv", "g"], ["Dativ", "d"], ["Akkusativ", "a"]]

/** Rows for the Formen tab: a case table for nouns, a list for the rest, null when there is nothing. */
export function formRows(e: Entry): { kind: "cases"; rows: [string, string, string][] } | { kind: "list"; rows: Pair[] } | null {
  if (CASES.some(([, c]) => e.forms[c + "s"] || e.forms[c + "p"]))
    return { kind: "cases", rows: CASES.map(([n, c]) => [n, e.forms[c + "s"] ?? "—", e.forms[c + "p"] ?? "—"]) }
  const imp = [e.forms.is, e.forms.ip].filter(Boolean).join(" · ")
  const rows = [
    ...pairs(e, [["ich", "p1"], ["du", "p2"], ["er/sie/es", "p3"], ["Präteritum", "pt"], ["Konjunktiv II", "k2"]]),
    ...(imp ? [["Imperativ", imp] as Pair] : []),
    ...pairs(e, [["Partizip I", "pa"], ["Partizip II", "pp"], ["Hilfsverb", "aux"], ["Positiv", "pos"], ["Komparativ", "cmp"], ["Superlativ", "sup"]]),
  ]
  return rows.length ? { kind: "list", rows } : null
}
