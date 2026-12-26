<script lang="ts" generics="T extends string | number">
  import Icon from '../ui/Icon.svelte'
  /** A small button that opens the phone's own list, for choosing one of many. Black once it's narrowing anything. */
  let { label, id, options, value, plain = '' as T, onpick }: { label: string; id: string; options: readonly (readonly [T, string])[]; value: T; /** the choice that narrows nothing */ plain?: T; onpick: (v: T) => void } = $props()
  const name = $derived(options.find((o) => o[0] === value)?.[1] ?? '')
</script>

<span class={['btn press', value !== plain && 'on']}>
  <span aria-hidden="true">{name}</span><Icon name="drop" size={18} weight={2.4} />
  <select {id} aria-label={label} value={String(value)} onchange={(e) => onpick(options[e.currentTarget.selectedIndex]![0])}>{#each options as [v, t] (v)}<option value={String(v)}>{t}</option>{/each}</select>
</span>

<style>
  .btn { position: relative; display: inline-flex; align-items: center; gap: var(--s1); max-width: 100%; min-height: 44px; padding: 0 10px 0 14px; font-size: 0.9375rem; white-space: nowrap; }
  .btn > span { overflow: hidden; text-overflow: ellipsis; }
  .on, .on:active { background: var(--ink); color: var(--bg); }
  select { position: absolute; inset: 0; height: 100%; min-height: 0; opacity: 0; cursor: pointer; font-size: 1rem; }
  .btn:focus-within { outline: 3px solid var(--ink); outline-offset: 2px; }
</style>
