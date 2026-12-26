<script lang="ts">
  import { ALERTS } from '../core/evals'
  import { pushState, turnOff, turnOn, type PushState } from '../data/push'
  import { SIGN_IN } from '../data/remote'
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
</script>

<div class="stack">
  <h2>Shared evals</h2>
  {#if store.me}
    <p>Signed in as <b>{store.me.name}</b><br /><span class="small soft">{store.me.email}</span></p>
    <div class="row">
      <button class="btn" disabled={busy} onclick={() => go(async () => { await store.pull(); store.say('Up to date') })}>Check for updates</button>
      <button class="btn" disabled={busy} onclick={() => go(async () => { await store.signOut(); push = await pushState() })}>Sign out</button>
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

<style>
  .go { display: inline-grid; place-items: center; text-decoration: none; }
  .err { color: var(--bad); }
  [aria-pressed='true'] { background: var(--ink); color: var(--bg); }
</style>
