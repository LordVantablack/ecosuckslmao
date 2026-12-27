<script lang="ts">
  import { untrack } from 'svelte'
  import { CLASS_WORDS, classesOn, evalTime, fullName, kindWord, moved } from '../core/calendar'
  import { codeKey } from '../core/cgpa'
  import { addDays, say } from '../core/dates'
  import { OWN_ALERTS, calendarFile, googleLink, isPast, timeText, type Eval } from '../core/evals'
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
  import { db, store } from '../data/store.svelte'
  import { cal } from '../data/week.svelte'
  import type { IconName } from '../ui/Icon.svelte'
  import Icon from '../ui/Icon.svelte'
  import Page from '../ui/Page.svelte'
  import Popover from '../ui/Popover.svelte'
  import { grow } from '../ui/motion'
  import Alerts from './calendar/Alerts.svelte'
  import AddSeating from './calendar/AddSeating.svelte'
  import ConfirmSheet from './ConfirmSheet.svelte'
  import Row from './calendar/Row.svelte'
  import SeatingPage from './calendar/SeatingPage.svelte'
  import { ago } from './calendar/ago'
  import { raise } from '../ui/Toast.svelte'
  /** Everything about one eval or reminder. With `by`, where it was clicked, it starts as a small panel beside it. */
  let { e, by = null, onclose, onedit }: { e: Eval; by?: DOMRect | null; onclose: () => void; onedit: (e: Eval) => void } = $props()

  let full = $state(untrack(() => !by))
  const personal = $derived(e.kind === 'Reminder')
  const shared = $derived(isShared(e) ? store.shared.find((x) => x.id === e.id) : undefined)
  const poster = $derived(!!shared && !!store.me && canPost(store.me, codeKey(e.code)))
  /** Details they've added for themselves to something shared. */
  const own = $derived(shared ? store.evals.find((x) => x.exam === (shared.exam ?? shared.id)) : undefined)
  const who = $derived(shared && /(rep|president)$/.test(shared.by) ? `the ${shared.by}` : (shared?.by ?? ''))
  const over = $derived(isPast(e, cal.now))
  const course = $derived(e.code ? cal.titleOf(e.code) : '')
  const name = $derived(fullName(e, course))

  // Opening it counts as seeing the change, but it stays on show until they leave.
  // Opened from a notification, the change can arrive just after the page does.
  let was = $state.raw<SharedEval['was']>()
  let change = $state<ReturnType<typeof moved>>(null)
  $effect.pre(() => {
    if (!isShared(e) || !e.was) return
    was = e.was
    change = moved(e)
    void store.sawChange(e.id)
  })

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

  const seatShort = $derived(plans?.length ? `${plans.length} ${plans.length === 1 ? 'plan' : 'plans'}, newest from ${ago(Math.max(...plans.map((s) => s.at))).split(' ').slice(0, plans.some((s) => s.at > Date.now() - 172800000) ? 1 : 2).join(' ')}` : seatLine)

  /** Only an eval of your own has its own times. The rest go out to the whole course by one choice. */
  const mine = $derived(!shared && !e.exam)
  let picked = $state(false)
  const remind = $derived.by(() => { const l = OWN_ALERTS.filter(([m]) => (mine ? e.alerts : store.alerts).includes(m)); return l.length ? `${l.length > 1 ? 'Reminders' : 'Reminder'} ${l.map(([m, t]) => (m ? t : e.start ? 'at the time' : 'at 8 AM that day')).join(' and ')}${l.at(-1)![0] ? ' before' : ''}` : 'No reminders' })
  function alerts(l: number[]) {
    picked = true
    if (mine) return void store.putEval({ ...e, alerts: l })
    void store.setAlerts(l)
    if (store.me) refresh(db, store.me.pushKey, store.codes, l).catch(() => {})
  }
  /**
   * What Remove would take. `all` is the whole thing, for them or for everyone. `extra` is only what they added to an exam
   * in the timetable or to someone else's post, which stays. Null when there's nothing of theirs here.
   */
  const removes = $derived(shared ? (poster ? 'all' : own ? 'extra' : null) : e.official ? null : e.exam?.includes(':') ? 'extra' : 'all')
  let sure = $state(false)
  function remove() {
    if (shared && poster) return void (sure = true)
    const it = own ?? e, said = removes === 'extra' ? 'Removed what you added' : `Removed ${name}` // closing takes the prop away
    onclose()
    void store.removeEval(it, said)
  }
  async function removeForAll() {
    await store.unpostEval(shared!)
    store.say('Removed for everyone')
    onclose()
  }
  function score() { store.link = { marks: e.code }; onclose(); nav.go('academics') }
  function done() {
    const { done: _, ...rest } = e
    const it = e // closing takes the prop away
    onclose()
    void store.putEval(it.done ? rest : { ...it, done: true })
    store.say(it.done ? 'Back on your list' : 'Done', () => store.putEval(it))
  }
