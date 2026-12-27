<script lang="ts">
  import { list, professors, slotText, type Class, type Professor } from '../core/materials'
  import { spaced } from '../core/resources'
  import { KINDS } from '../core/timetable'
  import { browse } from '../data/browse.svelte'
  import { open } from '../data/open.svelte'
  import { store } from '../data/store.svelte'
  import { loadTimetable } from '../data/timetable'
  import type { Timetable } from '../core/timetable'
  import Mark from '../ui/Mark.svelte'
  import Page from '../ui/Page.svelte'
  import Row from './Row.svelte'
  /** No rating here, on purpose: people review courses, not professors. */
  let { name, onclose }: { name: string; onclose: () => void } = $props()

  let table = $state.raw<Timetable | null>(null)
  loadTimetable().then((t) => (table = t.all), () => {})
  const p = $derived<Professor | undefined>(table ? professors(table, store.people).find((x) => x.name === name) : undefined)
  const courses = $derived([...Map.groupBy(p?.classes ?? [], (c: Class) => c.codes.join())].map(([, l]) => ({ codes: l[0]!.codes, title: l[0]!.title, classes: l })))
  const only = $derived(courses.length === 1 ? courses[0]! : null)
  /** The course page may already be open underneath, so this goes back to it. */
  const go = (codes: string[]) => { open.course = codes.find((c) => browse.mine.has(c)) ?? codes[0]!; open.professor = null }
</script>

<Page title={name} above="Professor" icon="arrow" nav heading={false} {onclose}>
<div class="in">
  <h1>{name}</h1>
  {#if p?.mail}
    <div>
      <dl><div><dt>Mail</dt><dd><a href="mailto:{p.mail}">{p.mail}</a></dd></div>{#if p.room}<div><dt>Room</dt><dd>{p.room}</dd></div>{/if}</dl>
    </div>
  {/if}
  {#if table}
    <section><h2>Teaches this semester</h2>
      {#each courses as c (c.codes.join())}
        <button class="block class" onclick={() => go(c.codes)}>
          <span class="name">{c.title}<Mark code={c.codes.find((x) => browse.mine.has(x)) ?? c.codes[0]!} size={44} bare /></span><span class="codes">{spaced(c.codes[0]!)}{c.codes.length > 1 ? `, also listed as ${list(c.codes.slice(1).map(spaced))}` : ''}</span>
          {#each c.classes as s}<span class="slot"><b>{KINDS[s.kind]} {s.section}</b><b>{s.room}</b><span>{slotText(s.slots) || 'No time listed'}</span></span>{/each}
        </button>
      {:else}<p class="soft">Nothing in this timetable.</p>{/each}
    </section>
  {/if}
  {#if only}
    <section class="rows"><h2>For this course</h2>
      <Row name="Files" sub="Past papers, notes and the handout" onclick={() => browse.files(only.codes.find((c) => browse.mine.has(c)) ?? only.codes[0]!)} />
      <Row name="Reviews" sub="What students say about the course" onclick={() => go(only.codes)} />
    </section>
  {/if}
</div>
</Page>

<style>
  .in { display: flex; flex-direction: column; }
  h1 { margin: var(--s2) 0 var(--s5); font-size: 2.25rem; line-height: 1.05; letter-spacing: -0.015em; overflow-wrap: anywhere; }
  dl { margin: 0; }
  dl div { display: grid; grid-template-columns: 72px 1fr; align-items: center; min-height: 53px; border-top: 1px solid var(--line); }
  dt { color: var(--ink-soft); } dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; } dd a { display: flex; align-items: center; min-height: 48px; text-decoration: none; }
  a { color: inherit; text-underline-offset: 3px; }
  section { display: grid; gap: var(--gap); } h2 { margin-bottom: calc(-1 * var(--gap)); } div:has(> dl) + section { padding-top: var(--s4); } .rows { gap: 0; padding-top: var(--s5); } .rows h2 { margin: 0; }
  h2 { min-height: 44px; display: flex; align-items: center; font-size: var(--t-body); }
  .block { display: grid; padding: var(--s4); font-weight: 500; line-height: 1.2; } .codes { margin-top: var(--s1); font-size: 0.9375rem; }
  .name { display: flex; justify-content: space-between; gap: var(--s3); font-size: 1.375rem; font-weight: 700; line-height: 1.15; }
  .slot { display: grid; grid-template-columns: 1fr auto; margin-top: 22px; } .slot + .slot { margin-top: var(--s3); } .slot > span { grid-column: 1 / -1; margin-top: 2px; font-size: 0.9375rem; }
</style>
