<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icon from '../ui/Icon.svelte'
  /** A line in a list: a name, a short `value` at the end, and a second line only when it says something they need. With `onclick` the whole line is a button. Space holds a list together, so there are no rules between lines. */
  let { title, sub = '', value = '', h = 56, plain = false, onclick, lead, end }: { title: string; sub?: string; value?: string; h?: number; /** no arrow */ plain?: boolean; onclick?: () => void; lead?: Snippet; end?: Snippet } = $props()
</script>

{#snippet inside()}
  {@render lead?.()}
  <span class="what"><span class="t">{title}</span>{#if sub}<span class="small soft">{sub}</span>{/if}</span>
  {#if value}<span class="value">{value}</span>{/if}
  {@render end?.()}
  {#if onclick && !plain}<Icon name="next" size={20} weight={2.2} />{/if}
{/snippet}

{#if onclick}<button class="line flat" style:min-height="{h}px" {onclick}>{@render inside()}</button>{:else}<div class="line" style:min-height="{h}px">{@render inside()}</div>{/if}

<style>
  .line { width: 100%; padding: 8px 0; display: flex; align-items: center; gap: 12px; text-align: start; }
  .value { flex: none; max-width: 55%; font-size: 0.9375rem; color: var(--ink-soft); }
  .what { flex: 1; display: grid; gap: 2px; overflow-wrap: anywhere; }
  .t { font-size: var(--t-body); line-height: 1.2; font-weight: 600; }
</style>
