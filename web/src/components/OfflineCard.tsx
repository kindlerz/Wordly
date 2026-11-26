import { useEffect, useRef, useState } from "react"
import { CloudDownload, CircleCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { type OfflineStatus, offline } from "@/lib/offline"
import { store } from "@/lib/store"

export function OfflineCard() {
  const [st, setSt] = useState<OfflineStatus>()
  const [mb, setMb] = useState<number>()
  const [prog, setProg] = useState<[number, number] | null>(null)
  const [err, setErr] = useState(false)
  const abort = useRef<AbortController>(null)

  const refresh = () => offline?.status().then(setSt, () => setErr(true))
  useEffect(() => {
    refresh()
    store.getManifest().then(m => setMb(Math.round(m.bytes / 1e6)), () => {})
  }, [])

  async function download(version: string) {
    setErr(false)
    abort.current = new AbortController()
    try {
      await offline!.download(version, (d, t) => setProg([d, t]), abort.current.signal)
      if ((await store.getManifest()).version !== version) return location.reload() // switch to the new data
    } catch {
      if (!abort.current.signal.aborted) setErr(true)
    }
    setProg(null)
    refresh()
  }

  const target = st?.latest ?? st?.pinned
  return (
    <Card>
      <CardHeader><CardTitle>Offline</CardTitle></CardHeader>
      <CardContent className="space-y-4 text-sm leading-relaxed">
        {!offline && <p className="text-muted-foreground">Dieser Browser unterstützt keinen Offline-Modus.</p>}
        {offline && !st && <p className="text-muted-foreground">Prüfe …</p>}
        {st?.pinned && !prog && (
          <div className="flex items-center gap-2 font-medium text-emerald-600 dark:text-emerald-400">
            <CircleCheck className="size-4" /> Offline bereit · Stand {st.pinned.slice(0, 10)}
          </div>
        )}
        {st && !st.pinned && !prog && (
          <p className="text-muted-foreground">
            Lädt das ganze Wörterbuch auf dieses Gerät{mb ? ` (ca. ${mb} MB Speicher)` : ""}. Danach funktioniert Wordly ohne Internet.
            {st.cached > 0 && ` Bisher ${st.cached} von ${st.total} Dateien geladen.`}
          </p>
        )}
        {prog && (
          <div className="space-y-2">
            <Progress value={prog[1] ? (100 * prog[0]) / prog[1] : 0} />
            <p className="text-muted-foreground">{prog[0]} von {prog[1]} Dateien</p>
          </div>
        )}
        {err && <p className="text-destructive">Download unterbrochen. Erneut versuchen setzt dort fort, wo er aufgehört hat.</p>}
        <div className="flex flex-wrap gap-2">
          {prog && <Button variant="outline" onClick={() => abort.current?.abort()}>Abbrechen</Button>}
          {!prog && st && !st.pinned && target && (
            <Button onClick={() => download(target)}><CloudDownload /> {st.cached > 0 ? "Download fortsetzen" : "Offline verfügbar machen"}</Button>
          )}
          {!prog && st?.pinned && st.latest && st.latest !== st.pinned && (
            <Button onClick={() => download(st.latest!)}><CloudDownload /> Neue Daten laden (Stand {st.latest.slice(0, 10)})</Button>
          )}
          {!prog && st?.pinned && (
            <Button variant="outline" onClick={() => offline!.remove().then(() => location.reload())}>Offline-Daten löschen</Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          iPhone/iPad: Wordly zuerst über „Teilen → Zum Home-Bildschirm“ hinzufügen, sonst löscht Safari die Daten nach 7 Tagen ohne Nutzung.
        </p>
      </CardContent>
    </Card>
  )
}
