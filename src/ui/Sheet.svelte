<script lang="ts">
  import type { Snippet } from 'svelte'
  import { layer } from './layer'
  import { scrim, sheet } from './motion'
  import Icon from './Icon.svelte'
  import Toast from './Toast.svelte'
  /** For one quick choice. Close it with the button, by tapping outside, by pulling the top down, or with back. */
  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props()

  let panel: HTMLElement
  let pull = $state(0)
  let held = $state(false)
  let from = 0, last = { y: 0, t: 0 }, speed = 0
  function grab(e: PointerEvent) {
    if (e.button || (e.target as Element).closest('button') || matchMedia('(min-width: 900px)').matches) return
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    held = true; from = e.clientY - pull; speed = 0; last = { y: e.clientY, t: e.timeStamp }
  }
  function drag(e: PointerEvent) {
    if (!held) return
    const d = e.clientY - from
    pull = d > 0 ? d : d / 8 // it gives a little upwards, so it feels held rather than stuck
    const t = e.timeStamp - last.t
    if (t > 0) speed = 0.7 * ((e.clientY - last.y) / t) + 0.3 * speed
    last = { y: e.clientY, t: e.timeStamp }
  }
  function drop(e: PointerEvent) {
    if (!held) return
    held = false
    if (e.timeStamp - last.t > 80) speed = 0 // they stopped before letting go, so it isn't a flick
    if (e.type === 'pointerup' && pull > 8 && (speed > 0.5 || pull > panel.offsetHeight / 3)) onclose()
    else pull = 0
  }
</script>

<dialog aria-label={title} {@attach layer(() => onclose())}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="scrim" onclick={onclose} in:scrim|global out:scrim|global></div>
  <div class={['panel', held && 'held']} bind:this={panel} style:--drag="{pull}px" in:sheet|global out:sheet|global>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <header onpointerdown={grab} onpointermove={drag} onpointerup={drop} onpointercancel={drop}><h2>{title}</h2><button class="btn" aria-label="Close" onclick={onclose}><Icon name="close" size={22} weight={2.4} /></button></header>
    <div class="in">{@render children()}</div>
  </div>
  <Toast low />
</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: none; color: var(--ink); overflow: hidden; }
  dialog::backdrop { background: none; }
  .scrim { position: absolute; inset: 0; background: var(--scrim); }
  .panel { position: absolute; inset: auto 0 0; margin: 0 auto; max-width: 520px; max-height: 92dvh; display: flex; flex-direction: column; background: var(--bg); box-shadow: 0 0 0 1px var(--panel-strong); border-radius: var(--r-tray) var(--r-tray) 0 0; translate: 0 var(--drag); transition: translate var(--move); }
  .held { transition: none; }
  /* So that pulling it up past its place doesn't show a gap below. */
  .panel::after { content: ''; position: absolute; inset: 100% 0 auto; height: 80px; background: var(--bg); }
  header { flex: none; position: relative; padding: var(--s5) var(--s5) var(--s3); display: flex; justify-content: space-between; align-items: center; gap: var(--s3); touch-action: none; user-select: none; }
  header::before { content: ''; position: absolute; inset: 8px 0 auto; width: 36px; height: 4px; margin: 0 auto; background: var(--panel-strong); }
  header .btn { flex: none; width: var(--tap); padding: 0; display: grid; place-items: center; }
  h2 { overflow-wrap: anywhere; }
  .in { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: var(--s1) var(--s5) calc(var(--s5) + env(safe-area-inset-bottom)); display: grid; align-content: start; gap: var(--s4); }
  @media (min-width: 900px) {
    .panel { inset: 0; margin: auto; height: fit-content; border-radius: var(--r-tray); }
    .panel::after, header::before { display: none; }
  }
</style>
