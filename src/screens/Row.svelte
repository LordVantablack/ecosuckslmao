<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icon from '../ui/Icon.svelte'
  /** One line in a list: a name, a quieter line under it, and something at either end. An arrow if there's nothing at the end. */
  let { name, sub = '', lead, end, tall = 62, onclick }: { name: string; sub?: string; lead?: Snippet; end?: Snippet; tall?: number; onclick: () => void } = $props()
</script>

<button class="flat" style:min-height="{tall}px" {onclick}>
  {@render lead?.()}
  <span class="text"><b>{name}</b>{#if sub}<span class="soft">{sub}</span>{/if}</span>
  {#if end}{@render end()}{:else}<Icon name="next" size={20} weight={2.2} />{/if}
</button>

<style>
  button { width: 100%; padding: var(--s2) 0; display: flex; align-items: center; gap: var(--s3); border-top: 1px solid var(--line); text-align: start; line-height: 1.25; }
  .text { flex: 1; display: grid; overflow-wrap: anywhere; }
  b { font-weight: 600; } .soft { font-size: 0.9375rem; }
</style>
