<script lang="ts">
  import { ALERTS } from '../core/evals'
  import { pushState, turnOff, turnOn, type PushState } from '../data/push'
  import { SIGN_IN, appoint, appointed, unappoint, type Grant } from '../data/remote'
  import { store } from '../data/store.svelte'

  let error = $state('')
  let busy = $state(false)
  async function go(run: () => Promise<unknown>) {
    busy = true; error = ''
    try { await run() } catch (e) { error = (e as Error).message }
    busy = false
  }

  let push = $state<PushState | null>(null)
  pushState().then((s) => (push = s), () => (push = 'unsupported'))
  const flip = (m: number) => go(async () => {
    store.setAlerts(store.alerts.includes(m) ? store.alerts.filter((a) => a !== m) : [...store.alerts, m])
    if (push === 'on') await turnOn(store.me!.pushKey, store.codes, store.alerts)
  })

  let grants = $state.raw<Grant[] | null>(null)
  let f = $state({ email: '', kind: 'branch' as Grant['kind'], value: '' })
  $effect(() => { if (store.me?.admin && !grants) go(async () => (grants = await appointed())) })
  const add = (ev: SubmitEvent) => { ev.preventDefault(); go(async () => { await appoint({ ...f }); grants = await appointed(); f.email = f.value = '' }) }
</script>

<div class="stack">
  <h2>Shared evals</h2>
  {#if store.me}
    <p>Signed in as <b>{store.me.name}</b><br /><span class="small soft">{store.me.email}</span></p>
    <div class="row">
      <button class="btn" disabled={busy} onclick={() => go(async () => { await store.pull(); store.say('Up to date') })}>Check for updates</button>
      <button class="btn" disabled={busy} onclick={() => go(async () => { await store.signOut(); grants = null; push = await pushState() })}>Sign out</button>
    </div>
  {:else}
    <p class="soft">See quizzes, room changes and class averages that others post for your courses. Your grades stay on this device.</p>
    <div><a class="btn main go" href={SIGN_IN}>Sign in with BITS mail</a></div>
  {/if}
  {#if error}<p role="alert" class="err">{error}</p>{/if}
</div>

{#if store.me}
  <div class="stack">
    <h2>Notifications</h2>
    {#if push === 'on'}
      <p class="soft">On for {store.codes.join(', ') || 'no courses yet'}. Changes arrive a couple of minutes after they’re posted.</p>
      <div class="row" role="group" aria-label="Remind me before">{#each ALERTS as [m, t]}<button class="btn" aria-pressed={store.alerts.includes(m)} disabled={busy} onclick={() => flip(m)}>{t}</button>{/each}</div>
      <div><button class="btn" disabled={busy} onclick={() => go(async () => { await turnOff(); push = await pushState() })}>Turn off</button></div>
    {:else if push === 'off'}
      <p class="soft">To send these, the server has to know which courses you take. It’s only told when you turn this on.</p>
      <div><button class="btn" disabled={busy} onclick={() => go(async () => (push = await turnOn(store.me!.pushKey, store.codes, store.alerts)))}>Turn on</button></div>
    {:else if push === 'install'}<p class="soft">On iPhone, add this app to your Home Screen first, then turn them on here.</p>
    {:else if push === 'blocked'}<p class="soft">Notifications are blocked for this site. Allow them in your browser’s settings.</p>
    {:else if push}<p class="soft">This browser can’t show notifications from this app.</p>{/if}
  </div>
{/if}

{#if store.me?.admin}
  <div class="stack">
    <h2>Who can post</h2>
    {#if grants?.length}<ul>{#each grants as g}<li><span><b>{g.value}</b> {g.kind === 'branch' ? 'courses' : 'only'}<br /><span class="small soft">{g.email}</span></span><button class="btn bad" disabled={busy} aria-label="Remove {g.email} from {g.value}" onclick={() => go(async () => { await unappoint(g); grants = await appointed() })}>Remove</button></li>{/each}</ul>
    {:else if grants}<p class="soft">Only you, so far.</p>{/if}
    <form class="stack" onsubmit={add}>
      <label>Their BITS email<input id="ap-email" type="email" bind:value={f.email} required autocomplete="off" /></label>
      <div class="two">
        <label>Can post for<select id="ap-kind" bind:value={f.kind}><option value="branch">A whole branch</option><option value="course">One course</option></select></label>
        <label>{f.kind === 'branch' ? 'Branch' : 'Course'}<input id="ap-value" bind:value={f.value} required autocomplete="off" autocapitalize="characters" placeholder={f.kind === 'branch' ? 'CS' : 'MATH F211'} /></label>
      </div>
      <button class="btn" disabled={busy}>Add them</button>
    </form>
  </div>
{/if}

<style>
  .go { display: inline-grid; place-items: center; text-decoration: none; }
  .err { color: var(--bad); }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; justify-content: space-between; align-items: center; gap: var(--s3); padding: var(--s2) 0; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; } li .btn { flex: none; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
  [aria-pressed='true'] { background: var(--ink); color: var(--bg); }
</style>
