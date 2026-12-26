<script lang="ts">
  import { label, spaced, whenOf, type Handled } from '../core/resources'
  import { decideResource } from '../data/remote'
  import { store } from '../data/store.svelte'
  import Icon from '../ui/Icon.svelte'
  import ResourceRow from './ResourceRow.svelte'
  /** Reported uploads, and ones taken down, for people who look after a course. Shows nothing to anyone else. `course` narrows it to one. */
  let { course = '' }: { course?: string } = $props()

  const here = (l: Handled[]) => (course ? l.filter((r) => r.courses.includes(course)) : l)
  const reported = $derived(here(store.handling.reported))
  const gone = $derived(here(store.handling.gone))
  const role = $derived(!!store.me && (store.me.admin || store.me.roles.length > 0))
  let error = $state('')
  let busy = $state(false)
  let back = $state('')
  let why = $state('')
  $effect(() => { if (role) store.loadHandling().catch((e) => (error = e.message)) })

  async function restore(ev: SubmitEvent, r: Handled) {
    ev.preventDefault()
    busy = true; error = ''
    try { await store.handle(() => decideResource(r, 'live', why)); back = why = ''; store.say('Put back') } catch (e) { error = (e as Error).message }
    busy = false
  }
</script>

{#if role && (!course || reported.length || gone.length)}
  <div class="stack">
    <h2>Reported notes and papers{reported.length ? ` (${reported.length})` : ''}</h2>
    {#if reported.length}<p class="soft">Tap Reported to see what’s wrong, then fix it, take it down, or say it’s fine.</p><ul>{#each reported as r (r.id)}<ResourceRow {r} codes />{/each}</ul>
    {:else}<p class="soft">Nothing right now.</p>{/if}
    {#if error}<p role="alert" class="error"><Icon name="alert" /><span>{error}</span></p>{/if}
    {#if gone.length}<details><summary>Taken down lately ({gone.length})</summary><ul>{#each gone as r (r.id)}
      <li><div class="one"><span>{label(r)}<br /><span class="small soft">{r.courses.map(spaced).join(', ')}, {whenOf(r)}, from {r.by}. {r.reason}</span></span><button class="btn" onclick={() => { back = back === r.id ? '' : r.id; why = '' }}>Put back</button></div>
        {#if back === r.id}<form class="stack" onsubmit={(e) => restore(e, r)}><label>Why? This goes in the change log.<input id="rp-why" bind:value={why} maxlength="200" required autocomplete="off" /></label><button class="btn main" disabled={busy}>Put it back for everyone</button></form>{/if}</li>{/each}</ul></details>{/if}
  </div>
{/if}

<style>
  ul { margin: 0; padding: 0; list-style: none; }
  li { padding: var(--s2) 0; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; }
  .one { display: flex; justify-content: space-between; align-items: center; gap: var(--s3); } .one .btn { flex: none; }
  form { padding-block: var(--s2); }
  summary { min-height: var(--tap); display: flex; align-items: center; cursor: pointer; color: var(--ink-soft); }
</style>
