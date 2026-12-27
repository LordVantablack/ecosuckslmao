<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icon, { type IconName } from '../../ui/Icon.svelte'
  import { grow } from '../../ui/motion'
  /** A row in a form for something optional. It shows what's filled in, and opens to change it. */
  let { icon, title, sub, open = $bindable(false), filled = false, children }: { icon: IconName; title: string; sub: string; open?: boolean; filled?: boolean; children: Snippet } = $props()
  let inside = $state<HTMLElement>()
  function flip() { open = !open; if (open) requestAnimationFrame(() => inside?.querySelector<HTMLElement>('input:not([type=file]), textarea')?.focus({ preventScroll: true })) }
</script>

<div class="extra">
  <button type="button" class="flat" aria-expanded={open} onclick={flip}><Icon name={icon} /><span><b>{title}</b><span class="sub"><span class="soft">{sub}</span></span></span><span class={['end', { open }]}><Icon name={filled ? 'next' : 'plus'} size={20} weight={2.2} /></span></button>
  {#if open}<div class="in" bind:this={inside} transition:grow>{@render children()}</div>{/if}
</div>

<style>
  .extra { border-bottom: 1px solid var(--line); }
  button { width: 100%; min-height: 63px; padding: var(--s2) 0; display: flex; align-items: center; gap: 14px; text-align: start; line-height: 1.25; } button > span:not(.end) { flex: 1; } b, .sub { display: block; } .sub { font-size: 1rem; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } b { font-size: 1.0625rem; } .soft { font-size: 0.9375rem; }
  .end { flex: none; transition: rotate var(--move); } .open { rotate: 90deg; }
  .in { display: grid; gap: var(--s2); padding: 2px 2px var(--s4); }
</style>
