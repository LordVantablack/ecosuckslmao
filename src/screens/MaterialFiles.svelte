<script lang="ts">
  import { flip } from 'svelte/animate'
  import { BRANCHES } from '../core/branches'
  import { whenText, type Eval } from '../core/evals'
  import { fileGroups } from '../core/materials'
  import { KINDS, spaced, whenOf, yearNow, yearText, type Resource } from '../core/resources'
  import { browse } from '../data/browse.svelte'
  import { open } from '../data/open.svelte'
  import { SIGN_IN } from '../data/remote'
  import { store } from '../data/store.svelte'
  import { shuffle } from '../ui/motion'
  import Icon from '../ui/Icon.svelte'
  import Mark from '../ui/Mark.svelte'
  import Quilt from '../ui/Quilt.svelte'
  import FileFilters from './FileFilters.svelte'
  import ResourceRow from './ResourceRow.svelte'
  let { found, evals, titleOf, years }: { found: Resource[]; evals: Eval[]; titleOf: (key: string) => string; years: number[] } = $props()

  const FEW = 2
  let filtering = $state(false)
  let limit = $state(40)
  const nameOf = (k: string) => titleOf(k) || spaced(k)
  const one = $derived(browse.reach === 'set' && browse.picked.length === 1 ? browse.picked[0]! : '')
  const grouped = $derived(browse.reach === 'mine' && browse.sort === 'eval')
  const groups = $derived(grouped ? fileGroups(found, store.codes, evals, {}, titleOf) : [])
  /** One course's files under the year they're from. */
  const byYear = $derived(one && browse.sort !== 'new' ? [...Map.groupBy(found, (r) => (current(r) ? 'This semester' : yearText(r.year)))] : [])
  $effect(() => { void [browse.q, browse.reach, browse.kind, browse.from, browse.sort]; limit = 40 })
  const whose = $derived(browse.reach === 'mine' ? 'My courses' : browse.reach === 'all' ? 'All courses' : browse.reach === 'branch' ? (BRANCHES.find((b) => b[0] === browse.branch)?.[1] ?? 'All branches') : one ? nameOf(one) : `${browse.picked.length} courses`)
  const today = new Date()
  const current = (r: Resource) => r.year === yearNow(today) && (!r.sem || r.sem === (today.getMonth() >= 6 ? 1 : 2))
  /** Only an eval that's nearly here is worth a red tag above files. */
  const soon = (e: Eval) => ['Today', 'Tomorrow'].includes(whenText(e))
  const narrowed = $derived(!!browse.kind || !!browse.from)
  /** A search looks everywhere, so the filters only show if some are on. */
  const chips = $derived(!browse.q.trim() || narrowed || browse.whose !== 'mine')
</script>

