import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import { fold } from "./fold"

const vectors: [string, string][] = JSON.parse(readFileSync(new URL("../../../tests/fold_vectors.json", import.meta.url), "utf8"))

test("fold vectors", () => {
  for (const [raw, want] of vectors) expect(fold(raw), raw).toBe(want)
})

test("fold keeps non-latin1", () => {
  expect(fold("ğ🙂ə")).toBe("ğ🙂ə")
})
