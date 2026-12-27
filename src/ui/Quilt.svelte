<script lang="ts">
  import { SHAPES } from './Mark.svelte'
  /** A few course patterns sewn together in the three colours, for a screen with nothing on it yet. Decoration only: it never stands for a course or an eval. */
  let { rows = 2, across = 6 }: { rows?: number; across?: number } = $props()
  const COLOURS = ['class', 'reminder', 'class', 'eval', 'reminder', 'plain', 'class', 'reminder', 'eval', 'class', 'plain', 'reminder', 'eval']
  const tiles = $derived(Array.from({ length: rows * across }, (_, i) => ({ kind: COLOURS[(i + Math.floor(i / across) * 2) % COLOURS.length]!, d: SHAPES[(i * 3 + Math.floor(i / across) * 4) % SHAPES.length]! })))
</script>

<div aria-hidden="true" style:--across={across}>{#each tiles as t}<svg class={t.kind} viewBox="0 0 40 40"><path fill-rule="evenodd" d={t.d} /></svg>{/each}</div>

<style>
  div { display: grid; grid-template-columns: repeat(var(--across), 1fr); width: 100%; max-width: 480px; }
  svg { display: block; width: 100%; background: var(--panel); fill: currentColor; }
  .class { background: var(--class); color: var(--on-class); } .eval { background: var(--eval); color: var(--on-eval); } .reminder { background: var(--reminder); color: var(--on-reminder); }
</style>
