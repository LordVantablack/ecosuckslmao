<script lang="ts">
  import { untrack } from 'svelte'
  import { CLASS_WORDS, classesOn, evalTime, fullName, moved } from '../core/calendar'
  import { codeKey } from '../core/cgpa'
  import { addDays, say } from '../core/dates'
  import { calendarFile, googleLink, isPast, timeText, type Eval } from '../core/evals'
  import { startOf } from '../core/timetable'
  import { canPost } from '../core/roles'
  import { seatingKey, type Seating } from '../core/seating'
  import { isShared, type SharedEval } from '../core/shared'
  import type { Attachment } from '../data/db'
  import { nav } from '../data/nav.svelte'
  import { open } from '../data/open.svelte'
  import { refresh } from '../data/push'
  import { flag, flags, seatingOf } from '../data/remote'
  import { saveText } from '../data/save'
  import { store } from '../data/store.svelte'
  import { cal } from '../data/week.svelte'
  import Icon, { type IconName } from '../ui/Icon.svelte'
  import Page from '../ui/Page.svelte'
  import { grow } from '../ui/motion'
  import Alerts from './calendar/Alerts.svelte'
  import AddSeating from './calendar/AddSeating.svelte'
  import SeatingPage from './calendar/SeatingPage.svelte'
  import { ago } from './calendar/ago'
  /** Everything about one eval or reminder. */
  let { e, onclose, onedit }: { e: Eval; onclose: () => void; onedit: (e: Eval) => void } = $props()

  const personal = $derived(e.kind === 'Reminder')
  const shared = $derived(isShared(e) ? store.shared.find((x) => x.id === e.id) : undefined)
  const poster = $derived(!!shared && !!store.me && canPost(store.me, codeKey(e.code)))
  /** Details they've added for themselves to something shared. */
  const own = $derived(shared ? store.evals.find((x) => x.exam === (shared.exam ?? shared.id)) : undefined)
  const over = $derived(isPast(e, cal.now))
  const course = $derived(e.code ? cal.titleOf(e.code) : '')
  const name = $derived(fullName(e, course))

  // Opening it counts as seeing the change, but it stays on show until they leave.
  const was = untrack(() => (isShared(e) ? (e as SharedEval).was : undefined))
  const change = untrack(() => moved(e))
  if (was) void store.sawChange(untrack(() => e.id))

  /** Not much is out yet, so the page asks for the rest. */
  const bare = $derived(!over && !personal && !e.start && !e.place)
  /** Their class in this course that day, which is when most quizzes are. */
  const usual = $derived(classesOn(e.date, cal.source).find((b) => codeKey(b.code) === codeKey(e.code)))
  /** For adding details to something shared that only they will see. */
  function mineOf(): Eval {
    if (own) return own
    const { version, by, at, flags: _, was: __, ...rest } = e as SharedEval
    return { ...rest, note: '', link: '', seatLink: '', exam: rest.exam ?? rest.id, official: true }
  }
  const near = $derived(e.date === cal.now.date ? 'Today, ' : e.date === addDays(cal.now.date, 1) ? 'Tomorrow, ' : '')
  const day = (d: string) => say(d, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')
  const time = $derived(evalTime(e) || (personal ? 'Any time' : 'Time not out yet'))
  const before = $derived(was ? evalTime({ ...e, ...was }) : '')

  let reason = $state<string | null>(null)
  let sending = $state(false)
  let said = $state('')
  let reports = $state.raw<{ reason: string }[]>([])
  if (untrack(() => poster && shared?.flags)) flags(untrack(() => e.id)).then((l) => (reports = l), () => {})
  async function report(ev: SubmitEvent) {
    ev.preventDefault()
    sending = true
    try { await flag(e.id, reason!); reason = null; said = 'Thanks. The people who can fix it will see this.' } catch (err) { said = (err as Error).message }
    sending = false
  }

  let files = $state.raw<(Attachment & { url: string })[]>([])
  $effect(() => {
    let urls: string[] = [], gone = false
    Promise.all([e.id, ...(own ? [own.id] : [])].map((id) => store.filesOf(id))).then((ls) => { const l = ls.flat(); if (gone) return; files = l.map((f) => ({ ...f, url: URL.createObjectURL(f.blob) })); urls = files.map((f) => f.url) })
    return () => { gone = true; urls.forEach((u) => URL.revokeObjectURL(u)) }
  })

  const key = $derived(store.me && !personal ? seatingKey(e) : null)
  let plans = $state.raw<Seating[] | null>(null)
  let offline = $state(false)
  let seats = $state<'list' | 'add' | null>(null)
  function seat() { if (plans) seats = plans.length ? 'list' : 'add' }
  $effect(() => { if (key && !over) seatingOf(key).then((l) => (plans = l), () => (offline = true)) })
  const seatLine = $derived(offline ? 'Connect to the internet to see them' : !plans ? 'Looking…' : plans.length ? `${plans.length} seating ${plans.length === 1 ? 'plan' : 'plans'}, newest ${ago(Math.max(...plans.map((s) => s.at)))}` : 'Add one if you have it')

  /** Only an eval of your own has its own times. The rest go out to the whole course by one choice. */
  const mine = $derived(!shared && !e.exam)
  let picked = $state(false)
  function alerts(l: number[]) {
    picked = true
    if (mine) return void store.putEval({ ...e, alerts: l })
    void store.setAlerts(l)
    if (store.me) refresh(store.me.pushKey, store.codes, l).catch(() => {})
  }
  function done() {
    const { done: _, ...rest } = e
    const it = e // closing takes the prop away
    onclose()
    void store.putEval(it.done ? rest : { ...it, done: true })
    store.say(it.done ? 'Back on your list' : 'Done', () => store.putEval(it))
  }
</script>

{#snippet row(icon: IconName, title: string, sub: string, run: () => void, end: IconName = 'next', strong = false)}
  <button class={['line flat', { strong }]} onclick={run}><Icon name={icon} /><span><b>{title}</b>{#if sub}<span class="soft">{sub}</span>{/if}</span><Icon name={end} size={20} weight={2.2} /></button>
{/snippet}
{#snippet attached(role: 'notice' | 'seating', title: string, link: string)}
  {@const l = files.filter((f) => f.role === role)}
  {#if link || l.length}<section><h2>{title}</h2>
    {#if link}<a href={link} target="_blank" rel="noopener noreferrer">{link.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)}</a>{/if}
    {#each l as f (f.id)}{#if f.blob.type === 'application/pdf'}<a href={f.url} target="_blank">{f.name}</a>{:else}<a href={f.url} target="_blank"><img src={f.url} alt="{title}: {f.name}" /></a>{/if}{/each}
  </section>{/if}
{/snippet}

{#snippet top()}
  <section class={['hero', over ? 'over' : personal ? 'reminder' : 'eval']}>
    <div class="acts"><button class="btn" aria-label="Close" onclick={onclose}><Icon name="close" size={26} /></button>{#if !over || personal}<button class="btn" onclick={() => onedit(shared && !poster ? mineOf() : (shared ?? e))}>Edit</button>{/if}</div>
    <p class="day">{over && !e.done ? `Was on ${day(e.date)}` : `${near}${day(e.date)}`}</p>
    <h1>{name}</h1>
    <p class="big"><span>{#if over}{e.done ? 'Done' : 'Finished'}{:else}{#if was && before && before !== time}<s>{before}</s>{' '}{/if}{time}{/if}</span>{#if !over}<span class="room">{#if was?.place && was.place !== e.place}<s>{was.place}</s>{' '}{/if}{e.place}</span>{/if}</p>
    {#if was && was.date !== e.date && !over}<p class="moved">It was on {day(was.date)}.</p>{/if}
    {#if change && !over}<p class="moved"><span class="changed">{change}{shared ? ` ${ago(shared.at)}` : ''}</span></p>{/if}
  </section>
{/snippet}

<Page title={name} {top} {onclose}>
  <div class="body">
    {#if over && !personal}{@render row('plus', 'Add your score', 'Goes in Marks. It never leaves this phone', () => { store.link = { marks: e.code }; onclose(); nav.go('academics') }, 'next', true)}
    {:else if key && !bare}{@render row('seat', plans?.length ? 'Find your seat' : 'No seating plan yet', seatLine, seat, plans && !plans.length ? 'plus' : 'next', !!plans?.length)}{/if}
    {#if e.note}<section><h2>{personal ? 'Notes' : 'Syllabus'}</h2>{#if own?.note && shared && own.note !== shared.note}{#if shared.note}<p class="note">{shared.note}</p>{/if}<p class="note"><b>Your own note:</b> {own.note}</p>{:else}<p class="note">{e.note}</p>{/if}</section>{/if}
    {@render attached('notice', 'Notice', e.link)}
    {@render attached('seating', 'Seating', e.seatLink)}
    {#if bare}
      {@const add = () => onedit(shared && !poster ? mineOf() : (shared ?? e))}
      <section class="more"><h2>Know more? {shared && poster ? 'Add it for everyone' : 'Add it for yourself'}</h2></section>
      {#if !e.start}{@render row('clock', 'Time', usual ? `Your ${CLASS_WORDS[usual.kind].toLowerCase()} that day is at ${startOf(usual.from)}` : 'When does it start?', add, 'plus')}{/if}
      {#if !e.place}{@render row('pin', 'Room', usual?.room ? `Your usual room is ${usual.room}` : 'Where is it?', add, 'plus')}{/if}
      {#if !e.note}{@render row('doc', 'Syllabus', 'What’s included, what to bring', add, 'plus')}{/if}
      {#if key}{@render row('seat', 'Seating plan', plans?.length ? seatLine : 'Everyone in the course can see this one', seat, plans?.length ? 'next' : 'plus')}{/if}
    {/if}
    {#if !over}<section><Alerts {personal} chosen={mine ? e.alerts : store.alerts} own={mine} onpick={alerts} note={mine || !picked ? '' : 'The same for every eval in your courses.'} /></section>{/if}
    {#if course}<div class="course">{@render row('book', course, `${e.code}, course page`, () => (open.course = codeKey(e.code)))}</div>{/if}
    {#if reports.length}<section><h2>Reported mistakes</h2>{#each reports as r}<p>{r.reason}</p>{/each}</section>{/if}
    <p class="soft by">
      {#if shared}{shared.version > 1 ? `Posted by ${shared.by}. Last changed ${ago(shared.at)}.` : `Posted by ${shared.by}, ${ago(shared.at)}.`}{:else if e.official}From the timetable.{:else}Only you can see this.{/if}
      {#if over && !personal && shared}Seating plans are deleted a day after the exam.{/if}
      {#if shared && !poster && store.me && reason === null && !said}<button onclick={() => (reason = '')}>Something wrong?</button>{/if}
      {#if said}<span role="status">{said}</span>{/if}
    </p>
    {#if reason !== null}<form class="stack" transition:grow onsubmit={report}><label>What’s wrong?<input id="ev-flag" bind:value={reason} maxlength="300" required autocomplete="off" placeholder="It’s in LT2, not LT1" /></label><button class="btn main" disabled={sending}>Send</button></form>{/if}
    {#if !over}<div class="two">{#if !__PREVIEW__}<button class="btn" onclick={() => saveText(calendarFile([e]), 'eval.ics', 'text/calendar')}>Phone calendar</button>{/if}<a class="btn" href={googleLink(e)} target="_blank" rel="noopener noreferrer">Google Calendar</a></div>{/if}
    {#if personal}<div class="foot"><button class="btn main" onclick={done}>{e.done ? 'Not done yet' : 'Mark as done'}</button></div>{/if}
  </div>
</Page>
{#if seats === 'list' && key && plans}<SeatingPage of={key} {name} {course} bind:list={plans} onclose={() => (seats = null)} />
{:else if seats === 'add' && key}<AddSeating of={key} {name} {course} onadd={(l) => { plans = l; seats = 'list' }} onclose={() => (seats = null)} />{/if}

<style>
  .hero { margin-inline: calc(-1 * var(--s5)); padding: calc(var(--s2) + env(safe-area-inset-top)) var(--s5) var(--s5); } .over { background: var(--panel); }
  .acts { display: flex; justify-content: space-between; margin-inline: -12px; } .acts .btn { min-width: var(--tap); padding: 0 var(--s3); display: grid; place-items: center; background: none; } .acts .btn:active { background: none; opacity: 0.6; }
  .day { margin-top: 14px; line-height: 1.2; font-weight: 600; } h1 { margin-top: 4px; font-size: 2.25rem; line-height: 1.04; letter-spacing: -0.015em; overflow-wrap: anywhere; }
  .big { margin-top: 26px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 var(--s3); font-size: 1.75rem; font-weight: 700; line-height: 1.1; } s { font-weight: 500; }
  .moved { margin-top: var(--s2); font-size: 0.9375rem; font-weight: 600; } .moved .changed { font-size: 0.9375rem; line-height: 1.2; background: #131313; color: #fff; }
  .body { display: flex; flex-direction: column; }
  .body > section { padding-top: var(--s4); display: grid; gap: var(--s2); } h2 { font-size: 0.9375rem; }
  .note { line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; } a:not(.btn) { color: var(--ink); overflow-wrap: anywhere; } img { display: block; width: 100%; border: 1px solid var(--line); }
  .line { width: 100%; min-height: 64px; padding: var(--s2) 0; display: flex; align-items: center; gap: 14px; text-align: start; line-height: 1.25; border-bottom: 1px solid var(--line); } .line > span { flex: 1; } .line b { display: block; font-size: 1.0625rem; } .strong b { font-size: 1.1875rem; } .line .soft { font-size: 0.9375rem; }
  .course { margin-top: var(--s4); border-top: 1px solid var(--line); }
  .stack { margin-top: var(--s4); gap: var(--s2); } .two { margin-top: var(--s5); display: flex; gap: var(--s2); } .two > * { flex: 1 1 0; padding-inline: var(--s2); display: grid; place-items: center; text-align: center; text-decoration: none; color: var(--ink); font-size: 1rem; }
  .by { margin-top: var(--s5); font-size: 0.9375rem; line-height: 1.4; } .by button { padding: 10px 0; margin: -10px 0; font-weight: 700; color: var(--ink); text-decoration: underline; }
  .foot { position: sticky; bottom: calc(-1 * var(--s5) - env(safe-area-inset-bottom)); margin: auto calc(-1 * var(--s5)) calc(-1 * var(--s5) - env(safe-area-inset-bottom)); padding: 10px var(--s5) calc(var(--s5) + env(safe-area-inset-bottom)); display: grid; background: var(--bg); } .foot .main { min-height: 56px; font-size: 1.125rem; }
</style>
