<script lang="ts">
  import { store } from './data/store.svelte'
  import { open } from './data/open.svelte'
  import { leaveOpening } from './opening'
  import Loading from './screens/Loading.svelte'
  import Toast from './ui/Toast.svelte'
  import Calendar from './screens/Calendar.svelte'
  import CoursePage from './screens/CoursePage.svelte'
  import More from './screens/More.svelte'
  import Planner from './screens/Planner.svelte'
  import ResourceSheet from './screens/ResourceSheet.svelte'
  import Search from './screens/Search.svelte'
  import Setup from './screens/Setup.svelte'
  import SignIn from './screens/SignIn.svelte'
  import Semester from './screens/Semester.svelte'
  import Upload from './screens/Upload.svelte'
  let arriving = $state(new URLSearchParams(location.search).get('signin') === 'ok')
  /** Whether the account has loaded since the app opened. Setup must not start before that: they may have done it on another device. */
  let loaded = $state(false)
  let tab = $state<'grades' | 'plan' | 'calendar' | 'more'>('grades')
  const tabs = [['grades', 'Grades'], ['plan', 'Plan'], ['calendar', 'Calendar'], ['more', 'More']] as const
  function go(t: typeof tab) { tab = t; scrollTo(0, 0) }
  /** Opens what a notification points at. */
  function follow(url: string) {
    const q = new URL(url, location.href).searchParams
    if (q.get('eval')) { store.link = { eval: q.get('eval')! }; go('calendar') }
    else if (q.get('marks')) { store.link = { marks: q.get('marks')! }; go('grades') }
  }
  async function begin() {
    const back = new URLSearchParams(location.search).get('signin')
    follow(location.href)
    if (location.search) history.replaceState(null, '', location.pathname)
    navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.type === 'open') follow(e.data.url) })
    await store.start()
    if (back && back !== 'ok') store.say(back === 'wrong-account' ? 'Use your BITS Goa account to sign in' : back === 'cancelled' ? 'Sign-in cancelled' : 'Sign-in didn’t work. Try again.')
    // An app left open for days still needs what changed meanwhile.
    let last = Date.now()
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || !store.me || Date.now() - last < 600000) return
      last = Date.now()
      store.pull().catch(() => {})
    })
    if (back !== 'ok' && !store.me) return
    // Being offline here is fine: what was fetched last time is still shown.
    await store.pull().then(() => { loaded = true; if (back === 'ok' && store.profile.done) store.say(`Signed in as ${store.me!.name}`) }, (e) => { if (back === 'ok' && store.profile.done) store.say(e.message) })
    arriving = false
  }
  const started = __PREVIEW__ ? store.start() : begin()
  // The library waits for the account only when there's nothing to show without it.
  const shown = new Promise<void>((done) => { $effect(() => { if (store.ready && !arriving && (__PREVIEW__ || !store.me || store.profile.done || loaded)) done() }) })
  leaveOpening(Promise.race([shown, started]), 'Loading your account…')
</script>

{#if store.ready && !__PREVIEW__ && (!store.me || store.other)}<SignIn {arriving} />
{:else if store.ready && !__PREVIEW__ && !store.profile.done}
  {#if loaded}<Setup />{:else}<Loading onloaded={() => (loaded = true)} />{/if}
{:else if store.ready}
<main data-tab={tab}>
  {#if !store.saving}<p class="warn" role="alert">This browser isn’t saving your grades. They’ll be gone when you close the page, so copy a backup from More.</p>{/if}
  <div class="grades"><Semester onevals={() => go('calendar')} /></div>
  <div class="plan"><Planner /></div>
  {#if tab === 'calendar'}<div class="calendar"><Calendar /></div>{/if}
  {#if tab === 'more'}<div class="more"><More /></div>{/if}
</main>

<nav aria-label="Sections">
  {#each tabs as [id, name]}<button class={id} aria-current={tab === id ? 'page' : undefined} onclick={() => go(id)}>{name}</button>{/each}
</nav>

{#if open.search}<Search onclose={() => (open.search = false)} />{/if}
{#if open.course}{#key open.course}<CoursePage code={open.course} onclose={() => (open.course = null)} />{/key}{/if}
{#if open.upload}<Upload course={typeof open.upload === 'string' ? open.upload : ''} onclose={() => (open.upload = false)} />{/if}
{#if open.resource}<ResourceSheet id={open.resource} onclose={() => (open.resource = null)} />{/if}
{/if}

<Toast />

<style>
  main { max-width: 620px; margin: 0 auto; padding: env(safe-area-inset-top) var(--s4) calc(80px + env(safe-area-inset-bottom)); }
  main > div { display: none; }
  main[data-tab='grades'] .grades, main[data-tab='plan'] .plan, main > .calendar, main > .more { display: block; }
  nav { position: fixed; inset: auto 0 0; display: flex; background: var(--bg); border-top: 1px solid var(--line); padding-bottom: env(safe-area-inset-bottom); z-index: 1; }
  nav button { flex: 1; height: 64px; color: var(--ink-soft); }
  nav [aria-current] { color: var(--ink); font-weight: 700; }
  .warn { margin-top: var(--s3); padding: var(--s3); border-radius: var(--r1); background: var(--panel); color: var(--bad); }
  @media (min-width: 900px) {
    main { max-width: 1160px; padding-bottom: var(--s6); padding-top: 64px; }
    main:is([data-tab='grades'], [data-tab='plan']) { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 0 64px; }
    main:is([data-tab='grades'], [data-tab='plan']) .plan, main:is([data-tab='grades'], [data-tab='plan']) .grades { display: block; }
    main:is([data-tab='grades'], [data-tab='plan']) > .warn { grid-column: 1 / -1; }
    nav { inset: 0 0 auto; border: 0; border-bottom: 1px solid var(--line); justify-content: center; }
    nav button { flex: none; padding: 0 var(--s5); } nav .plan { display: none; }
    main > .more { display: grid; justify-content: center; }
    main > .more > :global(.wrap) { width: min(620px, 90vw); }
  }
</style>
