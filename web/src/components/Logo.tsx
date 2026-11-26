import { BookOpen } from "lucide-react"
import { Link } from "./Link"

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground"><BookOpen className="size-4" /></span>
      <span>Word<span className="text-primary">ly</span></span>
    </Link>
  )
}
