// THROWAWAY spike: look & feel only.
import { useEffect, useMemo, useState } from "react"
import { BookOpen, Info, Moon, Search, Sun, Volume2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Command, CommandDialog, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { type Entry, type Ex, type Key, forSense, load, searchKeys } from "@/lib/data"
import { cn } from "@/lib/utils"

const GENDER: Record<string, string> = { der: "text-sky-600 dark:text-sky-400", die: "text-rose-600 dark:text-rose-400", das: "text-emerald-600 dark:text-emerald-400" }
const go = (w: string) => { location.hash = "#/" + encodeURIComponent(w) }

export default function App() {
  const [db, setDb] = useState<{ byWord: Map<string, Entry[]>; keys: Key[] }>()
  const [word, setWord] = useState(() => decodeURIComponent(location.hash.slice(2)))
  const [open, setOpen] = useState(false)
  const [dark, setDark] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches)

  useEffect(() => { load().then(setDb) }, [])
  useEffect(() => { document.documentElement.classList.toggle("dark", dark) }, [dark])
  useEffect(() => {
    const h = () => { setWord(decodeURIComponent(location.hash.slice(2))); scrollTo(0, 0) }
    const k = (e: KeyboardEvent) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !(e.target instanceof HTMLInputElement))) { e.preventDefault(); setOpen(true) }
    }
    addEventListener("hashchange", h); addEventListener("keydown", k)
    return () => { removeEventListener("hashchange", h); removeEventListener("keydown", k) }
  }, [])

  const entries = db?.byWord.get(word)
  return (
    <TooltipProvider>
      <div className="min-h-screen">
        <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur-lg">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
            <a href="#" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground"><BookOpen className="size-4" /></span>
              <span>Word<span className="text-primary">ly</span></span>
            </a>
            {word && (
              <button onClick={() => setOpen(true)}
                className="ml-auto flex h-9 w-full max-w-sm items-center gap-2 rounded-lg border bg-muted/40 px-3 text-sm text-muted-foreground transition hover:bg-muted">
                <Search className="size-4" /> Wort suchen …
                <kbd className="ml-auto rounded border bg-background px-1.5 font-mono text-[10px]">/</kbd>
              </button>
            )}
            <Button variant="ghost" size="icon" className={cn(!word && "ml-auto")} onClick={() => setDark(!dark)} aria-label="Farbschema wechseln">
              {dark ? <Sun /> : <Moon />}
            </Button>
          </div>
        </header>

        {db && (entries ? <EntryPage entries={entries} known={db.byWord} /> : <Home keys={db.keys} words={[...db.byWord.keys()]} />)}

        <footer className="mx-auto max-w-6xl px-4 py-10 text-xs text-muted-foreground">
          Daten: Wiktionary (CC BY-SA 4.0) via kaikki.org/wiktextract · OpenThesaurus
        </footer>

        {db && (
          <CommandDialog open={open} onOpenChange={setOpen} title="Wort suchen">
            <SearchBox keys={db.keys} onPick={w => { setOpen(false); go(w) }} />
          </CommandDialog>
        )}
      </div>
    </TooltipProvider>
  )
}

function SearchBox({ keys, onPick, big }: { keys: Key[]; onPick: (w: string) => void; big?: boolean }) {
  const [q, setQ] = useState("")
  const hits = useMemo(() => searchKeys(keys, q), [keys, q])
  return (
    <Command shouldFilter={false} className={cn(big && "rounded-2xl! border shadow-xl shadow-primary/5 [&_[data-slot=command-input-wrapper]_[data-slot=input-group]]:h-12! [&_[data-slot=command-input]]:text-base")}>
      <CommandInput value={q} onValueChange={setQ} placeholder="Häuser, ging, strasse …" autoFocus />
      {q && (
        <CommandList>
          <CommandEmpty>Nichts gefunden.</CommandEmpty>
          {hits.map(h => (
            <CommandItem key={h.key + h.word} value={h.key + h.word} onSelect={() => { setQ(""); onPick(h.word) }}>
              <span className="font-medium">{h.shown}</span>
              <span className="ml-auto text-xs text-muted-foreground">{h.note}</span>
            </CommandItem>
          ))}
        </CommandList>
      )}
    </Command>
  )
}

function Home({ keys, words }: { keys: Key[]; words: string[] }) {
  return (
    <main className="mx-auto max-w-2xl px-4 pt-24 pb-16">
      <h1 className="text-center font-serif text-5xl font-semibold tracking-tight sm:text-6xl">
        Deutsch, <span className="text-primary italic">klar</span> erklärt.
      </h1>
      <p className="mt-4 text-center text-muted-foreground">Bedeutungen, Beispiele, Formen und Synonyme. Schnell, frei, offline.</p>
      <div className="mt-10"><SearchBox keys={keys} onPick={go} big /></div>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        {words.slice(0, 24).map(w => <Badge key={w} variant="outline" className="h-7 px-3 text-sm" asChild><a href={"#/" + w}>{w}</a></Badge>)}
      </div>
    </main>
  )
}

