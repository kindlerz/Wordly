import { expect, test } from "vitest"
import { parse } from "./router"

test("parse decodes words and survives bad escapes", () => {
  expect(parse("/w/Stra%C3%9Fe")).toEqual({ page: "word", word: "Straße" })
  expect(parse("/w/100%")).toEqual({ page: "word", word: "100%" })
  expect(parse("/w/%E0")).toEqual({ page: "word", word: "%E0" })
})
