<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icon from '../../ui/Icon.svelte'
  import { grow } from '../../ui/motion'
  import { raise } from '../../ui/Toast.svelte'
  /** The calendar's forms: spacing, and a main button held at the bottom with what went wrong just above it. */
  let { save, error = '', warn = '', note = '', button, busy = false, loose = false, children }: { save: () => void; error?: string; /** something they should know before saving, which doesn't stop them */ warn?: string; note?: string; button: string; busy?: boolean; /** a little more space between the parts, for a short form */ loose?: boolean; children: Snippet } = $props()
  let form: HTMLFormElement
  /** The warning takes room from the form, so what they're typing in is kept in sight above it. */
  $effect(() => { if (warn && form.contains(document.activeElement)) { const el = document.activeElement!, t = setTimeout(() => el.scrollIntoView({ block: 'center' }), 250); return () => clearTimeout(t) } })
</script>

<form bind:this={form} class={['fill', { loose }]} onsubmit={(e) => { e.preventDefault(); save() }} novalidate>
  {@render children()}
  <div class="gap"></div>
  <div class="foot" {@attach raise()}>
    <div role="alert">{#if error}<p class="error" transition:grow><Icon name="alert" /><span>{error}</span></p>{/if}</div>
    <div role="status">{#if warn}<p class="error" transition:grow><Icon name="warn" /><span>{warn}</span></p>{/if}</div>
    {#if note}<p class="soft">{note}</p>{/if}
    <button class="btn main" disabled={busy}>{button}</button>
  </div>
</form>

<style>
  form { display: flex; flex-direction: column; }
  form :global {
    fieldset { border: 0; margin: 0; padding: 14px 0 0; display: grid; gap: var(--s2); }
    legend { padding: 0; float: left; width: 100%; line-height: 1.2; }
    legend, label.field { font-size: 0.9375rem; font-weight: 700; color: var(--ink); }
    label.field { gap: var(--s2); line-height: 1.2; } label.field > :is(input, textarea) { font-weight: 500; font-size: 1.125rem; line-height: 1.3; padding-inline: 14px; } label.field > input { min-height: 56px; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s2); }
    .chips .btn, .three .btn { min-height: 46px; padding: 6px 14px; font-size: 1rem; line-height: 1.2; } .three .btn { padding-inline: 4px; } .btn[aria-pressed='false'] { font-weight: 600; }
  }
  .loose :global(fieldset) { padding-top: var(--s4); }
  .foot { position: sticky; bottom: 0; margin: auto calc(-1 * var(--s5)) calc(-1 * var(--s5) - env(safe-area-inset-bottom)); padding: 10px var(--s5) calc(var(--s5) + env(safe-area-inset-bottom)); display: grid; background: var(--bg); }
  .error { padding-bottom: 10px; } .soft { margin-bottom: 10px; font-size: 0.9375rem; line-height: normal; text-align: center; }
  .gap { flex: none; height: var(--s4); }
  .main { min-height: 56px; font-size: 1.125rem; }
</style>
