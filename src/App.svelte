<script lang="ts">
  import { store } from './data/store.svelte'
  import { open } from './data/open.svelte'
  import { leaveOpening } from './opening'
  import Loading from './screens/Loading.svelte'
  import Toast from './ui/Toast.svelte'
  import { nav } from './data/nav.svelte'
  import Icon from './ui/Icon.svelte'
  import Nav from './ui/Nav.svelte'
  import { cover, lift, place } from './ui/motion'
  import Academics from './screens/Academics.svelte'
  import Calendar from './screens/Calendar.svelte'
  import CoursePage from './screens/CoursePage.svelte'
  import Home from './screens/Home.svelte'
  import Materials from './screens/Materials.svelte'
  import More from './screens/More.svelte'
  import NewSemester from './screens/NewSemester.svelte'
  import ProfessorPage from './screens/ProfessorPage.svelte'
  import ResourceSheet from './screens/ResourceSheet.svelte'
  import FinishSetup from './screens/FinishSetup.svelte'
  import Setup from './screens/Setup.svelte'
  import SignIn from './screens/SignIn.svelte'
  import Upload from './screens/Upload.svelte'
  let arriving = $state(new URLSearchParams(location.search).get('signin') === 'ok')
  let wrong = $state(false)
  /** Whether the account has loaded since the app opened. Setup must not start before that: they may have done it on another device. */
  let loaded = $state(false)
  const screens = { home: Home, academics: Academics, calendar: Calendar, materials: Materials, more: More }
  const Screen = $derived(screens[nav.place])
  /** Opens what a notification points at. */
  function follow(url: string) {
    const q = new URL(url, location.href).searchParams
    if (q.get('eval')) { store.link = { eval: q.get('eval')! }; nav.go('calendar') }
    else if (q.get('marks')) { store.link = { marks: q.get('marks')! }; nav.go('academics') }
  }
  /** They've signed in since the app opened, so setup starts from the sign-in page still on screen. */
  const arrived = arriving
  /** Setup covers the sign-in page. For someone who has done it before, the page lifts off Home. */
  const leave = (el: Element) => (loaded && !store.profile.done ? { ...cover(el, 0, { direction: 'out' }), css: () => 'position: fixed; inset: 0; z-index: 0' } : lift(el))
  async function begin() {
    const back = new URLSearchParams(location.search).get('signin')
    const came = location.href
    if (location.search) history.replaceState(null, '', location.pathname)
    nav.start(window)
    follow(came)
    navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.type === 'open') follow(e.data.url) })
    await store.start()
    wrong = back === 'wrong-account'
    if (back && back !== 'ok' && !wrong) store.say(back === 'cancelled' ? 'Sign-in cancelled' : 'Sign-in didn’t work. Try again.')
    // An app left open for days still needs what changed meanwhile.
    let last = Date.now()
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || !store.me || Date.now() - last < 600000) return
      last = Date.now()
      store.pull().catch(() => {})
    })
    // Sends what they changed while offline, and fetches what they missed.
    addEventListener('online', () => { if (store.me) { last = Date.now(); store.pull().catch(() => {}) } })
    if (back !== 'ok' && !store.me) return
    // Being offline here is fine: what was fetched last time is still shown.
    await store.pull().then(() => { loaded = true; if (back === 'ok' && store.profile.done) store.say(`Signed in as ${store.name}`) }, (e) => { if (back === 'ok' && store.profile.done) store.say(e.message) })
    arriving = false
  }
  if (__PREVIEW__) nav.start(window)
  const started = __PREVIEW__ ? store.start() : begin()
  // The library waits for the account only when there's nothing to show without it.
  const shown = new Promise<void>((done) => { $effect(() => { if (store.ready && (arriving || __PREVIEW__ || !store.me || store.profile.done || loaded)) done() }) })
  leaveOpening(Promise.race([shown, started]), 'Loading your account…')
</script>

{#if store.ready && !__PREVIEW__ && (!store.me || store.other || arriving)}<div class="door" out:leave|global><SignIn {arriving} {wrong} /></div>
{:else if store.ready && !__PREVIEW__ && !store.profile.done}
  {#if loaded}<Setup {arrived} />{:else}<Loading onloaded={() => (loaded = true)} />{/if}
{:else if store.ready}
<main>
  {#if !store.saving}<p class="block error" role="alert"><Icon name="alert" /><span>This browser isn’t saving your grades. They’ll be gone when you close the page, so copy your grades from Move grades in More.</span></p>{/if}
  {#key nav.place}<div in:place data-place={nav.place} {@attach () => nav.settle()}><Screen /></div>{/key}
</main>
<Nav />

{#if open.course}{#key open.course}<CoursePage code={open.course} onclose={() => (open.course = null)} />{/key}{/if}
{#if open.professor}{#key open.professor}<ProfessorPage name={open.professor} onclose={() => (open.professor = null)} />{/key}{/if}
{#if open.upload}<Upload course={typeof open.upload === 'string' ? open.upload : ''} onclose={() => (open.upload = false)} />{/if}
{#if open.semester}<NewSemester sem={open.semester} onclose={() => (open.semester = null)} />{/if}
{#if open.setup}<FinishSetup onclose={() => (open.setup = false)} />{/if}
{#if open.resource}<ResourceSheet id={open.resource} onclose={() => (open.resource = null)} />{/if}
{/if}

<Toast />

<style>
  main { padding: env(safe-area-inset-top) var(--s5) var(--nav); }
  main > div { max-width: 620px; margin: 0 auto; }
  @media (min-width: 900px) {
    main { padding: 28px 40px var(--s6); margin-inline-start: var(--side); }
    main > div { max-width: 1080px; }
  }
</style>
