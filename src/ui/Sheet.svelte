<script lang="ts">
  import type { Snippet } from 'svelte'
  import { layer } from './layer'
  import { scrim, sheet } from './motion'
  import Icon from './Icon.svelte'
  import Mark from './Mark.svelte'
  import Toast from './Toast.svelte'
  /**
   * For one quick choice. Close it by tapping outside, by pulling the top down, or with back. `close` draws a button for it too.
   * `code` puts a course's pattern beside the title, and `sub` a soft line under it.
   */
  let { title, sub = '', code = '', close = false, onclose, children }: { title: string; sub?: string; code?: string; close?: boolean; onclose: () => void; children: Snippet } = $props()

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
    <header onpointerdown={grab} onpointermove={drag} onpointerup={drop} onpointercancel={drop}>
      {#if code}<Mark {code} size={44} />{/if}
      <div><h2>{title}</h2>{#if sub}<p class="small soft">{sub}</p>{/if}</div>
      {#if close}<button class="icon" aria-label="Close" onclick={onclose}><Icon name="close" size={22} weight={2.2} /></button>{/if}
    </header>
    <div class="in">{@render children()}</div>
    {#if !close}<button class="btn main hidden" onclick={onclose}>Close</button>{/if}
  </div>
  <Toast low />
</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: none; color: var(--ink); overflow: hidden; outline: 0; }
  dialog::backdrop { background: none; }
  .scrim { position: absolute; inset: 0; background: var(--scrim); }
  .panel { position: absolute; inset: auto 0 0; margin: 0 auto; max-width: 520px; max-height: 92dvh; display: flex; flex-direction: column; background: var(--bg); border-radius: var(--corner, 0px) var(--corner, 0px) 0 0; translate: 0 var(--drag); transition: translate var(--move); }
  .held { transition: none; }
  /* So that pulling it up past its place doesn't show a gap below. */
  .panel::after { content: ''; position: absolute; inset: 100% 0 auto; height: 80px; background: var(--bg); }
  header { flex: none; padding: var(--top, 22px) var(--s5) var(--gap-in, 14px); display: flex; align-items: center; gap: var(--s3); touch-action: none; user-select: none; }
  header:has(.icon) { padding-block: var(--s3) 0; min-height: 60px; }
  header div { flex: 1; }
  .icon { margin: 0 -12px 0 auto; }
  h2 { font-size: var(--title, var(--t-sheet)); line-height: 1.15; overflow-wrap: anywhere; }
  header p { margin-top: 3px; }
  .in { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 var(--s5) calc(var(--bottom, 24px) + env(safe-area-inset-bottom)); display: grid; align-content: start; gap: var(--gap-in, 14px); }
  /* For screen readers and keyboards, when nothing drawn closes it. */
  .hidden:not(:focus-visible) { position: absolute; width: 1px; height: 1px; min-height: 0; padding: 0; overflow: hidden; clip-path: inset(50%); }
  .hidden:focus-visible { flex: none; margin: 0 var(--s5) var(--s5); }
  @media (min-width: 900px) {
    .panel { inset: 0; margin: auto; height: fit-content; border-radius: var(--corner, 0px); }
    .panel::after { display: none; }
  }
</style>
