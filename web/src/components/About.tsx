import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { type Manifest, store } from "@/lib/store"
import { OfflineCard } from "./OfflineCard"

export function About() {
  const [m, setM] = useState<Manifest>()
  useEffect(() => { store.getManifest().then(setM, () => {}) }, [])
  useEffect(() => { document.title = "Über Wordly" }, [])
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-12">
      <h1 className="font-serif text-4xl font-semibold">Über Word<span className="text-primary">ly</span></h1>
      <p className="text-muted-foreground">Ein freies deutsches Wörterbuch: Bedeutungen, Beispiele, Formen, Synonyme und Herkunft, schnell und auch offline.</p>
      <OfflineCard />
      <Card>
        <CardHeader><CardTitle>Daten</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm leading-relaxed">
          <p><a className="text-primary hover:underline" href="https://de.wiktionary.org/">Wiktionary</a> (über <a className="text-primary hover:underline" href="https://kaikki.org/">kaikki.org</a> / wiktextract), Stand {m?.sources.wiktionary ?? "…"}, CC BY-SA 4.0.</p>
          <p><a className="text-primary hover:underline" href="https://www.openthesaurus.de/">OpenThesaurus</a>, Stand {m?.sources.openthesaurus ?? "…"}, CC BY-SA 4.0 / LGPL.</p>
          <p className="text-muted-foreground">Die aufbereiteten Daten stehen unter CC BY-SA 4.0, der Programmcode unter GPL-3.0.</p>
        </CardContent>
      </Card>
    </main>
  )
}
