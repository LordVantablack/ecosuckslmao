<script lang="ts" generics="T extends string">
  /** Joined buttons where one is chosen, like Month, Week and Day. The black tile slides to the one you tap. */
  let { label, options, value, onpick }: { label: string; options: readonly (readonly [T, string])[]; value: T; onpick: (v: T) => void } = $props()
  const at = $derived(options.findIndex((o) => o[0] === value))
</script>

<div role="group" aria-label={label} style:--n={options.length} style:--at={at}>
  {#if at >= 0}<i aria-hidden="true"></i>{/if}
  {#each options as [id, name] (id)}<button type="button" aria-pressed={id === value} onclick={() => onpick(id)}>{name}</button>{/each}
</div>

<style>
  div { position: relative; display: grid; grid-template-columns: repeat(var(--n), 1fr); padding: 4px; border-radius: var(--r-tray); background: var(--panel); }
  i { position: absolute; inset: 4px auto 4px 4px; width: calc((100% - 8px) / var(--n)); border-radius: var(--r-button); background: var(--ink); translate: calc(100% * var(--at)) 0; transition: translate var(--move); }
  button { position: relative; min-height: 44px; padding: 0 var(--s1); line-height: 1.1; font-size: 1rem; }
  [aria-pressed='true'] { color: var(--bg); font-weight: 700; }
</style>
