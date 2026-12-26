<script lang="ts">
  import { cleanDetails, hostOf, label, sizeText, spaced, whenOf, type Details, type Handled } from '../core/resources'
  import { decideResource, editResource, fileUrl } from '../data/remote'
  import { store } from '../data/store.svelte'
  import { recheck } from '../data/upload'
  import DetailsForm from './DetailsForm.svelte'
  import ResourceRow from './ResourceRow.svelte'
  /** Uploads this person can approve or fix. Shows nothing to anyone else. `course` narrows it to one. */
  let { course = '' }: { course?: string } = $props()

  const here = (l: Handled[]) => (course ? l.filter((r) => r.courses.includes(course)) : l)
  const waiting = $derived(here(store.handling.waiting))
  const reported = $derived(here(store.handling.reported))
  const gone = $derived(here(store.handling.gone))
  const role = $derived(!!store.me && (store.me.admin || store.me.roles.length > 0))
  let error = $state('')
  let busy = $state(false)
  let checks = $state<Record<string, { text: string; bad: boolean }>>({})
  let doing = $state<{ id: string; what: 'edit' | 'reject' } | null>(null)
  let why = $state('')
  let d = $state<Partial<Details>>({})
  $effect(() => { if (role) store.loadHandling().catch((e) => (error = e.message)) })

  async function go(run: () => Promise<unknown>) {
    busy = true; error = ''
    try { await run(); doing = null; why = '' } catch (e) { error = (e as Error).message }
    busy = false
  }
  /** Runs while they read it. Links can't be checked this way. */
  function check(r: Handled) {
    if (checks[r.id]) return
    checks[r.id] = { text: r.url ? 'Opened. Make sure it’s what it says, and that everyone can see it.' : 'Checking the file…', bad: false }
    if (!r.url) recheck(r).then((text) => (checks[r.id] = { text, bad: false }), (e) => (checks[r.id] = { text: e.message, bad: true }))
  }
  const save = (r: Handled) => go(async () => {
    const c = cleanDetails(d, new Date())
    if (typeof c === 'string') throw new Error(c)
    await store.handle(() => editResource(r, c))
  })
</script>

{#if role && (!course || waiting.length || reported.length)}
  <div class="stack">
    <h2>Waiting for approval{waiting.length ? ` (${waiting.length})` : ''}</h2>
    {#if error}<p role="alert" class="err">{error}</p>{/if}
    {#each waiting as r (r.id)}
      <div class="one stack">
        {#if doing?.id === r.id && doing.what === 'edit'}
          <DetailsForm bind:d id="ap" />
          <div class="row"><button class="btn main" disabled={busy} onclick={() => save(r)}>Save</button><button class="btn" onclick={() => (doing = null)}>Cancel</button></div>
        {:else}
          <div><p><b>{label(r)}</b></p><p>{r.courses.map(spaced).join(', ')}, {whenOf(r)}</p><p class="small soft">From {r.by} · {r.url ? hostOf(r.url) : `${r.pages ?? '?'} pages, ${sizeText(r.size!)}`}</p></div>
          {#if checks[r.id]}<p class={['small', checks[r.id]!.bad && 'err']} role="status">{checks[r.id]!.text}</p>{/if}
          <div class="row">
            <a class={['btn link', !checks[r.id] && 'main']} href={fileUrl(r)} target="_blank" rel="noopener noreferrer" onclick={() => check(r)}>Open it</a>
            {#if checks[r.id]}<button class="btn main" disabled={busy || checks[r.id]!.bad} onclick={() => go(() => store.handle(() => decideResource(r, 'live')))}>Approve</button>{/if}
            <button class="btn" onclick={() => { d = { ...r, courses: [...r.courses] }; doing = { id: r.id, what: 'edit' } }}>Fix details</button>
            <button class="btn bad" onclick={() => { why = ''; doing = { id: r.id, what: 'reject' } }}>Turn down</button>
          </div>
          {#if doing?.id === r.id}<form class="stack" onsubmit={(e) => { e.preventDefault(); go(() => store.handle(() => decideResource(r, 'rejected', why))) }}><label>Why? {r.by} sees this.<input id="ap-why" bind:value={why} maxlength="200" required autocomplete="off" placeholder="Half the pages are blurry" /></label><button class="btn main" disabled={busy}>Turn down</button></form>{/if}
        {/if}
      </div>
    {:else}<p class="soft">Nothing right now.</p>{/each}
    {#if reported.length}<h2>Reported</h2><ul>{#each reported as r (r.id)}<ResourceRow {r} codes />{/each}</ul>{/if}
    {#if gone.length && !course}<details><summary>Turned down or removed lately</summary><ul>{#each gone as r (r.id)}<li><span>{label(r)}<br /><span class="small soft">{r.courses.map(spaced).join(', ')}, {whenOf(r)}. {r.reason}</span></span><button class="btn" disabled={busy} onclick={() => go(() => store.handle(() => decideResource(r, 'live')))}>Put it up</button></li>{/each}</ul></details>{/if}
  </div>
{/if}

<style>
  .one { border: 2px solid var(--ink); padding: var(--s3); overflow-wrap: anywhere; }
  .link { display: inline-grid; place-items: center; text-decoration: none; } .link:not(.main) { color: var(--ink); }
  .err { color: var(--bad); }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; justify-content: space-between; align-items: center; gap: var(--s3); padding: var(--s2) 0; border-bottom: 1px solid var(--line); } li .btn { flex: none; }
  summary { min-height: var(--tap); display: flex; align-items: center; cursor: pointer; color: var(--ink-soft); }
</style>
