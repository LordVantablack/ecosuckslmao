<script lang="ts">
  import { flip } from 'svelte/animate'
  import { moved } from '../core/calendar'
  import { breakLabel } from '../core/breaks'
  import { codeKey } from '../core/cgpa'
  import { say } from '../core/dates'
  import { allEvals, nowParts, timeText, type Eval } from '../core/evals'
  import { className, dayName, evalName, home, inDays, isOut, stage, termName, waiting } from '../core/home'
  import { fit } from '../core/moves'
  import { lastWith, semName } from '../core/semesters'
  import { spaced } from '../core/resources'
  import { seatingKey } from '../core/seating'
  import { choices } from '../core/sections'
  import { callName, newSem } from '../core/setup'
  import { withShared, type SharedEval } from '../core/shared'
  import { KINDS, blockKey as key, clock, endOf, startMin, startOf, week, type Block, type Taken } from '../core/timetable'
  import { taking } from '../core/taking'
  import { nav } from '../data/nav.svelte'
  import { open } from '../data/open.svelte'
  import { pushState, turnOn, type PushState } from '../data/push'
  import { store } from '../data/store.svelte'
  import { term } from '../data/term.svelte'
  import Icon from '../ui/Icon.svelte'
  import Mark from '../ui/Mark.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import { fade, grow, shuffle } from '../ui/motion'
  import EvalForm from './EvalForm.svelte'
  import CourseBar from './CourseBar.svelte'
  import BreakSheet from './BreakSheet.svelte'
  import EvalSheet from './EvalSheet.svelte'
  import HomeLead from './HomeLead.svelte'
  import Seating from './Seating.svelte'
  import Sections from './Sections.svelte'

  let now = $state.raw(nowParts())
  function tick() { const n = nowParts(); if (n.time !== now.time || n.date !== now.date) now = n }
  $effect(() => { const t = setInterval(tick, 5000); return () => clearInterval(t) })
  let online = $state(navigator.onLine)
  /** Only the first Home after setup says hello. After that the date is the title. */
  const hello = !store.seen.includes('hello')
  store.see('hello')

  const list = $derived(store.courses.filter((c) => c.sem === store.sem && taking(c)))
  const out = $derived(isOut(term.name, term.until, store.sem, now.date))
  const offered = $derived(out ? list.flatMap((c): Taken[] => { const o = term.find(c.code); return o ? [{ id: c.id, code: c.code, offering: o, picks: c.picks ?? {} }] : [] }) : [])
  const at = $derived(stage(out, offered, store.seen.includes(`sections ${term.name}`)))
  const evals = $derived(allEvals(withShared(store.evals, store.shared, store.codes), offered))
  const todo = $derived(at === 'ready' ? waiting(offered) : [])
  const blocks = $derived(at === 'none' ? [] : week(offered))
  /** Classes with only one section show even before they've chosen the rest. */
  const showing = $derived(at === 'ready' || blocks.length > 0)
  const h = $derived(home(now, { blocks, moves: fit(store.moves, blocks, store.sem), evals, hidden: (d) => store.noClasses(d), until: term.until, within: showing ? undefined : 7, open: at !== 'none' && waiting(offered).length > 0 }))
  /** Once the last class ends, "Classes over" at the top says it. */
  const over = $derived(h.aside !== 'Classes over')
  const asked = $derived(new Set(choices(offered).map((c) => c.id)))

  /** The semester to move on to, once this one's exams are over. */
  const next = $derived(newSem(store.profile, store.sem, new Date(`${now.date}T12:00`), term.ready && !term.failed ? list.map((c) => term.find(c.code)?.c?.[0] ?? '').sort().at(-1) : null))
  /** Courses they've already added for it, in Academics, are the ones they want. */
  function moveOn() {
    if (store.courses.some((c) => c.sem === next)) store.goTo(next!); else open.semester = next
  }

  /** Where their courses are, when this semester has none. They may have changed semester by mistake. */
  const back = $derived(list.length ? null : lastWith(store.courses, store.sem))

  const title = (code: string) => store.courses.findLast((c) => codeKey(c.code) === codeKey(code))?.title || (code && spaced(codeKey(code)))
  const nameOf = (b: { code: string; kind: Block['kind'] }) => className(title(b.code), b.kind)
  /** What an eval was before it changed: its old room, or its old time if the room is the same. */
  function wasOf(e: Eval & { was?: SharedEval['was'] }) {
    if (!e.was) return ''
    if (e.was.place !== e.place) return e.was.place
    return e.was.date !== e.date ? dayName(e.was.date, now.date) : e.was.start !== e.start ? shortTime(e.was) : ''
  }
  const shortTime = (e: { start: string }) => (e.start ? clock(+e.start.slice(0, 2), +e.start.slice(3)) : '')
  const evalOf = (e: Eval) => evalName(e, e.code ? title(e.code) : '')
  const hhmm = (b: Block) => { const m = startMin(b); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }

  // Setup ends by asking for this.
  $effect(() => { if (open.sections && term.ready) { open.sections = false; if (choices(offered).length) sections = {} } })

  /** The class that's opened in the list. */
  let shown = $state('')
  let past = $state(false)
  let looking = $state<string | null>(null)
  const current = $derived(evals.find((e) => e.id === looking))
  let days = $state.raw<ReturnType<typeof store.noClasses>>(null)
  let seats = $state.raw<Eval | null>(null)
  let form = $state.raw<{ e: Eval | null; course?: string } | null>(null)
  let sections = $state.raw<{ only?: string } | null>(null)

  // Asked once, after the first eval they add. On an iPhone it waits until the app is on the Home Screen, where it can work.
  let push = $state<PushState | null>(null)
  pushState().then((s) => (push = s), () => {})
  const ask = $derived(push === 'off' && !!store.me && store.evals.length > 0 && !store.seen.includes('reminders'))
  let busy = $state(false)
  async function remind() {
    busy = true
    try {
      push = await turnOn(store.me!.pushKey, store.codes, store.alerts)
      store.say(push === 'on' ? 'Reminders are on' : 'Notifications are blocked for this app. You can allow them in your browser’s settings.')
      store.see('reminders')
    } catch (e) { store.say((e as Error).message) }
    busy = false
  }
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />
<svelte:document onvisibilitychange={tick} />

