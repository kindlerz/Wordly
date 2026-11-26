const LAT = ["a", "a", "a", "a", "ae", "a", "ae", "c", "e", "e", "e", "e", "i", "i", "i", "i",
  "d", "n", "o", "o", "o", "o", "oe", null, "o", "u", "u", "u", "ue", "y", "th", "y"]

/** Search key, same as tools/build_data.py fold(): lowercase, ä→ae, ö→oe, ü→ue, ß→ss, other Latin-1 accents dropped. */
export function fold(s: string): string {
  let out = ""
  for (let c of s) {
    let n = c.charCodeAt(0)
    if ((n >= 65 && n <= 90) || (n >= 0xc0 && n <= 0xde && n !== 0xd7)) { n += 32; c = String.fromCharCode(n) }
    if (n === 0xdf) c = "ss"
    else if (n >= 0xe0 && n <= 0xff && LAT[n - 0xe0]) c = LAT[n - 0xe0]!
    out += c
  }
  return out
}
