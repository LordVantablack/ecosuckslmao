<script lang="ts">
  import { store } from '../data/store.svelte'
  import { rise } from './motion'
  /**
   * The short message at the bottom. A dialog covers and disables everything outside it, so each one
   * has its own copy and only the top one can be seen or tapped. `low` is for where there's no bottom bar.
   */
  let { low = false }: { low?: boolean } = $props()
</script>

<div class={['toast', low && 'low']} role="status">
  {#if store.toast}<div transition:rise><span>{store.toast.text}</span>{#if store.toast.undo}<button onclick={() => { store.toast?.undo?.(); store.hush() }}>Undo</button>{/if}</div>{/if}
</div>

<style>
  .toast { position: fixed; inset: auto var(--s3) calc(var(--nav) + var(--s3)) calc(var(--side) + var(--s3)); display: grid; place-items: center; pointer-events: none; z-index: 2; }
  .low { inset-block-end: calc(var(--s3) + env(safe-area-inset-bottom)); }
  .toast div { pointer-events: auto; display: flex; align-items: center; justify-content: space-between; gap: var(--s3); width: 100%; max-width: 480px; min-height: 52px; padding: 0 var(--s4); font-size: var(--t-button); font-weight: 600; background: var(--ink); color: var(--bg); }
  .toast button { min-height: 44px; margin-inline-end: -10px; padding: 0 var(--s3); font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
</style>
