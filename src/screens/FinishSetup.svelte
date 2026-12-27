<script lang="ts">
  import { layer } from '../ui/layer'
  import Setup from './Setup.svelte'
  /** Setup again, over the app, for someone who put it off. The phone's back button leaves it for later. */
  let { onclose }: { onclose: () => void } = $props()
  let el = $state<HTMLDialogElement>()
</script>

<dialog bind:this={el} aria-label="Finish setup" {@attach layer(() => onclose())}>{#if el}<Setup over={el} {onclose} />{/if}</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: none; color: var(--ink); overflow: hidden auto; overscroll-behavior: contain; outline: 0; }
  dialog::backdrop { background: none; }
</style>
