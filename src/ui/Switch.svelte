<script lang="ts">
  import type { Snippet } from 'svelte'
  /** On or off, straight away. For a choice that's saved with a form, use a checkbox. */
  let { on = $bindable(), onflip, disabled = false, children }: { on: boolean; onflip?: (on: boolean) => void; disabled?: boolean; children: Snippet } = $props()
</script>

<label class={{ disabled }}><span>{@render children()}</span><input type="checkbox" role="switch" bind:checked={on} {disabled} onchange={() => onflip?.(on)} /></label>

<style>
  label { display: flex; align-items: center; justify-content: space-between; gap: var(--s4); min-height: 56px; font-size: var(--t-body); color: var(--ink); cursor: pointer; }
  .disabled { opacity: 0.5; cursor: default; }
  input { appearance: none; flex: none; position: relative; width: 52px; height: 32px; min-height: 0; margin: 0; padding: 0; border: 2px solid var(--edge); border-radius: var(--r-button); background: var(--bg); cursor: inherit; transition: background-color var(--quick), border-color var(--quick); }
  /* The tile stretches towards where it's about to go while a finger is down. */
  input::before { content: ''; position: absolute; top: 4px; left: 4px; width: 20px; height: 20px; border-radius: 6px; background: var(--edge); transition: translate var(--move), width var(--move), background-color var(--quick); }
  input:checked { background: var(--ink); border-color: var(--ink); }
  input:checked::before { background: var(--bg); translate: 20px 0; }
  label:not(.disabled):active input::before { width: 26px; }
  label:not(.disabled):active input:checked::before { translate: 14px 0; }
</style>
