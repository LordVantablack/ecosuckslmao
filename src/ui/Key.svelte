<script lang="ts">
  import type { Snippet } from 'svelte'
  import { ICONS } from './Icon.svelte'
  /** Says what a colour means, and shows or hides that kind. */
  let { kind, on, onflip, children }: { kind: 'class' | 'eval' | 'reminder'; on: boolean; onflip: () => void; children: Snippet } = $props()
</script>

<button type="button" aria-pressed={on} onclick={onflip}><svg class={{ [kind]: on }} aria-hidden="true" viewBox="0 0 24 24"><path d={ICONS.check} pathLength="1" /></svg>{@render children()}</button>

<style>
  button { display: flex; align-items: center; gap: 6px; min-height: var(--tap); padding: 0; font-size: 0.9375rem; }
  svg { flex: none; width: 20px; height: 20px; border: 2px solid var(--edge); fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; transition: background-color var(--quick); }
  svg[class*='class'], svg[class*='eval'], svg[class*='reminder'] { border: 0; }
  /* The tick draws itself. */
  path { stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; transition: stroke-dashoffset var(--move), opacity 0s var(--slide); }
  [aria-pressed='true'] path { stroke-dashoffset: 0; opacity: 1; transition: stroke-dashoffset var(--move), opacity 0s; }
</style>
