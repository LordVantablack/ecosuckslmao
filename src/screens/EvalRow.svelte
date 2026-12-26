<script lang="ts">
  import { say } from '../core/dates'
  import { timeText, whenText, type Eval } from '../core/evals'
  import Row from './Row.svelte'
  /** An eval in a list, with its date on a red tile. */
  let { e, name, onclick }: { e: Eval; name: string; onclick: () => void } = $props()
  const days = $derived(whenText(e))
  /** The day's name is easier than a count within a week. */
  const when = $derived(/^[2-6] days$/.test(days) ? say(e.date, { weekday: 'long' }) : days)
</script>

<Row tall={72} {name} sub={[timeText({ ...e, end: '' }) || 'Time not announced', e.place || (e.start && 'room not announced')].filter(Boolean).join(', ')} {onclick}>
  {#snippet lead()}<span class="tile eval" aria-label={say(e.date, { day: 'numeric', month: 'long' })}><b>{+e.date.slice(8)}</b><span>{say(e.date, { month: 'short' })}</span></span>{/snippet}
  {#snippet end()}<span class="when">{when}</span>{/snippet}
</Row>

<style>
  .tile { flex: none; width: 52px; height: 52px; display: grid; place-content: center; text-align: center; line-height: 1.05; font-size: 0.8125rem; } .tile b { font-size: 1.375rem; }
  .when { flex: none; font-size: 0.9375rem; font-weight: 600; }
</style>
