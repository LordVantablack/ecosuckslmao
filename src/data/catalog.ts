export type Entry = [code: string, title: string, units: number | null]
let list: Promise<Entry[]> | null = null
/** Loaded the first time someone adds a course, not at startup. */
export const loadCatalog = () => (list ??= import('./catalog.json').then((m) => m.default as Entry[]))

let names: Promise<Map<string, string>> | null = null
/** Course names by key, like 'CSF213' */
export const loadTitles = () => (names ??= loadCatalog().then((l) => new Map(l.map((e) => [e[0].replace(/\s+/g, ''), e[1]]))))

export function search(all: Entry[], q: string, limit = 20): Entry[] {
  const text = q.trim().toUpperCase()
  if (!text) return []
  const tight = text.replace(/\s+/g, '')
  const words = text.split(/\s+/)
  const hits: [number, Entry][] = []
  for (const e of all) {
    const code = e[0].replace(/\s+/g, '')
    const title = e[1].toUpperCase()
    const rank = code === tight ? 0 : code.startsWith(tight) ? 1 : title.startsWith(text) ? 2
      : words.every((w) => title.includes(w) || e[0].includes(w)) ? 3 : -1
    if (rank >= 0) hits.push([rank, e])
  }
  return hits.sort((a, b) => a[0] - b[0]).slice(0, limit).map((h) => h[1])
}
