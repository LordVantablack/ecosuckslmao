<script lang="ts">
  import { untrack } from 'svelte'
  import { fullName, moved } from '../core/calendar'
  import { codeKey } from '../core/cgpa'
  import { addDays, say } from '../core/dates'
  import { calendarFile, googleLink, isPast, timeText, type Eval } from '../core/evals'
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
  import SeatingPage from './calendar/SeatingPage.svelte'
  import { ago } from './calendar/ago'
  /** Everything about one eval or reminder. */
  let { e, onclose, onedit }: { e: Eval; onclose: () => void; onedit: (e: Eval) => void } = $props()

  const personal = $derived(e.kind === 'Reminder')
  const shared = $derived(isShared(e) ? store.shared.find((x) => x.id === e.id) : undefined)
  const poster = $derived(!!shared && !!store.me && canPost(store.me, codeKey(e.code)))
  /** Details you'd added yourself to an exam that has since been shared. */
  const own = $derived(shared?.exam ? store.evals.find((x) => x.exam === shared.exam) : undefined)
  const over = $derived(isPast(e, cal.now))
  const course = $derived(cal.titleOf(e.code))
  const name = $derived(fullName(e, course))

  // Opening it counts as seeing the change, but it stays on show until they leave.
  const was = untrack(() => (isShared(e) ? (e as SharedEval).was : undefined))
  const change = untrack(() => moved(e))
  if (was) void store.sawChange(untrack(() => e.id))

  const near = $derived(e.date === cal.now.date ? 'Today, ' : e.date === addDays(cal.now.date, 1) ? 'Tomorrow, ' : '')
  const day = (d: string) => say(d, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')
  const time = $derived(timeText(e) || (personal ? 'Any time' : 'Time not out yet'))
  const before = $derived(was ? timeText({ ...e, ...was }) : '')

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
  let seats = $state(false)
  $effect(() => { if (key && !over) seatingOf(key).then((l) => (plans = l), () => (offline = true)) })
  const seatLine = $derived(offline ? 'Connect to the internet to see them' : !plans ? 'Looking…' : plans.length ? `${plans.length} seating ${plans.length === 1 ? 'plan' : 'plans'}, newest ${ago(Math.max(...plans.map((s) => s.at)))}` : 'Add one if you have it')

  /** Only an eval of your own has its own times. The rest go out to the whole course by one choice. */
  const mine = $derived(!shared && !e.exam)
  function alerts(l: number[]) {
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

{#snippet row(icon: IconName, title: string, sub: string, run: () => void, end: IconName = 'next')}
  <button class="line flat" onclick={run}><Icon name={icon} /><span><b>{title}</b>{#if sub}<br /><span class="soft">{sub}</span>{/if}</span><Icon name={end} size={20} weight={2.2} /></button>
{/snippet}
{#snippet attached(role: 'notice' | 'seating', title: string, link: string)}
  {@const l = files.filter((f) => f.role === role)}
  {#if link || l.length}<section><h2>{title}</h2>
    {#if link}<a href={link} target="_blank" rel="noopener noreferrer">{link.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)}</a>{/if}
    {#each l as f (f.id)}{#if f.blob.type === 'application/pdf'}<a href={f.url} target="_blank">{f.name}</a>{:else}<a href={f.url} target="_blank"><img src={f.url} alt="{title}: {f.name}" /></a>{/if}{/each}
  </section>{/if}
{/snippet}

<Page title={name} above={over && !e.done ? `Was on ${day(e.date)}` : `${near}${day(e.date)}`} kind={over ? undefined : personal ? 'reminder' : 'eval'} {onclose}>
  <div class={['when', over ? 'over' : personal ? 'reminder' : 'eval']}>
    <p class="big"><span>{#if over}{e.done ? 'Done' : 'Finished'}{:else}{#if was && before && before !== timeText(e)}<s>{before}</s> {/if}{time}{/if}</span><span>{#if was?.place && was.place !== e.place}<s>{was.place}</s> {/if}{e.place}</span></p>
    {#if change && !over}<p class="changed">{change}{shared ? ` ${ago(shared.at)}` : ''}</p>{/if}
    {#if was && was.date !== e.date && !over}<p>It was on {day(was.date)}.</p>{/if}
  </div>

  {#if over && !personal}{@render row('plus', 'Add your score', 'Goes in Marks. It never leaves this phone', () => { store.link = { marks: e.code }; onclose(); nav.go('academics') })}
  {:else if key}{@render row('seat', plans?.length ? 'Find your seat' : 'Seating plan', seatLine, () => { if (plans) seats = true }, plans && !plans.length ? 'plus' : 'next')}{/if}
  {#if e.note}<section><h2>{personal ? 'Notes' : 'Syllabus'}</h2>{#if own?.note && shared && own.note !== shared.note}{#if shared.note}<p class="note">{shared.note}</p>{/if}<p class="note"><b>Your own note:</b> {own.note}</p>{:else}<p class="note">{e.note}</p>{/if}</section>{/if}
  {@render attached('notice', 'Notice', e.link)}
  {@render attached('seating', 'Seating', e.seatLink)}
  {#if !over && (!e.start || !e.place || !e.note) && !personal && !shared}<section><h2>Know more?</h2>{@render row('doc', 'Add the details', [!e.start && 'time', !e.place && 'room', !e.note && 'syllabus'].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()), () => onedit(e), 'plus')}</section>{/if}
  {#if !over}<Alerts chosen={mine ? e.alerts : store.alerts} own={mine} onpick={alerts} note={mine ? '' : 'The same for every eval in your courses.'} />{/if}
  {#if e.code}<div class="top">{@render row('book', course, `${e.code}, course page`, () => (open.course = codeKey(e.code)))}</div>{/if}

  {#if reports.length}<section><h2>Reported mistakes</h2>{#each reports as r}<p>{r.reason}</p>{/each}</section>{/if}
  <div class="stack">
    {#if personal}<button class="btn main" onclick={done}>{e.done ? 'Not done yet' : 'Mark as done'}</button>{/if}
    {#if !shared || poster}<button class="btn" onclick={() => onedit(shared ?? e)}>{e.official ? 'Add details' : shared ? 'Edit for everyone' : 'Edit'}</button>{/if}
    {#if own}<button class="btn" onclick={() => onedit(own)}>Edit my own details</button>{/if}
    {#if !over}<div class="two">{#if !__PREVIEW__}<button class="btn" onclick={() => saveText(calendarFile([e]), 'eval.ics', 'text/calendar')}>Phone calendar</button>{/if}<a class="btn" href={googleLink(e)} target="_blank" rel="noopener noreferrer">Google Calendar</a></div>{/if}
  </div>
  <div class="soft by">
    {#if e.official}<p>From the timetable.</p>{:else if personal || !shared}<p>Only you can see this.</p>{/if}
    {#if shared}<p>Posted by {shared.by}, {ago(shared.at)}. {#if !poster && store.me && reason === null && !said}<button onclick={() => (reason = '')}>Something wrong?</button>{/if}</p>{/if}
    {#if said}<p role="status">{said}</p>{/if}
  </div>
  {#if reason !== null}<form class="stack" transition:grow onsubmit={report}><label>What’s wrong?<input id="ev-flag" bind:value={reason} maxlength="300" required autocomplete="off" placeholder="It’s in LT2, not LT1" /></label><button class="btn main" disabled={sending}>Send</button></form>{/if}
</Page>
{#if seats && key && plans}<SeatingPage of={key} {name} bind:list={plans} onclose={() => (seats = false)} />{/if}

<style>
  /* Carries on from the coloured top of the page. */
  .when { margin: calc(-1 * var(--s5)) calc(-1 * var(--s5)) 0; padding: var(--s1) var(--s5) var(--s5); display: grid; justify-items: start; gap: var(--s2); } .over { padding-bottom: 0; color: var(--ink-soft); }
  .big { width: 100%; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 var(--s3); font-size: 1.625rem; font-weight: 700; line-height: 1.15; } s { font-weight: 500; }
  section { display: grid; gap: var(--s2); } h2 { font-size: 0.9375rem; }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; } a:not(.btn) { color: var(--ink); overflow-wrap: anywhere; } img { display: block; width: 100%; border: 1px solid var(--line); }
  .line { width: 100%; min-height: 64px; padding: var(--s2) 0; display: flex; align-items: center; gap: 14px; text-align: start; line-height: 1.25; border-bottom: 1px solid var(--line); } .line > span { flex: 1; } .line b { font-size: var(--t-title); } .line .soft { font-size: 0.9375rem; }
  .top { border-top: 1px solid var(--line); }
  .stack { gap: var(--s2); } .two { display: flex; gap: var(--s2); } .two > * { flex: 1 1 0; padding-inline: var(--s2); display: grid; place-items: center; text-align: center; text-decoration: none; color: var(--ink); font-size: 1rem; }
  .by { font-size: 0.9375rem; } .by button { min-height: var(--tap); padding: 0; font-weight: 700; color: var(--ink); text-decoration: underline; }
</style>
