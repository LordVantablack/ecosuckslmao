<script lang="ts">
  import type { Break } from '../core/breaks'
  import { TYPES, VIEWS, flip, heading, shownIn, step, type Item, type Source, type Type, type View } from '../core/calendar'
  import { say, weekOf } from '../core/dates'
  import { calendarFile, isPast, type Eval } from '../core/evals'
  import type { Block } from '../core/timetable'
  import { saveText } from '../data/save'
  import { store } from '../data/store.svelte'
  import { cal } from '../data/week.svelte'
  import Icon from '../ui/Icon.svelte'
  import Key from '../ui/Key.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import Tray from '../ui/Tray.svelte'
  import { grow } from '../ui/motion'
  import BreakSheet from './BreakSheet.svelte'
  import EvalForm from './EvalForm.svelte'
  import EvalSheet from './EvalSheet.svelte'
  import Sections from './Sections.svelte'
  import ClassSheet from './calendar/ClassSheet.svelte'
  import Months from './calendar/Months.svelte'
  import Schedule from './calendar/Schedule.svelte'
  import TimeGrid from './calendar/TimeGrid.svelte'

  const prefs = $derived(store.calendar)
  const view = $derived(prefs.view)
  const today = $derived(cal.now.date)
  let at = $state(cal.now.date)
  /** The month in sight while the schedule scrolls. */
  let seen = $state(cal.now.date)
  const source = $derived<Source>({ ...cal.source, shown: shownIn(prefs) })

  let looking = $state<string | null>(null)
  $effect(() => { if (store.link?.eval) { looking = store.link.eval; store.link = null } })
  const current = $derived(cal.evals.find((e) => e.id === looking))
  let form = $state.raw<{ e: Eval | null; course?: string } | null>(null)
  let lesson = $state.raw<{ b: Block; date: string } | null>(null)
  let off = $state.raw<Break | null>(null)
  /** `only` is one course's id */
  let sections = $state.raw<{ only?: string } | null>(null)
  let sheet = $state(false)
  const busy = $derived(!!(current || form || lesson || off || sections || sheet))

  const away = $derived(view === 'schedule' ? false : view === 'month' ? at.slice(0, 7) !== today.slice(0, 7) : view === 'week' ? weekOf(at)[0] !== weekOf(today)[0] : at !== today)
  const title = $derived(heading(view, view === 'schedule' ? seen : at, today))
  /** On a laptop there's room to say which days. */
  const long = $derived.by(() => {
    if (view !== 'week' && view !== 'three') return title
    const [a, b] = view === 'week' ? [weekOf(at)[0]!, weekOf(at)[6]!] : [at, step('day', at, 2)]
    return `${say(a, a.slice(0, 7) === b.slice(0, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} to ${say(b, { day: 'numeric', month: 'long' })}`
  })
  const upcoming = $derived(cal.evals.filter((e) => !isPast(e, cal.now)))

  function look(v: View) { store.setCalendar({ ...prefs, view: v }); sheet = false }
  function move(n: number) { if (view !== 'schedule') at = step(view, at, n) }
  function day(d: string) { at = d; if (view !== 'day') look('day') }
  function openItem(i: Item, date: string) { if (i.type === 'class') lesson = { b: i.block, date }; else looking = i.id }
  function keys(e: KeyboardEvent) {
    if (busy || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || (e.target as Element).closest('input, textarea, select')) return
    if (e.key === 'ArrowLeft') move(-1)
    else if (e.key === 'ArrowRight') move(1)
    else if (e.key === 't') at = today
  }
</script>

