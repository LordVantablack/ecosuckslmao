<script lang="ts">
  import { list, professors, slotText, type Class, type Professor } from '../core/materials'
  import { spaced } from '../core/resources'
  import { KINDS } from '../core/timetable'
  import { browse } from '../data/browse.svelte'
  import { open } from '../data/open.svelte'
  import { store } from '../data/store.svelte'
  import { loadTimetable } from '../data/timetable'
  import type { Timetable } from '../core/timetable'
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

<Page title={name} above="Professor" {onclose}>
  {#if p?.mail}
    <div>
      <dl><div><dt>Mail</dt><dd><a href="mailto:{p.mail}">{p.mail}</a></dd></div>{#if p.room}<div><dt>Room</dt><dd>{p.room}</dd></div>{/if}</dl>
      <p class="small soft">From <a href={p.page} target="_blank" rel="noopener noreferrer">their page on BITS’s site</a>, so check there if it looks out of date.</p>
    </div>
  {/if}
  {#if table}
    <section><h2>Teaches in {table.term}</h2>
      {#each courses as c (c.codes.join())}
        <button class="block class" onclick={() => go(c.codes)}>
          <span class="name">{c.title}</span><span>{spaced(c.codes[0]!)}{c.codes.length > 1 ? `, also listed as ${list(c.codes.slice(1).map(spaced))}` : ''}</span>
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
</Page>

<style>
  dl { margin: 0 0 var(--s2); }
  dl div { display: grid; grid-template-columns: 72px 1fr; align-items: center; min-height: 52px; border-top: 1px solid var(--line); }
  dl div:last-child { border-bottom: 1px solid var(--line); }
  dt { color: var(--ink-soft); } dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; } dd a { display: flex; align-items: center; min-height: 48px; text-decoration: none; }
  a { color: inherit; text-underline-offset: 3px; }
  section { display: grid; gap: var(--gap); } .rows { gap: 0; }
  h2 { min-height: 44px; display: flex; align-items: center; font-size: var(--t-body); }
  .block { display: grid; gap: 2px; padding: var(--s4); font-weight: 500; }
  .name { font-size: 1.375rem; font-weight: 700; line-height: 1.15; }
  .slot { display: grid; grid-template-columns: 1fr auto; margin-top: var(--s4); } .slot > span { grid-column: 1 / -1; font-size: 0.9375rem; }
</style>
