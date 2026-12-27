<script lang="ts">
  import type { Degree, Kind, Placed } from '../../core/degree'
  import { branchName } from '../../core/setup'
  import { KINDS, mine } from '../../data/degree.svelte'
  import Count from '../../ui/Count.svelte'
  import Page from '../../ui/Page.svelte'
  import CountsAs from './CountsAs.svelte'
  import CourseRow from './CourseRow.svelte'
  import Private from './Private.svelte'
  import SlotRow from './SlotRow.svelte'
  import UnitBar from './UnitBar.svelte'
  let { kind, d, onclose }: { kind: Kind; d: Degree; onclose: () => void } = $props()

  const p = $derived(d.parts.find((p) => p.kind === kind)!)
  const list = $derived(d.placed.filter((x) => x.kind === kind))
  const none = $derived(d.placed.filter((x) => x.kind === 'none'))
  const units = (n: number) => (n ? `${n} ${n === 1 ? 'unit' : 'units'}` : '')
  const many = (n: number) => `${n} ${n === 1 ? 'course' : 'courses'}`
  const right = $derived(p.left ? (kind === 'core' ? `units in ${many(d.todo.length)}` : p.more && kind !== 'ps' ? `units, about ${many(p.more)}` : 'units') : p.more ? `units, but ${many(p.more)} more` : 'units left')
  /** What's left of Practice School, by name. */
  const school = $derived.by(() => {
    if (kind !== 'ps' || (!p.left && !p.more)) return []
    const has = (re: RegExp) => list.some((x) => re.test(x.course.code.replace(/\s/g, '')))
    const final = /^BITSF4/
    return [...(!has(/F221/) && p.need.courses > 1 ? [{ title: 'Practice School I', codes: ['BITS F221'], units: 5 }] : []),
      ...(has(final) ? (p.more ? [{ title: 'Thesis or Practice School II', codes: ['BITS F412', 'a thesis'], units: 20 }] : []) : [{ title: 'Practice School II', codes: ['BITS F412'], units: 20 }, ...(p.need.courses > 2 ? [{ title: 'Thesis', codes: ['BITS F421T'], units: 0 }] : [])])]
  })
  const choices = $derived(kind === 'del' || kind === 'hel' ? mine.choices(kind).filter((c) => c.list.length) : [])
  const FEW = 8
  let whole = $state<string[]>([])
  let moving = $state<string | null>(null)
  const chosen = $derived(moving && d.placed.find((x) => x.course.id === moving))
</script>

{#snippet rows(title: string, l: Placed[])}{#if l.length}<h2>{title}</h2>{#each l as x (x.course.id)}<div class="mine-row">{#if kind === 'ps'}<SlotRow title={x.course.title || x.course.code} codes={[x.course.code]} right={units(x.course.units)} />{:else}<CourseRow course={x.course} sub={x.course.title ? x.course.code : ''} label="{x.course.title || x.course.code}, {units(x.course.units)}. Change what it counts as" onopen={() => (moving = x.course.id)}><span class="soft u">{units(x.course.units)}</span></CourseRow>{/if}</div>{/each}{/if}{/snippet}

<Page title={KINDS[kind]} nav --row="56px" --arrow="48px" {onclose}>
  <div class="fill">
    <div class="nums"><p class="big"><Count value={String(p.left)} /></p><p class="soft">{right}</p></div>
    <div class="bar"><UnitBar need={p.need.units} done={p.done.units} now={p.now.units} tall keyed /></div>
    {#if kind === 'core' && d.todo.length}<h2>Still to take</h2>{#each d.todo as s (s.codes[0])}<SlotRow title={s.title} codes={s.codes} right={units(s.units)} />{/each}{/if}
    {#if school.length}<h2>Still to take</h2>{#each school as s (s.title)}<SlotRow title={s.title} codes={s.codes} right={units(s.units)} />{/each}{/if}
    {@render rows('This semester', list.filter((x) => !x.done))}
    {@render rows('Done', list.filter((x) => x.done))}
    {#if kind === 'open'}
      <p class="about">Any course can count here if your degree doesn’t need it anywhere else. Extra humanities and discipline electives move here by themselves.</p>
      {@render rows('Not towards your degree', none)}
    {:else if kind === 'ps'}<p class="about">{p.need.courses > 2 ? 'With two degrees you do a Practice School and a thesis, one in each half of your last year.' : 'A thesis can take the place of Practice School.'}</p>{/if}
    {#if kind !== 'ps' && (list.length || (kind === 'open' && none.length))}<p class="wrong soft">In the wrong place? Tap the course to change what it counts as.</p>{/if}
    {#each choices as c (c.id)}{@const of = d.dels.find((x) => x.id === c.id)}
      <h2>{choices.length > 1 ? `${branchName(c.id)}, ${of ? `${of.have.courses} of ${of.need.courses} taken` : 'any of these'}` : 'Any of these count'}</h2>
      {#each whole.includes(c.id) ? c.list : c.list.slice(0, FEW) as e (e[0])}<SlotRow title={e[1]} codes={[e[0]]} right={units(e[2] ?? 0)} />{/each}
      {#if c.list.length > FEW && !whole.includes(c.id)}<button class="btn all" onclick={() => (whole = [...whole, c.id])}>Show all {c.list.length}</button>{/if}
    {/each}
    <Private />
  </div>
</Page>
{#if chosen}<CountsAs placed={chosen} onclose={() => (moving = null)} />{/if}

<style>
  .fill { --tall: 58px; min-height: calc(100dvh - env(safe-area-inset-top) - 56px - var(--nav)); margin-bottom: calc(-1 * var(--s5)); display: flex; flex-direction: column; }
  .nums { flex: none; padding-top: var(--s1); display: flex; justify-content: space-between; align-items: flex-end; gap: var(--s3); }
  .big { font-size: 4rem; line-height: 0.9; font-weight: 800; letter-spacing: -0.03em; }
  .bar { flex: none; margin-top: 14px; }
  h2 { flex: none; min-height: 48px; display: flex; align-items: center; font-size: var(--t-body); line-height: 1.2; }
  .u { flex: none; font-size: var(--t-small); }
  .about { flex: none; padding-block: 14px; border-top: 1px solid var(--line); line-height: 1.4; } .bar + .about { margin-top: var(--s4); }
  .wrong { flex: none; padding-top: 14px; border-top: 1px solid var(--line); font-size: var(--t-small); line-height: 1.35; } .about + .wrong { padding-top: 0; border: 0; }
  .all { flex: none; min-height: 50px; margin-block: var(--s2) var(--s4); }
</style>
