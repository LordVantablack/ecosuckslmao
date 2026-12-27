<script lang="ts">
  import Icon, { type IconName } from '../../ui/Icon.svelte'
  /** A row that opens or changes something, with a line under it. */
  let { icon, title, sub = '', end = 'next', strong = false, onclick }: { icon: IconName; title: string; sub?: string; end?: IconName; strong?: boolean; onclick: () => void } = $props()
</script>

<button type="button" class={['flat', { strong }]} {onclick}><Icon name={icon} /><span><b>{title}</b>{#if sub}<span class="soft">{sub}</span>{/if}</span><Icon name={end} size={20} weight={2.2} /></button>

<style>
  button { width: 100%; min-height: 64px; padding: var(--s2) 0; display: flex; align-items: center; gap: 14px; text-align: start; line-height: 1.25; border-bottom: 1px solid var(--line); }
  button > span { flex: 1; font-size: 1rem; } b { display: block; font-size: 1.0625rem; } .strong b { font-size: 1.1875rem; } .soft { font-size: 0.9375rem; }
</style>
