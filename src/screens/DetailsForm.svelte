<script lang="ts">
  import { EXAMS, KINDS, MAX_COURSES, spaced, yearNow, yearText, type Details } from '../core/resources'
  import { BRANCHES, branchesOf } from '../core/branches'
  import { loadCatalog, search, type Entry } from '../data/catalog'
  import { store } from '../data/store.svelte'
  /** What every upload has to say about itself. The same form is used to fix one later. */
  let { d = $bindable(), id }: { d: Partial<Details>; id: string } = $props()

  let all = $state.raw<Entry[]>([])
  loadCatalog().then((l) => (all = l), () => {})
  let q = $state('')
  const chosen = $derived(d.courses ?? [])
  const mine = $derived(store.codes.map((c) => c.replace(/\s+/g, '')).filter((c) => !chosen.includes(c)))
  const hits = $derived(search(all, q, 5).map((e) => [e[0].replace(/\s+/g, ''), e[1]] as const).filter((e) => !chosen.includes(e[0])))
  const add = (c: string) => { d.courses = [...chosen, c]; q = '' }
  const under = $derived.by(() => {
    if (!chosen.length) return ''
    const names = [...new Set(chosen.flatMap((c) => branchesOf(c).map((b) => b[1])))]
    return names.length === BRANCHES.length ? 'every branch' : names.length > 4 ? `${names.length} branches, including ${names.slice(0, 2).join(' and ')}` : names.join(', ')
  })
  const now = yearNow(new Date())
  const years = Array.from({ length: 12 }, (_, i) => now - i)
</script>

<div class="stack">
  <div class="stack">
    <h3>Which course?</h3>
    {#if chosen.length}<div class="row">{#each chosen as c}<button type="button" class="btn on" aria-label="Remove {spaced(c)}" onclick={() => (d.courses = chosen.filter((x) => x !== c))}>{spaced(c)} ✕</button>{/each}</div>{/if}
    {#if chosen.length < MAX_COURSES}
      {#if !chosen.length && mine.length}<div class="row">{#each mine as c}<button type="button" class="btn" onclick={() => add(c)}>{spaced(c)}</button>{/each}</div>{/if}
      <input type="search" id="{id}-course" bind:value={q} autocomplete="off" aria-label="Find a course" placeholder={chosen.length ? 'Add another, if it’s for more than one' : 'Code or name, like CS F213'} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (hits[0]) add(hits[0][0]) } }} />
      {#each hits as [c, t]}<button type="button" class="hit flat" onclick={() => add(c)}><b>{spaced(c)}</b> <span class="soft">{t}</span></button>{/each}
    {/if}
    {#if under}<p class="small soft">Shows up under {under}.</p>{/if}
  </div>
  <div class="stack">
    <h3 id="{id}-kind">What is it?</h3>
    <div class="row" role="group" aria-labelledby="{id}-kind">{#each KINDS as [k, t]}<button type="button" class={['btn', d.kind === k && 'on']} aria-pressed={d.kind === k} onclick={() => (d.kind = k)}>{t}</button>{/each}</div>
    {#if d.kind === 'paper'}<div class="row" role="group" aria-label="Which exam">{#each EXAMS as x}<button type="button" class={['btn', d.exam === x && 'on']} aria-pressed={d.exam === x} onclick={() => (d.exam = x)}>{x}</button>{/each}</div>{/if}
  </div>
  <div class="two">
    <label>Year it’s from<select id="{id}-year" bind:value={d.year}><option value={undefined}>Choose</option>{#if d.year && !years.includes(d.year)}<option value={d.year}>{yearText(d.year)}</option>{/if}{#each years as y}<option value={y}>{yearText(y)}</option>{/each}</select></label>
    <label>Semester<select id="{id}-sem" bind:value={d.sem}><option value={undefined}>Choose</option><option value={1}>First</option><option value={2}>Second</option><option value={0}>Not sure</option></select></label>
  </div>
  <label>{d.kind === 'paper' || d.kind === 'handout' ? 'Anything to add? (optional)' : 'Name'}<input id="{id}-title" bind:value={d.title} maxlength="120" autocomplete="off" placeholder={d.kind === 'paper' ? 'With solutions' : d.kind === 'handout' ? '' : 'Unit 2, trees and heaps'} /></label>
</div>

<style>
  h3 { font-size: var(--t-small); font-weight: 400; color: var(--ink-soft); }
  .stack .stack { gap: var(--s2); }
  .on { background: var(--ink); color: var(--bg); }
  .hit { min-height: var(--tap); text-align: start; padding: var(--s2) 0; border-bottom: 1px solid var(--line); }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
</style>