<svelte:window onkeydown={keys} />
<section class="cal">
  <header>
    <h1><span class="phone">{title}</span><span class="laptop">{long}</span></h1>
    {#if view !== 'schedule'}<div class="arrows"><button aria-label="Earlier" onclick={() => move(-1)}><Icon name="back" /></button><button aria-label="Later" onclick={() => move(1)}><Icon name="next" /></button></div>{/if}
    {#if away}<button class="btn plain" onclick={() => (at = today)}>Today</button>{/if}
    <button class="btn view phone" aria-label="Change view, now {VIEWS[view]}" onclick={() => (sheet = true)}>{VIEWS[view]}<Icon name="down" size={18} weight={2.4} /></button>
    <div class="laptop views"><Tray label="View" options={Object.entries(VIEWS) as [View, string][]} value={view} onpick={look} /></div>
    <button class="btn main laptop add" onclick={() => (form = { e: null })}><Icon name="plus" size={22} weight={2.4} />Add</button>
  </header>
  {#if cal.failed}<p class="note error" role="alert"><Icon name="alert" /><span>The timetable didn’t load. Reopen the app to try again.</span></p>
  {:else if cal.open.length && !(cal.until && today > cal.until)}<button class="note sections flat" transition:grow onclick={() => (sections = {})}><span>{cal.open.length === cal.taken.length ? 'Pick sections to see classes' : `${cal.open.length} ${cal.open.length === 1 ? 'course needs' : 'courses need'} a section`}</span><b>Set up</b></button>
  {:else if cal.term && !store.codes.length}<p class="note soft">Add this semester’s courses in Academics, and your classes and exams appear here.</p>
  {:else if cal.taken.length && cal.until && today > cal.until}<p class="note soft">Your classes appear here once the new timetable is out.</p>{/if}

  {#if view === 'schedule'}<Schedule {source} onmonth={(d) => (seen = d)} onday={day} onopen={openItem} onbreak={(b) => (off = b)} />
  {:else if view === 'month'}<Months {at} {source} onmove={move} onday={day} onopen={openItem} onbreak={(b) => (off = b)} />
  {:else}<TimeGrid {view} {at} {source} onmove={move} onday={day} onopen={openItem} onbreak={(b) => (off = b)} />{/if}

  <footer>
    {#each Object.entries(TYPES) as [t, name] (t)}<Key kind={t as Type} on={source.shown[t as Type]} onflip={() => store.setCalendar(flip(prefs, t as Type))}>{name}</Key>{/each}
    <button class="btn main phone plus" aria-label="Add an eval or reminder" onclick={() => (form = { e: null })}><Icon name="plus" size={26} weight={2.4} /></button>
  </footer>
</section>

{#if sheet}<Sheet title="Show" onclose={() => (sheet = false)}>
  <div>{#each Object.entries(VIEWS) as [v, name] (v)}<button class="choice flat" aria-pressed={v === view} onclick={() => look(v as View)}>{name}{#if v === view}<Icon name="check" size={22} weight={2.6} />{/if}</button>{/each}</div>
  {#if upcoming.length && !__PREVIEW__}<button class="btn" onclick={() => { saveText(calendarFile(upcoming), 'evals.ics', 'text/calendar'); sheet = false }}>Send evals to my phone calendar</button>{/if}
</Sheet>
{/if}
{#if current && !form}<EvalSheet e={current} onclose={() => (looking = null)} onedit={(e) => { form = { e } }} />{/if}
{#if form}<EvalForm e={form.e} course={form.course} day={view === 'day' && at > today ? at : ''} onclose={() => (form = null)} />{/if}
{#if lesson}<ClassSheet b={lesson.b} date={lesson.date} onadd={() => { form = { e: null, course: lesson!.b.code }; lesson = null }} onsections={() => { sections = { only: lesson!.b.id }; lesson = null }} onclose={() => (lesson = null)} />{/if}
{#if off}<BreakSheet b={off} onclose={() => (off = null)} />{/if}
{#if sections}<Sections only={sections.only} onclose={() => (sections = null)} />{/if}

<style>
  .cal { height: calc(100dvh - var(--nav) - env(safe-area-inset-top)); margin-inline: calc(-1 * var(--s5)); display: flex; flex-direction: column; overflow: hidden; }
  header { flex: none; min-height: 60px; padding: 0 var(--s5); display: flex; align-items: center; gap: var(--s1); } h1 { flex: 1; font-size: 1.375rem; }
  header .btn { min-height: 44px; font-size: 1rem; } .plain { background: none; } .view { display: flex; align-items: center; gap: 4px; padding-inline: 14px 10px; }
  .arrows { display: flex; } .arrows button { width: 44px; height: 44px; padding: 0; display: grid; place-items: center; }
  .note { flex: none; margin: 0 var(--s5) var(--s2); font-size: 1rem; line-height: 1.25; } .sections { min-height: 52px; padding: 6px 14px; border: 2px solid var(--ink); display: flex; align-items: center; justify-content: space-between; gap: var(--s3); text-align: start; }
  footer { flex: none; height: 64px; padding: 0 var(--s5); display: flex; align-items: center; gap: 13px; border-top: 1px solid var(--line); } .plus { width: 52px; height: 52px; margin-inline-start: auto; padding: 0; display: grid; place-items: center; }
  .choice { width: 100%; min-height: 52px; padding: 0; display: flex; align-items: center; justify-content: space-between; font-size: 1.125rem; text-align: start; } .choice[aria-pressed='true'] { font-weight: 700; }
  /* Messages sit above the switches. */
  :global(body:has(.cal) .toast:not(.low)) { inset-block-end: calc(var(--nav) + 64px + var(--s3)); }
  @media not (min-width: 900px) { .laptop { display: none; } /* swiping does this, and these are for anyone who can't */ .arrows:not(:focus-within) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } }
  @media (min-width: 900px) {
    .phone { display: none; } .cal { height: calc(100dvh - var(--s4) - var(--s6)); margin-inline: 0; } header { min-height: 64px; padding: 0; } h1 { flex: none; margin-inline-end: var(--s3); } .views { width: 440px; margin-inline-start: auto; } .add { display: flex; align-items: center; gap: var(--s2); margin-inline-start: var(--s2); padding-inline: 14px 18px; } .note { margin-inline: 0; } footer { height: 52px; padding: 0; gap: var(--s5); }
  }
</style>
