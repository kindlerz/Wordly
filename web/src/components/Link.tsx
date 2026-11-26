import type { ComponentProps } from "react"
import { navigate } from "@/lib/router"

/** <a> that navigates in-app on a plain left click. */
export function Link({ href, onClick, ...props }: ComponentProps<"a"> & { href: string }) {
  return (
    <a href={href} {...props} onClick={e => {
      onClick?.(e)
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      navigate(href)
    }} />
  )
}
