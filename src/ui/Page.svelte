<script lang="ts">
  import type { Snippet } from 'svelte'
  import { layer } from './layer'
  import { page } from './motion'
  import Icon from './Icon.svelte'
  import Toast from './Toast.svelte'
  /** A whole screen on top of the current one. Back, the phone's back button and a back swipe all close it. */
  let { title, above = '', kind, onclose, top, children }: { title: string; above?: string; /** colours the top */ kind?: 'class' | 'eval' | 'reminder'; onclose: () => void; /** draws the top itself, with its own way back */ top?: Snippet; children: Snippet } = $props()
</script>

<dialog aria-label={title} {@attach layer(() => onclose())} in:page|global out:page|global>
  <div class={['in', top && 'bare']}>
    {#if top}{@render top()}{:else}<div class={['top', kind]}>
      <button class="btn back" onclick={onclose}><Icon name="back" size={20} weight={2.5} />Back</button>
      <header>{#if above}<p class="num">{above}</p>{/if}<h1>{title}</h1></header>
    </div>{/if}
    {@render children()}
  </div>
  <Toast low />
</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: var(--bg); color: var(--ink); overflow-y: auto; overscroll-behavior: contain; }
  dialog::backdrop { background: none; }
  .in { max-width: 620px; margin: 0 auto; padding: 0 var(--s5) calc(var(--s6) + env(safe-area-inset-bottom)); display: grid; gap: var(--s5); justify-items: stretch; }
  .bare { min-height: 100%; grid-template-rows: auto 1fr; gap: 0; padding-bottom: calc(var(--s5) + env(safe-area-inset-bottom)); }
  .top { display: grid; gap: var(--s5); margin-inline: calc(-1 * var(--s5)); padding: calc(var(--s3) + env(safe-area-inset-top)) var(--s5) 0; }
  .top:is(.class, .eval, .reminder) { padding-bottom: var(--s5); }
  .top:is(.class, .eval, .reminder) :is(.back, p) { background: none; color: inherit; }
  .back { justify-self: start; display: flex; align-items: center; gap: 6px; padding-inline-start: 10px; }
  h1 { overflow-wrap: anywhere; }
  header p { font-weight: 700; color: var(--ink-soft); }
</style>
