import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { fold } from "@/lib/fold"
import { forSense, formRows } from "@/lib/forms"
import { type Entry, type Key, store } from "@/lib/store"
import { Example, Forms, Glance, Hero, Rels, Word } from "./parts"

type State = { word: string; entries?: Entry[]; near?: Key[]; error?: boolean }

export function EntryPage({ word }: { word: string }) {
  const [st, setSt] = useState<State>({ word })
  const [idx, setIdx] = useState(0)

  useEffect(() => {
    let live = true
    setIdx(0)
    store.lookup(word).then(
      async entries => {
        if (!entries.length) {
          const lemmas = await store.lemmasOf(word)
          if (lemmas.length) entries = (await Promise.all(lemmas.map(l => store.lookup(l)))).flat()
        }
        const near = entries.length ? [] : await store.near(word)
        if (live) setSt({ word, entries, near })
      },
      () => live && setSt({ word, error: true }))
    return () => { live = false }
  }, [word])

  useEffect(() => { document.title = `${word} – Wordly` }, [word])

  if (st.word !== word || (!st.entries && !st.error)) return <main className="mx-auto max-w-6xl px-4 py-10 text-muted-foreground">Lädt …</main>
  if (st.error) return <Message title="Keine Verbindung" text="Das Wort konnte nicht geladen werden. Für Offline-Nutzung die Daten unter „Über“ herunterladen." />
  if (!st.entries!.length) return (
    <Message title={`„${word}“ nicht gefunden`} text="Ähnliche Wörter:">
      <div className="mt-4 flex flex-wrap gap-1.5">{st.near!.map(k => <Word key={k.word} w={k.word} />)}</div>
    </Message>
  )

  const entries = st.entries!
  const e = entries[idx] ?? entries[0]
  const hasForms = formRows(e) !== null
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
        {e.word !== word && fold(e.word) !== fold(word) && (
          <p className="mb-4 text-sm text-muted-foreground">„{word}“ ist eine Form von <span className="font-medium text-foreground">{e.word}</span>.</p>
        )}
        <Hero e={e} />
        <Glance e={e} className="mt-6 lg:hidden" />
        <Tabs defaultValue="senses" className="mt-8" key={e.word + idx}>
          <TabsList className="max-w-full overflow-x-auto">
            <TabsTrigger value="senses">Bedeutungen <span className="text-muted-foreground">{e.senses.length}</span></TabsTrigger>
            {hasForms && <TabsTrigger value="forms">Formen</TabsTrigger>}
            {e.expr.length > 0 && <TabsTrigger value="expr">Wendungen</TabsTrigger>}
            {(e.etym.length > 0 || e.derived.length > 0) && <TabsTrigger value="etym">Herkunft</TabsTrigger>}
          </TabsList>
          <TabsContent value="senses" className="mt-4 divide-y">
            {e.senses.map((s, n) => (
              <div key={n} className="flex gap-4 py-6 first:pt-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">{s.i || n + 1}</span>
                <div className="min-w-0 flex-1 space-y-3">
                  <p className="text-[17px] leading-relaxed">
                    {s.l.map(l => <span key={l} className="mr-1.5 inline-flex rounded-full bg-secondary px-2 py-0.5 align-[2px] text-xs font-medium text-secondary-foreground">{l}</span>)}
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
                  <Rels label="Synonyme" words={forSense(e.syn, s.i)} />
                  <Rels label="Gegenteil" words={forSense(e.ant, s.i)} />
                  <Rels label="Englisch" words={forSense(e.en, s.i)} plain />
                </div>
              </div>
            ))}
            {e.ot.length > 0 && (
              <div className="py-6">
                <h3 className="mb-3 text-sm font-medium text-muted-foreground">Weitere Synonyme <span className="font-normal">(OpenThesaurus)</span></h3>
                <div className="flex flex-wrap gap-1.5">{e.ot.slice(0, 60).map(w => <Word key={w} w={w} />)}</div>
              </div>
            )}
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
            {e.etym.length > 0 && <p className="max-w-prose font-serif text-lg leading-relaxed">{e.etym.join(" ")}</p>}
            {e.derived.length > 0 && (
              <div>
                <h3 className="mb-3 text-sm font-medium text-muted-foreground">Wortbildungen</h3>
                <div className="flex flex-wrap gap-1.5">{e.derived.slice(0, 80).map(w => <Word key={w} w={w} />)}</div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
      <aside className="hidden space-y-4 lg:sticky lg:top-20 lg:block lg:self-start">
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

function Message({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="font-serif text-4xl font-semibold">{title}</h1>
      <p className="mt-3 text-muted-foreground">{text}</p>
      {children}
    </main>
  )
}
