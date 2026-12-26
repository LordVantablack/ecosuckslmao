<script lang="ts">
  import Icon from '../../ui/Icon.svelte'
  let { title, sub, onclose }: { title: string; sub: string; onclose: () => void } = $props()
</script>

<header><button class="btn" aria-label="Back" onclick={onclose}><Icon name="back" size={26} /></button><div><h1>{title}</h1><p class="soft">{sub}</p></div></header>

<style>
  header { margin-inline: calc(-1 * var(--s5)); padding: calc(var(--s2) + env(safe-area-inset-top)) var(--s5) 14px var(--s2); display: flex; gap: var(--s1); }
  .btn { flex: none; width: var(--tap); padding: 0; display: grid; place-items: center; background: none; } div { padding-top: 9px; line-height: 1.2; } h1 { font-size: 1.5rem; line-height: 1.2; } p { margin-top: 3px; font-size: 1rem; }
</style>
