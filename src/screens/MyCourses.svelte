<script lang="ts">
  import { flip } from 'svelte/animate'
  import { loadText } from '../core/load'
  import { semName } from '../core/semesters'
  import { kindsOf, undecided, type Taken } from '../core/timetable'
  import { taking } from '../core/taking'
  import type { Course } from '../core/types'
  import { store } from '../data/store.svelte'
  import { term } from '../data/term.svelte'
  import Icon from '../ui/Icon.svelte'
  import Mark from '../ui/Mark.svelte'
  import { grow, shuffle } from '../ui/motion'
  import CourseSheet from './CourseSheet.svelte'
  import MorePage from './MorePage.svelte'
  import MoreRow from './MoreRow.svelte'
  import Sections from './Sections.svelte'
  let { onclose }: { onclose: () => void } = $props()

  const list = $derived(store.courses.filter((c) => c.sem === store.sem && taking(c)))
  let adding = $state(false)
  let at = $state('')
  function offered(c: Course): Taken | null {
    const o = term.find(c.code)
    return o?.s.length ? { id: c.id, code: c.code, offering: o, picks: c.picks ?? {} } : null
  }
  /** "L1, T3". A kind with only one section is theirs without picking. */
  const sections = (t: Taken) => kindsOf(t.offering).flatMap((k) => { const all = t.offering.s.filter((s) => s[0] === k); const n = all.length === 1 ? all[0]![1] : t.picks[k]; return n ? [`${k}${n}`] : [] }).join(', ')
</script>

<MorePage title="My courses" {onclose}>
  <div class="head"><h2 class="big">{store.sem[0] === 'S' ? semName(store.sem) : `Semester ${store.sem}`}</h2>{#if list.length}<span class="soft">{loadText(list)}</span>{/if}</div>
  {#if list.length}
    <ul>
      {#each list as c (c.id)}
        {@const t = offered(c)}
        <li animate:flip={shuffle()} transition:grow>
          <MoreRow title={c.title || c.code} sub={c.title ? c.code : ''} h={60} value={t && !undecided(t.offering, t.picks).length ? sections(t) : ''} plain={!!t && undecided(t.offering, t.picks).length > 0} onclick={() => (at = c.id)}>
            {#snippet lead()}<Mark code={c.code} />{/snippet}
            {#snippet end()}{#if t && undecided(t.offering, t.picks).length}<span class="btn main low slim with">Choose section</span>{/if}{/snippet}
          </MoreRow>
        </li>
      {/each}
    </ul>
  {:else}<p>Nothing for this semester yet.</p>{/if}
  <button class="btn with" onclick={() => (adding = true)}><Icon name="plus" size={20} weight={2.2} />Add or remove courses</button>
  <p class="note">Tap a course to change its section, or to remove or drop it.</p>

  {#snippet over()}
    {#if adding}<CourseSheet course={null} onclose={() => (adding = false)} />{/if}
    {#if at}<Sections only={at} back="My courses" onclose={() => (at = '')} />{/if}
  {/snippet}
</MorePage>

<style>
  .head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--s3); } .head .soft { flex: none; font-size: 0.9375rem; }
</style>
