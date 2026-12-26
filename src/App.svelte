<script lang="ts">
  import { store } from './data/store.svelte'
  import { open } from './data/open.svelte'
  import Toast from './ui/Toast.svelte'
  import { nav } from './data/nav.svelte'
  import Icon from './ui/Icon.svelte'
  import Nav from './ui/Nav.svelte'
  import { place } from './ui/motion'
  import Academics from './screens/Academics.svelte'
  import Calendar from './screens/Calendar.svelte'
  import CoursePage from './screens/CoursePage.svelte'
  import Home from './screens/Home.svelte'
  import Materials from './screens/Materials.svelte'
  import More from './screens/More.svelte'
  import ResourceSheet from './screens/ResourceSheet.svelte'
  import SignIn from './screens/SignIn.svelte'
  import Upload from './screens/Upload.svelte'
  let arriving = $state(new URLSearchParams(location.search).get('signin') === 'ok')
  const screens = { home: Home, academics: Academics, calendar: Calendar, materials: Materials, more: More }
  const Screen = $derived(screens[nav.place])
  /** Opens what a notification points at. */
  function follow(url: string) {
    const q = new URL(url, location.href).searchParams
    if (q.get('eval')) { store.link = { eval: q.get('eval')! }; nav.go('calendar') }
    else if (q.get('marks')) { store.link = { marks: q.get('marks')! }; nav.go('academics') }
  }
  async function begin() {
    const back = new URLSearchParams(location.search).get('signin')
    const came = location.href
    if (location.search) history.replaceState(null, '', location.pathname)
    nav.start(window)
    follow(came)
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
    await store.pull().then(() => { if (back === 'ok') store.say(`Signed in as ${store.me!.name}`) }, (e) => { if (back === 'ok') store.say(e.message) })
    arriving = false
  }
  if (!__PREVIEW__) begin()
  else { nav.start(window); store.start() }
</script>

{#if store.ready && !__PREVIEW__ && (!store.me || store.other)}<SignIn {arriving} />
{:else if store.ready}
<main>
  {#if !store.saving}<p class="block error" role="alert"><Icon name="alert" /><span>This browser isn’t saving your grades. They’ll be gone when you close the page, so copy a backup from More.</span></p>{/if}
  {#key nav.place}<div in:place {@attach () => nav.settle()}><Screen /></div>{/key}
</main>
<Nav />

{#if open.course}{#key open.course}<CoursePage code={open.course} onclose={() => (open.course = null)} />{/key}{/if}
{#if open.upload}<Upload course={typeof open.upload === 'string' ? open.upload : ''} onclose={() => (open.upload = false)} />{/if}
{#if open.resource}<ResourceSheet id={open.resource} onclose={() => (open.resource = null)} />{/if}
{/if}

<Toast />

<style>
  main { padding: env(safe-area-inset-top) var(--s5) var(--nav); }
  main > div { max-width: 620px; margin: 0 auto; }
  @media (min-width: 900px) {
    main { padding: var(--s4) var(--s6) var(--s6); margin-inline-start: 216px; }
    main > div { max-width: 1080px; }
  }
</style>
