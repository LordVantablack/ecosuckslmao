<script lang="ts">
  import type { Seating } from '../../core/seating'
  import { prepare } from '../../data/files'
  import { addSeating, flagSeating, removeSeating, seatingOf, seatingUrl } from '../../data/remote'
  import { store } from '../../data/store.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Page from '../../ui/Page.svelte'
  import { grow } from '../../ui/motion'
  import { ago } from './ago'
  /** Seating plans for one exam, by the key from seatingKey. Anyone signed in can add one. */
  let { of, name, list = $bindable(), onclose }: { of: string; name: string; list: Seating[]; onclose: () => void } = $props()

  let error = $state('')
  let busy = $state(false)
  let wrong = $state<{ id: string; reason: string } | null>(null)
  async function go(run: () => Promise<unknown>, said = '') {
    busy = true; error = ''
    try { await run(); list = await seatingOf(of); if (said) store.say(said) } catch (e) { error = (e as Error).message }
    busy = false
  }
  const add = (el: HTMLInputElement) => {
    const files = [...(el.files ?? [])]
    el.value = ''
    return go(async () => { for (const f of files) { const p = await prepare(f); await addSeating(of, p.name, p.blob) } }, 'Added for everyone')
  }
  const newest = $derived(Math.max(...list.map((s) => s.at)))
</script>

<Page title="Seating plans" above={name} {onclose}>
  <div>
    {#each list as s (s.id)}
      <div class="plan" transition:grow>
        <a href={seatingUrl(s.id)} target="_blank" rel="noopener" class="press"><Icon name={s.type === 'application/pdf' ? 'doc' : 'photo'} /><span><b>{s.name}</b>{#if list.length > 1 && s.at === newest}<i>Newest</i>{/if}<br /><span class="soft">{s.mine ? 'You' : s.by}, {ago(s.at)}</span></span></a>
        {#if s.mine || s.reports}<button class="btn" disabled={busy} onclick={() => go(() => removeSeating(s.id), 'Removed')}>Remove</button>
        {:else}<button class="flag" aria-label="Report {s.name}" disabled={busy} onclick={() => (wrong = wrong?.id === s.id ? null : { id: s.id, reason: '' })}><Icon name="flag" size={22} /></button>{/if}
        {#each s.reports ?? [] as r}<p class="small">Reported: {r}</p>{/each}
        {#if wrong?.id === s.id}<form class="stack" transition:grow onsubmit={(e) => { e.preventDefault(); const w = wrong!; go(async () => { await flagSeating(w.id, w.reason); wrong = null }, 'Thanks. Someone will check it.') }}><label>What’s wrong with it?<input id="st-why" bind:value={wrong.reason} maxlength="300" required autocomplete="off" placeholder="It’s last year’s" /></label><button class="btn main" disabled={busy}>Send</button></form>{/if}
      </div>
    {:else}<p class="soft">None yet. If you have one, add it and everyone taking the exam will see it.</p>{/each}
  </div>
  <p class="soft">Only signed-in Goa students can open these, and they see who added them. They’re deleted a day after the exam, because they carry names and ID numbers.</p>
  {#if error}<p role="alert" class="error"><Icon name="alert" /><span>{error}</span></p>{/if}
  <label class="btn main up">{busy ? 'One moment…' : 'Add a seating plan'}<input id="st-file" type="file" accept="image/*,.pdf,application/pdf" multiple disabled={busy} onchange={(e) => add(e.currentTarget)} /></label>
</Page>

<style>
  .plan { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s2); border-bottom: 1px solid var(--line); } .plan > :is(form, p) { width: 100%; padding-bottom: var(--s3); }
  a { flex: 1; display: flex; gap: 14px; padding: var(--s4) 0; color: var(--ink); text-decoration: none; overflow-wrap: anywhere; } a b { font-size: var(--t-title); }
  i { margin-inline-start: var(--s2); padding: 2px 7px; background: var(--ink); color: var(--bg); font-size: 0.8125rem; font-style: normal; font-weight: 700; }
  .flag { width: var(--tap); height: var(--tap); padding: 0; display: grid; place-items: center; color: var(--ink-soft); }
  .up { display: grid; place-items: center; position: relative; min-height: 56px; font-size: 1.125rem; color: var(--bg); cursor: pointer; } .up input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; } .up:focus-within { outline: 3px solid var(--ink); outline-offset: 2px; }
</style>