function EntryPage({ entries, known }: { entries: Entry[]; known: Map<string, Entry[]> }) {
  const [idx, setIdx] = useState(0)
  useEffect(() => setIdx(0), [entries])
  const e = entries[idx] ?? entries[0]
  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-4 py-10 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0">
        {entries.length > 1 && (
          <div className="mb-6 flex flex-wrap gap-2">
            {entries.map((x, i) => (
              <Button key={i} size="sm" variant={i === idx ? "default" : "outline"} className="rounded-full" onClick={() => setIdx(i)}>{x.pos}</Button>
            ))}
          </div>
        )}
        <Hero e={e} />
        <Tabs defaultValue="senses" className="mt-8" key={e.word + idx}>
          <TabsList>
            <TabsTrigger value="senses">Bedeutungen <span className="text-muted-foreground">{e.senses.length}</span></TabsTrigger>
            {e.forms.length > 0 && <TabsTrigger value="forms">Formen</TabsTrigger>}
            {e.expr.length > 0 && <TabsTrigger value="expr">Wendungen</TabsTrigger>}
            {(e.etym.length > 0 || e.derived.length > 0) && <TabsTrigger value="etym">Herkunft</TabsTrigger>}
          </TabsList>
          <TabsContent value="senses" className="mt-4 divide-y">
            {e.senses.map(s => (
              <div key={s.i} className="flex gap-4 py-6 first:pt-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">{s.i}</span>
                <div className="min-w-0 flex-1 space-y-3">
                  <p className="text-[17px] leading-relaxed">
                    {s.l.map(l => <Badge key={l} variant="secondary" className="mr-1.5 align-[2px]">{l}</Badge>)}
                    {s.g.join("; ")}
                  </p>
                  {s.ex[0] && <Example ex={s.ex[0]} />}
                  {s.ex.length > 1 && (
                    <Collapsible>
                      <CollapsibleTrigger className="text-sm font-medium text-primary hover:underline data-[state=open]:hidden">
                        + {s.ex.length - 1} {s.ex.length === 2 ? "weiteres Beispiel" : "weitere Beispiele"}
                      </CollapsibleTrigger>
                      <CollapsibleContent className="space-y-3">{s.ex.slice(1).map((x, i) => <Example key={i} ex={x} />)}</CollapsibleContent>
                    </Collapsible>
                  )}
                  <Rels label="Synonyme" words={forSense(e.syn, s.i)} known={known} />
                  <Rels label="Gegenteil" words={forSense(e.ant, s.i)} known={known} />
                  <Rels label="Englisch" words={forSense(e.en, s.i)} known={known} plain />
                </div>
              </div>
            ))}
          </TabsContent>
          <TabsContent value="forms" className="mt-6"><Forms e={e} /></TabsContent>
          <TabsContent value="expr" className="mt-4 divide-y">
            {e.expr.map(x => (
              <div key={x.w} className="py-3">
                <p className="font-serif text-lg">{x.w}</p>
                {x.n && <p className="text-sm text-muted-foreground">{x.n}</p>}
              </div>
            ))}
          </TabsContent>
          <TabsContent value="etym" className="mt-6 space-y-8">
            {e.etym.length > 0 && <p className="max-w-prose font-serif text-lg leading-relaxed">{e.etym.join(" ").replace(/\s*\^\(→ \w+\)/g, "")}</p>}
            {e.derived.length > 0 && (
              <div>
                <h3 className="mb-3 text-sm font-medium text-muted-foreground">Wortbildungen</h3>
                <div className="flex flex-wrap gap-1.5">{e.derived.slice(0, 60).map(w => <Word key={w} w={w} known={known} />)}</div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <Glance e={e} />
        {e.en.length > 0 && (
          <Card size="sm">
            <CardHeader><CardTitle>Englisch</CardTitle></CardHeader>
            <CardContent className="text-sm leading-relaxed">{[...new Set(e.en.map(x => x.w))].slice(0, 12).join(", ")}</CardContent>
          </Card>
        )}
      </aside>
    </main>
  )
}

function Hero({ e }: { e: Entry }) {
  const art = e.gender[0]
  return (
    <div>
      <h1 className="font-serif text-6xl font-semibold tracking-tight">
        {art && <span className={cn("mr-3 text-4xl font-normal", GENDER[art])}>{e.gender.join("/")}</span>}
        {e.word}
      </h1>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-muted-foreground">
        <Badge variant="secondary">{e.pos}</Badge>
        {e.ipa.length > 0 && <span className="font-mono text-sm">{e.ipa.join(" · ")}</span>}
        {e.hyph && e.hyph !== e.word && <span className="text-sm">{e.hyph}</span>}
        {e.audio && (
          <Button variant="outline" size="sm" className="rounded-full" onClick={() => new Audio(e.audio!).play()}>
            <Volume2 /> Anhören
          </Button>
        )}
      </div>
    </div>
  )
}

function Example({ ex }: { ex: Ex }) {
  const cps = Array.from(ex.t), parts: React.ReactNode[] = []
  let at = 0
  ex.b.forEach(([a, b], i) => {
    parts.push(cps.slice(at, a).join(""), <mark key={i} className="rounded bg-primary/15 px-0.5 text-foreground not-italic font-medium">{cps.slice(a, b).join("")}</mark>)
    at = b
  })
  parts.push(cps.slice(at).join(""))
  return (
    <p className="border-l-2 border-primary/30 pl-4 font-serif text-lg italic leading-relaxed text-foreground/80">
      {parts}
      {ex.r && (
        <Tooltip>
          <TooltipTrigger className="ml-1.5 align-middle text-muted-foreground hover:text-foreground" aria-label="Quelle"><Info className="size-3.5" /></TooltipTrigger>
          <TooltipContent className="max-w-sm">{ex.r}</TooltipContent>
        </Tooltip>
      )}
    </p>
  )
}

function Word({ w, known }: { w: string; known: Map<string, Entry[]> }) {
  return known.has(w)
    ? <Badge variant="outline" className="border-primary/40 text-primary" asChild><a href={"#/" + encodeURIComponent(w)}>{w}</a></Badge>
    : <Badge variant="outline">{w}</Badge>
}

function Rels({ label, words, known, plain }: { label: string; words: string[]; known: Map<string, Entry[]>; plain?: boolean }) {
  if (!words.length) return null
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1.5 text-sm">
      <span className="w-20 shrink-0 text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      {plain ? <span className="text-muted-foreground">{words.join(", ")}</span> : words.map(w => <Word key={w} w={w} known={known} />)}
    </div>
  )
}

