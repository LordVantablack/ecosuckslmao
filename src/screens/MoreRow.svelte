<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icon from '../ui/Icon.svelte'
  /** A line in a list: a name, something about it, and what's at the end. With `onclick` the whole line is a button. The `first` has no line above it. */
  let { title, sub = '', h = 62, first = false, plain = false, onclick, lead, end }: { title: string; sub?: string; h?: number; first?: boolean; /** no arrow */ plain?: boolean; onclick?: () => void; lead?: Snippet; end?: Snippet } = $props()
</script>

{#snippet inside()}
  {@render lead?.()}
  <span class="what"><span class="t">{title}</span>{#if sub}<span class="small soft">{sub}</span>{/if}</span>
  {@render end?.()}
  {#if onclick && !plain}<Icon name="next" size={20} weight={2.2} />{/if}
{/snippet}

{#if onclick}<button class={['line flat', { first }]} style:min-height="{h}px" {onclick}>{@render inside()}</button>{:else}<div class={['line', { first }]} style:min-height="{h}px">{@render inside()}</div>{/if}

<style>
  .line { width: 100%; padding: 8px 0; display: flex; align-items: center; gap: 12px; text-align: start; border-top: 1px solid var(--line); }
  .first { border-top: 0; }
  .what { flex: 1; display: grid; gap: 2px; overflow-wrap: anywhere; }
  .t { font-size: var(--t-body); line-height: 1.2; font-weight: 600; }
</style>
