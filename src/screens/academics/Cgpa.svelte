<script lang="ts">
  import { cgpa, codeKey, expectedCgpa, isGuess, mixesUnitsAndHours, sgpa, show, withGuesses } from '../../core/cgpa'
  import { pretty } from '../../core/grades'
  import { branchOf } from '../../core/roles'
  import { SEMESTERS, semName, semRank } from '../../core/semesters'
  import { taking } from '../../core/taking'
  import type { Course } from '../../core/types'
  import { joinedFor, pastCourses } from '../../core/setup'
  import { academics } from '../../data/academics.svelte'
  import { open } from '../../data/open.svelte'
  import { loadCatalog } from '../../data/catalog'
  import { store } from '../../data/store.svelte'
  import Count from '../../ui/Count.svelte'
  import Sheet from '../../ui/Sheet.svelte'
  import { place } from '../../ui/motion'
  import CourseSheet from '../CourseSheet.svelte'
  import ImportSheet from '../ImportSheet.svelte'
  import CourseRow from './CourseRow.svelte'
  import GradePicker from './GradePicker.svelte'
  import GradeSlot from './GradeSlot.svelte'
  import SemBars from './SemBars.svelte'

  let grading = $state.raw<Course | null>(null)
  let editing = $state.raw<Course | 'new' | null>(null)
  let importing = $state(false)
  let choosing = $state(false)

  const sem = $derived(academics.seen)
  const list = $derived(store.courses.filter((c) => c.sem === sem))
  /** Dropped ones stay in the list with their W, but nothing waits on them. */
  const kept = $derived(list.filter(taking))
  const past = $derived(semRank(sem) < semRank(store.sem))
  /** Past courses the app filled in count as an A until their real grade is in, and the screen says so. */
  const counted = $derived(withGuesses(store.courses))
  const guesses = $derived(store.courses.filter(isGuess).length)
  const here = $derived(list.filter(isGuess).length)
  const total = $derived(cgpa(counted))
  const term = $derived(sgpa(counted, sem))
  const units = $derived(kept.reduce((n, c) => n + c.units, 0))
  const graded = $derived(kept.filter((c) => c.grade).length)
  /** Whether a tap on a grade is for the real one: always in a past semester, once compres are over, and once results start coming in. */
  const actual = $derived(past || graded > 0 || (sem === store.sem && academics.finished(kept)))
  const picks = $derived(list.filter((c) => !c.grade && c.expected).length)
  const before = $derived(cgpa(counted.filter((c) => (past ? semRank(c.sem) < semRank(sem) : c.sem !== sem))))
  const moved = $derived(before.units && term.units ? Number(show(total)) - Number(show(before)) : null)
  const right = $derived(!kept.length ? '' : here ? `${here} still a guess` : past || (graded === kept.length && term.units) ? `${term.units ? `SGPA ${show(term)}, ` : ''}${units} ${units === 1 ? 'unit' : 'units'}` : graded ? `${graded} of ${kept.length} grades in` : 'What you expect')

  const sub = (c: Course) => {
    if (!taking(c)) return `${c.title && c.code ? `${c.code}, ` : ''}${c.grade === 'W' ? 'withdrawn' : 'registration cancelled'}`.replace(/^./, (x) => x.toUpperCase())
    const u = `${c.units} ${c.units === 1 ? 'unit' : 'units'}`
    return c.grade && c.expected ? `${u}, expected ${pretty(c.expected)}` : c.title && c.code ? `${c.code}, ${u}` : u
  }
  /** Whether there are earlier semesters to fill in, for someone who set up before the app did it by itself. */
  const empty = $derived((store.profile.be || store.profile.msc) && semRank(store.sem) > 0 && !store.hasPast())
  async function fill() {
    const { be, msc, joined } = store.profile, now = store.sem
    const all = await loadCatalog().catch(() => null)
    if (!all) return store.say('That needs a connection the first time. Try again in a bit.')
    const have = new Set(store.courses.map((c) => codeKey(c.code)))
    await store.fillPast(pastCourses(be, msc, joined || joinedFor(Number(now.replace('S', '')[0]), new Date()), now, all, (c) => have.has(codeKey(c))))
  }
  /** The first semester that still has a guess in it. */
  const next = $derived(SEMESTERS.find((s) => store.courses.some((c) => c.sem === s && isGuess(c))))
  /** Straight on to the next one to check, so every past semester is a few taps. */
  function keep() { store.keepGuesses(sem); academics.seen = next ?? store.sem; scrollTo(0, 0) }
  const go = (s: string) => { academics.seen = s; choosing = false }
</script>

