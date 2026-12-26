<script lang="ts">
  import { ALERTS } from '../core/evals'
  import { pushState, turnOff, turnOn, type PushState } from '../data/push'
  import { SIGN_IN } from '../data/remote'
  import { store } from '../data/store.svelte'
  import PrivacySheet from './PrivacySheet.svelte'

  let error = $state('')
  let busy = $state(false)
  let ask = $state<'' | 'out' | 'delete'>('')
  let why = $state(false)
  async function go(run: () => Promise<unknown>) {
    busy = true; error = ''
    try { await run() } catch (e) { error = (e as Error).message }
    busy = false
  }

  let push = $state<PushState | null>(null)
  pushState().then((s) => (push = s), () => (push = 'unsupported'))
  const leave = () => go(async () => { await store.signOut(); ask = ''; push = await pushState() })
  const flip = (m: number) => go(async () => {
    store.setAlerts(store.alerts.includes(m) ? store.alerts.filter((a) => a !== m) : [...store.alerts, m])
    if (push === 'on') await turnOn(store.me!.pushKey, store.codes, store.alerts)
  })
</script>

<div class="stack">
  <h2>Account</h2>
  {#if store.me}
    <p>Signed in as <b>{store.me.name}</b><br /><span class="small soft">{store.me.email}</span></p>
    {#if store.other}
      <p role="alert">The courses on this device belong to <b>{store.other}</b>. Load yours instead? That removes theirs from here, grades included. Download a backup below first if they’ll want them.</p>
      <div class="row"><button class="btn bad" disabled={busy} onclick={() => go(async () => { await store.clearDevice() })}>Remove theirs, load mine</button><button class="btn" disabled={busy} onclick={leave}>Sign out</button></div>
    {:else}
      <p class="soft">Your courses, sections and evals are saved to your account, so they’re there on any device you sign in on.</p>
      {@render promise()}
      {#if ask === 'out'}
        <p>Keep your courses and grades on this device? If it isn’t yours, remove them. Grades, and what lets you edit your course reviews, aren’t saved anywhere else.</p>
        <div class="row"><button class="btn" disabled={busy} onclick={leave}>Keep them, sign out</button><button class="btn bad" disabled={busy} onclick={() => go(async () => { await store.signOut(); await store.clearDevice() })}>Remove everything</button><button class="btn" onclick={() => (ask = '')}>Cancel</button></div>
      {:else if ask === 'delete'}
        <p>Delete your account? The courses, evals and profile we hold are erased and every device is signed out. What’s on this device stays. Uploads that aren’t public, and reviews with your name on them, are erased. We can’t tell which anonymous reviews are yours, so delete those first if you want them gone. Anything else public that you posted for others stays, and so does a note of which courses you could review, so nobody can review one twice.</p>
        <div class="row"><button class="btn bad" disabled={busy} onclick={() => go(async () => { await store.deleteAccount(); ask = ''; push = await pushState() })}>Delete account</button><button class="btn" onclick={() => (ask = '')}>Cancel</button></div>
      {:else}
        <div class="row">
          <button class="btn" disabled={busy} onclick={() => go(async () => { await store.pull(); store.say('Up to date') })}>Check for updates</button>
          <button class="btn" onclick={() => (ask = 'out')}>Sign out</button>
          <button class="btn bad" onclick={() => (ask = 'delete')}>Delete account</button>
        </div>
      {/if}
    {/if}
  {:else}
    <p class="soft">The CGPA calculator works without signing in. Sign in to have your courses and evals on every device, and to see what others post for your courses.</p>
    {@render promise()}
    <div><a class="btn main go" href={SIGN_IN}>Sign in with BITS mail</a></div>
  {/if}
  {#if error}<p role="alert" class="err">{error}</p>{/if}
</div>
{#snippet promise()}<p><b>Your grades, marks and CGPA are never sent to us.</b> They stay on this device, signed in or not. <button class="why" onclick={() => (why = true)}>How that works</button></p>{/snippet}
{#if why}<PrivacySheet onclose={() => (why = false)} />{/if}

{#if store.me}
  <div class="stack">
    <h2>Notifications</h2>
    {#if push === 'on'}
      <p class="soft">On for {store.codes.join(', ') || 'no courses yet'}. Changes arrive a couple of minutes after they’re posted.</p>
      <div class="row" role="group" aria-label="Remind me before">{#each ALERTS as [m, t]}<button class="btn" aria-pressed={store.alerts.includes(m)} disabled={busy} onclick={() => flip(m)}>{t}</button>{/each}</div>
      <div><button class="btn" disabled={busy} onclick={() => go(async () => { await turnOff(); push = await pushState() })}>Turn off</button></div>
    {:else if push === 'off'}
      <p class="soft">Get told about new quizzes, room changes and averages for your courses, and reminded before each eval.</p>
      <div><button class="btn" disabled={busy} onclick={() => go(async () => (push = await turnOn(store.me!.pushKey, store.codes, store.alerts)))}>Turn on</button></div>
    {:else if push === 'install'}<p class="soft">On iPhone, add this app to your Home Screen first, then turn them on here.</p>
    {:else if push === 'blocked'}<p class="soft">Notifications are blocked for this site. Allow them in your browser’s settings.</p>
    {:else if push}<p class="soft">This browser can’t show notifications from this app.</p>{/if}
  </div>
{/if}

<style>
  .go { display: inline-grid; place-items: center; text-decoration: none; }
  .why { min-height: var(--tap); text-decoration: underline; }
  .err { color: var(--bad); }
  [aria-pressed='true'] { background: var(--ink); color: var(--bg); }
</style>
