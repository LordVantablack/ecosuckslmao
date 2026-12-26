<script lang="ts">
  import { flip } from 'svelte/animate'
  import { branchesOf, byDay, teams, type Seat, type Team as TeamOf } from '../core/people'
  import { ACTIONS, type LogEntry } from '../core/roles'
  import { spaced } from '../core/resources'
  import { niceName } from '../core/setup'
  import { log, people, type Appointed } from '../data/remote'
  import { store } from '../data/store.svelte'
  import Page from '../ui/Page.svelte'
  import Tray from '../ui/Tray.svelte'
  import { fade, grow, shuffle } from '../ui/motion'
  import AddPerson from './AddPerson.svelte'
  import MoreRow from './MoreRow.svelte'
  import Notice from './Notice.svelte'
  import Team from './Team.svelte'
  let { onclose }: { onclose: () => void } = $props()

  const admin = store.me!.admin
  const only = branchesOf(store.me!)
  let part = $state<'people' | 'log'>('people')
  let list = $state.raw<Appointed[] | null>(null)
  let error = $state('')
  let picked = $state('')
  let adding = $state.raw<{ role: Seat; value: string } | null>(null)
  const all = $derived(list ? teams(list, only) : [])
  /** A president has one branch, so it's shown straight away. */
  const single = $derived(!admin && all.length === 1 ? all[0]! : null)
  const team = $derived(all.find((t) => t.value === picked))
  const empty = $derived(all.filter((t) => !t.seats.president))
  const load = async () => { list = await people(); await fresh() }

  let entries = $state.raw<LogEntry[] | null>(null)
  let more = $state(false)
  let branch = $state('')
  let busy = $state(false)
  async function fresh() { const b = branch; const l = await log(0, b); if (b === branch) { entries = l.log; more = l.more } }
  async function go(run: () => Promise<unknown>) {
    busy = true; error = ''
    try { await run() } catch (e) { error = (e as Error).message }
    busy = false
  }
  go(load)
  const older = () => go(async () => { const l = await log(entries!.at(-1)!.id, branch); entries = [...entries!, ...l.log]; more = l.more })

  const about = (t: TeamOf<Appointed>) => {
    const p = t.seats.president, n = +!!t.seats.rep1 + +!!t.seats.rep2
    if (!p && !n) return 'Nobody yet'
    return `${p ? (p.name ? niceName(p.name) : p.email) : 'Nobody yet'}, ${['no reps yet', 'and one rep', 'and both reps'][n]}`
  }
  const time = (at: number) => new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toUpperCase()
</script>

<Page title="People and change log" {onclose}>
  <Tray label="Show" options={[['people', single ? 'Branch' : 'People'], ['log', 'Change log']]} value={part} onpick={(v) => (part = v)} />
  {#if error}<Notice>{error}</Notice>{/if}

  {#key part}<div class="part" in:fade>
    {#if part === 'people'}
      {#if single}<h2 class="name">{single.name}</h2><Team team={single} onadd={(role) => (adding = { role, value: single.value })} onchange={load} />
      {:else if list}
        {#if empty.length}<div><h2>Need a president</h2><ul>{#each empty as t (t.value)}<li animate:flip={shuffle()} transition:grow><MoreRow title={t.name} sub={about(t)}>{#snippet end()}<button class="btn" aria-label="Add a president for {t.name}" onclick={() => (adding = { role: 'president', value: t.value })}>Add</button>{/snippet}</MoreRow></li>{/each}</ul></div>{/if}
        {#if all.length > empty.length}<div><h2>Set up</h2><ul>{#each all.filter((t) => t.seats.president) as t (t.value)}<li animate:flip={shuffle()} transition:grow><MoreRow title={t.name} sub={about(t)} onclick={() => (picked = t.value)} /></li>{/each}</ul></div>{/if}
      {:else if !error}<p class="soft" role="status">Loading…</p>{/if}
    {:else}
      {#if admin}<label>Branch<select id="log-branch" bind:value={branch} onchange={() => go(fresh)}><option value="">All branches</option>{#each all as t}<option value={t.value}>{t.name}</option>{/each}</select></label>{/if}
      {#if entries?.length}
        {#each byDay(entries) as d (d.day)}
          <div><h2>{d.day}</h2><ul>{#each d.entries as l (l.id)}<li class="entry"><time class="small soft num" datetime={new Date(l.at).toISOString()}>{time(l.at)}</time><span><b>{niceName(l.name)}</b> {ACTIONS[l.action] ?? l.action} {spaced(l.target)}{#if l.detail}<br /><span class="small soft">{l.detail}</span>{/if}</span></li>{/each}</ul></div>
        {/each}
        {#if more}<button class="btn" disabled={busy} onclick={older}>Show older</button>{/if}
      {:else if entries}<p class="soft">Nothing yet.</p>{/if}
      <p class="small soft">Everything done by people with a role{admin ? '' : ' in your branch'}. Nobody can edit or delete this.</p>
    {/if}
  </div>{/key}

  {#if team}<Page title={team.name} onclose={() => (picked = '')}><Team {team} onadd={(role) => (adding = { role, value: team.value })} onchange={load} /></Page>{/if}
  {#if adding}<AddPerson {...adding} onadded={load} onclose={() => (adding = null)} />{/if}
</Page>

<style>
  .part { display: grid; gap: var(--s5); }
  .name { font-size: var(--t-main); }
  ul { margin: 0; padding: 0; list-style: none; }
  .entry { display: flex; gap: var(--s3); padding: var(--s3) 0; border-bottom: 1px solid var(--line); line-height: 1.3; overflow-wrap: anywhere; }
  time { flex: none; width: 66px; line-height: 1.5; }
</style>
