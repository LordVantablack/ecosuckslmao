<script lang="ts">
  import { canManage, cleanDetails, hostOf, label, sizeText, spaced, whenOf, type Details } from '../core/resources'
  import { decideResource, editResource, fileUrl, reportResource, resourceReports, withdraw } from '../data/remote'
  import { store } from '../data/store.svelte'
  import { recheck } from '../data/upload'
  import Sheet from '../ui/Sheet.svelte'
  import DetailsForm from './DetailsForm.svelte'
  let { id, onclose }: { id: string; onclose: () => void } = $props()

  const r = $derived(store.resources.find((x) => x.id === id))
  const manage = $derived(!!r && !!store.me && canManage(store.me, r))
  let mode = $state<'' | 'report' | 'edit' | 'remove' | 'back'>('')
  const mine = $derived(store.handling.mine.some((x) => x.id === id))
  if (store.me) store.loadHandling().catch(() => {})
  let checked = $state<{ text: string; bad: boolean } | null>(null)
  /** Runs while they read it. Links can't be checked this way. */
  function check() {
    if (!manage || !r || r.url || checked) return
    checked = { text: 'Checking the file…', bad: false }
    recheck(r).then((text) => (checked = { text, bad: false }), (e) => (checked = { text: e.message, bad: true }))
  }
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
      <div><p>{r.courses.map(spaced).join(', ')}</p><p>{whenOf(r)}</p><p class="soft">{r.url ? `Link to ${hostOf(r.url)}` : `PDF, ${sizeText(r.size!)}`}, added {new Date(r.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}{mine ? ' by you' : r.by ? ` by ${r.by}` : ''}</p></div>
      {#if checked}<p role="status" class={[checked.bad && 'err']}>{checked.text}</p>{/if}
      {#if reports.length}<div><h3>Reported problems</h3>{#each reports as x}<p>{x.reason}</p>{/each}</div>{/if}
      <div class="row">
        <a class="btn main link" href={fileUrl(r)} target="_blank" rel="noopener noreferrer" onclick={check}>Open</a>
        {#if mine}<button class="btn bad" onclick={() => (mode = 'back')}>Take back</button>{/if}
        {#if manage}
          {#if r.flags}<button class="btn" disabled={busy} onclick={() => go(() => store.handle(() => decideResource(r!, 'live')), 'Reports cleared.')}>It’s fine</button>{/if}
          <button class="btn" onclick={() => { d = { ...r!, courses: [...r!.courses] }; mode = 'edit' }}>Edit details</button>
          {#if !mine}<button class="btn bad" onclick={() => (mode = 'remove')}>Take down</button>{/if}
        {:else if store.me && !mine && !said && !mode}<button class="btn" onclick={() => (mode = 'report')}>Something’s wrong</button>{/if}
      </div>
      {#if mode === 'report'}<form class="stack" onsubmit={(e) => { e.preventDefault(); go(() => reportResource(r!.id, text), 'Thanks. The people who can fix it will see this.') }}><label>What’s wrong?<input id="rs-report" bind:value={text} maxlength="300" required autocomplete="off" placeholder="The link doesn’t open" /></label><button class="btn main" disabled={busy}>Send</button></form>{/if}
      {#if mode === 'remove'}<form class="stack" onsubmit={(e) => { e.preventDefault(); go(async () => { await store.handle(() => decideResource(r!, 'removed', text)); store.say('Taken down. You can put it back for 30 days.'); onclose() }) }}><label>Why? The person who added it sees this.<input id="rs-why" bind:value={text} maxlength="200" required autocomplete="off" /></label><button class="btn main" disabled={busy}>Take down for everyone</button></form>{/if}
      {#if mode === 'back'}<p>This deletes it for everyone, and it can’t be undone.</p><div class="row"><button class="btn bad" disabled={busy} onclick={() => go(async () => { await store.takeBack(r!); store.say('Taken back'); onclose() })}>Yes, take it back</button><button class="btn" onclick={() => (mode = '')}>Keep it</button></div>{/if}
    {/if}
    {#if error}<p role="alert" class="err">{error}</p>{/if}
    {#if said}<p role="status">{said}</p>{/if}
  {:else}<p class="soft">This has been taken down.</p>{/if}
</Sheet>

<style>
  h3 { font-size: var(--t-small); font-weight: 400; color: var(--ink-soft); }
  .link { display: inline-grid; place-items: center; text-decoration: none; }
  .err { color: var(--bad); }
</style>
