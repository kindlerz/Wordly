import { useEffect, useState } from "react"
import { CommandDialog } from "@/components/ui/command"
import { TooltipProvider } from "@/components/ui/tooltip"
import { About } from "@/components/About"
import { EntryPage } from "@/components/entry/EntryPage"
import { Header } from "@/components/Header"
import { Home } from "@/components/Home"
import { SearchBox } from "@/components/SearchBox"
import { navigate, useRoute, wordPath } from "@/lib/router"

export default function App() {
  const route = useRoute()
  const [open, setOpen] = useState(false)
  const [dark, setDark] = useState(() => localStorage.theme ? localStorage.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches)

  useEffect(() => { document.documentElement.classList.toggle("dark", dark) }, [dark])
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
        <CommandDialog open={open} onOpenChange={setOpen} title="Wort suchen">
          <SearchBox onPick={w => { setOpen(false); navigate(wordPath(w)) }} />
        </CommandDialog>
      </div>
    </TooltipProvider>
  )
}
