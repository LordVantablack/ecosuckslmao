<script lang="ts">
  import { nav, PLACES } from '../data/nav.svelte'
  import Icon from './Icon.svelte'
  const at = $derived(PLACES.findIndex((p) => p[0] === nav.place))
</script>

<nav aria-label="Sections" style:--at={at}>
  <i aria-hidden="true"></i>
  {#each PLACES as [id, name]}
    <button aria-current={nav.place === id ? 'page' : undefined} onclick={() => nav.go(id)}><Icon name={id} weight={nav.place === id ? 2.5 : 1.9} /><span>{name}</span></button>
  {/each}
</nav>

<style>
  nav { position: fixed; inset: auto 0 0; z-index: 1; height: var(--nav); padding: 0 var(--s1) env(safe-area-inset-bottom); display: grid; grid-template-columns: repeat(5, 1fr); background: var(--bg); border-top: 1px solid var(--line); }
  button { --press: 0.92; padding: 0; display: grid; place-content: center; justify-items: center; gap: 4px; color: var(--ink-soft); font-size: 0.8125rem; line-height: 1; }
  [aria-current] { color: var(--ink); font-weight: 700; }
  /* The marker slides to the place you're going to. */
  i { position: absolute; top: -1px; left: var(--s1); width: calc((100% - 2 * var(--s1)) / 5); height: 3px; translate: calc(100% * var(--at)) 0; transition: translate var(--move); }
  i::before { content: ''; display: block; width: 32px; height: 100%; margin: 0 auto; background: var(--ink); }
  @media (min-width: 900px) {
    nav { --tall: 52px; inset: 0 auto 0 0; width: 216px; height: auto; padding: var(--s6) var(--s3); grid-template: repeat(5, var(--tall)) / 1fr; align-content: start; gap: var(--s1); border: 0; border-inline-end: 1px solid var(--line); }
    button { --press: 0.98; display: flex; align-items: center; justify-content: start; gap: var(--s3); padding: 0 var(--s3); font-size: var(--t-body); }
    button:hover { background: var(--panel); }
    i { top: var(--s6); left: 0; width: 3px; height: var(--tall); translate: 0 calc((var(--tall) + var(--s1)) * var(--at)); }
    i::before { width: 100%; height: 28px; margin: 12px 0; }
  }
</style>
