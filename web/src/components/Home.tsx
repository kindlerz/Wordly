import { Badge } from "@/components/ui/badge"
import { navigate, wordPath } from "@/lib/router"
import { Link } from "./Link"
import { SearchBox } from "./SearchBox"

const WORDS = ["Haus", "gehen", "schön", "Zeit", "machen", "Freund", "Liebe", "Weg", "sprechen", "Arbeit", "Sprache", "groß",
  "Wort", "lernen", "Stadt", "Welt", "sehen", "Kind", "Herz", "schnell", "Geld", "Buch", "denken", "Frage"]

export function Home() {
  return (
    <main className="mx-auto max-w-2xl px-4 pt-16 pb-16 sm:pt-24">
      <h1 className="text-center font-serif text-5xl font-semibold tracking-tight sm:text-6xl">
        Deutsch, <span className="text-primary italic">klar</span> erklärt.
      </h1>
      <p className="mt-4 text-center text-muted-foreground">Bedeutungen, Beispiele, Formen und Synonyme. Schnell, frei, offline.</p>
      <div className="mt-10"><SearchBox onPick={w => navigate(wordPath(w))} big /></div>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        {WORDS.map(w => <Badge key={w} variant="outline" className="h-7 px-3 text-sm" asChild><Link href={wordPath(w)}>{w}</Link></Badge>)}
      </div>
    </main>
  )
}
