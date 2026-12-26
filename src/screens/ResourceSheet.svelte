<script lang="ts">
  import { canManage, cleanDetails, hostOf, label, sizeText, spaced, whenOf, type Details } from '../core/resources'
  import { decideResource, editResource, fileUrl, reportResource, resourceReports } from '../data/remote'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import DetailsForm from './DetailsForm.svelte'
  let { id, onclose }: { id: string; onclose: () => void } = $props()

  const r = $derived([...store.resources, ...store.handling.waiting].find((x) => x.id === id))
  const manage = $derived(!!r && !!store.me && canManage(store.me, r))
  let mode = $state<'' | 'report' | 'edit' | 'remove'>('')
  let text = $state('')
  let d = $state<Partial<Details>>({})
  let said = $state('')
  let error = $state('')
  let busy = $state(false)
  let reports = $state.raw<{ reason: string }[]>([])
  $effect(() => { if (manage && r?.flags) resourceReports(r.id).then((l) => (reports = l), () => {}); else reports = [] })

  async function go(run: () => Promise<unknown>, done = '') {
    busy = true; error = ''
    try { await run(); mode = ''; text = ''; said = done } catch (e) { error = (e as Error).message }
    busy = false
  }
  const save = () => go(async () => {
    const c = cleanDetails(d, new Date())
    if (typeof c === 'string') throw new Error(c)
    await store.handle(() => editResource(r!, c))
  }, 'Saved.')
</script>

<Sheet title={r ? label(r) : 'No longer here'} {onclose}>
  {#if r}
    {#if mode === 'edit'}
      <DetailsForm bind:d id="fix" />
      <div class="row"><button class="btn main" disabled={busy} onclick={save}>Save</button><button class="btn" onclick={() => (mode = '')}>Cancel</button></div>
    {:else}
      <div><p>{r.courses.map(spaced).join(', ')}</p><p>{whenOf(r)}</p><p class="soft">{r.url ? `Link to ${hostOf(r.url)}` : `PDF, ${sizeText(r.size!)}`}, added {new Date(r.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p></div>
      {#if reports.length}<div><h3>Reported problems</h3>{#each reports as x}<p>{x.reason}</p>{/each}</div>{/if}
      <div class="row">
        <a class="btn main link" href={fileUrl(r)} target="_blank" rel="noopener noreferrer">Open</a>
        {#if manage}
          {#if r.flags}<button class="btn" disabled={busy} onclick={() => go(() => store.handle(() => decideResource(r!, 'live')), 'Reports cleared.')}>It’s fine</button>{/if}
          <button class="btn" onclick={() => { d = { ...r!, courses: [...r!.courses] }; mode = 'edit' }}>Edit details</button>
          <button class="btn bad" onclick={() => (mode = 'remove')}>Remove</button>
        {:else if store.me && !said && !mode}<button class="btn" onclick={() => (mode = 'report')}>Something’s wrong</button>{/if}
      </div>
      {#if mode === 'report'}<form class="stack" onsubmit={(e) => { e.preventDefault(); go(() => reportResource(r!.id, text), 'Thanks. The people who can fix it will see this.') }}><label>What’s wrong?<input id="rs-report" bind:value={text} maxlength="300" required autocomplete="off" placeholder="The link doesn’t open" /></label><button class="btn main" disabled={busy}>Send</button></form>{/if}
      {#if mode === 'remove'}<form class="stack" onsubmit={(e) => { e.preventDefault(); go(async () => { await store.handle(() => decideResource(r!, 'removed', text)); store.say('Removed. You can put it back for 30 days.'); onclose() }) }}><label>Why? The person who added it sees this.<input id="rs-why" bind:value={text} maxlength="200" required autocomplete="off" /></label><button class="btn main" disabled={busy}>Remove for everyone</button></form>{/if}
    {/if}
    {#if error}<p role="alert" class="err">{error}</p>{/if}
    {#if said}<p role="status">{said}</p>{/if}
  {:else}<p class="soft">Someone removed this.</p>{/if}
</Sheet>

<style>
  h3 { font-size: var(--t-small); font-weight: 400; color: var(--ink-soft); }
  .link { display: inline-grid; place-items: center; text-decoration: none; }
  .err { color: var(--bad); }
</style>