<section aria-label="Your CGPA">
  <div class="hero mine">
    <div>
      <h2 class="soft">{guesses ? 'CGPA, a guess so far' : 'CGPA'}</h2>
      <p class="big" data-cgpa><Count value={show(total)} /></p>
      <p class="line soft">
        {#if guesses && (past || !picks)}<b>{guesses}</b> past {guesses === 1 ? 'grade is' : 'grades are'}<br />still a guess
        {:else if past}{#if before.units}Was {show(before)}<br />before {semName(sem)}{:else}{semName(sem)} was<br />your first semester{/if}
        {:else}
          {#if moved !== null && term.units}{Math.abs(moved) < 0.005 ? 'No change' : `${moved > 0 ? 'Up' : 'Down'} ${Math.abs(moved).toFixed(2)}`} {graded < kept.length ? 'so far.' : `in ${semName(sem)}`}<br />{/if}
          {#if picks}<b><Count value={show(expectedCgpa(store.courses))} /></b> {#if graded}if the rest hold{:else}with the {picks}<br />{picks === 1 ? 'grade' : 'grades'} you expect{/if}
          {:else if moved === null}{total.units ? `Over ${total.units} units` : 'Add your grades to see it'}{/if}
        {/if}
      </p>
    </div>
    <SemBars />
  </div>

  <div class="head"><div><h2>{sem[0] === 'S' ? semName(sem) : `Semester ${sem}`}</h2>{#if right}<p class="soft">{right}</p>{/if}</div><button class="btn" onclick={() => (editing = 'new')}>Add or remove courses</button></div>
  {#key sem}
    <div in:place>
      {#each list as c (c.id)}
        <CourseRow course={c} sub={sub(c)} label="Open {c.title || c.code}" onopen={() => (branchOf(c.code) ? (open.course = codeKey(c.code)) : (editing = c))}>
          <GradeSlot course={c} {actual} onopen={() => (grading = c)} />
        </CourseRow>
      {:else}
        <div class="none"><p>No courses here yet.</p>{#if store.unset}<button class="btn main" onclick={() => (open.setup = true)}>Finish setup</button>{/if}{#if !store.courses.length}<p class="soft">Already a few semesters in? Fill them all from your ERP sheet.</p><button class="btn" onclick={() => (importing = true)}>Import from ERP</button>{/if}</div>
      {/each}
    </div>
  {/key}
  {#if here}
    <div class="note start"><p>These are the usual courses for your branch, each starting at an A. Tap a grade to change it, or to take off a course you didn’t take. Add your electives above.</p>
      <button class="btn main" onclick={keep}>{here === kept.length ? 'These are all right' : 'The rest are right'}</button><button class="btn" onclick={() => (importing = true)}>Import from ERP instead</button></div>
  {/if}
  {#if mixesUnitsAndHours(store.courses)}
    <p class="note">You have both 2026-curriculum courses (codes with a U) and older ones. The new ones count credit hours and the old ones count units, so check the numbers match your ERP.</p>
  {/if}
  <div class="add">
    {#if next && !here}<button class="btn main both" onclick={() => { go(next); scrollTo(0, 0) }}>Set my past grades</button>{/if}
    {#if empty}<button class="btn main both" onclick={fill}>Fill in my earlier semesters</button>{/if}
    <button class="btn both" onclick={() => (choosing = true)}>Another semester</button>
    {#if semRank(sem) > semRank(store.sem)}<button class="btn both" onclick={() => { store.setSem(sem); academics.seen = sem }}>Make {semName(sem)} my current semester</button>{/if}
  </div>
</section>

{#if grading}<GradePicker course={grading} actual={actual || !!grading.grade} onclose={() => (grading = null)} />{/if}
{#if importing}<ImportSheet onclose={() => (importing = false)} />{/if}
{#if editing}<CourseSheet course={editing === 'new' ? null : editing} into={sem} onclose={() => (editing = null)} />{/if}
{#if choosing}<Sheet title="Which semester?" onclose={() => (choosing = false)}>
  <div class="sems">{#each SEMESTERS as s}<button class="btn" aria-pressed={s === sem} onclick={() => go(s)}>{semName(s)}{#if s === store.sem}<span>Now</span>{/if}</button>{/each}</div>
</Sheet>{/if}

<style>
  .hero { flex: none; height: 178px; margin: 14px calc(-1 * var(--s5)) var(--s2); padding: 0 var(--s5) var(--s4); display: flex; justify-content: space-between; align-items: flex-end; gap: var(--s3); }
  .hero > div { flex: none; }
  h2 { font-size: var(--t-body); line-height: normal; } .hero h2 { font-weight: 500; }
  .big { margin-top: var(--s2); font-size: 4.5rem; line-height: 0.9; font-weight: 800; letter-spacing: -0.03em; }
  .line { margin-top: var(--s3); min-height: 2.6em; font-size: 0.9375rem; line-height: 1.3; } .line b { color: var(--ink); }
  .head { flex: none; min-height: 48px; display: flex; align-items: center; justify-content: space-between; gap: var(--s3); padding-block: var(--s2); font-size: 0.9375rem; } .head .btn { flex: none; min-height: 44px; padding-inline: 14px; font-size: 0.9375rem; }
  .none { display: grid; justify-items: start; gap: var(--s3); padding-block: var(--s5); border-top: 1px solid var(--line); }
  .note { margin-top: var(--s3); padding: var(--s3); background: var(--panel); font-size: var(--t-note); }
  .start { display: grid; gap: var(--s2); line-height: 1.35; } .start .btn { min-height: 48px; } .start .btn:last-child { background: none; box-shadow: inset 0 0 0 1px var(--edge); }
  .add { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding-block: 38px var(--s2); } .add .btn { min-height: 52px; } .both { grid-column: 1 / -1; }
  .sems { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; } .sems .btn { min-height: 52px; display: flex; align-items: center; justify-content: space-between; } .sems span { font-weight: 500; font-size: var(--t-note); }
  @media (min-width: 900px) { .hero { margin-inline: 0; } }
</style>