{#if store.me}
  {#if chips}<div class="row chips">
    <button class="btn who" aria-pressed={browse.reach !== 'all'} aria-haspopup="dialog" onclick={() => (filtering = true)}><span>{whose}</span><Icon name="drop" size={18} weight={2.4} /></button>
    <button class="btn" aria-pressed={!!browse.kind} aria-haspopup="dialog" onclick={() => (filtering = true)}>{KINDS.find((k) => k[0] === browse.kind)?.[1] ?? (one ? 'Type' : 'Any type')}<Icon name="drop" size={18} weight={2.4} /></button>
    <button class="btn" aria-pressed={!!browse.from} aria-haspopup="dialog" onclick={() => (filtering = true)}>{browse.from ? yearText(browse.from) : one ? 'Year' : 'Any year'}<Icon name="drop" size={18} weight={2.4} /></button>
  </div>{/if}

  {#if !found.length}
    <div class={['empty', one && 'marked']}>
      {#if one}<Mark code={one} size={88} />{:else if !browse.q && !narrowed}<Quilt rows={3} />{/if}
      {#if browse.q || narrowed}<h2>Nothing matches that</h2><p class="soft">Try fewer words, or look through every course.</p>
        <button class="btn main" onclick={() => { browse.clear(); browse.whose = 'all'; browse.q = '' }}>See all files</button>
      {:else}<h2>Nobody has added anything {one ? `for ${nameOf(one)}` : browse.reach === 'mine' ? 'for your courses' : 'here'}</h2><p class="soft">A handout or last year’s paper is the most useful thing to start with.</p>
        <div class="row"><button class="btn main" onclick={() => (open.upload = one || true)}>Upload the first file</button>{#if browse.reach === 'mine' && store.resources.length}<button class="btn" onclick={() => (browse.whose = 'all')}>See all courses</button>{/if}</div>{/if}
    </div>
  {:else if grouped}
    <div class="cols">
      {#each groups as g (g.course)}
        <section animate:flip={shuffle()}>
          <div class="head" data-opens><Mark code={g.course} size={30} /><h2><button onclick={() => (open.course = g.course)}>{nameOf(g.course)}</button></h2>{#if g.next && soon(g.next)}<span class="tag">{g.next.kind} {whenText(g.next).toLowerCase()}</span>{/if}
            {#if g.files.length > FEW}<button class="all" aria-label="All {g.files.length} files for {nameOf(g.course)}" onclick={() => browse.files(g.course)}>All {g.files.length}</button>{/if}</div>
          <ul>{#each g.files.slice(0, FEW) as r (r.id)}<ResourceRow {r} />{/each}</ul>
        </section>
      {/each}
    </div>
  {:else if byYear.length}
    <div class="cols years">{#each byYear as [y, l] (y)}<section><div class="head"><h2>{y}</h2></div><ul>{#each l as r (r.id)}<ResourceRow {r} when={y === 'This semester' ? whenOf(r) : r.sem ? `Sem ${r.sem}` : ''} />{/each}</ul></section>{/each}</div>
  {:else}
    <ul class="flatlist">{#each found.slice(0, limit) as r (r.id)}<ResourceRow {r} {titleOf} codes brief />{/each}</ul>
    {#if found.length > limit}<div><button class="btn" onclick={() => (limit += 40)}>Show more</button></div>{/if}
  {/if}
{:else if !__PREVIEW__}<p class="soft">Sign in to see handouts, notes and past papers.</p><div><a class="btn main go" href={SIGN_IN}>Sign in with BITS mail</a></div>
{:else}<p class="soft">Handouts, notes and past papers show up here in the full app.</p>{/if}

{#if filtering}<FileFilters {years} {titleOf} count={found.length} onclose={() => (filtering = false)} />{/if}

<style>
  .chips { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin-inline: calc(var(--s5) * -1); padding-inline: var(--s5); }
  .chips .btn { flex: none; display: inline-flex; align-items: center; gap: var(--s1); min-height: 44px; padding: 0 10px 0 14px; font-size: 0.9375rem; }
  .who { max-width: 220px; } .who span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cols { display: grid; gap: 0 var(--s6); }
  section { padding-top: 14px; } .years section { padding-top: 10px; }
  .chips + .flatlist { padding-top: var(--s3); }
  .head { display: flex; align-items: center; gap: 10px; min-height: 44px; }
  h2 { font-size: var(--t-body); }
  h2 button { min-height: 44px; padding: 0; font: inherit; text-align: start; }
  .tag { flex: none; padding: 4px 8px; background: var(--eval); color: var(--on-eval); font-size: 0.875rem; font-weight: 700; line-height: 1.2; }
  .all { flex: none; margin-inline-start: auto; min-height: 44px; padding: 0; font-size: 0.9375rem; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
  ul { margin: 0; padding: 0; list-style: none; }
  .empty { display: grid; justify-items: start; align-content: center; flex: 1; padding-block: var(--s5); line-height: 1.4; }
  .empty h2 { margin-top: var(--s5); font-size: 1.75rem; line-height: 1.1; letter-spacing: -0.01em; } .marked h2 { margin-top: 24px; }
  .empty p { margin: var(--s3) 0 24px; } .empty .btn { font-size: var(--t-body); min-height: 52px; padding-inline: 18px; }
  .go { display: inline-grid; place-items: center; text-decoration: none; }
  @media (min-width: 900px) { .cols { grid-template-columns: 1fr 1fr; align-items: start; } .flatlist { max-width: 720px; } }
</style>
