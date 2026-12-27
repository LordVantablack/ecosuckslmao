<script lang="ts">
  import { loadText, takenIn } from '../core/load'
  import { store } from '../data/store.svelte'
  import CourseSheet from './CourseSheet.svelte'
  /** This semester's units, and the button for changing its courses. The same on Home and Calendar, so it's always in sight. */
  let open = $state(false)
</script>

<div class="bar"><span class="soft">{loadText(takenIn(store.courses, store.sem))}</span><button class="btn" onclick={() => (open = true)}>Add or remove courses</button></div>
{#if open}<CourseSheet course={null} onclose={() => (open = false)} />{/if}

<style>
  .bar { flex: none; display: flex; align-items: center; justify-content: space-between; gap: var(--s2); font-size: 0.9375rem; line-height: normal; }
  .btn { flex: none; min-height: 44px; padding-inline: 14px; font-size: 0.9375rem; }
</style>
