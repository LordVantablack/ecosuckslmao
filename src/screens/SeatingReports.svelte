<script lang="ts">
  import { spaced } from '../core/resources'
  import type { ReportedSeating } from '../core/seating'
  import { keepSeating, removeSeating, reportedSeating, seatingUrl } from '../data/remote'
  import { store } from '../data/store.svelte'
  /** Reported seating plans, for reps, presidents and the owner. Shows nothing when there are none. */
  const role = $derived(!!store.me && (store.me.admin || store.me.roles.length > 0))
  let list = $state.raw<ReportedSeating[]>([])
  let error = $state('')
  let busy = $state(false)
  async function go(run: () => Promise<unknown>) {
    busy = true; error = ''
    try { await run(); list = await reportedSeating() } catch (e) { error = (e as Error).message }
    busy = false
  }
  $effect(() => { if (role) go(async () => {}) })
</script>

{#if role && (list.length || error)}
  <div class="stack">
    <h2>Reported seating plans</h2>
    {#each list as s (s.id)}
      <div class="stack">
        <p><b>{spaced(s.course)}</b>, <a href={seatingUrl(s.id)} target="_blank" rel="noopener">{s.name}</a><br /><span class="small soft">Added by {s.by}</span></p>
        {#each s.reports ?? [] as r}<p>{r}</p>{/each}
        <div class="row"><button class="btn bad" disabled={busy} onclick={() => go(() => removeSeating(s.id))}>Remove</button><button class="btn" disabled={busy} onclick={() => go(() => keepSeating(s.id))}>It’s fine, keep it</button></div>
      </div>
    {/each}
    {#if error}<p role="alert" class="err">{error}</p>{/if}
  </div>
{/if}

<style>
  p { overflow-wrap: anywhere; } a { color: var(--accent); } .err { color: var(--bad); }
</style>
