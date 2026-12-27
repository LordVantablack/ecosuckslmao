<script lang="ts">
  import type { Seating } from '../core/seating'
  import { prepare } from '../data/files'
  import ConfirmSheet from './ConfirmSheet.svelte'
  import { addSeating, flagSeating, removeSeating, seatingOf, seatingUrl } from '../data/remote'
  /** Seating plans for one exam, by the key from seatingKey. Anyone signed in can add one. */
  let { of }: { of: string } = $props()

  let list = $state.raw<Seating[] | null>(null)
  let error = $state('')
  let said = $state('')
  let busy = $state(false)
  let gone = $state<Seating | null>(null)
  async function drop(id: string) { await removeSeating(id); list = await seatingOf(of); said = 'Removed for everyone.' }
  let wrong = $state<{ id: string; reason: string } | null>(null)
  async function go(run: () => Promise<unknown>) {
    busy = true; error = said = ''
    try { await run(); list = await seatingOf(of) } catch (e) { error = (e as Error).message }
    busy = false
  }
  $effect(() => { void of; go(async () => {}) })
  const add = (el: HTMLInputElement) => go(async () => {
    const files = [...(el.files ?? [])]
    el.value = ''
    for (const f of files) { const p = await prepare(f); await addSeating(of, p.name, p.blob) }
  })
</script>

<div class="stack">
  <h3>Seating plans</h3>
  {#if list}
    {#if list.length}<ul>{#each list as s (s.id)}
      <li>
        <a href={seatingUrl(s.id)} target="_blank" rel="noopener">{s.name}</a><span class="small soft">Added by {s.mine ? 'you' : s.by}</span>
        {#each s.reports ?? [] as r}<p class="small">Reported: {r}</p>{/each}
        {#if wrong?.id === s.id}<form class="stack" onsubmit={(e) => { e.preventDefault(); go(async () => { await flagSeating(s.id, wrong!.reason); wrong = null; said = 'Thanks. Someone will check it.' }) }}><label>What’s wrong?<input id="st-why" bind:value={wrong.reason} maxlength="300" required autocomplete="off" /></label><button class="btn" disabled={busy}>Send</button></form>
        {:else}<button class="small soft" disabled={busy} onclick={() => (s.mine || s.reports ? (gone = s) : (wrong = { id: s.id, reason: '' }))}>{s.mine || s.reports ? 'Remove' : 'Something’s wrong'}</button>{/if}
      </li>
    {/each}</ul>{:else}<p class="soft">None yet.</p>{/if}
    <label class="btn up">{busy ? 'Adding…' : 'Add a seating plan'}<input id="st-file" type="file" accept="image/*,.pdf,application/pdf" multiple disabled={busy} onchange={(e) => add(e.currentTarget)} /></label>
    <p class="small soft">Everyone signed in can open these and see who added them. They’re deleted a day after the exam.</p>
  {/if}
  {#if said}<p role="status">{said}</p>{/if}
  {#if error}<p role="alert" class="err">{error}</p>{/if}
</div>
{#if gone}<ConfirmSheet title="Remove {gone.name}?" text="It’s deleted for everyone, and this can’t be undone." yes="Remove for everyone" onyes={() => drop(gone!.id)} onclose={() => (gone = null)} />{/if}

<style>
  h3 { font-size: var(--t-small); font-weight: 400; color: var(--ink-soft); }
  ul { margin: 0; padding: 0; list-style: none; } li { display: grid; justify-items: start; padding: var(--s2) 0; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; } li form { width: 100%; } li button.small { min-height: var(--tap); padding: 0; text-decoration: underline; }
  a { color: var(--accent); }
  .up { display: grid; place-items: center; position: relative; font-size: 1rem; color: var(--ink); cursor: pointer; } .up input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; } .up:focus-within { outline: 3px solid var(--accent); outline-offset: 2px; }
  .err { color: var(--bad); }
</style>
