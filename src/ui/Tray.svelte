<script lang="ts" generics="T extends string">
  /** Joined buttons where one is chosen, like Month, Week and Day. The black tile slides to the one you tap. `fit` makes each as wide as its word needs. A third item in an option is a small note under its name, like a count. */
  let { label, options, value, fit = false, onpick }: { label: string; options: readonly (readonly [id: T, name: string, note?: string | number])[]; value: T; fit?: boolean; onpick: (v: T) => void } = $props()
  let el: HTMLElement
  let width = $state(0)
  let spot = $state<{ left: number; width: number } | null>(null)
  $effect(() => {
    void width, options
    const b = el.querySelector<HTMLElement>(`[data-id="${CSS.escape(value)}"]`)
    spot = b && { left: b.offsetLeft, width: b.offsetWidth }
  })
</script>

<div role="group" aria-label={label} class={{ fit }} bind:this={el} bind:clientWidth={width}>
  {#if spot}<i aria-hidden="true" style:width="{spot.width}px" style:translate="{spot.left}px 0"></i>{/if}
  {#each options as [id, name, note] (id)}<button type="button" data-id={id} aria-pressed={id === value} onclick={() => onpick(id)}>{name}{#if note !== undefined}<small>{note}</small>{/if}</button>{/each}
</div>

<style>
  div { position: relative; display: flex; padding: 4px; border-radius: var(--r-tray); background: var(--tray, var(--panel)); color: var(--ink); }
  i { position: absolute; inset: 4px auto 4px 0; border-radius: var(--r-button); background: var(--ink); transition: translate var(--move), width var(--move); }
  button { position: relative; flex: 1 1 0; min-height: 44px; padding: 0; font-size: var(--t-button); font-weight: 700; }
  button:has(small) { min-height: 52px; line-height: 1.2; }
  small { display: block; font-size: var(--t-tiny); font-weight: 500; }
  .fit button { flex-basis: auto; line-height: 1.2; }
  [aria-pressed='true'] { color: var(--bg); }
</style>
