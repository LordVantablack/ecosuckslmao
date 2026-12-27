<script lang="ts">
  import { codeKey } from '../core/cgpa'
  import { allEvals, isPast, nowParts } from '../core/evals'
  import { examsOf, findEvals, findProfessors, professors } from '../core/materials'
  import { findResources, looksLikeCode } from '../core/resources'
  import { withShared } from '../core/shared'
  import type { Taken, Timetable } from '../core/timetable'
  import { taking } from '../core/taking'
  import { browse, type Tab } from '../data/browse.svelte'
  import { loadCatalog, loadTitles, search, type Entry } from '../data/catalog'
  import { open } from '../data/open.svelte'
  import { store } from '../data/store.svelte'
  import { loadTimetable } from '../data/timetable'
  import { fade } from '../ui/motion'
  import Icon from '../ui/Icon.svelte'
  import Tray from '../ui/Tray.svelte'
  import MaterialCourses from './MaterialCourses.svelte'
  import MaterialEvals from './MaterialEvals.svelte'
  import MaterialFiles from './MaterialFiles.svelte'
  import MaterialProfessors from './MaterialProfessors.svelte'

  let catalog = $state.raw<Entry[]>([])
  let titles = $state.raw(new Map<string, string>())
  let table = $state.raw<Timetable | null>(null)
  loadCatalog().then((l) => (catalog = l), () => {})
  loadTitles().then((m) => (titles = m), () => {})
  loadTimetable().then((t) => (table = t.all), () => {})
  const titleOf = (k: string) => titles.get(k) ?? ''

  const now = nowParts()
  const q = $derived(browse.q.trim())
  const taken = $derived.by((): Taken[] => {
    if (!table) return []
    const by = new Map(Object.entries(table.courses).map(([k, o]) => [codeKey(k), o]))
    return store.courses.filter((c) => c.sem === store.sem && taking(c)).flatMap((c) => { const offering = by.get(codeKey(c.code)); return offering ? [{ id: c.id, code: c.code, offering, picks: c.picks ?? {} }] : [] })
  })
  const known = $derived(withShared(store.evals, store.shared, store.codes).filter((e) => e.kind !== 'Reminder'))
  const mine = $derived(allEvals(known, taken))
  const every = $derived(table ? examsOf(table, [...known, ...store.shared.filter((s) => !browse.mine.has(codeKey(s.code)))]) : mine)
  const people = $derived(table ? professors(table, store.people) : [])

  const files = $derived(findResources(store.resources, { q, kind: browse.kind, year: browse.from || undefined, course: browse.course, sort: browse.sort === 'eval' ? 'year' : browse.sort }, titleOf))
  const courses = $derived.by(() => {
    const l = q ? search(catalog, q, 60) : []
    // Someone who typed a whole code wants that course, not ones that nearly match.
    const same = looksLikeCode(q) ? l.filter((e) => codeKey(e[0]).startsWith(codeKey(q))) : []
    return same.length ? same : l
  })
  const profs = $derived(findProfessors(people, q, q || !browse.profBranch ? undefined : browse.within(browse.profBranch, browse.profYear)))
  // A search covers every course's evals, for the same reason it covers every course's files.
  const pool = $derived(browse.evalsOf === 'mine' && !q ? mine : browse.evalsOf === 'all' || browse.evalsOf === 'mine' ? every : every.filter((e) => browse.within(browse.evalsOf, '')(codeKey(e.code))))
  const evals = $derived(findEvals(pool, q, browse.evalKind, titleOf).filter((e) => !isPast(e, now)))

  const counts = $derived<Record<Tab, number>>({ files: files.length, courses: courses.length, professors: profs.length, evals: evals.length })
  const NAMES = [['files', 'Files'], ['courses', 'Courses'], ['professors', 'Professors'], ['evals', 'Evals']] as const
  const many = (n: number) => (n >= 60 ? '60+' : String(n))
  const tabs = $derived(NAMES.map(([id, name]): [Tab, string, string?] => (q ? [id, name, id === 'courses' ? many(counts[id]) : String(counts[id])] : [id, name])))
  const alone = $derived(browse.reach === 'set' && browse.picked.length === 1 ? titleOf(browse.picked[0]!) : '')
  const HINT: Record<Tab, string> = { files: 'Course, topic or “midsem 2024”', courses: 'Course name or code', professors: 'Professor or course', evals: 'Course or eval' }
  let box: HTMLInputElement
</script>

<div class="wrap">
  <header><h1>Materials</h1>{#if store.me}<button class="btn main up" onclick={() => (open.upload = browse.whose === 'set' && browse.picked.length === 1 ? browse.picked[0]! : true)}><Icon name="upload" size={20} weight={2.4} />Upload</button>{/if}</header>
  <div class="find">
    <Icon name="search" size={22} weight={2.2} />
    <input type="search" id="q" bind:this={box} bind:value={browse.q} autocomplete="off" enterkeyhint="search" aria-label="Search materials" placeholder={alone && browse.tab === 'files' ? `Search ${alone}` : HINT[browse.tab]} />
    {#if browse.q}<button class="clear" aria-label="Clear search" transition:fade onclick={() => { browse.q = ''; box.focus() }}><Icon name="close" size={22} weight={2.2} /></button>{/if}
  </div>
  <div class="tabs"><Tray fit label="Materials" options={tabs} value={browse.tab} onpick={(t) => (browse.tab = t)} /></div>

  {#key browse.tab}
    <div class="body" in:fade>
      {#if browse.tab === 'files'}<MaterialFiles found={files} evals={mine} {titleOf} years={[...new Set(store.resources.map((r) => r.year))].sort((a, b) => b - a)} />
      {:else if browse.tab === 'courses'}<MaterialCourses {catalog} found={courses} />
      {:else if browse.tab === 'professors'}<MaterialProfessors all={people} found={profs} />
      {:else}<MaterialEvals found={evals} {titleOf} />{/if}
    </div>
  {/key}
</div>

<style>
  .wrap { display: flex; flex-direction: column; min-height: calc(100dvh - var(--nav) - env(safe-area-inset-top)); padding-bottom: var(--s5); }
  header { display: flex; align-items: center; justify-content: space-between; min-height: 64px; }
  h1 { font-size: 1.25rem; }
  .up { display: flex; align-items: center; gap: var(--s1); min-height: 44px; padding: 0 14px 0 10px; font-size: 1rem; }
  .find { position: relative; display: grid; align-items: center; }
  .find > :global(svg) { position: absolute; inset-inline-start: 14px; pointer-events: none; }
  .find input { min-height: 50px; padding-inline: 42px 46px; appearance: none; }
  .find input::-webkit-search-cancel-button { display: none; }
  .clear { position: absolute; inset-inline-end: 2px; width: 44px; height: 44px; display: grid; place-items: center; }
  .tabs { margin-top: var(--s3); }
  .body { flex: 1; display: flex; flex-direction: column; align-items: stretch; padding-top: var(--s3); }
  @media (min-width: 900px) { .tabs { width: 480px; } }
</style>
