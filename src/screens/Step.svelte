<script lang="ts">
  import Icon from '../ui/Icon.svelte'
  /** A plus or minus button. Holding it down keeps going, faster after a while. */
  let { way, label, small = false, disabled = false, onstep }: { way: 1 | -1; label: string; small?: boolean; disabled?: boolean; /** `holding` is true while it repeats by itself */ onstep: (by: number, holding: boolean) => void } = $props()
  let timer = 0
  let held = false
  function stop() { clearTimeout(timer) }
  function press(e: PointerEvent) {
    if (e.button) return
    held = false
    let n = 0
    const again = () => { if (disabled) return; held = true; onstep(way * (n > 20 ? 5 : 1), true); n++; timer = window.setTimeout(again, 70) }
    timer = window.setTimeout(again, 400)
  }
  // The click that ends a long press has already been counted.
  function click() { stop(); if (!held) onstep(way, false); held = false }
  $effect(() => stop)
</script>

<button type="button" class={['btn', small && 'small']} aria-label={label} {disabled} onpointerdown={press} onpointerup={stop} onpointerleave={stop} onpointercancel={stop} oncontextmenu={(e) => e.preventDefault()} onclick={click}><Icon name={way > 0 ? 'plus' : 'minus'} size={22} weight={2.6} /></button>

<style>
  button { --press: 0.92; flex: none; width: 52px; height: 52px; padding: 0; display: grid; place-items: center; user-select: none; -webkit-touch-callout: none; }
  .small { width: 44px; height: 44px; min-height: 44px; }
</style>
