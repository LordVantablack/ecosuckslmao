<script lang="ts">
  import type { Snippet } from 'svelte'
  import { grow } from '../ui/motion'
  import Icon from '../ui/Icon.svelte'
  /** Something that went wrong, or that they should know before going on. `alert` reads it out as it appears. */
  let { alert = true, children }: { alert?: boolean; children: Snippet } = $props()
</script>

<div role={alert ? 'alert' : undefined} transition:grow><p class="error"><Icon name="alert" size={22} weight={2.4} /><span>{@render children()}</span></p></div>

<style>p { gap: 10px; font-size: 1rem; line-height: 1.35; text-wrap: wrap; }</style>
