<script lang="ts">
  import { RATES, WHY_MAX, termName, type QueuedReview } from '../core/reviews'
  import { managed } from '../core/roles'
  import { decide, reviewQueue } from '../data/remote'
  import { store } from '../data/store.svelte'

  // The server decides who sees what. This only saves asking for people who can't approve anything.
  const can = $derived(!!store.me && managed(store.me)?.length !== 0)
  let list = $state.raw<QueuedReview[] | null>(null)
  let error = $state('')
  let busy = $state(false)
  let turning = $state<{ id: string; why: string } | null>(null)
  async function load() { try { list = await reviewQueue() } catch (e) { error = (e as Error).message } }
  $effect(() => { if (can) load() })

  const groups = $derived([
    ['Waiting', list?.filter((r) => r.state === 'waiting') ?? []],
    ['Reported', list?.filter((r) => r.state === 'shown') ?? []],
    ['Turned down', list?.filter((r) => r.state === 'turned-down') ?? []],
  ] as const)
  async function act(r: QueuedReview, choice: Parameters<typeof decide>[1], why = '') {
    busy = true; error = ''
    try {
      await decide(r, choice, why)
      turning = null
      store.say({ approve: 'Approved. Everyone can see it now.', reject: 'Turned down', hide: 'Hidden', keep: 'Kept, and the reports are cleared' }[choice])
    } catch (e) { error = (e as Error).message }
    await load()
    busy = false
  }
</script>

{#if can && list}
  <div class="stack">
    <h2>Course reviews</h2>
    {#if !list.length}<p class="soft">Nothing to check.</p>{/if}
    {#if error}<p role="alert" class="err">{error}</p>{/if}
    {#each groups as [name, l]}
      {#if l.length}
        <h3>{name} ({l.length})</h3>
        <ul>
          {#each l as r (r.id)}
            <li class="stack">
              <div>
                <p><b>{r.course.replace(/^([A-Z]+)([A-Z]\d)/, '$1 $2')}</b>, {r.stars} out of 5, would {r.again ? '' : 'not '}take it again</p>
                <p class="small">{r.by ? `${r.by.name}, ${r.by.id}` : 'Anonymous'}</p>
                {#if RATES.some(([k]) => r[k])}<p class="small soft num">{RATES.filter(([k]) => r[k]).map(([k, t]) => `${t} ${r[k]}`).join(' · ')}</p>{/if}
                {#if r.prof || r.term}<p class="small soft">{[r.prof, r.term && termName(r.term)].filter(Boolean).join(' · ')}</p>{/if}
                {#if r.text}<p class="text">{r.text}</p>{/if}
                {#if r.why}<p class="small soft">Reason: {r.why}</p>{/if}
                {#each r.reports as t}<p class="small">Reported: {t}</p>{/each}
              </div>
              {#if turning?.id === r.id}
                <form class="stack" onsubmit={(e) => { e.preventDefault(); act(r, r.state === 'waiting' ? 'reject' : 'hide', turning!.why) }}>
                  <label>Why? The person who wrote it sees this<input id="rq-why" bind:value={turning.why} maxlength={WHY_MAX} required autocomplete="off" /></label>
                  <div class="row"><button class="btn bad" disabled={busy}>{r.state === 'waiting' ? 'Turn down' : 'Hide'}</button><button type="button" class="btn" onclick={() => (turning = null)}>Cancel</button></div>
                </form>
              {:else}
                <div class="row">
                  {#if r.state === 'shown'}<button class="btn" disabled={busy} onclick={() => act(r, 'keep')}>Keep it</button>
                  {:else}<button class="btn" disabled={busy} onclick={() => act(r, 'approve')}>Approve</button>{/if}
                  {#if r.state !== 'turned-down'}<button class="btn bad" disabled={busy} onclick={() => (turning = { id: r.id, why: '' })}>{r.state === 'waiting' ? 'Turn down' : 'Hide'}</button>{/if}
                </div>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    {/each}
  </div>
{/if}

<style>
  .err { color: var(--bad); }
  h3 { font-size: var(--t-small); font-weight: 400; color: var(--ink-soft); }
  ul { margin: 0; padding: 0; list-style: none; }
  li { padding: var(--s3) 0; border-bottom: 1px solid var(--line); }
  .text { margin-top: var(--s2); white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
