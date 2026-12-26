<script lang="ts">
  import type { Snippet } from 'svelte'
  import Toast from './Toast.svelte'
  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props()
  let el: HTMLDialogElement
  $effect(() => { el.showModal() })
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={el} aria-label={title} {onclose} onclick={(e) => e.target === el && el.close()}>
  <div class="in">
    <header><h2>{title}</h2><button class="btn" onclick={() => el.close()}>Close</button></header>
    {@render children()}
  </div>
  <Toast low />
</dialog>

<style>
  dialog { position: fixed; inset: auto 0 0; margin: 0 auto; width: 100%; max-width: 520px; max-height: 92dvh; padding: 0; border: 0; border-radius: var(--r3) var(--r3) 0 0; background: var(--bg); color: var(--ink); overscroll-behavior: contain; animation: up var(--move); }
  dialog::backdrop { background: rgb(0 0 0 / 0.45); }
  .in { padding: var(--s4) var(--s4) calc(var(--s5) + env(safe-area-inset-bottom)); display: grid; gap: var(--s4); }
  header { display: flex; justify-content: space-between; align-items: center; gap: var(--s3); }
  @keyframes up { from { transform: translateY(40%); opacity: 0; } }
  @media (min-width: 900px) { dialog { inset: 0; margin: auto; border-radius: var(--r3); height: fit-content; } }
</style>