{#snippet acts(code: string)}
  <button onclick={() => (open.course = codeKey(code))}>Course page</button><button onclick={() => (form = { e: null, course: code })}>Add eval</button>
{/snippet}

{#snippet lesson(b: Block)}
  {@const on = shown === key(b)}
  <div class={['lesson', on && 'on']} data-opens>
    <button class="line flat" aria-expanded={on} onclick={() => (shown = on ? '' : key(b))}>
      <Mark code={b.code} /><span class="name">{nameOf(b)}</span><span class="end"><span class="time">{startOf(b.from)}</span><b class="room">{b.room || 'No room'}</b></span>
    </button>
    {#if on}<div class="more" transition:grow><p>{KINDS[b.kind]} {b.kind}{b.section}, until {endOf(b.to)}</p><div class="acts">{@render acts(b.code)}</div></div>{/if}
  </div>
{/snippet}

{#snippet courses()}
  <section aria-labelledby="h-courses"><h2 id="h-courses">Your courses</h2>
    <ul>{#each list as c (c.id)}<li><button class="line flat course" onclick={() => (open.course = codeKey(c.code))}><Mark code={c.code} size={34} /><span class="name">{c.title || c.code}</span><span class="time">{c.code}</span></button></li>{/each}</ul>
  </section>
{/snippet}

<div class="wrap">
  <header>
    <h1>{hello && store.me ? `Hi ${callName(store.profile.nick, store.name)}` : say(now.date, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
    {#if !online}<span class="aside" role="status"><Icon name="offline" size={18} />Offline{store.fetched ? `, saved ${dayName(nowParts(new Date(store.fetched)).date, now.date, false) === 'today' ? clock(new Date(store.fetched).getHours(), new Date(store.fetched).getMinutes()) : new Date(store.fetched).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}</span>
    {:else if hello && store.me}<span class="aside">{say(now.date, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
    {:else if h.aside}<span class="aside">{h.aside}</span>{/if}
  </header>

  {#if term.ready}
  <div class="day">
    {#if h.lead}
      {#key h.lead.type === 'class' ? `${h.lead.date} ${key(h.lead.block)}` : h.lead.e.id}
        <div in:fade>
          {#if h.lead.type === 'class'}
            {@const b = h.lead.block}
            <HomeLead kind="class" code={b.code} status={h.lead.status} name={nameOf(b)} time={hhmm(b)} place={b.room} over={h.lead.over}>{#snippet actions()}{@render acts(b.code)}{/snippet}</HomeLead>
          {:else}
            {@const e = h.lead.e}
            <HomeLead kind="eval" code={e.code} status={h.lead.status} name={evalOf(e)} time={e.start} place={e.place} change={moved(e) ?? ''} was={wasOf(e)}>
              {#snippet actions()}<button onclick={() => (looking = e.id)}>{e.note ? 'Syllabus' : 'Details'}</button>{#if store.me && seatingKey(e)}<button onclick={() => (seats = e)}>Seating plans</button>{/if}{/snippet}
            </HomeLead>
          {/if}
        </div>
      {/key}
    {/if}

    {#if h.hidden}<button class="block done strip" transition:grow onclick={() => (days = h.hidden)}>{breakLabel(h.hidden)}<Icon name="next" size={18} weight={2.4} /></button>{/if}

    {#if next}
      <section class="block card"><h2>New semester? Check your courses</h2><p>The usual ones for {next} are ticked already. {store.sem} stays in Academics with its grades.</p><button class="btn main" onclick={moveOn}>Check courses</button></section>
    {:else if !list.length && store.unset}
      <section class="block card class"><h2>Finish setting up</h2><p>Add your {store.profile.be || store.profile.msc ? '' : 'branch and '}courses, and your day shows here.</p><button class="btn main" onclick={() => (open.setup = true)}>Finish setup</button></section>
    {:else if !list.length}
      <section class="block card class"><h2>{back ? `Nothing in ${semName(store.sem)} yet` : 'Your day will show here'}</h2><p>Add this semester’s courses first{back ? `, or go back if you’re still in ${semName(back)}` : ''}.</p><button class="btn main" onclick={() => nav.go('academics')}>Add courses</button>{#if back}<button class="btn" onclick={() => store.goTo(back)}>Go back to {semName(back)}</button>{/if}</section>
    {:else if term.failed}
      <section class="block card"><p class="error"><Icon name="alert" />The timetable didn’t load. Close the app and open it again.</p></section>
    {:else if at === 'none'}
      <section class="block card class"><h2>Your classes will show here</h2><p>{term.name && now.date > term.until && isOut(term.name, '', store.sem, now.date) ? 'This semester is over. Classes come back once the next timetable is out.' : `The ${termName(store.sem, now.date)} timetable isn’t out yet. Set it up here once it is.`}</p></section>
    {:else if at === 'ask'}
      {@const n = waiting(offered).length}
      <section class="block card class"><h2>Choose your sections</h2><p>{n} of your classes {n === 1 ? 'has' : 'have'} more than one section. Choose yours to see {n === 1 ? 'it' : 'them'} here.</p><button class="btn main" onclick={() => (sections = {})}>Choose sections</button></section>
    {:else if !h.lead && !h.rows.length && !h.hidden}
      <section class="block card"><h2>Nothing on today</h2><p>{offered.length ? 'No classes or evals are coming up.' : 'None of your courses are in this timetable.'}</p></section>
    {/if}

    {#if !showing && list.length}{@render courses()}{/if}

    {#if h.rows.length || todo.length || (h.done.length && over)}
      <section aria-labelledby="h-list">
        <h2 id="h-list">{h.title || (h.done.length ? 'Today' : 'Still to choose')}</h2>
        <ul>
          {#each h.rows as r (r.type === 'class' ? key(r.block) : r.type === 'free' ? `free ${r.from}` : r.blocks.map(key).join())}
            <li animate:flip={shuffle()} transition:grow>
              {#if r.type === 'class'}{@render lesson(r.block)}
              {:else if r.type === 'free'}<p class="free">Free {startOf(r.from).replace(/ .M$/, r.from < 5 === r.to < 5 ? '' : '$&')} to {startOf(r.to)}<i></i></p>
              {:else}<div class="clash">
                <div class="head"><Icon name="warn" size={22} /><b>{r.blocks.length === 2 ? 'These two clash' : `These ${r.blocks.length} clash`}</b>{#if r.blocks.some((b) => asked.has(b.id))}<button class="link" onclick={() => (sections = {})}>Change section</button>{/if}</div>
                {#each r.blocks as b (key(b))}{@render lesson(b)}{/each}
              </div>{/if}
            </li>
          {/each}
          {#each todo as t (t.id + t.kind)}
            <li animate:flip={shuffle()} transition:grow><button class="line flat todo" onclick={() => (sections = { only: t.id })}><Mark code={t.code} /><span class="name">{nameOf(t)}</span><span class="link">Choose section</span></button></li>
          {/each}
          {#if h.done.length && over}
            <li transition:grow>
              <button class="line flat over" aria-expanded={past} onclick={() => (past = !past)}><span class="tick"><Icon name="tick" size={20} /></span>{h.done.length} {h.done.length === 1 ? 'class' : 'classes'} done</button>
              {#if past}<div transition:grow>{#each h.done as b (key(b))}{@render lesson(b)}{/each}</div>{/if}
            </li>
          {/if}
        </ul>
      </section>
    {/if}
    {#if list.length && !next}<div class="change"><CourseBar /></div>{/if}
    {#if term.sample && showing && list.length}<p class="none sample">Sample classes, until the real timetable is out.</p>{/if}
  </div>

  <section class="coming" aria-labelledby="h-coming">
    <div class="head"><h2 id="h-coming">Coming up</h2><button class="link" onclick={() => (form = { e: null })}>Add</button></div>
    {#if h.coming.length}
      <ul class="cards" class:one={h.coming.length === 1}>
        {#each h.coming as e (e.id)}
          {@const was = (e as Partial<SharedEval>).was}
          <li animate:flip={shuffle()} in:fade><button class={['block', 'card', e.kind === 'Reminder' ? 'reminder' : 'eval']} onclick={() => (looking = e.id)}>
            <span>{#if was && was.date !== e.date}<s>{dayName(was.date, now.date)}</s> {/if}{e.kind === 'Reminder' ? dayName(e.date, now.date) : inDays(e.date, now.date)}</span><b>{evalOf(e)}</b>
            <span class="small">{#if e.kind === 'Reminder'}{[timeText(e), 'Your reminder'].filter(Boolean).join(', ')}{:else if !was}{`${timeText({ ...e, end: '' }) || 'Time not set'}, ${e.place || 'no room yet'}`}{:else}{#if was.start && was.start !== e.start}<s>{shortTime(was)}</s> {/if}{timeText({ ...e, end: '' }) || 'Time not set'}, {#if was.place && was.place !== e.place}<s>{was.place}</s> {/if}{e.place || 'no room yet'}{/if}</span>
          </button></li>
        {/each}
      </ul>
    {:else}<p class="none">{h.lead?.type === 'eval' ? 'Nothing after that yet.' : 'No evals yet. New ones will show up here.'}</p>{/if}
    {#if ask}
      <div class="block ask" transition:grow><b>Want a reminder before evals?</b><div class="acts"><button class="btn main" disabled={busy} onclick={remind}>Turn on</button><button class="btn" disabled={busy} onclick={() => store.see('reminders')}>Not now</button></div></div>
    {/if}
  </section>
  {/if}
</div>

{#if current}<EvalSheet e={current} onclose={() => (looking = null)} onedit={(x) => { form = { e: x }; looking = null }} />{/if}
{#if form}<EvalForm e={form.e} course={form.course} onclose={() => (form = null)} />{/if}
{#if seats}<Sheet title={evalOf(seats)} onclose={() => (seats = null)}><Seating of={seatingKey(seats)!} />{#if seats.seatLink}<a href={seats.seatLink} target="_blank" rel="noopener noreferrer">Open the seating link</a>{/if}</Sheet>{/if}
{#if days}<BreakSheet b={days} onclose={() => (days = null)} />{/if}
{#if sections}<Sections only={sections.only} onclose={() => (sections = null)} />{/if}

<style>
  .wrap { padding-bottom: 14px; line-height: normal; }
  header { min-height: 56px; padding-block: var(--s3); display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 var(--s2); }
  h1 { font-size: 1.25rem; }
  .aside { display: flex; align-items: center; gap: 7px; font-size: 0.9375rem; color: var(--ink-soft); }
  section > h2, .head h2 { min-height: 44px; display: flex; align-items: center; font-size: 1rem; line-height: normal; }
  ul { margin: 0; padding: 0; list-style: none; }
  .day > section.card:first-child { margin-top: 0; }
  .strip { line-height: normal; margin-block: 10px var(--s1); min-height: 44px; padding: 0 14px; width: 100%; display: flex; align-items: center; justify-content: space-between; text-align: start; background: var(--panel-strong); color: var(--ink); font-size: 1rem; font-weight: 700; }

  section.card > h2 { min-height: 0; font-size: 1.375rem; line-height: 1.15; } section.card { margin-block: 10px 0; line-height: 1.35; padding: var(--s4); display: grid; } section.card p:not(.error) { margin-top: 6px; font-size: 1rem; } section.card:not(.class) p { color: var(--ink-soft); } section.card .btn { min-height: 46px; margin-top: 14px; font-size: 1rem; }

  .line { width: 100%; min-height: 48px; padding: 6px 0; display: flex; align-items: center; gap: var(--s3); text-align: start; }
  .course { min-height: 46px; }
  .todo { padding-block: 2px; }
  .name { flex: 1; font-weight: 600; line-height: 1.2; overflow-wrap: anywhere; } .time { flex: none; font-size: 0.9375rem; color: var(--ink-soft); } .room { flex: none; min-width: 46px; text-align: end; font-size: 1rem; }
  .end { flex: none; display: flex; align-items: center; gap: var(--s3); }
  @media (max-width: 374px) { .end { flex-direction: column; align-items: end; gap: 0; } }
  .lesson { margin-inline: calc(-1 * var(--s5)); padding-inline: var(--s5); transition: background-color var(--quick), margin var(--move); } .on { margin-block: 2px 6px; background: var(--panel); }
  .more { padding-bottom: 14px; } .more p { margin: 0 0 var(--s3) 48px; line-height: 1.4; font-size: 0.9375rem; color: var(--ink-soft); }
  .acts { display: flex; gap: var(--s2); } .acts > :global(button) { flex: 1 1 0; }
  .more .acts > :global(button) { min-height: 46px; background: var(--bg); font-size: 1rem; font-weight: 700; }
  .free { height: 28px; margin-inline-start: 48px; display: flex; align-items: center; gap: 10px; font-size: 0.875rem; color: var(--ink-soft); } .free i { flex: 1; height: 1px; background: var(--line); }
  .clash { margin-block: var(--s1); border: 2px solid var(--ink); padding: var(--s1) 14px; } .clash .lesson { margin-inline: -14px; padding-inline: 14px; }
  .head { display: flex; align-items: center; gap: 10px; min-height: 44px; font-size: 1rem; } .head > :nth-last-child(2) { flex: 1; }
  .link { flex: none; min-height: 44px; padding: 0; display: flex; align-items: center; font-size: 0.9375rem; font-weight: 700; text-decoration: underline; text-underline-offset: 4px; }
  .over { min-height: 44px; font-size: 0.9375rem; color: var(--ink-soft); } .tick { width: 36px; display: grid; place-items: center; }

  .change { margin-block: var(--s2); }
  .none { margin-bottom: var(--s4); font-size: 1rem; line-height: 1.35; color: var(--ink-soft); }
  .sample { margin-block: 6px 0; font-size: 0.875rem; }
  .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; } .cards.one { grid-template-columns: minmax(0, 1fr); }
  .cards li { display: grid; } button.card { min-height: 104px; line-height: normal; padding: var(--s3); display: flex; flex-direction: column; --press: 0.97; font-size: 0.9375rem; } button.card b { margin-top: 3px; font-size: var(--t-body); line-height: 1.15; overflow-wrap: anywhere; } button.card .small { margin-top: auto; padding-top: 6px; font-size: 0.875rem; }
  .card s { margin-inline-end: 5px; }
  .ask { margin-top: 14px; padding: var(--s4); line-height: normal; } .ask > b { display: block; line-height: 1.3; } .ask .acts { margin-top: var(--s3); } .ask .btn { min-height: 46px; font-size: 1rem; } .ask .btn:not(.main) { background: var(--bg); }
  @media (min-width: 900px) {
    h1 { font-size: 1.625rem; line-height: normal; } header { min-height: 0; padding-block: 0 var(--s5); }
    .wrap { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 0 48px; align-items: start; padding-top: 0; } header { grid-column: 1 / -1; }
    .day > :first-child { margin-bottom: var(--s2); }
    .coming { margin-top: -10px; } .cards { grid-template-columns: minmax(0, 1fr); }
  }
</style>
