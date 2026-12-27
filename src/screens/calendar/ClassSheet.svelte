<script lang="ts">
  import { CLASS_WORDS, spanText } from '../../core/calendar'
  import { codeKey } from '../../core/cgpa'
  import { say, weekday } from '../../core/dates'
  import { dateFor, describe, moveId, usual, type OwnMove } from '../../core/moves'
  import { DAYNAMES, endMin, startMin, startOf, type Block } from '../../core/timetable'
  import { open } from '../../data/open.svelte'
  import { store } from '../../data/store.svelte'
  import { cal } from '../../data/week.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Sheet from '../../ui/Sheet.svelte'
  import Row from './Row.svelte'
  let { b: given, date: on, onadd, onchange, onsections, onclose }: { b: Block; date: string; onadd: () => void; onchange: () => void; onsections: () => void; onclose: () => void } = $props()
  const long = (d: string) => say(d, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')
  // Kept from when it opened. Closing clears what it was given, and the words shouldn't change on the way out.
  // svelte-ignore state_referenced_locally
  const b = given, date = on, m = b.move
  const title = cal.titleOf(b.code)
  const day = say(date, { weekday: 'long' })
  const f = m && cal.moves.find((x) => x.m.id === m.id)
  /** Where it goes without this move. */
  const before = f && usual(f.base, b.origin!, m.date ? cal.moves : [])
  const from = before && [before.day !== b.day && (m!.date ? long(dateFor(before.day, b.origin!)) : `${DAYNAMES[before.day]}s`), (before.day !== b.day || before.from !== b.from) && startOf(before.from)].filter(Boolean).join(', ')
  const back = before && (from ? `Put it back to ${before.day !== b.day ? `${DAYNAMES[before.day]}, ` : ''}${startOf(before.from)}` : `Put it back in ${before.room || 'its room'}`)

  function leave(how: 'drop' | 'remove') {
    const c = store.courses.find((x) => x.id === b.id)
    onclose()
    if (c) store[how](c)
  }
  function putBack() { onclose(); store.move(`${title} is back as it was`, [], [m!.id]) }
  /** The same place as before, on top of what the timetable says now. */
  function keep() {
    const { id: _, ...old } = f!.m
    const next = { ...old, ...describe(f!.base, cal.blocks, store.sem), date: m!.date && b.origin! }
    onclose()
    store.move('Kept yours', [{ ...next, id: moveId(next) } satisfies OwnMove], [m!.id])
  }
</script>

<Sheet {title} {onclose} --gap-in="0px" --title="1.75rem" --top="21px" --bottom="20px">
  <p class="which">{CLASS_WORDS[b.kind]} {b.section}, {f?.stale && !m?.date ? `every ${day}` : long(date)}</p>
  {#if f?.stale}
    <p class="news">The timetable now says <b>{f.base.day !== weekday(date) ? `${DAYNAMES[f.base.day]}, ` : ''}{startOf(f.base.from)} in {f.base.room || 'no room yet'}</b>. You had moved this class to <b>{f.base.day !== weekday(date) ? `${DAYNAMES[weekday(date)]}, ` : ''}{startOf(b.from)} in {b.room || 'no room'}</b>.</p>
    <div class="stack">
      <button class="btn main" onclick={() => { onclose(); store.move('Using the new timetable', [], [m!.id]) }}>Use the new timetable</button>
      <button class="btn" onclick={keep}>Keep mine</button>
    </div>
  {:else}
    <div class="block class"><span>{spanText(startMin(b), endMin(b))}</span><span>{b.room}</span></div>
    {#if m}
      <p class="soft moved">{from ? `You moved this from ${from}.` : `You changed the room from ${before!.room || 'none'}.`} Only your calendar changed.</p>
    {/if}
    {#if b.clash}<p class="error"><Icon name="alert" /><span>This clashes with another of your classes.</span></p>{/if}
    <div class={['rows', { less: m }]}>
      {#if m}<Row icon="clock" title="Change it again" onclick={onchange} />
      {:else}<Row icon="clock" title="Change the time or room" sub="This class, or every {day}" onclick={onchange} />
        <Row icon="close" title="Drop this course" sub="Off your timetable, with a W in CGPA" onclick={() => leave('drop')} />{/if}
      <Row icon="minus" title="Remove this course" sub="Gone everywhere, CGPA too" onclick={() => leave('remove')} />
    </div>
    <div class="stack">
      {#if m}<button class="btn main" onclick={putBack}>{back}</button>{/if}
      <button class={['btn', { main: !m }]} onclick={onadd}>Add an eval</button>
      <button class="btn" onclick={() => { onclose(); open.course = codeKey(b.code) }}>Course page</button>
      {#if !m}<button class="btn" onclick={onsections}>Change section</button>{/if}
    </div>
  {/if}
</Sheet>

<style>
  .which { margin-top: 4px; font-size: 1.0625rem; line-height: normal; }
  .block { margin-top: 14px; padding: var(--s3) 14px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 var(--s3); font-size: 1.375rem; line-height: 1.2; font-weight: 700; }
  .moved, .news, .error { margin-top: 14px; font-size: 1rem; line-height: 1.4; }
  .rows { margin-top: var(--s2); } .less { margin-top: 2px; }
  .stack { margin-top: var(--s4); gap: var(--s2); } .stack .btn { min-height: 52px; font-size: 1.0625rem; }
</style>
