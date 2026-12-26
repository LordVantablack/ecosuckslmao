<script lang="ts">
  import { cgpa, expectedSgpa, history, mixesUnitsAndHours, sgpa, show } from '../core/cgpa'
  import { allEvals, isPast, nameOf, timeText, whenText } from '../core/evals'
  import { LETTERS, OTHER, isLetter } from '../core/grades'
  import { codeKey } from '../core/cgpa'
  import { withShared } from '../core/shared'
  import { branchOf } from '../core/roles'
  import { open } from '../data/open.svelte'
  import { semName } from '../core/semesters'
  import type { Course, Grade } from '../core/types'
  import { store } from '../data/store.svelte'
  import CourseSheet from './CourseSheet.svelte'
  import ImportSheet from './ImportSheet.svelte'
  import SemChart from './SemChart.svelte'
  import GradeSheet from './GradeSheet.svelte'
  import PrivacySheet from './PrivacySheet.svelte'
  import MarksSheet from './MarksSheet.svelte'
  import { soFar } from '../core/marks'

  let { onevals }: { onevals: () => void } = $props()
  // Only added evals here, not the timetable's: they need no timetable, so startup stays quick.
  const next = $derived(allEvals(withShared(store.evals, store.shared, store.codes), []).find((e) => !isPast(e)))
  let grading = $state.raw<Course | null>(null)
  let marking = $state<string | null>(null)
  $effect(() => {
    const code = store.link?.marks
    if (!code || !store.ready) return
    marking = store.courses.find((c) => c.sem === store.sem && codeKey(c.code) === codeKey(code))?.id ?? null
    store.link = null
  })
  const percent = (c: Course) => { const s = c.marks && soFar(c.marks); return s ? `${Math.round(s.percent)}%` : '' }
  let editing = $state.raw<Course | 'new' | null>(null)
  const list = $derived(store.courses.filter((c) => c.sem === store.sem))
  const total = $derived(cgpa(store.courses))
  const term = $derived(sgpa(store.courses, store.sem))
  const units = $derived(list.reduce((n, c) => n + c.units, 0))
  let importing = $state(false)
  let privacy = $state(false)
  // Off again next time, because it takes the place of the Marks buttons.
  let comparing = $state(false)
  let expecting = $state.raw<Course | null>(null)
  const hoped = $derived(expectedSgpa(store.courses, store.sem))

  // How the latest graded semester moved the CGPA.
  const moved = $derived.by(() => {
    const h = history(store.courses)
    if (h.length < 2) return null
    const [a, b] = [h.at(-2)!, h.at(-1)!]
    const by = Number(show(b.cgpa)) - Number(show(a.cgpa))
    return { by: Math.abs(by).toFixed(2), way: by > 0.004 ? 'Up' : by < -0.004 ? 'Down' : '', sem: semName(b.sem) }
  })

  /** On a laptop: arrows move, letters grade, minus adjusts. */
  function keys(e: KeyboardEvent, c: Course) {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const btn = e.currentTarget as HTMLElement
    const all = [...document.querySelectorAll<HTMLElement>('[data-grade]')]
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    let g: Grade | null | undefined
    if (step) all[all.indexOf(btn) + step]?.focus()
    else if (/^[a-e]$/i.test(e.key)) g = e.key.toUpperCase() as Grade
    else if (e.key === '-' && c.grade && (LETTERS as string[]).includes(c.grade.replace('-', '') + '-')) g = (c.grade.endsWith('-') ? c.grade[0] : c.grade + '-') as Grade
    else if (e.key === 'Backspace' || e.key === 'Delete') g = null
    else return
    e.preventDefault()
    if (g !== undefined) store.setGrade(c, g)
  }
  const spoken = (g: Grade | null) => (g ? OTHER.find((o) => o.grade === g)?.label ?? g : 'not graded')
</script>

