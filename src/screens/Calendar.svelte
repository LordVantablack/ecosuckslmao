<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity'
  import type { Break } from '../core/breaks'
  import { TYPES, VIEWS, flip, heading, shownIn, step, type Item, type Source, type Type, type View } from '../core/calendar'
  import { addDays, say, weekOf } from '../core/dates'
  import { placed } from '../core/moves'
  import type { Eval } from '../core/evals'
  import type { Block } from '../core/timetable'
  import { open } from '../data/open.svelte'
  import { store } from '../data/store.svelte'
  import { cal } from '../data/week.svelte'
  import Icon from '../ui/Icon.svelte'
  import Key from '../ui/Key.svelte'
  import Tray from '../ui/Tray.svelte'
  import { grow } from '../ui/motion'
  import BreakSheet from './BreakSheet.svelte'
  import CourseBar from './CourseBar.svelte'
  import EvalForm from './EvalForm.svelte'
  import EvalSheet from './EvalSheet.svelte'
  import Sections from './Sections.svelte'
  import ClassChange from './calendar/ClassChange.svelte'
  import ClassSheet from './calendar/ClassSheet.svelte'
  import Months from './calendar/Months.svelte'
  import Schedule from './calendar/Schedule.svelte'
  import TimeGrid from './calendar/TimeGrid.svelte'
  import ViewMenu from './calendar/ViewMenu.svelte'

  const prefs = $derived(store.calendar)
  const view = $derived(prefs.view)
  const today = $derived(cal.now.date)
  let at = $state(cal.now.date)
  /** The month in sight while the schedule scrolls. */
  let seen = $state(cal.now.date)
  const source = $derived<Source>({ ...cal.source, shown: shownIn(prefs) })

  const wide = new MediaQuery('min-width: 900px')
  let looking = $state<string | null>(null)
  /** Where they clicked. On a laptop, an eval opens beside it. */
  let hit: DOMRect | null = null
  let by = $state.raw<DOMRect | null>(null)
  $effect(() => { if (store.link?.eval) { by = null; looking = store.link.eval; store.link = null } })
  const current = $derived(cal.evals.find((e) => e.id === looking))
  let form = $state.raw<{ e: Eval | null; course?: string } | null>(null)
  let lesson = $state.raw<{ b: Block; date: string } | null>(null)
  let change = $state.raw<{ b: Block; date: string } | null>(null)
  let off = $state.raw<Break | null>(null)
  /** `only` is one course's id */
  let sections = $state.raw<{ only?: string } | null>(null)
  let sheet = $state(false)
  const busy = $derived(!!(current || form || lesson || change || off || sections || sheet))

  const away = $derived(view === 'schedule' ? false : view === 'month' ? at.slice(0, 7) !== today.slice(0, 7) : view === 'week' ? weekOf(at)[0] !== weekOf(today)[0] : at !== today)
  /** A class they moved that the timetable has changed since. Weekly ones, and any still to come. */
  const news = $derived(cal.until && today > cal.until ? undefined : cal.moves.find((f) => f.stale && (!f.m.date || f.m.toDate >= today)))
  function ask() {
    const f = news!, date = f.m.toDate || [0, 7].map((n) => addDays(weekOf(today)[f.m.toDay]!, n)).find((d) => d >= today)!
    lesson = { b: placed(f, date), date }
  }
  const title = $derived(heading(view, view === 'schedule' ? seen : at, today))
  /** On a laptop there's room to say which days. */
  const long = $derived.by(() => {
    if (view !== 'week' && view !== 'three') return title
    const [a, b] = view === 'week' ? [weekOf(at)[0]!, weekOf(at)[6]!] : [at, step('day', at, 2)]
    return `${say(a, a.slice(0, 7) === b.slice(0, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} to ${say(b, { day: 'numeric', month: 'long' })}`
  })

  function look(v: View) { store.setCalendar({ ...prefs, view: v }); sheet = false }
  function move(n: number) { if (view !== 'schedule') at = step(view, at, n) }
  function day(d: string) { at = d; if (view !== 'day') look('day') }
  function openItem(i: Item, date: string) { if (i.type === 'class') lesson = { b: i.block, date }; else { by = wide.current ? hit : null; looking = i.id } }
  function keys(e: KeyboardEvent) {
    if (busy || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || (e.target as Element).closest('input, textarea, select')) return
    if (e.key === 'ArrowLeft') move(-1)
    else if (e.key === 'ArrowRight') move(1)
    else if (e.key === 't') at = today
  }
