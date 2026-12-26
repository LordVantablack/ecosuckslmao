<script lang="ts">
  import { BRANCHES } from '../core/branches'
  import { KINDS, spaced, yearText } from '../core/resources'
  import { browse, type FileSort, type Whose } from '../data/browse.svelte'
  import { loadCatalog, search, type Entry } from '../data/catalog'
  import { grow } from '../ui/motion'
  import Icon from '../ui/Icon.svelte'
  import Sheet from '../ui/Sheet.svelte'
  /** Each choice applies at once, so the button can say how many files are left. */
  let { years, count, titleOf, onclose }: { years: number[]; count: number; titleOf: (key: string) => string; onclose: () => void } = $props()

  let all = $state.raw<Entry[]>([])
  loadCatalog().then((l) => (all = l), () => {})
  let q = $state('')
  const hits = $derived(search(all, q, 5).map((e) => [e[0].replace(/\s+/g, ''), e[1]] as const).filter((e) => !browse.picked.includes(e[0])))
  const WHOSE: [Whose, string][] = [['mine', 'My courses'], ['all', 'All courses'], ['branch', 'A branch'], ['set', 'Pick courses']]
  const SORTS: [FileSort, string][] = [['eval', 'Next eval first'], ['year', 'Newest year'], ['course', 'Course'], ['new', 'Just added']]
  function whose(w: Whose) {
    browse.whose = w
    if (w === 'branch') browse.branch ||= browse.own || BRANCHES[0]![0]
  }
</script>

<Sheet close title="Filter files" {onclose}>
<div class="all">
  <section aria-labelledby="ff-whose"><h3 id="ff-whose">Whose courses</h3>
    <div class="row">{#each WHOSE as [w, t]}<button class="btn" aria-pressed={browse.reach === w} onclick={() => whose(w)}>{t}</button>{/each}</div>
    {#if browse.whose === 'branch'}
      <div class="two" transition:grow>
        <label>Branch<select id="ff-branch" bind:value={browse.branch}>{#each BRANCHES as [b, n]}<option value={b}>{n}</option>{/each}</select></label>
        <label>Year of study<select id="ff-year" bind:value={browse.year}><option value="">Every year</option><option value="1">1st year</option><option value="2">2nd year</option><option value="3">3rd year</option></select></label>
      </div>
    {:else if browse.whose === 'set'}
      <div class="stack more" transition:grow>
        {#if browse.picked.length}<div class="row">{#each browse.picked as c (c)}<button class="btn tag" aria-pressed="true" aria-label="Remove {titleOf(c) || spaced(c)}" onclick={() => (browse.picked = browse.picked.filter((x) => x !== c))}><span>{titleOf(c) || spaced(c)}</span><Icon name="close" size={16} weight={2.6} /></button>{/each}</div>{/if}
        <input type="search" id="ff-course" bind:value={q} autocomplete="off" aria-label="Find a course" placeholder="Course name or code" />
        {#each hits as [c, t] (c)}<button class="hit flat" onclick={() => { browse.picked = [...browse.picked, c]; q = '' }}><b>{t}</b><span class="soft small">{spaced(c)}</span></button>{/each}
      </div>
    {/if}
  </section>
  <section aria-labelledby="ff-kind"><h3 id="ff-kind">Type</h3>
    <div class="row"><button class="btn" aria-pressed={!browse.kind} onclick={() => (browse.kind = '')}>Any</button>{#each KINDS as [k, t]}<button class="btn" aria-pressed={browse.kind === k} onclick={() => (browse.kind = k)}>{t}</button>{/each}</div>
  </section>
  <div class="two">
    <label>Year<select id="ff-from" bind:value={browse.from}><option value={0}>Any year</option>{#each years as y}<option value={y}>{yearText(y)}</option>{/each}</select></label>
    <label>Sort by<select id="ff-sort" bind:value={browse.sort}>{#each SORTS as [s, t]}<option value={s}>{t}</option>{/each}</select></label>
  </div>
  <div class="end"><button class="btn" onclick={() => browse.clear()}>Clear</button><button class="btn main" onclick={onclose}>{count ? `Show ${count} ${count === 1 ? 'file' : 'files'}` : 'No files match'}</button></div>
</div>
</Sheet>

<style>
  .all { display: grid; gap: var(--s4); padding-top: var(--s1); } label { gap: 6px; font-weight: 600; }
  h3 { margin-bottom: var(--s2); font-size: 0.9375rem; font-weight: 600; }
  .row .btn { min-height: 44px; padding: 0 14px; font-size: 0.9375rem; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
  section > .two, .more { padding-top: var(--s3); }
  .tag { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; }
  .tag span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hit { display: grid; min-height: 56px; align-content: center; padding: var(--s1) 0; border-bottom: 1px solid var(--line); text-align: start; }
  .end { display: flex; gap: 10px; padding-top: var(--s1); } .end .btn { font-size: var(--t-body); min-height: 52px; padding-inline: 18px; } .end .main { flex: 1; }
</style>
