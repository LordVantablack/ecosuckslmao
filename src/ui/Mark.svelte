<script lang="ts" module>
  import { patternOf } from '../core/pattern'
  // quarters, petals, diamond, pinwheel, rings, star, arches, steps
  export const SHAPES = [
    'M0 0h14a14 14 0 0 1-14 14zM40 0v14a14 14 0 0 1-14-14zM40 40H26a14 14 0 0 1 14-14zM0 40V26a14 14 0 0 1 14 14zM20 9l11 11-11 11L9 20z',
    'M20 20C6 20 2 12 2 2c10 0 18 4 18 18zM20 20C20 6 28 2 38 2c0 10-4 18-18 18zM20 20c14 0 18 8 18 18-10 0-18-4-18-18zM20 20c0 14-8 18-18 18 0-10 4-18 18-18z',
    'M20 0l20 20-20 20L0 20zM20 8L8 20l12 12 12-12zM20 15l5 5-5 5-5-5z',
    'M0 0h20v20zM40 0v20H20zM40 40H20V20zM0 40V20h20z',
    'M20 3a17 17 0 1 1 0 34 17 17 0 0 1 0-34zM20 10a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM20 16a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
    'M20 1l5 14 14 5-14 5-5 14-5-14-14-5 14-5zM0 0h8L0 8zM40 0v8l-8-8zM40 40h-8l8-8zM0 40v-8l8 8z',
    'M0 20a20 20 0 0 1 40 0H28a8 8 0 0 0-16 0zM0 40a20 20 0 0 1 40 0H28a8 8 0 0 0-16 0z',
    'M0 0h40v10H10v30H0zM16 16h24v10H26v14H16zM32 32h8v8h-8z',
  ]
</script>

<script lang="ts">
  import { store } from '../data/store.svelte'
  /** A course's pattern, which stands for it on every screen. Nothing shows for a course they don't take. Always put the name beside it. */
  let { code, size = 36, bare = false, as }: { code: string; size?: number; bare?: boolean; /** the pattern it will get, for a course that isn't added yet */ as?: number } = $props()
  const n = $derived(as ?? patternOf(code, store.courses))
</script>

{#if n}<svg class={{ bare }} aria-hidden="true" width={size} height={size} viewBox="0 0 40 40"><path fill-rule="evenodd" d={SHAPES[n - 1]} /></svg>{/if}

<style>
  svg { flex: none; display: block; background: var(--class); color: var(--on-class); fill: currentColor; }
  .bare { background: none; color: inherit; }
</style>
