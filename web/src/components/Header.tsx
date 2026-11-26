import { Info, Moon, Search, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Link } from "./Link"
import { Logo } from "./Logo"

export function Header({ showSearch, onSearch, dark, onDark }: { showSearch: boolean; onSearch: () => void; dark: boolean; onDark: () => void }) {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur-lg">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:gap-4">
        <Logo />
        <div className="ml-auto flex flex-1 justify-end">
          {showSearch && (
            <button onClick={onSearch}
              className="flex h-9 w-full max-w-sm items-center gap-2 rounded-lg border bg-muted/40 px-3 text-sm text-muted-foreground transition hover:bg-muted">
              <Search className="size-4" /> Wort suchen …
              <kbd className="ml-auto hidden rounded border bg-background px-1.5 font-mono text-[10px] sm:inline">/</kbd>
            </button>
          )}
        </div>
        <Button variant="ghost" size="icon" asChild aria-label="Über Wordly und Offline-Modus">
          <Link href="/about"><Info /></Link>
        </Button>
        <Button variant="ghost" size="icon" onClick={onDark} aria-label="Farbschema wechseln">
          {dark ? <Sun /> : <Moon />}
        </Button>
      </div>
    </header>
  )
}