</script>

{#snippet row(icon: IconName, title: string, sub: string, run: () => void, end: IconName = 'next', strong = false)}<Row {icon} {title} {sub} {end} {strong} onclick={run} />{/snippet}
{#snippet attached(role: 'notice' | 'seating', title: string, link: string)}
  {@const l = files.filter((f) => f.role === role)}
  {#if link || l.length}<section><h2>{title}</h2>
    {#if link}<a href={link} target="_blank" rel="noopener noreferrer">{link.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)}</a>{/if}
    {#each l as f (f.id)}{#if f.blob.type === 'application/pdf'}<a href={f.url} target="_blank">{f.name}</a>{:else}<a href={f.url} target="_blank"><img src={f.url} alt="{title}: {f.name}" /></a>{/if}{/each}
  </section>{/if}
{/snippet}

{#snippet when()}<span>{#if over}{e.done ? 'Done' : 'Finished'}{:else}{#if was && before && before !== time}<s>{before}</s>{' '}{/if}{time}{/if}</span>{#if !over}<span class="room">{#if was?.place && was.place !== e.place}<s>{was.place}</s>{' '}{/if}{e.place}</span>{/if}{/snippet}
{#snippet changes()}
  {#if was && was.date !== e.date && !over}<p class="moved">It was on {day(was.date)}.</p>{/if}
  {#if change && !over}<p class="moved"><span class="changed">{change}{shared ? ` ${ago(shared.at, true)}` : ''}</span></p>{/if}
{/snippet}
{#snippet head()}
  <div class="hero">
    <p class="day">{over && !e.done ? `Was on ${day(e.date)}` : `${near}${day(e.date)}`}</p>
    <h1>{name}</h1>
    <p class="big">{@render when()}</p>
    {@render changes()}
  </div>
{/snippet}
{#snippet end()}{#if removes === 'all'}<button class="edit" onclick={remove}>Remove</button>{/if}<button class="edit" onclick={() => onedit(shared && !poster ? mineOf() : (shared ?? e))}>Edit</button>{/snippet}

{#if by && !full}
<Popover label={name} {by} {onclose}>
  <div class={['peek', over ? 'quiet' : personal ? 'reminder' : 'eval']}>
    <div class="top"><p>{over && !e.done ? `Was on ${day(e.date)}` : `${near}${day(e.date)}`}</p><button aria-label="Close" onclick={onclose}><Icon name="close" size={22} /></button></div>
    <h1>{name}</h1>
    <p class="big">{@render when()}</p>
    {@render changes()}
  </div>
  <div class="brief">
    {#if over && !personal}{@render row('plus', 'Add your score', 'It never leaves this device', score)}
    {:else if key}{@render row('seat', plans?.length ? 'Find your seat' : 'No seating plan yet', seatShort, seat, plans && !plans.length ? 'plus' : 'next')}{/if}
    {#if e.note}<p class="note">{e.note}</p>{/if}
    <p class="soft last"><span>{over ? '' : remind}</span>{#if removes === 'all'}<button onclick={remove}>Remove</button>{/if}<button onclick={() => (full = true)}>More</button></p>
    {#if personal}<button class="btn main" onclick={done}>{e.done ? 'Not done yet' : 'Mark as done'}</button>{/if}
  </div>
</Popover>
{:else}
<Page title={name} icon="close" bare kind={over ? 'quiet' : personal ? 'reminder' : 'eval'} {end} {head} {onclose} --row="64px" --arrow="48px">
  <div class="body fill">
    {#if over && !personal}{@render row('plus', 'Add your score', 'Goes in Marks. It never leaves this phone', score, 'next', true)}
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
    {#if course && !bare}<div class="course">{@render row('book', course, `${e.code}, course page`, () => (open.course = codeKey(e.code)))}</div>{/if}
    {#if reports.length}<section><h2>Reported mistakes</h2>{#each reports as r}<p>{r.reason}</p>{/each}</section>{/if}
    <p class={['soft by', { plain: !shared && !e.official && !over }]}>
      {#if over && key}Seating plans {addDays(e.date, 1) < cal.now.date ? 'were' : 'are'} deleted a day after the {kindWord(e.kind).toLowerCase()}.
      {:else if shared}{shared.version > 1 ? `Posted by ${who}. Last changed ${ago(shared.at, true)}.` : `Posted by ${who} ${ago(shared.at, true)}.`}{:else if e.official}From the timetable.{:else}Only you can see this.{/if}
      {#if shared && !poster && store.me && reason === null && !said}<button onclick={() => (reason = '')}>Something wrong?</button>{/if}
      {#if said}<span role="status">{said}</span>{/if}
    </p>
    {#if reason !== null}<form class="stack" transition:grow onsubmit={report}><label>What’s wrong?<input id="ev-flag" bind:value={reason} maxlength="300" required autocomplete="off" placeholder="It’s in LT2, not LT1" /></label><button class="btn main" disabled={sending}>Send</button></form>{/if}
    {#if !over}<div class="two">{#if !__PREVIEW__}<button class="btn" onclick={() => saveText(calendarFile([e]), 'eval.ics', 'text/calendar')}>Phone calendar</button>{/if}<a class="btn" href={googleLink(e)} target="_blank" rel="noopener noreferrer">Google Calendar</a></div>{/if}
    {#if removes === 'extra'}<button class="btn extra" onclick={remove}>Remove what I added</button>{/if}
    {#if personal}<div class="foot" {@attach raise()}><button class="btn main" onclick={done}>{e.done ? 'Not done yet' : 'Mark as done'}</button></div>{/if}
  </div>
</Page>
{/if}
{#if seats === 'list' && key && plans}<SeatingPage of={key} {name} {course} what={kindWord(e.kind).toLowerCase()} bind:list={plans} onclose={() => (seats = null)} />
{:else if seats === 'add' && key}<AddSeating of={key} {name} {course} onadd={(l) => { plans = l; seats = 'list' }} onclose={() => (seats = null)} />{/if}
{#if sure && shared}<ConfirmSheet title="Remove it for everyone?" text={shared.exam ? `Everyone taking ${course} goes back to what the timetable says. This can’t be undone.` : `Everyone taking ${course} loses it. This can’t be undone.`} yes="Remove for everyone" onyes={removeForAll} onclose={() => (sure = false)} />{/if}

<style>
  .extra { margin-top: var(--s2); }
  .edit { min-height: var(--tap); } .edit:last-child { margin-inline-end: -12px; } .edit { padding: 0 var(--s3); font-size: 1.0625rem; font-weight: 700; }
  .hero { padding-bottom: var(--s1); } .day { margin-top: 6px; line-height: normal; font-weight: 600; } h1 { margin-top: 4px; font-size: 2.25rem; line-height: 1.04; letter-spacing: -0.015em; overflow-wrap: anywhere; }
  .big { margin-top: 26px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 var(--s3); font-size: 1.75rem; font-weight: 700; line-height: 1.1; } s { font-weight: 500; }
  .moved { margin-top: var(--s2); font-size: 0.9375rem; font-weight: 600; } .moved .changed { font-size: 0.9375rem; line-height: 1.2; background: #131313; color: #fff; }
  .body { display: flex; flex-direction: column; }
  .body > section { padding-top: var(--s4); display: grid; gap: var(--s2); } h2 { font-size: 0.9375rem; line-height: 1.2; }
  .note { line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; } a:not(.btn) { color: var(--ink); overflow-wrap: anywhere; } img { display: block; width: 100%; border: 1px solid var(--line); }
  .course { margin-top: var(--s4); border-top: 1px solid var(--line); }
  .stack { margin-top: var(--s4); gap: var(--s2); } .two { margin-top: var(--s5); display: flex; gap: var(--s2); } .two > * { flex: 1 1 0; padding-inline: var(--s2); display: grid; place-items: center; text-align: center; text-decoration: none; color: var(--ink); font-size: 1rem; }
  .by { margin-top: var(--s5); font-size: 0.9375rem; line-height: 1.4; } .by button { padding: 10px 0; margin: -10px 0; font-weight: 700; color: var(--ink); text-decoration: underline; }
  .plain { line-height: normal; }
  .foot { position: sticky; bottom: 0; margin: auto calc(-1 * var(--s5)) calc(-1 * var(--s5) - env(safe-area-inset-bottom)); padding: 10px var(--s5) calc(var(--s5) + env(safe-area-inset-bottom)); display: grid; background: var(--bg); } .foot .main { min-height: 56px; font-size: 1.125rem; }
  .peek { padding: 14px var(--s4) var(--s4); } .peek.quiet { background: var(--panel); }
  .top { display: flex; justify-content: space-between; align-items: center; font-size: 0.9375rem; font-weight: 600; line-height: 1.2; } .top button { flex: none; width: 32px; height: 32px; margin: -4px -6px -4px 0; padding: 0; display: grid; place-items: center; }
  .peek h1 { font-size: 1.625rem; line-height: 1.08; letter-spacing: 0; } .peek .big { margin-top: 14px; font-size: 1.25rem; line-height: 1.2; }
  .brief { padding: 0 var(--s4) 14px; display: grid; } .brief .note { margin-top: var(--s3); font-size: 1rem; }
  .last { margin-top: 10px; display: flex; justify-content: space-between; gap: var(--s3); font-size: 0.9375rem; line-height: 1.2; } .last button { padding: 10px 0 10px var(--s3); margin: -10px 0; font-weight: 700; color: var(--ink); text-decoration: underline; } .brief .main { margin-top: var(--s4); }
</style>
