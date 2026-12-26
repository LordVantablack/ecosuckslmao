<script lang="ts">
  import { BRANCHES } from '../core/branches'
  import { codeKey } from '../core/cgpa'
  import { branchOf } from '../core/roles'
  import { spaced } from '../core/resources'
  import { browse } from '../data/browse.svelte'
  import type { Entry } from '../data/catalog'
  import { open } from '../data/open.svelte'
  import { store } from '../data/store.svelte'
  import Mark from '../ui/Mark.svelte'
  import Pick from './Pick.svelte'
  import Row from './Row.svelte'
  let { catalog, found }: { catalog: Entry[]; found: Entry[] } = $props()

  browse.loadRatings()
  let limit = $state(40)
  $effect(() => { void [browse.courseBranch, browse.courseYear]; limit = 40 })
  const searching = $derived(!!browse.q.trim())
  const yours = $derived(store.courses.filter((c) => c.sem === store.sem && c.code))
  const inIt = $derived(browse.courseBranch ? browse.within(browse.courseBranch, browse.courseYear) : () => true)
  const rest = $derived.by(() => {
    if (searching) return found
    const l = catalog.filter((e) => { const k = codeKey(e[0]); return !browse.mine.has(k) && inIt(k) })
    // A branch also takes other departments' courses. Its own come first.
    const own = BRANCHES.find((b) => b[0] === browse.courseBranch)?.[2] ?? []
    const other = (e: Entry) => +!own.includes(branchOf(codeKey(e[0])) ?? '')
    return own.length ? l.sort((a, b) => other(a) - other(b)) : l
  })
  const branch = $derived(BRANCHES.find((b) => b[0] === browse.courseBranch)?.[1] ?? 'All courses')
  const units = (u: number | null) => (u ? `, ${u} ${u === 1 ? 'unit' : 'units'}` : '')
</script>

{#snippet course(key: string, title: string, u: number | null)}
  {@const r = browse.ratings[key]}
  <Row tall={61} name={title || spaced(key)} sub="{spaced(key)}{units(u)}" onclick={() => (open.course = key)}>
    {#snippet lead()}<Mark code={key} />{/snippet}
    {#snippet end()}<span class="end">{#if r?.stars}<b>{r.stars}</b>{/if}{#if r}<span class="small soft">{r.count} {r.count === 1 ? 'review' : 'reviews'}</span>{/if}</span>{/snippet}
  </Row>
{/snippet}

{#if searching}
  {#if found.length}<div class="cols">{#each found as [c, t, u] (c)}{@render course(codeKey(c), t, u)}{/each}</div>
  {:else}<p class="soft none" role="status">No course matches that.</p>{/if}
{:else}
  <div class="row">
    <Pick id="mc-branch" label="Branch" plain={browse.own} options={[['', 'All branches'], ...BRANCHES.map((b) => [b[0], b[1]] as const)]} value={browse.courseBranch} onpick={(b) => browse.setCourseBranch(b)} />
    {#if browse.courseBranch}<Pick id="mc-year" label="Year" options={[['', 'Any year'], ['1', '1st year'], ['2', '2nd year'], ['3', '3rd year']]} value={browse.courseYear} onpick={(y) => (browse.courseYear = y)} />{/if}
  </div>
  {#if yours.length}<section><h2>Yours this semester</h2><div class="cols">{#each yours as c (c.id)}{@render course(codeKey(c.code), c.title, c.units)}{/each}</div></section>{/if}
  <section><h2>{branch}</h2><div class="cols">{#each rest.slice(0, limit) as [c, t, u] (c)}{@render course(codeKey(c), t, u)}{/each}</div>
    {#if rest.length > limit}<button class="btn" onclick={() => (limit += 40)}>Show more</button>{/if}</section>
{/if}

<style>
  h2 { min-height: 44px; display: flex; align-items: center; font-size: var(--t-body); }
  .end { flex: none; display: grid; text-align: end; line-height: 1.2; } .end b { font-size: 1.25rem; } .end span { font-size: 0.875rem; }
  section { padding-top: var(--s2); } section + section { padding-top: var(--s3); }
  section > .btn { margin-top: var(--s4); }
  .none { padding-block: var(--s5); }
  @media (min-width: 900px) { .cols { display: grid; grid-template-columns: 1fr 1fr; column-gap: var(--s6); } }
</style>
