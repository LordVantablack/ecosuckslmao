<script lang="ts">
  import { untrack } from 'svelte'
  import { Tween } from 'svelte/motion'
  import { counting } from './motion'
  /** A number that moves to its new value. Give it the text as it should end up, like "8.00". Anything else, like "–", just swaps. */
  let { value }: { value: string } = $props()

  const read = (s: string) => (/^\d+(\.\d+)?$/.test(s) ? Number(s) : null)
  const at = new Tween(untrack(() => read(value)) ?? 0)
  let was = untrack(() => read(value))
  let moving = $state(false)
  $effect.pre(() => {
    const to = read(value), from = was
    was = to
    untrack(() => {
      if (to === null || from === null || to === from) { moving = false; if (to !== null) at.set(to, { duration: 0 }); return }
      moving = true
      at.set(to, counting()).then(() => { if (was === to) moving = false })
    })
  })
  const places = $derived(value.split('.')[1]?.length ?? 0)
</script>

<!-- The real text is always there, for its width and for screen readers. The moving one sits over it. -->
<span class={{ moving }}><span>{value}</span>{#if moving}<span aria-hidden="true">{at.current.toFixed(places)}</span>{/if}</span>

<style>
  span { display: inline-grid; white-space: nowrap; font-variant-numeric: tabular-nums; }
  span > span { grid-area: 1 / 1; }
  .moving > :first-child { opacity: 0; }
</style>
