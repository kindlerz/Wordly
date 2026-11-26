import { useEffect, useState } from "react"

export type Route = { page: "home" } | { page: "about" } | { page: "word"; word: string }

export function parse(path: string): Route {
  if (path.startsWith("/w/")) {
    const raw = path.slice(3)
    try { return { page: "word", word: decodeURIComponent(raw) } } catch { return { page: "word", word: raw } } // "/w/100%"
  }
  if (path === "/about") return { page: "about" }
  return { page: "home" }
}

export const wordPath = (w: string) => "/w/" + encodeURIComponent(w)

export function navigate(path: string) {
  if (path !== location.pathname) history.pushState(null, "", path)
  dispatchEvent(new PopStateEvent("popstate"))
  scrollTo(0, 0)
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(location.pathname))
  useEffect(() => {
    const h = () => setRoute(parse(location.pathname))
    addEventListener("popstate", h)
    return () => removeEventListener("popstate", h)
  }, [])
  return route
}
