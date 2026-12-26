<script lang="ts">
  import { addDays, addMonths, monthGrid, say, weekOf, weekday } from '../core/dates'
  import { allEvals, calendarFile, isPast, nameOf, nowParts, timeText, whenText, type Eval } from '../core/evals'
  import { semName } from '../core/semesters'
  import { withShared } from '../core/shared'
  import { KINDS, autoPick, endOf, exams, startOf, undecided, week, type Block, type Offering, type Taken } from '../core/timetable'
  import type { Course } from '../core/types'
  import { saveText } from '../data/save'
  import { store } from '../data/store.svelte'
  import { loadTimetable } from '../data/timetable'
  import EvalForm from './EvalForm.svelte'
  import EvalSheet from './EvalSheet.svelte'
  import SectionSheet from './SectionSheet.svelte'

  let find = $state.raw<(c: string) => Offering | undefined>(() => undefined)
  let term = $state('')
  let compres = $state.raw<[string, string]>(['', ''])
  let failed = $state(false)
  loadTimetable().then((t) => { term = t.term; find = t.find; compres = t.compres }, () => (failed = true))

  let now = $state.raw(nowParts())
  $effect(() => { const t = setInterval(() => (now = nowParts()), 30000); return () => clearInterval(t) })
  let view = $state<'month' | 'week' | 'day'>('month')
  let at = $state(nowParts().date)
  /** In the month view, a tapped day narrows the list below. */
  let only = $state(false)
  let looking = $state<string | null>(null)
  $effect(() => { if (store.link?.eval) { looking = store.link.eval; store.link = null } })
  let editing = $state.raw<Eval | 'new' | null>(null)
  let choosing = $state.raw<Course | null>(null)

  const list = $derived(store.courses.filter((c) => c.sem === store.sem && c.grade !== 'W' && c.grade !== 'RC'))
  const offered = $derived(list.flatMap((c): Taken[] => { const o = find(c.code); return o ? [{ id: c.id, code: c.code, offering: o, picks: c.picks ?? {} }] : [] }))
  const taken = $derived(offered.filter((t) => t.offering.s.length))
  const blocks = $derived(week(taken))
  const open = $derived(taken.filter((t) => undecided(t.offering, t.picks).length))
  const evals = $derived(allEvals(withShared(store.evals, store.shared, store.codes), offered))
  const clash = $derived(new Set(exams(offered).filter((r) => r.clash).map((r) => `${r.code} ${r.name}`)))
  const current = $derived(evals.find((e) => e.id === looking))
  const on = $derived((d: string) => evals.filter((e) => e.date === d))
  // No classes once compres begin.
  const classes = $derived((d: string) => (compres[0] && d >= compres[0] && d <= compres[1] ? [] : blocks.filter((b) => b.day === weekday(d))))

  const days = $derived(weekOf(at))
  const shown = $derived(view !== 'month' ? [] : only ? on(at) : evals.filter((e) => e.date.startsWith(at.slice(0, 7))).sort((a, b) => +isPast(a, now) - +isPast(b, now)))
  const upcoming = $derived(evals.filter((e) => !isPast(e, now)))
  const next = $derived(view === 'month' && !shown.length && !only ? upcoming.slice(0, 5) : [])
  const title = $derived(view === 'month' ? say(at, { month: 'short', year: 'numeric' }) : view === 'day' ? say(at, { weekday: 'short', day: 'numeric', month: 'short' })
    : `${say(days[0]!, days[0]!.slice(5, 7) === days[6]!.slice(5, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'short' })}–${say(days[6]!, { day: 'numeric', month: 'short' })}`)
  const agenda = $derived([...on(at).map((e) => ({ t: e.start || '00:00', e, b: null })), ...classes(at).map((b) => ({ t: String(b.from + 7).padStart(2, '0') + ':00', e: null, b }))].sort((a, b) => a.t.localeCompare(b.t)))
  const from = $derived(Math.min(...blocks.map((b) => b.from)))
  const hours = $derived(blocks.length ? Array.from({ length: Math.max(...blocks.map((b) => b.to)) - from }, (_, i) => i + from) : [])
  const course = (id: string) => store.courses.find((c) => c.id === id)!

  function move(n: number) { only = false; at = view === 'month' ? addMonths(at.slice(0, 8) + '01', n) : addDays(at, view === 'week' ? 7 * n : n) }
  function tap(d: string) { only = !(only && d === at); at = d }
  function pickAll() {
    const p = autoPick(taken)
    if (!p) return store.say('No set of sections avoids every clash')
    const before = taken.map((t) => course(t.id))
    store.putMany(before.map((c) => ({ ...c, picks: { ...p[c.id] } })))
    store.say('Sections picked with no clashes', () => store.putMany(before))
  }
