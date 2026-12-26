<script lang="ts">
  import type { Snippet } from 'svelte'
  import { step, type View } from '../../core/calendar'
  import { weekOf } from '../../core/dates'
  import { fade, turn } from '../../ui/motion'
  /**
   * Days, weeks or months side by side. The ones before and after are already drawn, so a swipe pulls them in
   * under the finger. `pane` draws one, given a date in it and whether it's the one being looked at.
   */
  let { view, at, onmove, pane }: { view: View; at: string; onmove: (n: number) => void; pane: Snippet<[date: string, key: string, current: boolean]> } = $props()

  const keyOf = (d: string) => `${view} ${view === 'month' ? d.slice(0, 7) : view === 'week' ? weekOf(d)[0] : d}`
  const panes = $derived([-1, 0, 1].map((o) => { const date = o ? step(view, at, o) : at; return { o, date, key: keyOf(date) } }))

  /** How the middle one arrives when it wasn't next door: sliding in from later or earlier, or fading for another view. */
  let jump = $state<0 | 1 | -1 | 'fade'>(0)
  let before: { view: View; at: string; near: string[] } | null = null
  $effect.pre(() => {
    const near = panes.map((p) => p.key)
    if (before) jump = before.view !== view ? 'fade' : before.near.includes(near[1]!) ? 0 : at > before.at ? 1 : -1
    before = { view, at, near }
  })
  function hop(el: HTMLElement, way: typeof jump) {
    if (!way || el.dataset.o !== '0') return { duration: 0 }
    return way === 'fade' ? fade(el) : turn(el, way)
  }

  let box: HTMLElement
  let drag = $state(0)
  let held = $state(false)
  let from: { x: number; y: number } | null = null
  let last = { x: 0, t: 0 }, speed = 0, swiped = false
  function down(e: PointerEvent) {
    swiped = false
    if (e.pointerType === 'mouse' || !e.isPrimary) return
    from = { x: e.clientX - drag, y: e.clientY }; last = { x: e.clientX, t: e.timeStamp }; speed = 0
  }
  function move(e: PointerEvent) {
    if (!from) return
    const d = e.clientX - from.x
    if (!held) {
      if (Math.abs(e.clientY - from.y) > 12) return void (from = null) // scrolling the hours instead
      if (Math.abs(d) < 8) return
      held = swiped = true
      from.x += Math.sign(d) * 8 // start from here, so it doesn't jump
      box.setPointerCapture(e.pointerId)
    }
    drag = e.clientX - from.x
    const t = e.timeStamp - last.t
    if (t > 0) speed = 0.7 * ((e.clientX - last.x) / t) + 0.3 * speed
    last = { x: e.clientX, t: e.timeStamp }
  }
  function up(e: PointerEvent) {
    from = null
    if (!held) return
    held = false
    const d = drag
    drag = 0
    if (e.timeStamp - last.t > 80) speed = 0 // they stopped before letting go, so it isn't a flick
    const flick = Math.abs(speed) > 0.4 && Math.sign(speed) === Math.sign(d)
    if (e.type === 'pointerup' && (flick || Math.abs(d) > box.clientWidth / 3)) onmove(d < 0 ? 1 : -1)
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="pager" bind:this={box} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}
  onclickcapture={(e) => { if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false } }}>
  {#each panes as p (p.key)}
    <div class={['pane', held && 'held']} data-o={p.o} inert={p.o !== 0} style:--o={p.o} style:--drag="{drag}px" in:hop={jump} out:hop={jump === 'fade' ? 'fade' : (-jump as 0 | 1 | -1)}>{@render pane(p.date, p.key, p.o === 0)}</div>
  {/each}
</div>

<style>
  .pager { flex: 1; display: grid; overflow-x: clip; touch-action: pan-y; }
  .pane { grid-area: 1 / 1; translate: calc(var(--o) * 100% + var(--drag)) 0; transition: translate var(--move); }
  .held { transition: none; }
</style>
