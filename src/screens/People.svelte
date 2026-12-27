<script lang="ts">
  import { flip } from 'svelte/animate'
  import { branchesOf, byDay, teams, told, type Team as TeamOf } from '../core/people'
  import type { LogEntry, Role } from '../core/roles'
  import { niceName } from '../core/setup'
  import { loadTitles } from '../data/catalog'
  import { log, people, type Appointed } from '../data/remote'
  import { store } from '../data/store.svelte'
  import Tray from '../ui/Tray.svelte'
  import { fade, grow, shuffle } from '../ui/motion'
  import AddPerson from './AddPerson.svelte'
  import Helpers from './Helpers.svelte'
  import MorePage from './MorePage.svelte'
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
  let adding = $state.raw<{ role: Role; value: string } | null>(null)
  const all = $derived(list ? teams(list, only) : [])
  /** A president has one branch, so it's shown straight away. */
  const single = $derived(!admin && all.length === 1 ? all[0]! : null)
  const team = $derived(all.find((t) => t.value === picked))
  const helpers = $derived((list ?? []).filter((p) => p.role === 'course'))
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
  let titles = $state.raw(new Map<string, string>())
  loadTitles().then((t) => (titles = t), () => {})
  const older = () => go(async () => { const l = await log(entries!.at(-1)!.id, branch); entries = [...entries!, ...l.log]; more = l.more })

  const about = (t: TeamOf<Appointed>) => {
    const p = t.seats.president, n = +!!t.seats.rep1 + +!!t.seats.rep2
    if (!p && !n) return 'Nobody yet'
    return `${p ? (p.name ? niceName(p.name) : p.email) : 'Nobody yet'}${['. No reps yet', '. One rep missing', ''][n]}`
  }
  const time = (at: number) => new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toUpperCase()
</script>

<MorePage title="People and change log" gap={20} {onclose}>
  <Tray label="Show" options={[['people', 'People'], ['log', 'Change log']]} value={part} onpick={(v) => (part = v)} />
  {#if error}<Notice>{error}</Notice>{/if}

  {#key part}<div class="part" style:gap="24px" in:fade>
    {#if part === 'people'}
      {#if single}<div class="one"><h2>{single.name}</h2><Team team={single} onadd={(role) => (adding = { role, value: single.value })} onchange={load} /></div>
      {:else if list}
        {#if empty.length}<div class="names"><h2>Need a president</h2><ul>{#each empty as t (t.value)}<li animate:flip={shuffle()} transition:grow><MoreRow title={t.name}>{#snippet end()}<button class="btn low" aria-label="Add a president for {t.name}" onclick={() => (adding = { role: 'president', value: t.value })}>Add</button>{/snippet}</MoreRow></li>{/each}</ul></div>{/if}
        {#if all.length > empty.length}<div class="names"><h2>Set up</h2><ul>{#each all.filter((t) => t.seats.president) as t (t.value)}<li animate:flip={shuffle()} transition:grow><MoreRow title={t.name} sub={about(t)} onclick={() => (picked = t.value)} /></li>{/each}</ul></div>{/if}
      {/if}
      {#if list && (admin || helpers.length)}<div class="names"><h2>One course each</h2><Helpers list={helpers} {titles} onchange={load} />{#if admin}<button class="btn low add" onclick={() => (adding = { role: 'course', value: '' })}>Add someone</button>{/if}</div>{/if}
    {:else}
      {#if admin}<div class="chips" role="group" aria-label="Whose changes">
        <button class="btn" aria-pressed={!branch} onclick={() => { branch = ''; go(fresh) }}>All branches</button>
        <span class="btn choose" aria-pressed={!!branch}>{all.find((t) => t.value === branch)?.name ?? 'Choose a branch'}<select id="log-branch" aria-label="Choose a branch" bind:value={branch} onchange={() => go(fresh)}><option value="">All branches</option>{#each all as t}<option value={t.value}>{t.name}</option>{/each}</select></span>
      </div>{/if}
      {#each byDay(entries ?? []) as d (d.day)}
        <div class="names"><h2>{d.day}</h2><ul>{#each d.entries as l (l.id)}{@const x = told(l, titles)}<li class="entry"><time class="num" datetime={new Date(l.at).toISOString()}>{time(l.at)}</time><div><span><b>{niceName(l.name)}</b> {x.what}</span>{#if x.why}<span class="small soft">{x.why}</span>{/if}</div></li>{/each}</ul></div>
      {:else}{#if entries}<p>Nothing yet.</p>{/if}{/each}
      {#if more}<button class="btn" disabled={busy} onclick={older}>Show older</button>{/if}
      <p class="note end">Nobody can edit or delete this.</p>
    {/if}
  </div>{/key}

  {#if team}<MorePage title={team.name} onclose={() => (picked = '')}><Team {team} onadd={(role) => (adding = { role, value: team.value })} onchange={load} /></MorePage>{/if}
  {#if adding}<AddPerson {...adding} onadded={load} onclose={() => (adding = null)} />{/if}
</MorePage>

<style>
  .part { flex: 1; display: flex; flex-direction: column; }
  .add { margin-top: 8px; }
  .one { display: grid; gap: 16px; }
  .one h2 { margin-bottom: -4px; font-size: 1.5rem; }
  .choose { position: relative; display: grid; place-items: center; }
  .choose select { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; }
  .choose:focus-within { outline: 3px solid var(--ink); outline-offset: 2px; }
  .entry { display: flex; gap: 12px; padding: 9px 0; overflow-wrap: anywhere; }
  .entry div { display: grid; gap: 2px; line-height: 1.3; }
  time { flex: none; width: 66px; font-size: 0.875rem; line-height: 1.5; color: var(--ink-soft); }
</style>
