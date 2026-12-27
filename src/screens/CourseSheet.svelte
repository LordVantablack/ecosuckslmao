<script lang="ts">
  import { codeKey } from '../core/cgpa'
  import { SEMESTERS, semName } from '../core/semesters'
  import { taking } from '../core/taking'
  import type { Course } from '../core/types'
  import { validUnits } from '../data/backup'
  import { loadCatalog, search, type Entry } from '../data/catalog'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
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

  const hits = $derived(search(all, q))
  const here = $derived(new Set(store.courses.filter((c) => c.sem === into && taking(c)).map((c) => codeKey(c.code))))
  const earlier = $derived(store.courses.find((c) => c.id !== start?.id && c.sem !== sem && code.trim() && codeKey(c.code) === codeKey(code)))

  /** The same course, already in that semester. Twice would count its units twice. */
  const twin = $derived(store.courses.find((c) => c.id !== start?.id && c.sem === sem && taking(c) && code.trim() && codeKey(c.code) === codeKey(code)))
  /** Edits the one they have instead of adding another. */
  function openTwin(c: Course) { start = c; [code, title, units, error] = [c.code, c.title, String(c.units), ''] }

  function choose(e: Entry) {
    if (e[2] !== null) {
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
    if (start) store.put({ ...start, ...c })
    else store.add({ ...c, grade: null })
    onclose()
  }
</script>

<Sheet title={start ? 'Edit course' : `Add to ${semName(into)}`} {onclose}>
  {#if !manual}
    <!-- svelte-ignore a11y_autofocus -->
    <input type="search" id="find" bind:this={findEl} bind:value={q} autofocus autocomplete="off" enterkeyhint="search" aria-label="Find a course" placeholder="Code or name, like CS F111"
      onkeydown={(e) => e.key === 'Enter' && hits[0] && !here.has(codeKey(hits[0][0])) && choose(hits[0])} />
    <div class="hits">
      {#each hits as h (h[0])}
        <button class="hit flat" disabled={here.has(codeKey(h[0]))} onclick={() => choose(h)}>
          <span><b>{h[0]}</b><br /><span class="soft">{h[1]}</span></span>
          <span class="small soft num">{here.has(codeKey(h[0])) ? 'Added' : h[2] === null ? 'Set units' : `${h[2]} units`}</span>
        </button>
      {:else}
        <p class="soft">{q.trim() ? 'No course like that in the list.' : 'You can add several, one after another.'}</p>
      {/each}
    </div>
    <button class="btn" onclick={() => { manual = true; title = q }}>Type it in myself</button>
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
  .hit:disabled { opacity: 0.55; }
  .pair { display: grid; grid-template-columns: 2fr 1fr; gap: var(--s3); }
  .err { color: var(--bad); }
</style>
