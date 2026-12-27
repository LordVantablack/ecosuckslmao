<script lang="ts">
  import { CLASS_WORDS, fullName, itemsOn, spanText } from '../../core/calendar'
  import { addDays, say, weekday } from '../../core/dates'
  import { classesWith, dateFor, describe, lasts, moveId, usual, type OwnMove } from '../../core/moves'
  import { DAYS, DAYNAMES, startMin, startOf, type Block } from '../../core/timetable'
  import { store } from '../../data/store.svelte'
  import { cal } from '../../data/week.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Page from '../../ui/Page.svelte'
  import Tray from '../../ui/Tray.svelte'
  import { grow } from '../../ui/motion'
  import Extra from './Extra.svelte'
  import Form from './Form.svelte'
  /** Another day, time or room for a class, only on this student's calendar. `b` is the class as they see it now. */
  let { b: given, date, onclose }: { b: Block; date: string; onclose: () => void } = $props()

  // What it was when this opened. Saving changes the lists behind it.
  // svelte-ignore state_referenced_locally
  const now = given, on = date
  const was = now.move && cal.moves.find((f) => f.m.id === now.move!.id)
  const base = was?.base ?? now
  /** the date the timetable has it */
  const origin = now.origin ?? on
  const every = `Every ${DAYNAMES[base.day]}`

  let all = $state(!!was && !was.m.date)
  let toDate = $state(on)
  let toDay = $state(now.day)
  let start = $state(startMin(now))
  let place = $state(now.room)
  let room = $state(false)
  let error = $state('')

  /** The day it's on, the next one they'd have classes, and any other. */
  const near = [on, addDays(on, weekday(on) === 5 ? 2 : 1)]
  let picking = $state(false)
  const HOURS = Array.from({ length: 11 }, (_, i) => (i + 8) * 60)
  let typing = $state(!HOURS.includes(startMin(now)))
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  const hour = (m: number) => startOf(m / 60 - 7).replace(':00', '')
  const short = (d: string) => `${say(d, { weekday: 'short' })} ${Number(d.slice(8))}`
  const long = (d: string) => say(d, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')

  const length = lasts(base)
  const next = $derived.by((): OwnMove => {
    const day = all ? toDay : weekday(toDate)
    const m = { ...describe(base, cal.blocks, store.sem), date: all ? '' : origin, toDate: all ? '' : toDate, toDay: day, start, place: place.trim() }
    return { ...m, id: moveId(m) }
  })
  /** Records this one replaces: the one they opened, and any for this very class, which would win over one for every week. */
  const replaced = $derived(cal.moves.filter((f) => f.base === base && (f.m.id === next.id || (all && f.m.date === origin) || (!all && f === was && !!f.m.date))).map((f) => f.m.id))
  const others = $derived(cal.moves.filter((f) => !replaced.includes(f.m.id)))
  /** Where it would be without this change: the timetable, or their own change for every week. */
  const plain = $derived(usual(base, origin, all ? [] : others))
  const same = $derived(plain.day === next.toDay && startMin(plain) === start && plain.room === next.place && (all || dateFor(plain.day, origin) === toDate))

  /** The next date it would be on, to look for anything it runs into. */
  const sample = $derived(all ? [0, 7].map((n) => addDays(dateFor(toDay, cal.now.date), n)).find((d) => d >= cal.now.date)! : toDate)
  const off = $derived(!all && toDate ? store.noClasses(toDate) : null)
  const hits = $derived.by(() => {
    if (!sample) return []
    const end = start + length
    const rest = classesWith(sample, cal.blocks.filter((x) => x !== base), others)
    const evals = all ? [] : itemsOn(sample, { ...cal.source, shown: { class: false, eval: true, reminder: false } })
    return [
      ...rest.filter((x) => startMin(x) < end && start < startMin(x) + (x.to - x.from) * 60).map((x) => `${cal.titleOf(x.code)} ${CLASS_WORDS[x.kind].toLowerCase()}`),
      ...evals.flatMap((i) => (i.type !== 'class' && i.from !== null && i.from < end && start < i.to ? [fullName(i.e, cal.titleOf(i.e.code))] : [])),
    ]
  })
  const late = $derived(start + length > 1440)

  function pick(whole: boolean) { all = whole; error = ''; toDay = all ? weekday(toDate || on) : toDay; if (!all) { toDate = near.find((d) => weekday(d) === toDay) ?? dateFor(toDay, on); picking = !near.includes(toDate) } }
  function save() {
    error = !all && !toDate ? 'Pick a day.' : late ? 'It would run past midnight.' : same && !replaced.length ? 'Pick another day, time or room.' : ''
    if (error) return
    const title = cal.titleOf(now.code), to = startOf(start / 60 - 7)
    const moved = plain.day !== next.toDay || startMin(plain) !== start || (!all && dateFor(plain.day, origin) !== toDate)
    const text = same ? `${title} is back as it was` : !moved ? `${title} is in ${next.place || 'no room'} now` : `${title} moved to ${plain.day !== next.toDay ? `${all ? DAYNAMES[next.toDay] : say(toDate, { weekday: 'long' })}, ` : ''}${to}`
    const [add, gone] = [same ? [] : [next], replaced]
    onclose()
    store.move(text, add, gone)
  }
</script>

<Page title="Change this class" icon="close" kind="class" {onclose} --row="64px" --arrow="48px" --row-title="1.375rem">
  {#snippet head()}<p class="now">{cal.titleOf(now.code)} {CLASS_WORDS[now.kind].toLowerCase()}, {say(on, { weekday: 'short' })} {say(on, { day: 'numeric', month: 'long' })}, {startOf(now.from)}</p>{/snippet}
  <Form {save} {error} button="Save change" note="Only on your calendar.">
    <fieldset><legend>Which classes?</legend><Tray label="Which classes?" options={[['one', 'Just this one'], ['all', every]]} value={all ? 'all' : 'one'} onpick={(v) => pick(v === 'all')} /></fieldset>
    <fieldset><legend>Which day?</legend>
      {#if all}<div class="three">{#each DAYS as d, i (d)}<button type="button" class="btn" aria-pressed={toDay === i} onclick={() => { toDay = i; error = '' }}>{d}</button>{/each}</div>
      {:else}<div class="three">
          {#each near as d (d)}<button type="button" class="btn" aria-pressed={!picking && toDate === d} onclick={() => { toDate = d; toDay = weekday(d); picking = false; error = '' }}>{short(d)}</button>{/each}
          <button type="button" class="btn" aria-pressed={picking} onclick={() => (picking = true)}>Pick a date</button>
        </div>
        {#if picking}<label transition:grow><input id="cc-date" aria-label="Date" type="date" max={cal.until || '2099-12-31'} bind:value={() => toDate, (v) => { toDate = v; error = ''; if (v) toDay = weekday(v) }} /></label>{/if}{/if}
    </fieldset>
    <fieldset><legend>What time?</legend>
      <div class="four">
        {#each HOURS as h (h)}<button type="button" class="btn" aria-pressed={!typing && start === h} onclick={() => { start = h; typing = false; error = '' }}>{hour(h)}</button>{/each}
        <button type="button" class="btn" aria-pressed={typing} onclick={() => (typing = true)}>Other</button>
      </div>
      {#if typing}<label transition:grow><input id="cc-time" aria-label="Starts" type="time" bind:value={() => hhmm(start), (v) => { error = ''; if (v) start = +v.slice(0, 2) * 60 + +v.slice(3) }} /></label>{/if}
    </fieldset>
    <div class="room"><Extra icon="pin" title="Room" sub={place.trim() === now.room ? (now.room ? `${now.room}, the same as now` : 'No room yet') : `${place.trim() || 'No room'}${now.room ? `, was ${now.room}` : ''}`} filled bind:open={room}><input id="cc-room" aria-label="Room" bind:value={place} oninput={() => (error = '')} maxlength="120" autocomplete="off" placeholder="C304" /></Extra></div>
    {#if all || toDate}<ul>
      <li><Icon name="check" />{all ? `Every ${DAYNAMES[toDay]}` : long(toDate)}, {late ? startOf(start / 60 - 7) : spanText(start, start + length)}</li>
      {#if off}<li transition:grow><Icon name="alert" />Classes are hidden that day, so this one is too</li>
      {:else if hits.length}<li transition:grow><Icon name="alert" /><span>At the same time as {hits.length > 2 ? `${hits.length} other things` : hits.join(' and ')}</span></li>
      {:else}<li><Icon name="check" />Nothing else of yours is on then</li>{/if}
    </ul>{/if}
  </Form>
</Page>

<style>
  .now { margin-top: -4px; font-size: 1.0625rem; font-weight: 600; line-height: normal; }
  .four { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; } .four .btn { min-height: 46px; padding: 6px 4px; font-size: 1rem; line-height: 1.2; }
  .room { margin-top: 6px; }
  ul { margin: var(--s5) 0 0; padding: 0; list-style: none; border-top: 1px solid var(--line); } li { display: flex; align-items: center; gap: 14px; padding: 13px 0; border-bottom: 1px solid var(--line); font-size: 1rem; line-height: 1.3; }
</style>
