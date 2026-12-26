<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icon from '../../ui/Icon.svelte'
  import { grow } from '../../ui/motion'
  /** The calendar's forms: spacing, and a main button held at the bottom with what went wrong just above it. */
  let { save, error = '', note = '', button, busy = false, children }: { save: () => void; error?: string; note?: string; button: string; busy?: boolean; children: Snippet } = $props()
</script>

<form onsubmit={(e) => { e.preventDefault(); save() }} novalidate>
  {@render children()}
  <div class="foot">
    <div role="alert">{#if error}<p class="error" transition:grow><Icon name="alert" /><span>{error}</span></p>{/if}</div>
    {#if note}<p class="soft">{note}</p>{/if}
    <button class="btn main" disabled={busy}>{button}</button>
  </div>
</form>

<style>
  form { display: grid; gap: var(--s5); }
  form :global {
    fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: var(--s2); }
    legend { padding: 0 0 var(--s2); }
    legend, label.field { font-size: 0.9375rem; font-weight: 700; color: var(--ink); }
    label.field { gap: var(--s2); } label.field > :is(input, textarea) { font-weight: 500; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s2); }
    .chips .btn, .three .btn { padding: 6px 14px; font-size: 1rem; line-height: 1.2; } .three .btn { padding-inline: 4px; } .btn[aria-pressed='false'] { font-weight: 600; }
  }
  .foot { position: sticky; bottom: 0; margin: 0 calc(-1 * var(--s5)) calc(-1 * (var(--s6) + env(safe-area-inset-bottom))); padding: var(--s3) var(--s5) calc(var(--s5) + env(safe-area-inset-bottom)); display: grid; gap: var(--s2); background: var(--bg); border-top: 1px solid var(--line); }
  .soft { font-size: 0.9375rem; text-align: center; }
  .main { min-height: 56px; font-size: 1.125rem; }
</style>
