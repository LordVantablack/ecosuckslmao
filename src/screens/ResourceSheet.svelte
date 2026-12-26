<script lang="ts">
  import { canManage, cleanDetails, hostOf, label, sizeText, spaced, whenOf, type Details } from '../core/resources'
  import { decideResource, editResource, fileUrl, reportResource, resourceReports, withdraw } from '../data/remote'
  import { store } from '../data/store.svelte'
  import { recheck } from '../data/upload'
  import { loadTitles } from '../data/catalog'
  import { open } from '../data/open.svelte'
  import { grow } from '../ui/motion'
  import Icon from '../ui/Icon.svelte'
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
  let titles = $state.raw(new Map<string, string>())
  loadTitles().then((m) => (titles = m), () => {})
  const WRONG = ['Wrong course', 'Won’t open', 'Not study material', 'Shouldn’t be shared']
  let what = $state('')
  const head = $derived(!r ? 'No longer here' : mode === 'report' ? 'What’s wrong with it?' : mode === 'edit' ? 'Edit details' : mode === 'remove' ? 'Take it down?' : mode === 'back' ? 'Take it back?' : label(r))
</script>

<Sheet close title={head} {onclose}>
  {#if !r}<p class="soft">This has been taken down.</p>
  {:else if mode === 'edit'}
    <DetailsForm bind:d id="fix" />
    <div class="acts"><button class="btn" onclick={() => (mode = '')}>Cancel</button><button class="btn main" disabled={busy} onclick={save}>{busy ? 'Saving…' : 'Save'}</button></div>
  {:else if mode === 'report'}
    <form class="stack report" onsubmit={(e) => { e.preventDefault(); go(async () => { await reportResource(r!.id, [what, text.trim()].filter(Boolean).join('. ')); store.say('Reported. Whoever looks after this course will see it.'); onclose() }) }}>
      <div class="row">{#each WRONG as w}<button type="button" class="btn" aria-pressed={what === w} onclick={() => (what = what === w ? '' : w)}>{w}</button>{/each}</div>
      <label>Anything to add? (optional)<input id="rs-report" bind:value={text} maxlength="250" autocomplete="off" /></label>
      <p class="soft meta">The rep or president for this course sees this and can take the file down.</p>
      <button class="btn main" disabled={busy || (!what && !text.trim())}>{busy ? 'Sending…' : 'Send report'}</button>
    </form>
  {:else if mode === 'remove'}
    <form class="stack" onsubmit={(e) => { e.preventDefault(); go(async () => { await store.handle(() => decideResource(r!, 'removed', text)); store.say('Taken down. You can put it back for 30 days.'); onclose() }) }}>
      <label>Why? The person who added it sees this.<input id="rs-why" bind:value={text} maxlength="200" required autocomplete="off" /></label>
      <div class="acts"><button type="button" class="btn" onclick={() => (mode = '')}>Cancel</button><button class="btn main" disabled={busy}>Take down for everyone</button></div>
    </form>
  {:else if mode === 'back'}
    <p>This deletes it for everyone, and it can’t be undone.</p>
    <div class="acts"><button class="btn" onclick={() => (mode = '')}>Keep it</button><button class="btn main" disabled={busy} onclick={() => go(async () => { await store.takeBack(r!); store.say('Taken back'); onclose() })}>Take it back</button></div>
  {:else}
    <div class="facts"><p>{r.courses.map((c) => `${titles.get(c) ?? ''}${titles.get(c) ? ', ' : ''}${spaced(c)}`).join('; ')}</p><p>{whenOf(r)}</p>
      <p class="soft meta">{r.url ? `Link to ${hostOf(r.url)}` : `PDF, ${r.pages ? `${r.pages} ${r.pages === 1 ? 'page' : 'pages'}, ` : ''}${sizeText(r.size!)}`}. Added {new Date(r.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}{mine ? ' by you' : r.by ? ` by ${r.by}` : ''}.</p></div>
    {#if checked}<p role="status" class={[checked.bad && 'error']} transition:grow>{#if checked.bad}<Icon name="alert" />{/if}<span>{checked.text}</span></p>{/if}
    {#if reports.length}<div class="reports"><h3>Reported problems</h3>{#each reports as x}<p>{x.reason}</p>{/each}</div>{/if}
    <div class="list">
      <a class="btn main go" href={fileUrl(r)} target="_blank" rel="noopener noreferrer" onclick={check}>Open</a>
      {#if open.course !== r.courses[0]}<button class="btn" onclick={() => { open.course = r!.courses[0]!; onclose() }}>Go to the course page</button>{/if}
      {#if manage}
        {#if r.flags}<button class="btn" disabled={busy} onclick={() => go(() => store.handle(() => decideResource(r!, 'live')), 'Reports cleared.')}>It’s fine, clear the reports</button>{/if}
        <button class="btn" onclick={() => { d = { ...r!, courses: [...r!.courses] }; mode = 'edit' }}>Edit details</button>
        {#if !mine}<button class="btn" onclick={() => (mode = 'remove')}>Take down</button>{/if}
      {:else if store.me && !mine}<button class="btn" onclick={() => { text = what = ''; mode = 'report' }}>Report a problem</button>{/if}
      {#if mine}<button class="btn" onclick={() => (mode = 'back')}>Take back</button>{/if}
    </div>
  {/if}
  {#if error}<p role="alert" class="error" transition:grow><Icon name="alert" /><span>{error}</span></p>{/if}
  {#if said}<p role="status">{said}</p>{/if}
</Sheet>

<style>
  h3 { font-size: var(--t-small); font-weight: 600; } .reports { padding: var(--s3) var(--s4); background: var(--panel); }
  .facts { padding-bottom: 6px; line-height: 1.45; } .meta { margin-top: 6px; font-size: 0.9375rem; line-height: 1.35; }
  .report { gap: var(--s4); } .report .meta { margin-top: -4px; } .report .main { margin-top: var(--s1); } label { gap: 6px; font-weight: 600; } .report .row .btn { min-height: 44px; padding: 0 14px; font-size: 0.9375rem; }
  .btn { min-height: 52px; font-size: var(--t-body); }
  .list { display: grid; gap: 10px; }
  .go { display: grid; place-items: center; text-decoration: none; }
  .acts { display: flex; gap: 10px; } .acts .btn { flex: 1; }
</style>