const pick = (e: Entry, ...tags: string[]) => [...new Set(e.forms.filter(f => tags.every(t => f.t.includes(t))).map(f => f.f))].join(" / ")
const only = (e: Entry, tag: string) => e.forms.find(f => f.t.length === 1 && f.t[0] === tag)?.f
const pres = (e: Entry, p: string) => e.forms.find(f => f.t[0] === "present" && f.p.includes(p))?.f

function glance(e: Entry): [string, string | undefined][] {
  if (e.pos === "Substantiv") return [["Genitiv", pick(e, "genitive", "singular")], ["Plural", pick(e, "nominative", "plural")]]
  if (e.pos === "Verb") return [["Präsens", pres(e, "er")], ["Präteritum", pick(e, "past")], ["Partizip II", pick(e, "participle-2")], ["Hilfsverb", pick(e, "auxiliary")]]
  if (e.pos === "Adjektiv") return [["Komparativ", only(e, "comparative")], ["Superlativ", only(e, "superlative")]]
  return []
}

function Glance({ e }: { e: Entry }) {
  const rows = glance(e).filter(r => r[1])
  if (!rows.length) return null
  return (
    <Card size="sm">
      <CardHeader><CardTitle>Auf einen Blick</CardTitle></CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {rows.map(([k, v]) => [<dt key={k} className="text-muted-foreground">{k}</dt>, <dd key={k + "v"} className="font-medium">{v}</dd>])}
        </dl>
      </CardContent>
    </Card>
  )
}

function Forms({ e }: { e: Entry }) {
  if (e.pos === "Substantiv") {
    const cases = [["Nominativ", "nominative"], ["Genitiv", "genitive"], ["Dativ", "dative"], ["Akkusativ", "accusative"]]
    return (
      <Table>
        <TableHeader><TableRow><TableHead /><TableHead>Singular</TableHead><TableHead>Plural</TableHead></TableRow></TableHeader>
        <TableBody>
          {cases.map(([n, t]) => (
            <TableRow key={t}><TableCell className="text-muted-foreground">{n}</TableCell><TableCell className="font-medium">{pick(e, t, "singular") || "—"}</TableCell><TableCell className="font-medium">{pick(e, t, "plural") || "—"}</TableCell></TableRow>
          ))}
        </TableBody>
      </Table>
    )
  }
  const rows: [string, string | undefined][] = e.pos === "Verb"
    ? [["ich", pres(e, "ich")], ["du", pres(e, "du")], ["er/sie/es", pres(e, "er")], ["Präteritum", pick(e, "past")], ["Konjunktiv II", pick(e, "subjunctive-ii")],
       ["Imperativ", [pick(e, "imperative", "singular"), pick(e, "imperative", "plural")].filter(Boolean).join(" · ")], ["Partizip I", pick(e, "participle", "present")],
       ["Partizip II", pick(e, "participle-2")], ["Hilfsverb", pick(e, "auxiliary")]]
    : [["Positiv", only(e, "positive")], ["Komparativ", only(e, "comparative")], ["Superlativ", only(e, "superlative")]]
  return (
    <Table>
      <TableBody>
        {rows.filter(r => r[1]).map(([k, v]) => <TableRow key={k}><TableCell className="w-40 text-muted-foreground">{k}</TableCell><TableCell className="font-medium">{v}</TableCell></TableRow>)}
      </TableBody>
    </Table>
  )
}
