<script lang="ts">
  import { VIEWS, type View } from '../../core/calendar'
  import Icon from '../../ui/Icon.svelte'
  import { layer } from '../../ui/layer'
  import { scrim, unfold } from '../../ui/motion'
  let { view, onpick, onclose }: { view: View; onpick: (v: View) => void; onclose: () => void } = $props()
</script>

<dialog aria-label="Change view" {@attach layer(() => onclose())}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="scrim" onclick={onclose} in:scrim|global out:scrim|global></div>
  <div class="menu" in:unfold|global out:unfold|global>
    {#each Object.entries(VIEWS) as [v, name] (v)}<button class="flat" aria-pressed={v === view} onclick={() => onpick(v as View)}>{name}{#if v === view}<Icon name="check" size={22} weight={2.6} />{/if}</button>{/each}
  </div>
</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: none; color: var(--ink); overflow: hidden; }
  dialog::backdrop { background: none; }
  .scrim { position: absolute; inset: 0; background: var(--scrim); }
  .menu { position: absolute; top: calc(var(--s2) + env(safe-area-inset-top)); right: var(--s3); width: 236px; padding: 6px 0; border-radius: var(--r-tray); background: var(--bg); overflow: hidden; transform-origin: 85% 0; }
  button { width: 100%; height: 52px; padding: 0 var(--s4); display: flex; align-items: center; justify-content: space-between; font-size: 1.125rem; text-align: start; } [aria-pressed='true'] { font-weight: 700; }
  button:focus-visible { outline-offset: -3px; }
</style>
