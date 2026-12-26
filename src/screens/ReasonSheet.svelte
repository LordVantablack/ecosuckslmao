<script lang="ts">
  import Sheet from '../ui/Sheet.svelte'
  import Notice from './Notice.svelte'
  /** Asks why before something is taken down. `onyes` gets the reason, and anything it throws is shown here. */
  let { title, reasons, note, yes, max = 200, onyes, onclose }: { title: string; reasons: string[]; note: string; yes: string; max?: number; onyes: (why: string) => Promise<unknown>; onclose: () => void } = $props()
  let picked = $state('')
  let line = $state('')
  let error = $state('')
  let busy = $state(false)
  const why = $derived([picked, line.trim()].filter(Boolean).join('. '))
  async function go(e: SubmitEvent) {
    e.preventDefault()
    if (!why) return void (error = 'Pick a reason, or write one.')
    busy = true; error = ''
    try { await onyes(why); onclose() } catch (err) { error = (err as Error).message }
    busy = false
  }
</script>

<Sheet {title} {onclose}>
  <form onsubmit={go}>
    <div class="row" role="group" aria-label="Reason">{#each reasons as r}<button type="button" class="btn" aria-pressed={picked === r} onclick={() => { picked = picked === r ? '' : r; error = '' }}>{r}</button>{/each}</div>
    <label>Add a line, if it helps<input id="why" bind:value={line} maxlength={max - 2 - Math.max(...reasons.map((r) => r.length))} autocomplete="off" enterkeyhint="done" /></label>
    <p class="small soft">{note}</p>
    {#if error}<Notice>{error}</Notice>{/if}
    <div class="two"><button type="button" class="btn" onclick={onclose}>Cancel</button><button class="btn main" disabled={busy}>{yes}</button></div>
  </form>
</Sheet>

<style>
  form { display: grid; gap: var(--s4); }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); }
</style>
