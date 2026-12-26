<script lang="ts">
  import type { Snippet } from 'svelte'
  import { layer } from '../ui/layer'
  import { page } from '../ui/motion'
  import Icon from '../ui/Icon.svelte'
  import Nav from '../ui/Nav.svelte'
  import Toast from '../ui/Toast.svelte'
  import './more.css'
  /** A page behind More. The five places stay where they are while it slides, and `gap` is the space between things on it. */
  let { title, gap = 16, onclose, children }: { title: string; gap?: number; onclose: () => void; children: Snippet } = $props()
  /** They're already in More, so its button goes back. The others leave, which takes this away too. */
  const tap = (e: Event) => { if ((e.target as Element).closest('[aria-current]')) { e.stopPropagation(); onclose() } }
</script>

<dialog aria-label={title} {@attach layer(() => onclose())}>
  <div class="slide" in:page|global out:page|global>
    <header><button aria-label="Back" onclick={onclose}><Icon name="back" weight={2.2} /></button><h1>{title}</h1></header>
    <div class="in m" style:gap="{gap}px">{@render children()}</div>
  </div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div onclickcapture={tap}><Nav /></div>
  <Toast />
</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: none; color: var(--ink); overflow: hidden; }
  dialog::backdrop { background: none; }
  .slide { position: absolute; inset: 0 0 var(--nav); overflow: hidden auto; overscroll-behavior: contain; display: flex; flex-direction: column; background: var(--bg); padding-top: env(safe-area-inset-top); }
  header { flex: none; height: 60px; padding: 0 20px 0 8px; display: flex; align-items: center; gap: 4px; }
  header button { width: 44px; height: 44px; padding: 0; display: grid; place-items: center; }
  h1 { font-size: 1.25rem; line-height: 1.4; }
  .in { flex: 1 0 auto; padding: 4px 20px 16px; display: flex; flex-direction: column; }
  @media (min-width: 900px) {
    .slide { inset: 0 0 0 216px; padding: var(--s4) calc(var(--s6) - 20px); }
    .slide > * { width: 100%; max-width: 660px; }
  }
</style>
