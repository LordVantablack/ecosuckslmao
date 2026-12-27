<script lang="ts">
  import { cgpa, expectedCgpa, isGuess, show, withGuesses } from '../../core/cgpa'
  import { LETTERS, OTHER, pretty } from '../../core/grades'
  import { taking } from '../../core/taking'
  import { semRank } from '../../core/semesters'
  import type { Course, Grade, Letter as LetterGrade } from '../../core/types'
  import { store } from '../../data/store.svelte'
  import Letter from './Letter.svelte'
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
  function would(g: LetterGrade) {
    const list = store.courses.map((c) => (c.id !== course.id ? c : kind === 'actual' ? { ...c, grade: g } : { ...c, grade: null, expected: g }))
    return show(kind === 'actual' ? cgpa(withGuesses(list)) : expectedCgpa(list))
  }
  /** A W on a course they're taking now is dropping it, the same as from My courses. */
  const current = $derived(course.sem === store.sem)
  const past = $derived(semRank(course.sem) < semRank(store.sem))
  const name = $derived(course.title || course.code)
  function pick(g: Grade | null) {
    if (kind === 'actual' && g === 'W' && current && taking(course)) store.drop(course)
    else if (kind === 'actual') store.setGrade(course, g)
    else store.setExpected(course, g as LetterGrade | null)
    onclose()
  }
  function putBack() {
    const was = course, full = store.full(was)
    if (full) return store.say(full)
    store.setGrade(was, null)
    store.say(`${name} is back in your schedule`, () => store.put(was))
    onclose()
  }
</script>

<Sheet title={course.title || course.code} code={course.code} sub="{kind === 'expected' && course.title && course.code ? `${course.code}, ` : ''}{units}{isGuess(course) ? ', a guess so far' : kind === 'actual' && course.expected ? `, expected ${pretty(course.expected)}` : ''}" {onclose}>
  <Tray label="Which grade" options={[['expected', 'Expected'], ['actual', 'Actual']]} value={kind} onpick={(k) => (kind = k)} />
  <p class="say first">{kind === 'actual' ? 'Under each grade is the CGPA it gives you now.' : 'Under each grade is the CGPA it would take you to.'}</p>
  <div class="grid">
    {#each LETTERS as g}<button class="btn" aria-pressed={now === g} aria-label="{g.replace('-', ' minus')}, CGPA {would(g)}" onclick={() => pick(g)}><b><Letter {g} /></b><span>{would(g)}</span></button>{/each}
  </div>
  {#if kind === 'expected'}
    <p class="say soft">This is only ever your pick. It shows in Target and Marks too, and your marks never change it.</p>
  {:else}
    <p class="say soft none">These don’t count towards your CGPA</p>
    <div class="others">
      {#each OTHER.filter((o) => FIRST.includes(o.grade)) as o}<button class="btn" aria-pressed={now === o.grade} aria-label="{o.grade}, {o.label}" onclick={() => pick(o.grade)}>{o.grade}</button>{/each}
      <button class="btn" aria-expanded={more} onclick={() => (more = !more)}>Other</button>
    </div>
    {#if more}<div transition:grow class="rest">{#each OTHER.filter((o) => !FIRST.includes(o.grade)) as o}<button class="btn" aria-pressed={now === o.grade} onclick={() => pick(o.grade)}><b>{o.grade}</b>{o.label}</button>{/each}</div>{/if}
  {/if}
  {#if kind === 'actual' && current && !taking(course)}
    <button class="btn clear" onclick={putBack}>Put it back in my schedule</button>
    <button class="btn clear bad" onclick={() => { store.remove(course); onclose() }}>Remove it from CGPA too</button>
  {:else if now}<button class="btn clear" onclick={() => pick(null)}>{kind === 'actual' ? 'Clear this grade' : 'Leave it blank'}</button>{/if}
  {#if past && taking(course)}<button class="btn clear bad" onclick={() => { store.remove(course); onclose() }}>I didn’t take this</button>
  {:else if taking(course)}<button class="btn clear bad" onclick={() => { store.remove(course); onclose() }}>Remove this course</button>{/if}
</Sheet>

<style>
  .say { font-size: 0.9375rem; line-height: 1.35; } .first { margin-top: 2px; } .none { margin-top: 4px; line-height: normal; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .grid .btn { height: 76px; padding: 0; display: grid; place-content: center; justify-items: center; gap: 7px; line-height: 1; font-weight: 500; }
  .grid b { font-size: 1.75rem; font-weight: 800; white-space: nowrap; } .grid span { font-size: 0.9375rem; }
  .others { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; } .others .btn { min-height: 44px; padding: 0; font-size: 1rem; }
  .others .btn[aria-pressed='false'], .others .btn[aria-expanded] { background: none; box-shadow: inset 0 0 0 1px var(--edge); }
  .rest { display: grid; gap: 6px; } .rest .btn { display: flex; align-items: center; gap: var(--s3); text-align: start; font-weight: 500; } .rest b { width: 40px; }
  .clear { min-height: 52px; }
</style>
