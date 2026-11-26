import { useEffect, useState } from "react"
import { CommandDialog } from "@/components/ui/command"
import { TooltipProvider } from "@/components/ui/tooltip"
import { About } from "@/components/About"
import { EntryPage } from "@/components/entry/EntryPage"
import { Header } from "@/components/Header"
import { Home } from "@/components/Home"
import { SearchBox } from "@/components/SearchBox"
import { Button } from "@/components/ui/button"
import { offline } from "@/lib/offline"
import { navigate, useRoute, wordPath } from "@/lib/router"

export default function App() {
  const route = useRoute()
  const [open, setOpen] = useState(false)
  const [update, setUpdate] = useState<string | null>(null)
  const [dark, setDark] = useState(() => localStorage.theme ? localStorage.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches)

  useEffect(() => { document.documentElement.classList.toggle("dark", dark) }, [dark])
  useEffect(() => {
    offline?.status().then(s => s.pinned && s.latest && s.latest !== s.pinned && setUpdate(s.latest), () => {})
  }, [])
  useEffect(() => { if (route.page === "home") document.title = "Wordly – Deutsch, klar erklärt" }, [route])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) { e.preventDefault(); setOpen(true) }
    }
    addEventListener("keydown", k)
    return () => removeEventListener("keydown", k)
  }, [])

  const toggleDark = () => { localStorage.theme = dark ? "light" : "dark"; setDark(!dark) }
  return (
    <TooltipProvider>
      <div className="min-h-screen">
        <Header showSearch={route.page !== "home"} onSearch={() => setOpen(true)} dark={dark} onDark={toggleDark} />
        {route.page === "home" && <Home />}
        {route.page === "about" && <About />}
        {route.page === "word" && <EntryPage word={route.word} />}
        <footer className="mx-auto max-w-6xl px-4 py-10 text-xs text-muted-foreground">
          Daten: Wiktionary (CC BY-SA 4.0) via kaikki.org/wiktextract · OpenThesaurus
        </footer>
        {update && route.page !== "about" && (
          <div role="status" className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-md items-center gap-3 rounded-xl border bg-popover p-3 pl-4 text-sm shadow-lg">
            <span className="flex-1">Neue Daten verfügbar (Stand {update.slice(0, 10)}).</span>
            <Button size="sm" onClick={() => navigate("/about")}>Laden</Button>
            <Button size="sm" variant="ghost" onClick={() => setUpdate(null)}>Später</Button>
          </div>
        )}
        <CommandDialog open={open} onOpenChange={setOpen} title="Wort suchen" description="Deutsches oder englisches Wort eingeben">
          <SearchBox onPick={w => { setOpen(false); navigate(wordPath(w)) }} />
        </CommandDialog>
      </div>
    </TooltipProvider>
  )
}
