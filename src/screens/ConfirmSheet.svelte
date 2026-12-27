<script lang="ts">
  import Sheet from '../ui/Sheet.svelte'
  import { raise } from '../ui/Toast.svelte'
  import Notice from './Notice.svelte'
  /** Asks before something goes for good, or for everyone. Anything `onyes` throws is shown here. What can be undone doesn't need it. */
  let { title, text, yes, onyes, onclose }: { title: string; text: string; yes: string; onyes: () => Promise<unknown>; onclose: () => void } = $props()
  let error = $state('')
  let busy = $state(false)
  async function go() {
    busy = true; error = ''
    try { await onyes(); onclose() } catch (e) { error = (e as Error).message }
    busy = false
  }
</script>

<Sheet {title} {onclose}>
  <p>{text}</p>
  {#if error}<Notice>{error}</Notice>{/if}
  <div {@attach raise(80)}><button class="btn" onclick={onclose}>Keep it</button><button class="btn main" disabled={busy} onclick={go}>{yes}</button></div>
</Sheet>

<style>
  p { line-height: 1.4; } div { display: flex; gap: 10px; } .btn { flex: 1; min-height: 52px; font-size: var(--t-body); line-height: 1.2; }
</style>
