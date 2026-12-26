<script lang="ts">
  import { nav, PLACES } from '../data/nav.svelte'
  import Icon from './Icon.svelte'
  import Name from './Name.svelte'
</script>

<nav aria-label="Sections">
  <span><Name /></span>
  {#each PLACES as [id, name]}
    <button aria-current={nav.place === id ? 'page' : undefined} onclick={() => nav.go(id)}><Icon name={id} weight={nav.place === id ? 2.4 : 1.8} />{name}</button>
  {/each}
</nav>

<style>
  nav { position: fixed; inset: auto 0 0; z-index: 1; height: var(--nav); padding: 0 6px env(safe-area-inset-bottom); display: flex; align-items: center; background: var(--bg); border-top: 1px solid var(--line); }
  span { display: none; }
  button { --press: 0.92; flex: 1 1 0; height: 60px; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; color: var(--ink-soft); font-size: var(--t-tiny); }
  [aria-current] { color: var(--ink); font-weight: 700; }
  @media (min-width: 900px) {
    nav { inset: 0 auto 0 0; width: var(--side); height: auto; padding: 28px var(--s4); flex-direction: column; align-items: stretch; gap: var(--s1); border: 0; border-inline-end: 1px solid var(--line); }
    span { display: block; padding: 0 var(--s3) 24px; }
    button { --press: 0.98; flex: none; height: var(--tap); padding: 0 var(--s3); flex-direction: row; justify-content: start; gap: 14px; font-size: var(--t-body); }
    :is([aria-current], button:hover) { background: var(--panel); }
  }
</style>
