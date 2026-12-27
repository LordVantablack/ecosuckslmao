<script lang="ts">
  import { newId } from '../core/id'
  import { cgpa, history, show } from '../core/cgpa'
  import { device } from '../core/device'
  import { LETTERS, OTHER, pretty } from '../core/grades'
  import { SEMESTERS, semName, semRank } from '../core/semesters'
  import { needsIn, type Partial, type Sheet as Read } from '../core/sheet'
  import type { Course, Grade } from '../core/types'
  import { validUnits } from '../data/backup'
  import { imported, untouched } from '../data/carry'
  import { loadCatalog, type Entry } from '../data/catalog'
  import { openSheet } from '../data/pdf'
  import { store } from '../data/store.svelte'
  import Icon from '../ui/Icon.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import MorePage from './MorePage.svelte'
  import MoreRow from './MoreRow.svelte'
  import Notice from './Notice.svelte'
  let { onclose }: { onclose: () => void } = $props()

  let busy = $state(false)
  let error = $state('')
  let read = $state.raw<Read | null>(null)
  let found = $state.raw<Course[]>([])
  const ours = $derived(show(cgpa(found)))
  const same = $derived(read?.cgpa != null && Math.abs(read.cgpa - Number(ours)) < 0.0051)
  const each = $derived(history(found))
  const semGpa = (s: string) => { const r = each.find((x) => x.sem === s); return r ? show(r.sgpa) : '–' }
  const sems = $derived(SEMESTERS.filter((s) => found.some((c) => c.sem === s)))
  const replaced = $derived(store.courses.filter((c) => (sems as string[]).includes(c.sem)).length)

  /** Filled in by the app, in semesters the sheet doesn't have. */
  const extra = $derived(untouched(store.courses, found).length)

  async function open(f: File | undefined) {
    if (!f) return
    busy = true; error = ''; read = null
    try {
      const [s, list] = await Promise.all([openSheet(f), loadCatalog()])
      const names = new Map(list.map((e) => [e[0], e[1]]))
      found = s.courses.filter((c) => validUnits(c.units)).map((c, i) => ({ ...c, id: newId(), title: names.get(c.code) ?? c.title, order: i + 1 }))
      read = { ...s, unread: [...s.unread, ...s.courses.filter((c) => !validUnits(c.units)).map((c) => `${c.code} ${c.title}`)] }
    } catch (e) { error = (e as Error).message }
    busy = false
  }
  function save() {
    store.replaceAll(imported(store.courses, found), `Imported ${found.length} courses`, { needs: needsIn(read!, found) })
    // Past semesters leave them on the one they're in now.
    if (semRank(sems.at(-1)!) > semRank(store.sem)) store.setSem(sems.at(-1)!)
    onclose()
  }
  /** Rows it couldn't finish reading, and the one being finished by hand. */
  let fixing = $state.raw<Partial | null>(null)
  let units = $state('')
  let listed = $state.raw(new Map<string, Entry>())
  loadCatalog().then((l) => (listed = new Map(l.map((e) => [e[0], e]))), () => {})
  const partOf = (raw: string) => read?.partial.find((x) => x.raw === raw)
  const nameOf = (x: Partial) => listed.get(x.code)?.[1] ?? x.title
  const semText = (s: string) => (s[0] === 'S' ? semName(s) : `Semester ${s}`)
  const graded = $derived(store.courses.filter((c) => (sems as string[]).includes(c.sem) && c.grade).length)
  function finish(grade: Grade) {
    const x = fixing!, u = x.units ?? Number(units)
    found = [...found, { id: newId(), code: x.code, title: nameOf(x), units: u, sem: x.sem, grade, ...(x.counts && { counts: x.counts }), order: found.length + 1 }]
    read = { ...read!, unread: read!.unread.filter((r) => r !== x.raw) }
    fixing = null
  }
</script>