</script>

{#snippet row(e: Eval)}
  <li><button class={['item', isPast(e, now) && 'past']} onclick={() => (looking = e.id)}>
    {#if view === 'month'}<span class="date num"><b>{Number(e.date.slice(8))}</b><span class="small">{say(e.date, next.length ? { month: 'short' } : { weekday: 'short' })}</span></span>{/if}
    <span class="what"><b>{nameOf(e)}</b><br /><span class="small soft">{[timeText(e) || (e.kind === 'Reminder' ? '' : 'Time not set'), e.place].filter(Boolean).join(' · ')}</span>
      {#if clash.has(`${e.code} ${e.kind}`)}<br /><span class="small err">Overlaps another exam</span>{/if}</span>
    <span class={['small', ['Today', 'Tomorrow'].includes(whenText(e, now)) && 'soon']}>{whenText(e, now)}</span>
  </button></li>
{/snippet}
{#snippet lesson(b: Block)}
  <li><button class="item" onclick={() => (choosing = course(b.id))}>
    <span class="num time">{startOf(b.from)}<br /><span class="small soft">{endOf(b.to)}</span></span>
    <span class="what">{course(b.id).title || b.code}<br /><span class="small soft">{b.code} · {KINDS[b.kind]} {b.section}{b.room ? ` · ${b.room}` : ''}</span>{#if b.clash}<br /><span class="small err">Clashes with another class</span>{/if}</span>
  </button></li>
{/snippet}

<section class="wrap">
  <div class="seg" role="group" aria-label="View">{#each ['month', 'week', 'day'] as const as v}<button aria-pressed={view === v} onclick={() => { view = v; only = false }}>{v[0]!.toUpperCase() + v.slice(1)}</button>{/each}</div>
  <div class="bar">
    <h2>{title}</h2>
    {#if at.slice(0, view === 'month' ? 7 : 10) !== now.date.slice(0, view === 'month' ? 7 : 10)}<button class="btn" onclick={() => { at = now.date; only = false }}>Today</button>{/if}
    <button class="btn sq" aria-label="Previous {view}" onclick={() => move(-1)}>‹</button><button class="btn sq" aria-label="Next {view}" onclick={() => move(1)}>›</button>
  </div>

  {#if view === 'month'}
    <div class="month">
      {#each 'MTWTFSS' as d}<span class="small soft">{d}</span>{/each}
      {#each monthGrid(at) as d (d)}
        <button class={{ out: d.slice(0, 7) !== at.slice(0, 7), today: d === now.date }} aria-pressed={only && d === at} onclick={() => tap(d)} aria-label="{say(d, { day: 'numeric', month: 'long' })}{on(d).length ? `, ${on(d).map(nameOf).join(', ')}` : ''}">
          <span class="n num">{Number(d.slice(8))}</span><span class="dots">{#each on(d).slice(0, 4) as _}<i></i>{/each}</span>
          <span class="names">{#each on(d).slice(0, 3) as e}<span>{nameOf(e)}</span>{/each}{#if on(d).length > 3}<span class="soft">{on(d).length - 3} more</span>{/if}</span>
        </button>
      {/each}
    </div>
    {#if only}<h3>{say(at, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>{:else if next.length}<h3>Nothing this month. Coming up:</h3>{/if}
    <ul>{#each next.length ? next : shown as e (e.id)}{@render row(e)}{:else}<li class="soft none">{only ? 'Nothing on this day.' : 'No evals this month.'}</li>{/each}</ul>
  {:else}
    {#if failed}<p role="alert">The timetable didn’t load. Reopen the app to try again.</p>{/if}
    {#if open.length}
      <div class="todo">
        <p><b>{open.length} {open.length === 1 ? 'course needs' : 'courses need'} a section.</b></p>
        <div class="row">{#each open as t}<button class="btn" onclick={() => (choosing = course(t.id))}>{t.code}</button>{/each}</div>
        <button class="btn main" onclick={pickAll}>Pick clash-free ones for me</button>
      </div>
    {/if}
    {#if view === 'day'}
      <div class="strip">{#each days as d}<button aria-pressed={d === at} class={{ today: d === now.date }} onclick={() => (at = d)} aria-label={say(d, { weekday: 'long', day: 'numeric', month: 'long' })}><span class="small">{say(d, { weekday: 'short' })}</span><b class="num">{Number(d.slice(8))}</b><i class={{ has: on(d).length }}></i></button>{/each}</div>
      <ul>{#each agenda as a}{#if a.e}{@render row(a.e)}{:else if a.b}{@render lesson(a.b)}{/if}{:else}<li class="soft none">Nothing on this day.</li>{/each}</ul>
    {:else}
      <div class="weeks">{#each days as d}
        {@const c = classes(d)}
        <div class={{ today: d === now.date }}>
          <button class="head" onclick={() => { at = d; view = 'day' }}><b>{say(d, { weekday: 'short', day: 'numeric' })}</b><span class="small soft">{c.length ? `${c.length} ${c.length === 1 ? 'class' : 'classes'}, from ${startOf(c[0]!.from)}` : on(d).length || open.length ? '' : 'Free'}</span></button>
          {#if on(d).length}<ul>{#each on(d) as e (e.id)}{@render row(e)}{/each}</ul>{/if}
        </div>
      {/each}</div>
      <div class="grid" style:--n={hours.length}>
        {#each days as d, i}<div class={['gh', d === now.date && 'today']} style:grid-area="1 / {i + 2}"><b>{say(d, { weekday: 'short', day: 'numeric' })}</b>{#each on(d) as e}<button class="ev" onclick={() => (looking = e.id)}>{nameOf(e)}<br /><span class="small">{timeText({ ...e, end: '' })}</span></button>{/each}</div>
          {#each classes(d) as b}<button class={['cl', b.clash && 'clash']} style:grid-area="{b.from - from + 2} / {i + 2} / {b.to - from + 2}" onclick={() => (choosing = course(b.id))}><b>{b.code}</b><span class="small">{b.kind}{b.section}{b.room ? ` · ${b.room}` : ''}</span></button>{/each}{/each}
        {#each hours as h, i}<span class="small soft num" style:grid-area="{i + 2} / 1">{startOf(h)}</span>{/each}
      </div>
    {/if}
    {#if term && !list.length}<p class="soft">Add your {semName(store.sem)} courses in Grades and your classes and exams appear here.</p>
    {:else if blocks.length}<p class="small soft">Class times are from {term}, until the new timetable is added.</p>{/if}
  {/if}

  <div class="row add">
    <button class="btn main" onclick={() => (editing = 'new')}>Add</button>
    {#if upcoming.length && !__PREVIEW__}<button class="btn" onclick={() => saveText(calendarFile(upcoming), 'evals.ics', 'text/calendar')}>Send to phone calendar</button>{/if}
  </div>
</section>

{#if current}<EvalSheet e={current} onclose={() => (looking = null)} onedit={(x) => { editing = x; looking = null }} />{/if}
{#if editing}<EvalForm e={editing === 'new' ? null : editing} day={only || view === 'day' ? at : ''} onclose={() => (editing = null)} />{/if}
{#if choosing}<SectionSheet course={choosing} {taken} onclose={() => (choosing = null)} />{/if}

<style>
  .wrap { display: grid; gap: var(--s3); padding-block: var(--s3) var(--s6); }
  ul { margin: 0; padding: 0; list-style: none; } h3 { font-size: 1rem; margin-top: var(--s2); }
  .seg { display: flex; padding: 4px; border-radius: var(--r2); background: var(--panel); }
  .seg button { flex: 1; min-height: 44px; border-radius: var(--r1); color: var(--ink-soft); } .seg [aria-pressed='true'] { background: var(--bg); color: var(--ink); font-weight: 600; }
  .bar { display: flex; align-items: center; gap: var(--s2); min-height: var(--tap); } .bar h2 { flex: 1; white-space: nowrap; font-size: 1.125rem; letter-spacing: -0.01em; } .sq { width: var(--tap); padding: 0; font-size: 1.5rem; line-height: 1; } .bar .btn { flex: none; }
  .month { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; text-align: center; }
  .month button { height: 50px; padding: 4px 0 0; border-radius: var(--r1); display: grid; justify-items: center; align-content: start; gap: 4px; }
  .n { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; } .today .n { background: var(--ink); color: var(--bg); font-weight: 700; }
  .month [aria-pressed='true'] { background: var(--panel-strong); } .out { opacity: 0.35; } .names { display: none; }
  .dots { display: flex; gap: 3px; } .dots i { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }
  .item { width: 100%; display: flex; align-items: center; gap: var(--s3); padding: var(--s3) 0; text-align: start; border-bottom: 1px solid var(--line); }
  .item > :last-child { flex: none; } .what, .item > .what:last-child { flex: 1; line-height: 1.35; overflow-wrap: anywhere; } .time { flex: none; width: 78px; line-height: 1.35; }
  .date { flex: none; width: 48px; height: 52px; border-radius: var(--r1); background: var(--panel); display: grid; place-content: center; text-align: center; line-height: 1.15; } .date b { font-size: 1.25rem; }
  .soon { font-weight: 700; color: var(--accent); } .past { opacity: 0.6; } .err { color: var(--bad); } .none { padding: var(--s4) 0; }
  .todo { display: grid; gap: var(--s3); padding: var(--s4); border-radius: var(--r2); background: var(--panel); } .todo .btn:not(.main) { background: var(--bg); }
  .strip { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; } .strip button { min-height: 64px; padding: 0; border-radius: var(--r1); display: grid; justify-items: center; align-content: center; gap: 2px; color: var(--ink-soft); } .strip .today { color: var(--accent); } .strip [aria-pressed='true'] { background: var(--ink); color: var(--bg); }
  .strip i { width: 6px; height: 6px; border-radius: 50%; } .strip .has { background: currentColor; }
  .head { width: 100%; min-height: 52px; padding: 0; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--line); } .weeks .today .head b { color: var(--accent); } .weeks ul { padding-inline-start: var(--s4); }
  .add > * { flex: 1 1 auto; } .grid { display: none; }
  @media (min-width: 900px) {
    .wrap { grid-template-columns: 1fr auto; align-items: center; } .wrap > * { grid-column: 1 / -1; } .wrap > .seg { grid-column: 2; grid-row: 1; width: 280px; } .wrap > .bar { grid-column: 1; grid-row: 1; }
    .month { gap: 4px; } .month button { height: 104px; padding: var(--s1); background: var(--panel); } .month .today { outline: 2px solid var(--ink); outline-offset: -2px; } .dots { display: none; }
    .names { display: grid; gap: 2px; width: 100%; font-size: 0.8125rem; text-align: start; } .names span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 0 var(--s1); } .names span:not(.soft) { background: var(--accent); color: var(--on-accent); border-radius: 4px; }
    .weeks { display: none; } .grid { display: grid; grid-template-columns: 72px repeat(7, minmax(0, 1fr)); grid-template-rows: auto repeat(var(--n), 56px); gap: 4px; } .grid > span { align-self: start; }
    .gh { display: grid; gap: 4px; align-content: start; padding-bottom: var(--s2); } .gh.today b { color: var(--accent); }
    .cl, .ev { border-radius: var(--r1); text-align: start; padding: var(--s1) var(--s2); overflow: hidden; line-height: 1.3; } .cl { background: var(--panel); display: grid; align-content: center; } .ev { background: var(--accent); color: var(--on-accent); font-weight: 600; } .clash { outline: 2px solid var(--bad); outline-offset: -2px; }
    .add { justify-content: start; } .add > * { flex: none; } .add .main { min-width: 160px; }
  }
</style>
