<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icon from '../ui/Icon.svelte'
  /** One line in a list: a name, a quieter line under it, and something at either end. An arrow if there's nothing at the end. */
  let { name, sub = '', lead, end, onclick }: { name: string; sub?: string; lead?: Snippet; end?: Snippet; onclick: () => void } = $props()
</script>

<button class="flat" {onclick}>
  {@render lead?.()}
  <span class="text"><b>{name}</b>{#if sub}<span class="soft">{sub}</span>{/if}</span>
  {#if end}{@render end()}{:else}<Icon name="next" size={18} weight={2.4} />{/if}
</button>

<style>
  button { width: 100%; min-height: 62px; padding: var(--s2) 0; display: flex; align-items: center; gap: var(--s3); border-top: 1px solid var(--line); text-align: start; line-height: 1.25; }
  .text { flex: 1; display: grid; gap: 2px; overflow-wrap: anywhere; }
  b { font-weight: 600; } .soft { font-size: var(--t-small); }
</style>