{#snippet step(n: number)}<span class="step num">{n}</span>{/snippet}

<MorePage title="Import from ERP" gap={20} {onclose}>
  <p class="lead">Fill in every past semester at once, instead of typing each grade.</p>
  <div>
    <MoreRow title="Get your performance sheet" sub="In ERP, download it as a PDF" h={72}>{#snippet lead()}{@render step(1)}{/snippet}{#snippet end()}<a class="btn low slim with" href="https://sis.erp.bits-pilani.ac.in/psp/sisprd/EMPLOYEE/HRMS/h/?tab=DEFAULT" target="_blank" rel="noreferrer">Open ERP <Icon name="out" size={16} weight={2.2} /></a>{/snippet}</MoreRow>
    <MoreRow title="Choose that PDF here" h={72}>{#snippet lead()}{@render step(2)}{/snippet}</MoreRow>
  </div>
  <label class={['btn main with pick', busy && 'off']}>{busy ? 'Reading…' : 'Choose PDF'}<input id="pdf" type="file" accept=".pdf,application/pdf" disabled={busy} onchange={(e) => { const el = e.currentTarget; open(el.files?.[0]).then(() => (el.value = '')) }} /></label>
  {#if error}<Notice>{error}</Notice>{/if}
  <div class="box"><p><b>The PDF never leaves this {device()}.</b> It’s read here, and we don’t get a copy.</p></div>

  {#if read}
    <MorePage title="Check what we read" onclose={() => (read = null)}>
      <div><p class="cap">CGPA from your sheet</p><p class="huge num">{ours}</p>
        {#if same}<p class="ok"><Icon name="check" size={22} weight={2.8} />Matches your sheet</p>{/if}</div>
      {#if !same}<Notice>{read.cgpa === null ? 'Your sheet has no CGPA to compare with, so check this one' : `Your sheet says ${read.cgpa.toFixed(2)}, so something is ${read.unread.length ? 'missing' : 'wrong'}`}</Notice>{/if}
      {#if read.unread.length}
        <div class="box"><h2 class="big">We couldn’t read {read.unread.length} {read.unread.length === 1 ? 'row' : 'rows'}</h2>
          {#each read.unread as raw, i (raw)}{@const x = partOf(raw)}
            {#if x}<MoreRow title={x.code} sub="{semText(x.sem)}, {nameOf(x)}" h={52}>{#snippet end()}<button class="act" onclick={() => { units = String(listed.get(x.code)?.[2] ?? ''); fixing = x }}>Add grade</button>{/snippet}</MoreRow>
            {:else}<MoreRow title={raw} sub="Add it yourself in Academics" h={52} />{/if}
          {/each}</div>
      {/if}
      <div>{#each sems as s}{@const n = found.filter((c) => c.sem === s).length}<MoreRow title={semText(s)} h={54}>{#snippet end()}<span class="n">{n} {n === 1 ? 'course' : 'courses'}</span><b class="sg num">{semGpa(s)}</b>{/snippet}</MoreRow>{/each}</div>
      <div class="end">
        {#if same && replaced}<p class="note">{graded ? `This replaces ${graded} ${graded === 1 ? 'grade' : 'grades'} you typed in for these semesters.` : `This replaces the ${replaced} ${replaced === 1 ? 'course' : 'courses'} you have in these semesters.`} You can undo it.</p>{/if}
        {#if extra}<p class="note">It also removes {extra} {extra === 1 ? 'course' : 'courses'} we filled in with an A that {extra === 1 ? 'isn’t' : 'aren’t'} on your sheet.{same && replaced ? '' : ' You can undo it.'}</p>{/if}
        <button class={['btn', { main: same || !read.unread.length }]} disabled={!found.length} onclick={save}>{read.unread.length ? `Import the ${found.length} we read` : `Import ${found.length} ${found.length === 1 ? 'course' : 'courses'}`}</button>
      </div>

      {#if fixing}{@const x = fixing}
        <Sheet title="Your grade in {x.code}" onclose={() => (fixing = null)}>
          {#if x.units === null}<label class="field">Units<input id="fix-units" bind:value={units} inputmode="decimal" autocomplete="off" /></label>{/if}
          <div class="chips">{#each [...LETTERS, ...OTHER.map((o) => o.grade)] as g}<button class="btn" disabled={x.units === null && (!units.trim() || !validUnits(Number(units)))} onclick={() => finish(g)}>{pretty(g)}</button>{/each}</div>
        </Sheet>
      {/if}
    </MorePage>
  {/if}
</MorePage>

<style>
  .lead { font-size: 1.1875rem; font-weight: 600; }
  .pick { position: relative; font-size: 1rem; cursor: pointer; }
  .pick input { position: absolute; inset: 0; opacity: 0; height: 100%; cursor: pointer; }
  .pick:focus-within { outline: 3px solid var(--ink); outline-offset: 2px; }
  .off { opacity: 0.6; }
  .cap { font-size: 0.9375rem; line-height: normal; color: var(--ink-soft); }
  .huge { font-size: 4.5rem; font-weight: 700; line-height: 1; letter-spacing: -0.03em; }
  .ok { margin-top: 6px; display: flex; align-items: center; gap: 8px; font-size: var(--t-body); line-height: normal; font-weight: 700; }
  .n { color: var(--ink-soft); }
  .sg { width: 52px; text-align: end; font-size: 1.25rem; }
</style>
