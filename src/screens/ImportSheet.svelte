<script lang="ts">
  import { cgpa, show } from '../core/cgpa'
  import { SEMESTERS, semName } from '../core/semesters'
  import type { Sheet as Read } from '../core/sheet'
  import type { Course } from '../core/types'
  import { validUnits } from '../data/backup'
  import { carryOver } from '../data/carry'
  import { loadCatalog } from '../data/catalog'
  import { openSheet } from '../data/pdf'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
  let { onclose }: { onclose: () => void } = $props()

  let busy = $state(false)
  let error = $state('')
  let read = $state.raw<Read | null>(null)
  let found = $state.raw<Course[]>([])
  const ours = $derived(show(cgpa(found)))
  const same = $derived(read?.cgpa != null && Math.abs(read.cgpa - Number(ours)) < 0.0051)
  const sems = $derived(SEMESTERS.filter((s) => found.some((c) => c.sem === s)))
  const replaced = $derived(store.courses.filter((c) => (sems as string[]).includes(c.sem)).length)

  async function open(f: File | undefined) {
    if (!f) return
    busy = true; error = ''; read = null
    try {
      const [s, list] = await Promise.all([openSheet(f), loadCatalog()])
      const names = new Map(list.map((e) => [e[0], e[1]]))
      found = s.courses.filter((c) => validUnits(c.units)).map((c, i) => ({ ...c, id: crypto.randomUUID(), title: names.get(c.code) ?? c.title, order: i + 1 }))
      read = { ...s, unread: [...s.unread, ...s.courses.filter((c) => !validUnits(c.units)).map((c) => `${c.code} ${c.title}`)] }
    } catch (e) { error = (e as Error).message }
    busy = false
  }
  function save() {
    const keep = store.courses.filter((c) => !(sems as string[]).includes(c.sem))
    const base = Math.max(0, ...keep.map((c) => c.order))
    store.replaceAll([...keep, ...carryOver(store.courses, found).map((c) => ({ ...c, order: base + c.order }))], `Imported ${found.length} courses`)
    store.setSem(sems.at(-1)!)
    onclose()
  }
</script>

<Sheet title="Import from ERP" {onclose}>
  {#if !read}
    <p class="soft">Choose your performance sheet PDF. It’s read on this device and never uploaded.</p>
    <label class={["btn main pick", busy && "off"]}>{busy ? 'Reading…' : 'Choose PDF'}<input id="pdf" type="file" accept=".pdf,application/pdf" disabled={busy} onchange={(e) => open(e.currentTarget.files?.[0])} /></label>
    {#if error}<p role="alert" class="err">{error}</p>{/if}
  {:else}
    <div>
      <p class="big num">{ours}</p>
      {#if same}<p>Matches the CGPA on your sheet.</p>
      {:else if read.cgpa !== null}<p class="err" role="alert">Your sheet says {read.cgpa.toFixed(2)}, so something was read wrong or missed. Check the grades after importing.</p>
      {:else}<p class="soft">Your sheet has no CGPA to compare with, so check this one.</p>{/if}
    </div>
    <ul>{#each sems as s}{@const n = found.filter((c) => c.sem === s)}<li><span>{semName(s)}</span><span class="soft num">{n.length} {n.length === 1 ? 'course' : 'courses'}{n.some((c) => !c.grade) ? `, ${n.filter((c) => !c.grade).length} without a grade` : ''}</span></li>{/each}</ul>
    {#if read.unread.length}<div class="miss"><p><b>Couldn’t read {read.unread.length} {read.unread.length === 1 ? 'row' : 'rows'}.</b> Add {read.unread.length === 1 ? 'it' : 'them'} yourself:</p>{#each read.unread as u}<p class="small">{u}</p>{/each}</div>{/if}
    <button class="btn main" onclick={save}>Import {found.length} courses</button>
    {#if replaced}<p class="small soft">This replaces the {replaced} you already have in these semesters. You can undo it.</p>{/if}
  {/if}
</Sheet>

<style>
  .pick { display: grid; place-items: center; font-size: 1rem; color: var(--on-accent); cursor: pointer; position: relative; }
  .pick input { position: absolute; inset: 0; opacity: 0; height: 100%; cursor: pointer; }
  .pick:focus-within { outline: 3px solid var(--accent); outline-offset: 2px; }
  .off { opacity: 0.6; }
  .big { font-size: 2.5rem; font-weight: 700; line-height: 1.1; }
  .err { color: var(--bad); }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; justify-content: space-between; padding: var(--s2) 0; border-bottom: 1px solid var(--line); }
  .miss { padding: var(--s3); border-radius: var(--r1); background: var(--panel); }
</style>
