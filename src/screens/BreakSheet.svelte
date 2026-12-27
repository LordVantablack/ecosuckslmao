<script lang="ts">
  import { breakLabel, type Break } from '../core/breaks'
  import { effectOf } from '../core/calendar'
  import { say } from '../core/dates'
  import { store } from '../data/store.svelte'
  import { cal } from '../data/week.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import BreakForm from './BreakForm.svelte'
  /** What's behind a "no classes" strip, and the way to turn it off. */
  let { b, onclose }: { b: Break; onclose: () => void } = $props()
  let editing = $state(false)
  const long = (d: string, month = true) => say(d, { weekday: 'long', day: 'numeric', ...(month && { month: 'long' }) }).replace(',', '')
  const range = (a: string, z: string) => (a === z ? long(a) : `${long(a, a.slice(0, 7) !== z.slice(0, 7))} to ${long(z)}`)
  const back = $derived(effectOf(b.first, b.last, { ...cal.source, shown: { class: true, eval: true, reminder: true } }).back)
  const record = $derived((b.everyone ? store.breaks : store.ownBreaks).find((x) => x.id === b.id))
  function show() {
    const it = b // closing takes the prop away
    onclose()
    if (it.everyone) { store.ignoreBreak(it.id); store.say('Your classes are showing', () => store.ignoreBreak(it.id, false)) }
    else store.dropBreak(it)
  }
</script>

{#if editing && record}<BreakForm b={record} everyone={b.everyone} {onclose} />
{:else}
  <Sheet title={breakLabel(b)} {onclose} --title="var(--t-main)" --gap-in="4px" --bottom="20px">
    <div>
      <p>{range(b.first, b.last)}</p>
      <p class="soft">{b.everyone ? 'Set for everyone in Goa.' : 'Only on your calendar.'} {back ? `Your classes come back on ${long(back)}. ` : ''}Evals and reminders stay where they are.</p>
    </div>
    <div class="acts">
      <button class="btn main" onclick={onclose}>OK</button>
      <button class="btn" onclick={show}>{b.everyone ? 'Show my classes anyway' : 'Show my classes again'}</button>
      {#if record && (!b.everyone || store.me?.admin)}<button class="btn" onclick={() => (editing = true)}>{b.everyone ? 'Change for everyone' : 'Change the days'}</button>{/if}
    </div>
  </Sheet>
{/if}

<style>
  .soft { margin-top: 14px; font-size: 1rem; line-height: 1.4; }
  .acts { margin-top: var(--s4); display: grid; gap: var(--s2); } .btn { min-height: 52px; font-size: var(--t-body); }
</style>
