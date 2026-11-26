import { useEffect, useState } from "react"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { type Key, store } from "@/lib/store"
import { cn } from "@/lib/utils"

export function SearchBox({ onPick, big }: { onPick: (word: string) => void; big?: boolean }) {
  const [q, setQ] = useState("")
  const [hits, setHits] = useState<{ de: Key[]; en: Key[] }>({ de: [], en: [] })
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let live = true
    store.search(q).then(r => { if (live) { setHits(r); setFailed(false) } }, () => live && setFailed(true))
    return () => { live = false }
  }, [q])

  const item = (k: Key, group: string) => (
    <CommandItem key={group + k.shown + k.word} value={group + k.shown + "\t" + k.word} onSelect={() => { setQ(""); onPick(k.word) }}>
      <span className="font-medium">{k.shown}</span>
      <span className="ml-auto truncate text-xs text-muted-foreground">
        {group === "en" ? k.word : k.pos || "Form von " + k.word}
      </span>
    </CommandItem>
  )
  return (
    <Command shouldFilter={false} className={cn(big && "rounded-2xl! border shadow-xl shadow-primary/5 [&_[data-slot=command-input-wrapper]_[data-slot=input-group]]:h-12! [&_[data-slot=command-input]]:text-base")}>
      <CommandInput value={q} onValueChange={setQ} placeholder="Häuser, ging, strasse, house …" autoFocus aria-label="Wort suchen" />
      {q.trim() && (
        <CommandList>
          <CommandEmpty>{failed ? "Keine Verbindung." : "Nichts gefunden."}</CommandEmpty>
          {hits.de.length > 0 && <CommandGroup heading="Deutsch">{hits.de.map(k => item(k, "de"))}</CommandGroup>}
          {hits.en.length > 0 && <CommandGroup heading="Englisch → Deutsch">{hits.en.map(k => item(k, "en"))}</CommandGroup>}
        </CommandList>
      )}
    </Command>
  )
}
