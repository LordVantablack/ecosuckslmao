<script lang="ts">
  import { cgpa, expectedCgpa, show } from '../../core/cgpa'
  import { LETTERS, OTHER, pretty } from '../../core/grades'
  import type { Course, Grade, Letter } from '../../core/types'
  import { store } from '../../data/store.svelte'
  import Mark from '../../ui/Mark.svelte'
  import Sheet from '../../ui/Sheet.svelte'
  import Tray from '../../ui/Tray.svelte'
  import { grow } from '../../ui/motion'
  let { course: start, actual = false, onclose }: { course: Course; actual?: boolean; onclose: () => void } = $props()
  const course = $derived(store.courses.find((c) => c.id === start.id) ?? start)
  // svelte-ignore state_referenced_locally
  let kind = $state<'expected' | 'actual'>(actual ? 'actual' : 'expected')
  let more = $state(false)
  const now = $derived(kind === 'actual' ? course.grade : course.expected ?? null)
  const FIRST: Grade[] = ['NC', 'W', 'GA']
  const units = $derived(`${course.units} ${course.units === 1 ? 'unit' : 'units'}`)

  /** The CGPA if this course had that grade. */
  function would(g: Letter) {
    const list = store.courses.map((c) => (c.id !== course.id ? c : kind === 'actual' ? { ...c, grade: g } : { ...c, grade: null, expected: g }))
    return show(kind === 'actual' ? cgpa(list) : expectedCgpa(list))
  }
  function pick(g: Grade | null) {
    if (kind === 'actual') store.setGrade(course, g)
    else store.setExpected(course, g as Letter | null)
    onclose()
  }
</script>

<Sheet title={course.title || course.code} {onclose}>
  <p class="who soft"><Mark code={course.code} />{course.title && course.code ? `${course.code}, ` : ''}{units}{kind === 'actual' && course.expected ? `, expected ${pretty(course.expected)}` : ''}</p>
  <Tray label="Which grade" options={[['expected', 'Expected'], ['actual', 'Actual']]} value={kind} onpick={(k) => (kind = k)} />
  <p class="say">{kind === 'actual' ? 'Under each grade is the CGPA it gives you now.' : 'Under each grade is the CGPA it would take you to.'}</p>
  <div class="grid">
    {#each LETTERS as g}<button class="btn" aria-pressed={now === g} aria-label="{g.replace('-', ' minus')}, CGPA {would(g)}" onclick={() => pick(g)}><b>{pretty(g)}</b><span>{would(g)}</span></button>{/each}
  </div>
  {#if kind === 'expected'}
    <p class="say soft">This is only ever your pick. It shows in Target and Marks too, and your marks never change it.</p>
  {:else}
    <p class="say soft">These don’t count towards your CGPA</p>
    <div class="others">
      {#each OTHER.filter((o) => FIRST.includes(o.grade)) as o}<button class="btn" aria-pressed={now === o.grade} aria-label="{o.grade}, {o.label}" onclick={() => pick(o.grade)}>{o.grade}</button>{/each}
      <button class="btn" aria-expanded={more} onclick={() => (more = !more)}>Other</button>
    </div>
    {#if more}<div transition:grow class="rest">{#each OTHER.filter((o) => !FIRST.includes(o.grade)) as o}<button class="btn" aria-pressed={now === o.grade} onclick={() => pick(o.grade)}><b>{o.grade}</b>{o.label}</button>{/each}</div>{/if}
  {/if}
  {#if now}<button class="btn" onclick={() => pick(null)}>{kind === 'actual' ? 'Clear this grade' : 'Leave it blank'}</button>{/if}
</Sheet>

<style>
  .who { display: flex; align-items: center; gap: var(--s3); }
  .say { font-size: 0.9375rem; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .grid .btn { min-height: 76px; padding: 0; display: grid; place-content: center; justify-items: center; gap: 7px; line-height: 1; font-weight: 500; }
  .grid b { font-size: 1.75rem; font-weight: 800; } .grid span { font-size: 0.9375rem; }
  .others { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; } .others .btn { padding: 0; }
  .rest { display: grid; gap: 6px; } .rest .btn { display: flex; align-items: center; gap: var(--s3); text-align: start; font-weight: 500; } .rest b { width: 40px; }
</style>
