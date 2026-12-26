<script lang="ts">
  import { semName } from '../core/semesters'
  import { kindsOf, undecided, type Offering, type Taken } from '../core/timetable'
  import type { Course } from '../core/types'
  import { store } from '../data/store.svelte'
  import { loadTimetable } from '../data/timetable'
  import Icon from '../ui/Icon.svelte'
  import Mark from '../ui/Mark.svelte'
  import Page from '../ui/Page.svelte'
  import { grow, shuffle } from '../ui/motion'
  import { flip } from 'svelte/animate'
  import CourseSheet from './CourseSheet.svelte'
  import SectionSheet from './SectionSheet.svelte'
  let { onclose }: { onclose: () => void } = $props()

  let find = $state.raw<(code: string) => Offering | undefined>(() => undefined)
  loadTimetable().then((t) => (find = t.find), () => {})
  const list = $derived(store.courses.filter((c) => c.sem === store.sem))
  const taken = $derived(list.flatMap((c): Taken[] => { const o = c.grade !== 'W' && c.grade !== 'RC' ? find(c.code) : undefined; return o?.s.length ? [{ id: c.id, code: c.code, offering: o, picks: c.picks ?? {} }] : [] }))
  let editing = $state.raw<Course | 'new' | null>(null)
  let choosing = $state.raw<Course | null>(null)
  /** "L1, T3". A kind with only one section is theirs without picking. */
  const sections = (t: Taken) => kindsOf(t.offering).flatMap((k) => { const all = t.offering.s.filter((s) => s[0] === k); const n = all.length === 1 ? all[0]![1] : t.picks[k]; return n ? [`${k}${n}`] : [] }).join(', ')
</script>

<Page title="My courses" above="Semester {semName(store.sem)}" {onclose}>
  {#if list.length}
    <ul>
      {#each list as c (c.id)}
        {@const t = taken.find((x) => x.id === c.id)}
        <li animate:flip={shuffle()} transition:grow>
          <button class="course flat" onclick={() => (editing = c)}><Mark code={c.code} /><span><b>{c.title || c.code}</b><span class="small soft">{c.title ? `${c.code}, ` : ''}{c.units} {c.units === 1 ? 'unit' : 'units'}</span></span></button>
          {#if t}{@const todo = undecided(t.offering, t.picks).length}<button class={['btn', { main: todo }]} aria-label="{todo ? 'Pick' : 'Change'} section for {c.title || c.code}" onclick={() => (choosing = c)}>{todo ? 'Pick section' : sections(t)}</button>{/if}
        </li>
      {/each}
    </ul>
  {:else}<p class="soft">Nothing for this semester yet.</p>{/if}
  <button class="btn add" onclick={() => (editing = 'new')}><Icon name="plus" size={20} weight={2.4} />Add a course</button>
  <p class="soft">Tap a course to change or drop it, or its section to switch. Your classes and evals follow this list.</p>

  {#if editing}<CourseSheet course={editing === 'new' ? null : editing} onclose={() => (editing = null)} />{/if}
  {#if choosing}<SectionSheet course={choosing} {taken} onclose={() => (choosing = null)} />{/if}
</Page>

<style>
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; align-items: center; gap: var(--s3); border-bottom: 1px solid var(--line); }
  .course { flex: 1; min-height: 64px; padding: var(--s2) 0; display: flex; align-items: center; gap: var(--s3); text-align: start; }
  .course span { display: grid; gap: 2px; line-height: 1.25; overflow-wrap: anywhere; }
  b { font-weight: 600; }
  li > .btn { flex: none; padding: 0 var(--s3); }
  .add { display: flex; align-items: center; justify-content: center; gap: var(--s2); }
</style>
