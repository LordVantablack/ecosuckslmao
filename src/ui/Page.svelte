<script lang="ts">
  import type { Snippet } from 'svelte'
  import Toast from './Toast.svelte'
  /** A whole screen on top of the current one. The phone's back button closes it. */
  let { title, above = '', onclose, children }: { title: string; above?: string; onclose: () => void; children: Snippet } = $props()
  let el: HTMLDialogElement
  $effect(() => { el.showModal() })
</script>

<dialog bind:this={el} aria-label={title} {onclose}>
  <div class="in">
    <button class="btn" onclick={() => el.close()}>Back</button>
    <header>{#if above}<p class="num">{above}</p>{/if}<h1>{title}</h1></header>
    {@render children()}
  </div>
  <Toast low />
</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: var(--bg); color: var(--ink); overflow-y: auto; overscroll-behavior: contain; }
  .in { max-width: 620px; margin: 0 auto; padding: calc(var(--s3) + env(safe-area-inset-top)) var(--s4) calc(var(--s6) + env(safe-area-inset-bottom)); display: grid; gap: var(--s5); justify-items: stretch; }
  .in > .btn { justify-self: start; }
  h1 { font-size: 1.75rem; line-height: 1.15; overflow-wrap: anywhere; }
  header p { font-weight: 700; }
</style>
