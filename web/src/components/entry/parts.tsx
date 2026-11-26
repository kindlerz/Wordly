import type { ReactNode } from "react"
import { Info, Volume2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { formRows, glance } from "@/lib/forms"
import { wordPath } from "@/lib/router"
import type { Entry, Ex } from "@/lib/store"
import { cn } from "@/lib/utils"
import { Link } from "../Link"

const GENDER: Record<string, string> = {
  der: "text-sky-600 dark:text-sky-400", die: "text-rose-600 dark:text-rose-400", das: "text-emerald-600 dark:text-emerald-400",
}
const COMMONS = "https://upload.wikimedia.org/wikipedia/commons/"

export function Hero({ e }: { e: Entry }) {
  const art = e.gender[0]
  const audio = e.audio && (e.audio.startsWith("http") ? e.audio : COMMONS + e.audio)
  return (
    <div>
      <h1 className="font-serif text-5xl font-semibold tracking-tight break-words sm:text-6xl">
        {art && <span className={cn("mr-3 text-3xl font-normal sm:text-4xl", GENDER[art])}>{e.gender.join("/")}</span>}
        {e.word}
      </h1>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-muted-foreground">
        <Badge variant="secondary">{e.pos}</Badge>
        {e.ipa.length > 0 && <span className="font-mono text-sm">{e.ipa.join(" · ")}</span>}
        {e.hyph && e.hyph !== e.word && <span className="text-sm">{e.hyph}</span>}
        {audio && (
          <Button variant="outline" size="sm" className="rounded-full" onClick={() => new Audio(audio).play().catch(() => {})}>
            <Volume2 /> Anhören
          </Button>
        )}
      </div>
    </div>
  )
}

export function Example({ ex }: { ex: Ex }) {
  const cps = Array.from(ex.t), parts: ReactNode[] = []
  let at = 0
  ex.b.forEach(([a, b], i) => {
    if (a < at || b > cps.length) return // bad offsets in the source: skip the highlight
    parts.push(cps.slice(at, a).join(""), <mark key={i} className="rounded bg-primary/15 px-0.5 font-medium text-foreground not-italic">{cps.slice(a, b).join("")}</mark>)
    at = b
  })
  parts.push(cps.slice(at).join(""))
  return (
    <p className="border-l-2 border-primary/30 pl-4 font-serif text-lg leading-relaxed text-foreground/80 italic">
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

export function Word({ w }: { w: string }) {
  return <Badge variant="outline" className="hover:border-primary/50 hover:text-primary" asChild><Link href={wordPath(w)}>{w}</Link></Badge>
}

export function Rels({ label, words, plain }: { label: string; words: string[]; plain?: boolean }) {
  if (!words.length) return null
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1.5 text-sm">
      <span className="w-20 shrink-0 text-xs font-medium tracking-wider text-muted-foreground uppercase">{label}</span>
      {plain ? <span className="text-muted-foreground">{words.join(", ")}</span> : words.map(w => <Word key={w} w={w} />)}
    </div>
  )
}

export function Glance({ e, className }: { e: Entry; className?: string }) {
  const rows = glance(e)
  if (!rows.length) return null
  return (
    <Card size="sm" className={className}>
      <CardHeader><CardTitle>Auf einen Blick</CardTitle></CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {rows.map(([k, v]) => [<dt key={k} className="text-muted-foreground">{k}</dt>, <dd key={k + "v"} className="font-medium">{v}</dd>])}
        </dl>
      </CardContent>
    </Card>
  )
}

export function Forms({ e }: { e: Entry }) {
  const f = formRows(e)
  if (!f) return null
  if (f.kind === "cases") return (
    <Table>
      <TableHeader><TableRow><TableHead /><TableHead>Singular</TableHead><TableHead>Plural</TableHead></TableRow></TableHeader>
      <TableBody>
        {f.rows.map(([n, s, p]) => (
          <TableRow key={n}><TableCell className="text-muted-foreground">{n}</TableCell><TableCell className="font-medium">{s}</TableCell><TableCell className="font-medium">{p}</TableCell></TableRow>
        ))}
      </TableBody>
    </Table>
  )
  return (
    <Table>
      <TableBody>
        {f.rows.map(([k, v]) => <TableRow key={k}><TableCell className="w-40 text-muted-foreground">{k}</TableCell><TableCell className="font-medium">{v}</TableCell></TableRow>)}
      </TableBody>
    </Table>
  )
}