<section aria-label="Your grades">
  <div class="top"><h1 class="soft">CGPA</h1><button class="btn" onclick={() => (open.search = true)}>Search</button></div>
  <p class="hero num" data-cgpa>{show(total)}</p>
  <p class="soft moved num">{#if moved}{moved.way ? `${moved.way} ${moved.by} in ${moved.sem}` : `Unchanged in ${moved.sem}`}{:else if total.units}Over {total.units} units{:else}&nbsp;{/if}</p>

  <button class="private small soft" onclick={() => (privacy = true)}><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3" /></svg><span>Your grades never leave this device. <u>How it works</u></span></button>

  {#if next}<button class="next" onclick={onevals}><span>{nameOf(next)}</span><b>{whenText(next)}{next.start ? `, ${timeText({ ...next, end: '' })}` : ''}</b></button>{/if}

  <SemChart />

  <div class="term"><h2>{semName(store.sem)}</h2><p class="soft num">{#if term.units}SGPA <b data-sgpa>{show(term)}</b>{' · '}{/if}{units} {units === 1 ? 'unit' : 'units'}</p></div>

  {#if comparing && list.length}
    <div class="heads small soft num"><span>SGPA</span><span>Expected<b data-expected-sgpa>{show(hoped)}</b></span><span>Actual<b>{show(term)}</b></span></div>
  {/if}
  <div class="list">
    {#each list as c (c.id)}
      <div class="course">
        <button class="info" onclick={() => (branchOf(c.code) ? (open.course = codeKey(c.code)) : (editing = c))} aria-label="Open {c.code} {c.title}">
          <span class="name">{c.title || c.code}</span>
          <span class="small soft num">{c.title ? `${c.code}${c.code ? ' · ' : ''}` : ''}{c.units} {c.units === 1 ? 'unit' : 'units'}</span>
        </button>
        {#if comparing}<button class={["grade hope", !c.expected && "empty"]} onclick={() => (expecting = c)} aria-label="Expected grade for {c.code || c.title}: {c.expected ?? 'none'}">{c.expected?.replace('-', '−') ?? '+'}</button>
        {:else if !c.grade || c.marks}<button class="marks small num" onclick={() => (marking = c.id)} aria-label="Marks for {c.code || c.title}{percent(c) && `: ${percent(c)} so far`}">{percent(c) || 'Marks'}</button>{/if}
        <button class={["grade", !c.grade && "empty", c.grade && !isLetter(c.grade) && "quiet"]} data-grade onclick={() => (grading = c)} onkeydown={(e) => keys(e, c)}
          aria-label="Grade for {c.code || c.title}: {spoken(c.grade)}">{c.grade?.replace('-', '−') ?? '+'}</button>
      </div>
    {:else}
      {#if store.ready}<div class="none stack"><p class="soft">No courses here yet.</p>{#if !store.courses.length}<p class="soft">Already a few semesters in? You can fill them all from your ERP sheet.</p><div><button class="btn" onclick={() => (importing = true)}>Import from ERP</button></div>{/if}</div>{/if}
    {/each}
  </div>

  {#if list.length}<button class="compare small soft" aria-pressed={comparing} onclick={() => (comparing = !comparing)}>{comparing ? 'Hide expected grades' : 'Compare with expected grades'}</button>{/if}

  {#if mixesUnitsAndHours(store.courses)}
    <p class="small note">You have both 2026-curriculum courses (codes with a U) and older ones. The new ones count credit hours and the old ones count units, so check the numbers match your ERP.</p>
  {/if}

  <div class="add">
    <button class="btn main" onclick={() => (editing = 'new')}>Add course</button>
  </div>
</section>

{#if importing}<ImportSheet onclose={() => (importing = false)} />{/if}
{#if grading}<GradeSheet course={grading} onclose={() => (grading = null)} />{/if}
{#if expecting}<GradeSheet course={expecting} expected onclose={() => (expecting = null)} />{/if}
{#if privacy}<PrivacySheet onclose={() => (privacy = false)} />{/if}
{#if marking}<MarksSheet id={marking} onclose={() => (marking = null)} />{/if}
{#if editing}<CourseSheet course={editing === 'new' ? null : editing} onclose={() => (editing = null)} />{/if}

<style>
  h1 { font-size: 1rem; font-weight: 400; }
  .top { display: flex; justify-content: space-between; align-items: center; padding-top: var(--s3); }
  .hero { font-size: var(--t-hero); line-height: 1.1; font-weight: 700; letter-spacing: -0.03em; }
  .moved { margin-top: var(--s2); }
  .next { width: 100%; min-height: var(--tap); margin-bottom: var(--s4); padding: var(--s2) var(--s3); border-radius: var(--r1); background: var(--panel); display: flex; justify-content: space-between; align-items: center; gap: var(--s3); text-align: start; }
  .next b { flex: none; }
  .term { display: flex; justify-content: space-between; align-items: baseline; gap: var(--s3); margin-top: var(--s5); padding-bottom: var(--s2); }
  .term b { color: var(--ink); }
  .course { display: flex; align-items: center; gap: var(--s3); border-bottom: 1px solid var(--line); }
  .info { flex: 1; min-height: 68px; padding: var(--s3) 0; text-align: start; display: grid; align-content: center; }
  .name { overflow-wrap: anywhere; line-height: 1.3; }
  .marks { flex: none; min-width: var(--tap); height: 52px; padding: 0 var(--s2); color: var(--accent); font-weight: 600; }
  .grade { flex: none; width: 60px; height: 52px; border-radius: var(--r1); background: var(--panel); font-size: 1.25rem; font-weight: 700; }
  .grade:active { background: var(--panel-strong); }
  .grade.empty { background: none; border: 1.5px dashed var(--ink-soft); color: var(--ink-soft); font-weight: 400; }
  .grade.quiet { font-size: 1rem; color: var(--ink-soft); }
  .grade.hope { background: none; font-weight: 500; }
  .grade.hope:not(.empty) { border: 1.5px solid var(--line); }
  .heads { display: flex; align-items: end; gap: var(--s3); padding-bottom: var(--s2); border-bottom: 1px solid var(--line); }
  .heads span { flex: none; width: 60px; text-align: center; } .heads span:first-child { flex: 1; text-align: start; }
  .heads b { display: block; color: var(--ink); font-size: var(--t-body); }
  .compare { padding: 0; min-height: var(--tap); text-decoration: underline; text-underline-offset: 3px; }
  .private { padding: 0; display: flex; align-items: center; gap: var(--s2); min-height: var(--tap); margin-bottom: var(--s2); text-align: start; } .private svg { flex: none; }
  .none { padding: var(--s5) 0; }
  .note { margin-top: var(--s3); padding: var(--s3); border-radius: var(--r1); background: var(--panel); }
  .add { position: sticky; bottom: calc(64px + env(safe-area-inset-bottom)); display: flex; align-items: center; gap: var(--s3); padding-block: var(--s3); background: var(--bg); }
  .add .btn { flex: 1; }
  @media (min-width: 900px) { .add { position: static; } .add .btn { flex: none; } }
</style>
