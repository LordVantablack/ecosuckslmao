<script lang="ts">
  import { cgpa, history, show } from '../core/cgpa'
  import { device } from '../core/device'
  import { SEMESTERS, semName, semRank } from '../core/semesters'
  import type { Sheet as Read } from '../core/sheet'
  import type { Course } from '../core/types'
  import { validUnits } from '../data/backup'
  import { carryOver } from '../data/carry'
  import { loadCatalog } from '../data/catalog'
  import { openSheet } from '../data/pdf'
  import { store } from '../data/store.svelte'
  import Icon from '../ui/Icon.svelte'
  import Page from '../ui/Page.svelte'
  import { fade } from '../ui/motion'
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
    // Past semesters leave them on the one they're in now.
    if (semRank(sems.at(-1)!) > semRank(store.sem)) store.setSem(sems.at(-1)!)
    onclose()
  }
</script>

{#snippet step(n: number)}<span class="step num">{n}</span>{/snippet}

<Page title={read ? 'Check what we read' : 'Import from ERP'} {onclose}>
  {#key !!read}<div class="part" in:fade>
    {#if !read}
      <p class="lead">Fill in every past semester at once, instead of typing each grade.</p>
      <div>
        <MoreRow title="Get your performance sheet" sub="In ERP, download it as a PDF">{#snippet lead()}{@render step(1)}{/snippet}{#snippet end()}<a class="btn erp" href="https://sis.erp.bits-pilani.ac.in/psp/sisprd/EMPLOYEE/HRMS/h/?tab=DEFAULT" target="_blank" rel="noreferrer">Open ERP<Icon name="out" size={16} /></a>{/snippet}</MoreRow>
        <MoreRow title="Choose that PDF here" sub="You’ll see what it found before anything changes">{#snippet lead()}{@render step(2)}{/snippet}</MoreRow>
      </div>
      <label class={['btn main pick', busy && 'off']}>{busy ? 'Reading…' : 'Choose PDF'}<input id="pdf" type="file" accept=".pdf,application/pdf" disabled={busy} onchange={(e) => { const el = e.currentTarget; open(el.files?.[0]).then(() => (el.value = '')) }} /></label>
      {#if error}<Notice>{error}</Notice>{/if}
      <p class="block"><b>The PDF never leaves this {device()}.</b> It’s read here, and we don’t get a copy.</p>
    {:else}
      <div><p class="soft">CGPA from what we read</p><p class="big num">{ours}</p>
        {#if same}<p class="ok"><Icon name="check" size={22} weight={2.8} />Matches your sheet</p>{/if}</div>
      {#if !same}<Notice>{read.cgpa !== null ? `Your sheet says ${read.cgpa.toFixed(2)}, so something was missed or read wrong` : 'Your sheet has no CGPA to compare with, so check this one'}</Notice>{/if}
      {#if read.unread.length}<div class="block stack"><h2>We couldn’t read {read.unread.length} {read.unread.length === 1 ? 'row' : 'rows'}</h2>{#each read.unread as u}<p>{u}</p>{/each}<p class="small soft">Add {read.unread.length === 1 ? 'it' : 'them'} yourself in Academics after importing.</p></div>{/if}
      <div>{#each sems as s}{@const l = found.filter((c) => c.sem === s)}{@const blank = l.filter((c) => !c.grade).length}
        <MoreRow title={s[0] === 'S' ? semName(s) : `Semester ${s}`} sub="{l.length} {l.length === 1 ? 'course' : 'courses'}{blank ? `, ${blank} without a grade` : ''}">{#snippet end()}<b class="sg num">{semGpa(s)}</b>{/snippet}</MoreRow>{/each}</div>
      {#if replaced}<p class="small soft">This replaces the {replaced} {replaced === 1 ? 'course' : 'courses'} you already have in these semesters. You can undo it.</p>{/if}
      <div class="stack"><button class="btn main" disabled={!found.length} onclick={save}>Import {found.length} {found.length === 1 ? 'course' : 'courses'}</button><button class="btn" onclick={() => (read = null)}>Choose another PDF</button></div>
    {/if}
  </div>{/key}
</Page>

<style>
  .part { display: grid; gap: var(--s5); }
  .lead { font-size: var(--t-title); }
  .step { flex: none; width: 28px; height: 28px; display: grid; place-items: center; border-radius: var(--r-button); background: var(--ink); color: var(--bg); font-weight: 700; font-size: var(--t-small); }
  .erp { flex: none; padding: 0 var(--s3); display: flex; align-items: center; gap: 6px; color: inherit; text-decoration: none; }
  .pick { display: grid; place-items: center; font-size: var(--t-body); color: var(--bg); cursor: pointer; position: relative; }
  .pick input { position: absolute; inset: 0; opacity: 0; height: 100%; cursor: pointer; }
  .pick:focus-within { outline: 3px solid var(--ink); outline-offset: 2px; }
  .off { opacity: 0.6; }
  .big { font-size: var(--t-hero); font-weight: 700; line-height: 1; letter-spacing: -0.03em; }
  .ok { margin-top: var(--s1); display: flex; align-items: center; gap: var(--s2); font-weight: 700; }
  .sg { font-size: var(--t-title); }
</style>
