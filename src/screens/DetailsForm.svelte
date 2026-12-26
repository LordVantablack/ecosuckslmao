<script lang="ts">
  import { EXAMS, KINDS, MAX_COURSES, spaced, yearNow, yearText, type Details } from '../core/resources'
  import { BRANCHES, branchesOf } from '../core/branches'
  import { loadCatalog, loadTitles, search, type Entry } from '../data/catalog'
  import { grow } from '../ui/motion'
  import Icon from '../ui/Icon.svelte'
  import { store } from '../data/store.svelte'
  /** What every upload has to say about itself. The same form is used to fix one later. */
  let { d = $bindable(), id }: { d: Partial<Details>; id: string } = $props()

  let all = $state.raw<Entry[]>([])
  let titles = $state.raw(new Map<string, string>())
  loadCatalog().then((l) => (all = l), () => {})
  loadTitles().then((m) => (titles = m), () => {})
  const nameOf = (c: string) => titles.get(c) ?? spaced(c)
  let q = $state('')
  /** finding a second course */
  let more = $state(false)
  const chosen = $derived(d.courses ?? [])
  const mine = $derived(store.codes.map((c) => c.replace(/\s+/g, '')).filter((c) => !chosen.includes(c)))
  const hits = $derived(search(all, q, 5).map((e) => [e[0].replace(/\s+/g, ''), e[1]] as const).filter((e) => !chosen.includes(e[0])))
  const add = (c: string) => { d.courses = [...chosen, c]; q = ''; more = false }
  const under = $derived.by(() => {
    if (!chosen.length) return ''
    const names = [...new Set(chosen.flatMap((c) => branchesOf(c).map((b) => b[1])))]
    return names.length === BRANCHES.length ? 'every branch' : names.length > 4 ? `${names.length} branches, including ${names.slice(0, 2).join(' and ')}` : names.join(', ')
  })
  const now = yearNow(new Date())
  const years = Array.from({ length: 12 }, (_, i) => now - i)
</script>

<div class="form">
  <section aria-labelledby="{id}-c"><h3 id="{id}-c">Course</h3>
    {#if chosen.length}<div class="row">
      {#each chosen as c (c)}<button type="button" class="btn tag" aria-pressed="true" aria-label="Remove {nameOf(c)}" onclick={() => (d.courses = chosen.filter((x) => x !== c))}><span>{nameOf(c)}</span><Icon name="close" size={16} weight={2.6} /></button>{/each}
      {#if chosen.length < MAX_COURSES && !more}<button type="button" class="btn" onclick={() => (more = true)}>Add another</button>{/if}
    </div>{/if}
    {#if !chosen.length || more}
      <div class="stack" transition:grow>
        {#if mine.length}<div class="row">{#each mine as c (c)}<button type="button" class="btn tag" onclick={() => add(c)}><span>{nameOf(c)}</span></button>{/each}</div>{/if}
        <input type="search" id="{id}-course" bind:value={q} autocomplete="off" aria-label="Find a course" placeholder={mine.length ? 'Or find another, like CS F213' : 'Course name or code'} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (hits[0]) add(hits[0][0]) } }} />
        {#each hits as [c, t] (c)}<button type="button" class="hit flat" onclick={() => add(c)}><b>{t}</b><span class="soft small">{spaced(c)}</span></button>{/each}
      </div>
    {/if}
    {#if under}<p class="small soft">Shows up under {under}.</p>{/if}
  </section>
  <section aria-labelledby="{id}-kind"><h3 id="{id}-kind">What is it?</h3>
    <div class="row">{#each KINDS as [k, t]}<button type="button" class="btn" aria-pressed={d.kind === k} onclick={() => (d.kind = k)}>{t}</button>{/each}</div>
  </section>
  {#if d.kind === 'paper'}<section aria-labelledby="{id}-exam" transition:grow><h3 id="{id}-exam">Which exam?</h3>
    <div class="row">{#each EXAMS as x}<button type="button" class="btn" aria-pressed={d.exam === x} onclick={() => (d.exam = x)}>{x}</button>{/each}</div>
  </section>{/if}
  <div class="two">
    <label>Year it’s from<select id="{id}-year" bind:value={d.year}><option value={undefined}>Choose</option>{#if d.year && !years.includes(d.year)}<option value={d.year}>{yearText(d.year)}</option>{/if}{#each years as y}<option value={y}>{yearText(y)}</option>{/each}</select></label>
    <label>Semester<select id="{id}-sem" bind:value={d.sem}><option value={undefined}>Choose</option><option value={1}>First</option><option value={2}>Second</option><option value={0}>Not sure</option></select></label>
  </div>
  <label>{d.kind === 'paper' || d.kind === 'handout' ? 'Anything to add? (optional)' : 'Name'}<input id="{id}-title" bind:value={d.title} maxlength="120" autocomplete="off" placeholder={d.kind === 'paper' ? 'With solutions' : d.kind === 'handout' ? '' : 'Unit 2, trees and heaps'} /></label>
</div>

<style>
  .form { display: grid; gap: var(--s5); }
  section { display: grid; gap: 10px; }
  h3 { font-size: var(--t-body); font-weight: 700; }
  .row .btn { min-height: 44px; padding: 0 14px; font-size: 0.9375rem; }
  .tag { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; }
  .tag span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hit { display: grid; min-height: 56px; align-content: center; padding: var(--s1) 0; border-bottom: 1px solid var(--line); text-align: start; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
</style>
