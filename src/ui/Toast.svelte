<script lang="ts" module>
  import { untrack } from 'svelte'
  let raised = $state.raw<{ by: number; where: Element | null }[]>([])
  /**
   * Keeps the message clear of a pinned button while that button is on screen: `{@attach raise(94)}` on it.
   * In pixels above the bottom bar, or above the bottom edge where there's no bar. Left out, it's the element's own height.
   */
  export const raise = (by?: number) => (el: HTMLElement) => {
    let mine: { by: number; where: Element | null } | undefined
    const set = (next?: typeof mine) => untrack(() => { raised = [...raised.filter((x) => x !== mine), ...(next ? [next] : [])]; mine = next })
    // Watched, because it can run before its page is on the screen, and it grows when an error shows above the button.
    const seen = new ResizeObserver(() => set({ by: by ?? el.offsetHeight, where: el.closest('dialog') }))
    seen.observe(el)
    return () => { seen.disconnect(); set() }
  }
</script>

<script lang="ts">
  import { store } from '../data/store.svelte'
  import { rise } from './motion'
  /**
   * The short message at the bottom. A dialog covers and disables everything outside it, so each one
   * has its own copy and only the top one can be seen or tapped. `low` is for where there's no bottom bar.
   */
  let { low = false }: { low?: boolean } = $props()
  let el = $state<HTMLElement>()
  const up = $derived(el ? (raised.findLast((x) => x.where === el!.closest('dialog'))?.by ?? 0) : 0)
</script>

<div bind:this={el} class={['toast', low && 'low']} role="status" style:--up="{up}px">
  {#if store.toast}<div transition:rise><span>{store.toast.text}</span>{#if store.toast.undo}<button onclick={() => { store.toast?.undo?.(); store.hush() }}>Undo</button>{/if}</div>{/if}
</div>

<style>
  .toast { position: fixed; inset: auto var(--s3) calc(var(--nav) + var(--up) + var(--s3)) calc(var(--side) + var(--s3)); display: grid; place-items: center; pointer-events: none; z-index: 2; }
  .low { inset-block-end: calc(var(--s3) + max(var(--up), env(safe-area-inset-bottom))); }
  .toast div { pointer-events: auto; display: flex; align-items: center; justify-content: space-between; gap: var(--s3); width: 100%; max-width: 480px; min-height: 52px; padding: 0 var(--s4); font-size: var(--t-button); font-weight: 600; background: var(--ink); color: var(--bg); }
  .toast button { min-height: 44px; margin-inline-end: -10px; padding: 0 var(--s3); font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
</style>
