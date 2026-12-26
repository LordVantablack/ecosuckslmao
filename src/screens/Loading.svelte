<script lang="ts">
  import { store } from '../data/store.svelte'
  /** Someone's first time on this device, and their account couldn't be reached. */
  let { onloaded }: { onloaded: () => void } = $props()
  let busy = $state(false)
  let error = $state('')
  async function again() {
    busy = true; error = ''
    try { await store.pull(); onloaded() } catch (e) { error = (e as Error).message }
    busy = false
  }
</script>

<section class="stack">
  <h1>We couldn’t load your account</h1>
  <p>You’re signed in. This only needs the internet once, and then the app opens without it.</p>
  <button class="btn main" disabled={busy} onclick={again}>{busy ? 'Trying…' : 'Try again'}</button>
  {#if error}<p role="alert">{error}</p>{/if}
</section>

<style>
  section { min-height: 90dvh; align-content: center; max-width: 420px; margin: 0 auto; padding: 0 20px; }
  .btn { min-height: 56px; }
</style>
