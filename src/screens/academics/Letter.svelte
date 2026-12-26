<script lang="ts">
  import type { Grade } from '../../core/types'
  /** A grade drawn large. The minus is a drawn bar, because the font's own is too thin and short beside a big letter. */
  let { g }: { g: Grade } = $props()
</script>

{#if g.endsWith('-')}{g[0]}<i aria-hidden="true"></i>{:else}{g}{/if}

<style>
  i { display: inline-block; width: 0.42em; height: max(2px, 0.13em); margin-left: calc(max(2px, 0.09em) + var(--apart, 0px)); vertical-align: 0.3em; background: currentColor; }
</style>
