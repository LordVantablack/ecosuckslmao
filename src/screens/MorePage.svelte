<script lang="ts">
  import type { Snippet } from 'svelte'
  import Page from '../ui/Page.svelte'
  import './more.css'
  /** A page behind More. `gap` is the space between things on it. Screens that aren't More's go in `over`, clear of its styles. */
  let { title, gap = 16, onclose, over, children }: { title: string; gap?: number; onclose: () => void; over?: Snippet; children: Snippet } = $props()
</script>

<Page {title} nav {onclose}>
  <div class="m all" style:gap="{gap}px">{@render children()}</div>
  {@render over?.()}
</Page>

<style>
  /* As tall as the page, so that something can sit at the bottom of a short one. */
  .all { min-height: calc(100dvh - var(--nav) - 76px - env(safe-area-inset-top)); margin-bottom: -4px; padding-top: 4px; display: flex; flex-direction: column; }
</style>
