<script lang="ts">
  import { codeKey } from '../core/cgpa'
  import { hasLimit, loadText, takenIn } from '../core/load'
  import { SEMESTERS, semName } from '../core/semesters'
  import { taking } from '../core/taking'
  import type { Course } from '../core/types'
  import { validUnits } from '../data/backup'
  import { loadCatalog, search, type Entry } from '../data/catalog'
  import { clashesIn } from '../data/clashes'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import Notice from './Notice.svelte'
  let { course, into = store.sem, onclose }: { course: Course | null; /** the semester a new course goes in */ into?: string; onclose: () => void } = $props()

  // svelte-ignore state_referenced_locally
  const first = course
  /** The course being edited, or null for a new one. */
  let start = $state.raw(first)
  let q = $state('')
  let manual = $state(!!first)
  let code = $state(first?.code ?? '')
  let title = $state(first?.title ?? '')
  let sem = $state(first?.sem ?? into)
  let units = $state(first ? String(first.units) : '')
  let error = $state('')
  let all = $state.raw<Entry[]>([])
  let unitsEl = $state<HTMLInputElement>()
  let findEl = $state<HTMLInputElement>()
  if (!first) loadCatalog().then((l) => (all = l), () => (manual = true))

  const now = $derived(takenIn(store.courses, into))
  /** What they searched for. Before that, what's in this semester already, to take off. */
  const hits = $derived(q.trim() ? search(all, q) : now.filter((c) => c.code).map((c): Entry => [c.code, c.title, c.units]))
  const here = $derived(new Map(now.map((c) => [codeKey(c.code), c])))
  const load = $derived(hasLimit(into, store.sem) ? loadText(now) : '')
  /** Only for the semester they're in, which is the one the timetable is for. */
  const clashes = () => (into === store.sem ? clashesIn(takenIn(store.courses, into), into) : [])
  const earlier = $derived(store.courses.find((c) => c.id !== start?.id && c.sem !== sem && code.trim() && codeKey(c.code) === codeKey(code)))

  /** The same course, already in that semester. Twice would count its units twice. */
  const twin = $derived(store.courses.find((c) => c.id !== start?.id && c.sem === sem && taking(c) && code.trim() && codeKey(c.code) === codeKey(code)))
  /** Edits the one they have instead of adding another. */
  function openTwin(c: Course) { start = c; [code, title, units, error] = [c.code, c.title, String(c.units), ''] }

  /** Adds it, or takes it back off if it's in already. */
  function choose(e: Entry) {
    error = ''
    const mine = here.get(codeKey(e[0]))
    if (mine) return void store.remove(mine)
    if (e[2] !== null) {
      error = store.full({ code: e[0], title: e[1], units: e[2], sem: into })
      if (error) return
      store.add({ code: e[0], title: e[1], units: e[2], sem: into, grade: null })
      findEl?.select() // ready to type the next one
      return
    }
    ;[code, title, units, manual] = [e[0], e[1], '', true]
    setTimeout(() => unitsEl?.focus())
  }
  function save(ev: SubmitEvent) {
    ev.preventDefault()
    if (twin) return void (start ? 0 : openTwin(twin))
    const u = units.trim() === '' ? NaN : Number(units)
    if (!code.trim() && !title.trim()) return void (error = 'Give the course a code or a name.')
    if (!validUnits(u)) return void (error = 'Units must be a number from 0 to 40, like 3 or 0.5.')
    const c = { code: code.trim().toUpperCase(), title: title.trim(), units: u, sem }
    error = store.full({ ...c, id: start?.id })
    if (error) return
    const before = clashes()
    if (start) store.put({ ...start, ...c })
    else store.add({ ...c, grade: null })
    const clash = clashes().find((x) => !before.includes(x))
    if (clash) store.say(clash)
    onclose()
  }
</script>

<Sheet title={start ? 'Edit course' : sem !== into || manual ? `Add to ${semName(into)}` : `Courses in ${semName(into)}`} {onclose}>
  {#if !manual}
    <!-- svelte-ignore a11y_autofocus -->
    <input type="search" id="find" bind:this={findEl} bind:value={q} autofocus autocomplete="off" enterkeyhint="search" aria-label="Find a course" placeholder="Code or name, like CS F111"
      onkeydown={(e) => e.key === 'Enter' && q.trim() && hits[0] && !here.has(codeKey(hits[0][0])) && choose(hits[0])} />
    <div class="hits">
      {#each hits as h (h[0])}
        <button class="hit flat" onclick={() => choose(h)}>
          <span><b>{h[0]}</b>{#if h[2] !== null}<span class="soft">, {h[2]} {h[2] === 1 ? 'unit' : 'units'}</span>{/if}<br /><span class="soft">{h[1]}</span></span>
          <span class="do">{here.has(codeKey(h[0])) ? 'Remove' : h[2] === null ? 'Set units' : 'Add'}</span>
        </button>
      {:else}
        <p class="soft">{q.trim() ? 'No course like that in the list.' : 'Search for a course to add it.'}</p>
      {/each}
    </div>
    {#each clashes() as c (c)}<Notice>{c}</Notice>{/each}
    {#if error}<p role="alert" class="err">{error}</p>{:else if load}<p class="soft">{load}</p>{/if}
    <button class="btn" onclick={() => { manual = true; title = q; error = '' }}>Type it in myself</button>
  {:else}
    <form class="stack" onsubmit={save}>
      <div class="pair">
        <label>Code<input id="code" bind:value={code} maxlength="40" autocapitalize="characters" autocomplete="off" /></label>
        <label>Units<input id="units" bind:this={unitsEl} bind:value={units} inputmode="decimal" autocomplete="off" /></label>
      </div>
      <label>Name<input id="title" bind:value={title} maxlength="200" autocomplete="off" /></label>
      <label>Semester<select id="sem" bind:value={sem}>{#each SEMESTERS as s}<option value={s}>{s[0] === 'S' ? `Summer after year ${s[1]}` : s}</option>{/each}</select></label>
      {#if twin}<p class="small" role="status"><b>{twin.code} is already in {semName(sem)}.</b></p>{:else if earlier}<p class="small soft">You also took this in {semName(earlier.sem)}. Only the later grade counts towards your CGPA.</p>{/if}
      {#if error}<p role="alert" class="err">{error}</p>{/if}
      <button class="btn main" disabled={!!twin && !!start}>{start ? 'Save' : twin ? 'Open the one you have' : 'Add course'}</button>
      {#if start}<button type="button" class="btn bad" onclick={() => { store.remove(start!); onclose() }}>Remove course</button>{/if}
    </form>
  {/if}
</Sheet>

<style>
  .hits { height: min(44dvh, 420px); overflow-y: auto; overscroll-behavior: contain; }
  .hit { width: 100%; min-height: 60px; display: flex; justify-content: space-between; align-items: center; gap: var(--s3); text-align: start; padding: var(--s2) var(--s1); border-bottom: 1px solid var(--line); }
  .hit > :last-child { flex: none; }
  .do { min-width: 76px; padding: 9px 12px; border-radius: var(--r-button); background: var(--panel); font-size: 0.9375rem; line-height: 1.2; font-weight: 700; text-align: center; }
  .pair { display: grid; grid-template-columns: 2fr 1fr; gap: var(--s3); }
  .err { color: var(--bad); }
</style>
