<script lang="ts">
  import { BRANCHES, inBranch } from '../core/branches'
  import { KINDS, findResources, spaced, yearText, type Kind, type Sort } from '../core/resources'
  import { loadCatalog, loadTitles, search, type Entry } from '../data/catalog'
  import { SIGN_IN } from '../data/remote'
  import { open } from '../data/open.svelte'
  import { store } from '../data/store.svelte'
  import Page from '../ui/Page.svelte'
  import ResourceRow from './ResourceRow.svelte'
  let { onclose }: { onclose: () => void } = $props()

  let all = $state.raw<Entry[]>([])
  let titles = $state.raw(new Map<string, string>())
  loadCatalog().then((l) => (all = l), () => {})
  loadTitles().then((m) => (titles = m), () => {})

  let q = $state('')
  /** '' for everything, 'mine', 'set' for hand-picked courses, or a branch code */
  let scope = $state('')
  let year = $state('')
  let picked = $state<string[]>([])
  let kind = $state<Kind | ''>('')
  let from = $state(0)
  let sort = $state<Sort>('year')
  let limit = $state(40)

  const mine = $derived(new Set(store.codes.map((c) => c.replace(/\s+/g, ''))))
  const course = $derived.by(() => {
    if (!scope) return undefined
    if (scope === 'mine') return (c: string) => mine.has(c)
    if (scope === 'set') return (c: string) => picked.includes(c)
    const memo = new Map<string, boolean>(), [b, y] = [scope, year]
    return (c: string) => { if (!memo.has(c)) memo.set(c, inBranch(c, b, y)); return memo.get(c)! }
  })
  const found = $derived(findResources(store.resources, { q, kind, year: from || undefined, course, sort }, (k) => titles.get(k) ?? ''))
  const courses = $derived(search(all, q, 6).map((e) => [e[0].replace(/\s+/g, ''), e[1]] as const))
  const years = $derived([...new Set(store.resources.map((r) => r.year))].sort((a, b) => b - a))
  $effect(() => { void [q, scope, year, kind, from, sort]; limit = 40 })
</script>

<Page title="Search" {onclose}>
  <!-- svelte-ignore a11y_autofocus -->
  <input type="search" id="q" bind:value={q} autofocus autocomplete="off" enterkeyhint="search" aria-label="Search courses, notes and papers" placeholder="Course, topic, or “midsem 2024”" />

  {#if courses.length}
    <section class="stack" aria-labelledby="s-courses"><h2 id="s-courses">Courses</h2>
      <ul>{#each courses as [c, t] (c)}<li><button class="hit" onclick={() => (open.course = c)}><b>{spaced(c)}</b><span class="soft">{t}</span></button>
        {#if scope === 'set'}<button class="btn" aria-pressed={picked.includes(c)} onclick={() => { picked = picked.includes(c) ? picked.filter((x) => x !== c) : [...picked, c]; q = '' }}>{picked.includes(c) ? 'Picked' : 'Pick'}</button>{/if}</li>{/each}</ul>
    </section>
  {/if}

  <section class="stack" aria-labelledby="s-notes">
    <div class="head"><h2 id="s-notes">Notes and papers</h2>{#if store.me}<button class="btn" onclick={() => (open.upload = true)}>Add</button>{/if}</div>
    {#if store.me}
      <div class="filters">
        <label>For<select id="s-scope" bind:value={scope}><option value="">All courses</option><option value="mine">My courses</option><option value="set">Courses I pick</option><optgroup label="Branches">{#each BRANCHES as [b, n]}<option value={b}>{n}</option>{/each}</optgroup></select></label>
        <label>Type<select id="s-kind" bind:value={kind}><option value="">Any</option>{#each KINDS as [k, t]}<option value={k}>{t}</option>{/each}</select></label>
        <label>From<select id="s-from" bind:value={from}><option value={0}>Any year</option>{#each years as y}<option value={y}>{yearText(y)}</option>{/each}</select></label>
        <label>Sort by<select id="s-sort" bind:value={sort}><option value="year">Year</option><option value="course">Course</option><option value="new">Newest added</option></select></label>
      </div>
      {#if scope && scope !== 'mine' && scope !== 'set'}<div class="row" role="group" aria-label="Courses from">{#each [['', 'All'], ['1', '1st year'], ['2', '2nd year'], ['3', '3rd year']] as [y, t]}<button class="btn" aria-pressed={year === y} onclick={() => (year = y!)}>{t}</button>{/each}</div>{/if}
      {#if scope === 'set'}<div class="row">{#each picked as c}<button class="btn" aria-label="Remove {spaced(c)}" onclick={() => (picked = picked.filter((x) => x !== c))}>{spaced(c)} ✕</button>{:else}<p class="soft">Search for a course above, then tap Pick.</p>{/each}</div>{/if}
      {#if found.length}
        <p class="small soft" role="status">{found.length} found</p>
        <ul>{#each found.slice(0, limit) as r (r.id)}<ResourceRow {r} codes />{/each}</ul>
        {#if found.length > limit}<div><button class="btn" onclick={() => (limit += 40)}>Show more</button></div>{/if}
      {:else if scope !== 'set' || picked.length}<p class="soft" role="status">{store.resources.length ? 'Nothing matches that yet.' : 'Nobody has added any yet.'}</p>{/if}
    {:else if !__PREVIEW__}<p class="soft">Sign in to search handouts, notes and past papers too.</p><div><a class="btn main link" href={SIGN_IN}>Sign in with BITS mail</a></div>
    {:else}<p class="soft">These show up here in the full app.</p>{/if}
  </section>
</Page>

<style>
  .head { display: flex; justify-content: space-between; align-items: center; gap: var(--s3); }
  .filters { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; align-items: center; gap: var(--s3); border-bottom: 1px solid var(--line); } li .btn { flex: none; }
  .hit { flex: 1; display: grid; min-height: 60px; align-content: center; text-align: start; padding: var(--s2) 0; }
  [aria-pressed='true'] { background: var(--ink); color: var(--bg); }
  .link { display: inline-grid; place-items: center; text-decoration: none; }
</style>
