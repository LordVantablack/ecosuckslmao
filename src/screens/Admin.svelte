<script lang="ts">
  import { ACTIONS, ROLES, canManage, managed, type LogEntry, type Role } from '../core/roles'
  import { appoint, log, people, unappoint, type Appointed } from '../data/remote'
  import { store } from '../data/store.svelte'

  const branches = $derived(store.me && managed(store.me))
  const allowed = $derived(!!store.me && (store.me.admin || !!branches?.length))
  const roles = $derived((Object.keys(ROLES) as Role[]).filter((r) => store.me?.admin || ROLES[r].by === 'president'))

  let list = $state.raw<Appointed[] | null>(null)
  let entries = $state.raw<LogEntry[]>([])
  let more = $state(false)
  let error = $state('')
  let busy = $state(false)
  let removing = $state.raw<Appointed | null>(null)
  let f = $state<{ email: string; role: Role; value: string }>({ email: '', role: 'rep2', value: '' })

  async function go(run: () => Promise<unknown>) {
    busy = true; error = ''
    try { await run() } catch (e) { error = (e as Error).message }
    busy = false
  }
  async function load() {
    const [p, l] = await Promise.all([people(), log()])
    list = p; entries = l.log; more = l.more
  }
  const key = $derived(allowed ? store.me!.email : '')
  $effect(() => { list = null; entries = []; removing = null; if (key) go(load) })
  const add = (ev: SubmitEvent) => {
    ev.preventDefault()
    go(async () => { await appoint({ ...f, value: f.value || (branches?.[0] ?? '') }); f.email = ''; await load() })
  }
  const older = () => go(async () => { const l = await log(entries.at(-1)!.id); entries = [...entries, ...l.log]; more = l.more })
  const when = (at: number) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
</script>

{#if allowed}
  <div class="stack">
    <h2>People</h2>
    <p class="soft">{store.me!.admin ? 'You pick one president for each branch.' : `You run ${branches!.join(' and ')}.`} A president looks after third year and up, and picks a rep for second year and one for first year.</p>
    {#if list?.length}<ul>{#each list as p (p.email + p.role + p.value)}
      <li><span><b>{p.value}</b> {ROLES[p.role].name.toLowerCase()}<br /><span class="small soft">{p.name ? `${p.name}, ` : ''}{p.email}{p.name ? '' : ', hasn’t signed in yet'}</span></span>
        {#if canManage(store.me!, p.role, p.value)}
          {#if removing === p}<span class="row"><button class="btn bad" disabled={busy} onclick={() => go(async () => { await unappoint(p); removing = null; await load() })}>Yes, remove</button><button class="btn" onclick={() => (removing = null)}>Keep</button></span>
          {:else}<button class="btn" aria-label="Remove {p.email}" onclick={() => (removing = p)}>Remove</button>{/if}
        {/if}</li>
    {/each}</ul>{:else if list}<p class="soft">Nobody yet.</p>{/if}
    <form class="stack" onsubmit={add}>
      <label>Their BITS email<input id="ap-email" type="email" bind:value={f.email} required autocomplete="off" /></label>
      <div class="two">
        <label>Role<select id="ap-role" bind:value={f.role}>{#each roles as r}<option value={r}>{ROLES[r].name}</option>{/each}</select></label>
        {#if store.me!.admin}<label>{f.role === 'course' ? 'Course' : 'Branch'}<input id="ap-value" bind:value={f.value} required autocomplete="off" autocapitalize="characters" placeholder={f.role === 'course' ? 'MATH F211' : 'CS'} /></label>
        {:else if branches!.length > 1}<label>Branch<select id="ap-value" bind:value={f.value}>{#each branches! as b}<option>{b}</option>{/each}</select></label>{/if}
      </div>
      <p class="small soft">{ROLES[f.role].what}.</p>
      {#if error}<p role="alert" class="err">{error}</p>{/if}
      <button class="btn" disabled={busy}>Add them</button>
    </form>
  </div>

  <div class="stack">
    <h2>Change log</h2>
    <p class="soft">Everything done by people with a role{store.me!.admin ? '' : ' in your branch'}. Nobody can edit or delete it.</p>
    {#if entries.length}<ul>{#each entries as l (l.id)}<li><span><b>{l.name}</b> {ACTIONS[l.action] ?? l.action} {l.target}{#if l.detail}<br /><span class="small">{l.detail}</span>{/if}<br /><span class="small soft">{when(l.at)}</span></span></li>{/each}</ul>
      {#if more}<div><button class="btn" disabled={busy} onclick={older}>Show older</button></div>{/if}
    {:else if list}<p class="soft">Nothing yet.</p>{/if}
  </div>
{/if}

<style>
  .err { color: var(--bad); }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; justify-content: space-between; align-items: center; gap: var(--s3); padding: var(--s2) 0; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; } li > .btn, li > .row { flex: none; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
</style>
