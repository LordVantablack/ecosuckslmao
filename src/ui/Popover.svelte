<script lang="ts">
  import type { Snippet } from 'svelte'
  import { layer } from './layer'
  import { unfold } from './motion'
  import Toast from './Toast.svelte'
  /** A small panel beside whatever was clicked, for laptops. Clicking outside, Escape and back all close it. */
  let { label, by, onclose, children }: { label: string; /** where the thing that opened it is */ by: DOMRect; onclose: () => void; children: Snippet } = $props()
  const WIDTH = 340, EDGE = 12
  let height = $state(0)
  let wide = $state(innerWidth), tall = $state(innerHeight)
  const right = $derived(by.right + 10 + WIDTH + EDGE <= wide)
  const left = $derived(right ? by.right + 10 : Math.max(EDGE, by.left - 10 - WIDTH))
  /** Level with it, or going up from it when it's low on the screen. */
  const up = $derived(by.top + height + EDGE > tall)
  const top = $derived(Math.max(EDGE, up ? Math.min(by.top + 10, tall - EDGE) - height : by.top))
</script>

<svelte:window bind:innerWidth={wide} bind:innerHeight={tall} />
<dialog aria-label={label} {@attach layer(() => onclose())}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="out" onclick={onclose}></div>
  <div class="panel" bind:offsetHeight={height} style:left="{left}px" style:top="{top}px" style:transform-origin="{right ? 'left' : 'right'} {up ? 'bottom' : 'top'}" in:unfold|global out:unfold|global>{@render children()}</div>
  <Toast low />
</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: none; color: var(--ink); overflow: hidden; outline: 0; }
  dialog::backdrop { background: none; }
  .out { position: absolute; inset: 0; }
  .panel { position: absolute; width: 340px; max-height: calc(100dvh - 24px); overflow-y: auto; border: 2px solid var(--ink); background: var(--bg); }
</style>
