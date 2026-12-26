<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icon from '../ui/Icon.svelte'
  /** A line in a list: a name, something about it, and what's at the end. With `onclick` the whole line is a button. */
  let { title, sub = '', onclick, lead, end }: { title: string; sub?: string; onclick?: () => void; lead?: Snippet; end?: Snippet } = $props()
</script>

{#snippet inside()}
  {@render lead?.()}
  <span class="what"><b>{title}</b>{#if sub}<span class="small soft">{sub}</span>{/if}</span>
  {@render end?.()}
  {#if onclick}<Icon name="next" size={20} />{/if}
{/snippet}

{#if onclick}<button class="line flat" {onclick}>{@render inside()}</button>{:else}<div class="line">{@render inside()}</div>{/if}

<style>
  .line { width: 100%; min-height: 62px; padding: var(--s2) 0; display: flex; align-items: center; gap: var(--s3); text-align: start; border-bottom: 1px solid var(--line); }
  .what { flex: 1; display: grid; gap: 2px; overflow-wrap: anywhere; line-height: 1.25; }
  b { font-weight: 600; }
</style>