</script>

<svelte:window onkeydown={keys} />
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<section class="cal" onclickcapture={(e) => (hit = (e.target as Element).closest('button')?.getBoundingClientRect() ?? null)}>
  <header>
    <h1><span class="phone">{title}</span><span class="laptop">{long}</span></h1>
    {#if view !== 'schedule'}<div class="arrows"><button aria-label="Earlier" onclick={() => move(-1)}><Icon name="back" /></button><button aria-label="Later" onclick={() => move(1)}><Icon name="next" /></button></div>{/if}
    {#if away || (wide.current && view !== 'schedule')}<button class="btn plain" onclick={() => (at = today)}>Today</button>{/if}
    <button class="btn view phone" aria-label="Change view, now {VIEWS[view]}" onclick={() => (sheet = true)}>{VIEWS[view]}<Icon name="down" size={20} weight={2.4} /></button>
    <div class="laptop views"><Tray fit label="View" options={Object.entries(VIEWS) as [View, string][]} value={view} onpick={look} /></div>
    <button class="btn main laptop add" onclick={() => (form = { e: null })}><Icon name="plus" size={22} weight={2.4} />Add</button>
  </header>
  {#if cal.failed}<p class="note error" role="alert"><Icon name="alert" /><span>The timetable didn’t load. Reopen the app to try again.</span></p>
  {:else if cal.open.length && !(cal.until && today > cal.until)}<button class="note sections class" transition:grow onclick={() => (sections = {})}><span>{cal.open.length === cal.taken.length ? 'Choose your sections to see your classes' : `${cal.open.length} ${cal.open.length === 1 ? 'course needs' : 'courses need'} a section`}</span><b>Choose</b></button>
  {:else if cal.term && !store.codes.length && store.unset}<button class="note sections class" transition:grow onclick={() => (open.setup = true)}><span>Finish setup to see your classes and exams</span><Icon name="next" size={18} weight={2.4} /></button>
  {:else if cal.term && !store.codes.length}<p class="note class">Add this semester’s courses, and your classes and exams appear here.</p>
  {:else if cal.taken.length && cal.until && today > cal.until}<p class="note class">Your classes appear here once the new timetable is out.</p>{/if}
  {#if cal.sample && cal.taken.length}<p class="note soft">Sample classes, until the real timetable is out.</p>{/if}
  {#if news}<button class="note sections class" transition:grow onclick={ask}><span>The timetable changed for {cal.titleOf(news.base.code)}</span><b>See</b></button>{/if}

  {#if cal.term && (store.codes.length || !store.unset)}<div class="courses"><CourseBar /></div>{/if}

  {#if view === 'schedule'}<Schedule {source} onmonth={(d) => (seen = d)} onday={day} onopen={openItem} onbreak={(b) => (off = b)} />
  {:else if view === 'month'}<Months {at} {source} onmove={move} onday={day} onopen={openItem} onbreak={(b) => (off = b)} />
  {:else}<TimeGrid {view} {at} {source} onmove={move} onday={day} onopen={openItem} onbreak={(b) => (off = b)} />{/if}

  <footer>
    {#each Object.entries(TYPES) as [t, name] (t)}<Key kind={t as Type} on={source.shown[t as Type]} onflip={() => store.setCalendar(flip(prefs, t as Type))}>{name}</Key>{/each}
    <button class="btn main phone plus" aria-label="Add an eval or reminder" onclick={() => (form = { e: null })}><Icon name="plus" size={26} weight={2.4} /></button>
  </footer>
</section>

{#if sheet}<ViewMenu {view} onpick={look} onclose={() => (sheet = false)} />{/if}
{#if current && !form}<EvalSheet e={current} {by} onclose={() => (looking = null)} onedit={(e) => { form = { e } }} />{/if}
{#if form}<EvalForm e={form.e} course={form.course} day={view === 'day' && at > today ? at : ''} onclose={() => (form = null)} />{/if}
{#if lesson}<ClassSheet b={lesson.b} date={lesson.date} onadd={() => { form = { e: null, course: lesson!.b.code }; lesson = null }} onchange={() => { change = lesson; lesson = null }} onsections={() => { sections = { only: lesson!.b.id }; lesson = null }} onclose={() => (lesson = null)} />{/if}
{#if change}<ClassChange b={change.b} date={change.date} onclose={() => (change = null)} />{/if}
{#if off}<BreakSheet b={off} onclose={() => (off = null)} />{/if}
{#if sections}<Sections only={sections.only} onclose={() => (sections = null)} />{/if}

<style>
  .cal { height: calc(100dvh - var(--nav) - env(safe-area-inset-top)); margin-inline: calc(-1 * var(--s5)); display: flex; flex-direction: column; overflow: hidden; }
  header { flex: none; min-height: 60px; padding: 0 var(--s5); display: flex; align-items: center; gap: var(--s1); } h1 { flex: 1; font-size: 1.375rem; line-height: normal; }
  header .btn { line-height: normal; min-height: 44px; font-size: 1rem; } .plain { padding-inline: 14px; background: none; } .view { display: flex; align-items: center; gap: 4px; padding-inline: 14px 10px; }
  .arrows { display: flex; } .arrows button { width: 44px; height: 44px; padding: 0; display: grid; place-items: center; }
  .note { flex: none; margin: 0 var(--s5) 6px; font-size: 1rem; line-height: 1.25; } .note.class { margin-bottom: 10px; padding: 10px 14px; font-weight: 500; } .note.sections { min-height: 56px; padding: 6px 6px 6px 14px; border-radius: 0; display: flex; align-items: center; justify-content: space-between; gap: var(--s3); text-align: start; } .sections b { flex: none; padding: 10px 16px; border-radius: var(--r-button); background: var(--on-class); color: var(--class); line-height: 1.2; }
  .courses { flex: none; padding: 0 var(--s5) 6px; }
  footer { flex: none; height: 64px; padding: 0 var(--s5); display: flex; align-items: center; gap: 13px; border-top: 1px solid var(--line); } .plus { width: 52px; height: 52px; margin-inline-start: auto; padding: 0; display: grid; place-items: center; }
  /* Messages sit above the switches. */
  :global(body:has(.cal) .toast:not(.low)) { inset-block-end: calc(var(--nav) + 64px + var(--s3)); }
  @media (max-width: 350px) { footer { padding-inline: var(--s3); gap: var(--s2); } footer :global(button) { font-size: var(--t-tiny); } }
  @media not (min-width: 900px) { .laptop { display: none; } /* swiping does this, and these are for anyone who can't */ .arrows:not(:focus-within) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } }
  @media (min-width: 900px) {
    :global(body main:has(.cal)) { padding: 0; } :global(body main:has(.cal) > div) { max-width: none; }
    .phone { display: none; } .cal { position: relative; height: 100dvh; margin: 0; overflow: visible; }
    header { min-height: 72px; padding: 0 var(--s4) 0 24px; gap: 6px; } h1 { flex: none; margin-inline-end: 10px; font-size: 1.5rem; } header .plain { padding-inline: 14px; }
    .arrows { gap: 6px; } .views { margin-inline-start: auto; } .views :global(button) { min-height: 40px; padding-inline: 13px; }
    header .add { min-height: 48px; display: flex; align-items: center; gap: var(--s2); margin-inline-start: 10px; padding-inline: 14px 18px; } .note { margin-inline: 24px var(--s4); } .courses { padding-inline: 24px var(--s4); }
    /* The switches sit at the bottom of the left column. */
    footer { position: absolute; z-index: 2; left: calc(-1 * var(--side)); bottom: 28px; width: calc(var(--side) - 1px); height: auto; padding: 0 28px; flex-direction: column; align-items: flex-start; gap: 9px; border: 0; }
    :global(body:has(.cal) .toast:not(.low)) { inset-block-end: var(--s3); }
  }
</style>
