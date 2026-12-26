<script lang="ts">
  import { daysText } from '../core/breaks'
  import { branchesOf, titleOf } from '../core/people'
  import { device } from '../core/device'
  import { branchName, nth, niceName, setupSem } from '../core/setup'
  import { nowParts } from '../core/evals'
  import { undecided } from '../core/timetable'
  import { checks } from '../data/checks.svelte'
  import credits from '../data/credits.txt?raw'
  import { pushState, type PushState } from '../data/push'
  import { people, type Appointed } from '../data/remote'
  import { store } from '../data/store.svelte'
  import { loadTimetable } from '../data/timetable'
  import { teams } from '../core/people'
  import Icon from '../ui/Icon.svelte'
  import Page from '../ui/Page.svelte'
  import Account from './Account.svelte'
  import Check from './Check.svelte'
  import ImportSheet from './ImportSheet.svelte'
  import MoreRow from './MoreRow.svelte'
  import MoveGrades from './MoveGrades.svelte'
  import MyCourses from './MyCourses.svelte'
  import NoClasses from './NoClasses.svelte'
  import Notifications from './Notifications.svelte'
  import People from './People.svelte'

  let at = $state<'' | 'account' | 'courses' | 'notifications' | 'erp' | 'move' | 'check' | 'people' | 'breaks' | 'about'>('')
  const close = () => { at = ''; look() }

  const name = $derived(store.profile.nick.trim() || niceName(store.me?.name ?? ''))
  const line = $derived.by(() => {
    const role = store.me ? titleOf(store.me) : ''
    if (role) return role
    const p = store.profile
    const year = p.joined ? `${nth(Number(setupSem(p.joined, new Date())[0]))} year` : ''
    return [[p.msc, p.be].filter(Boolean).map(branchName).join(' and '), year].filter(Boolean).join(', ')
  })

  const now = $derived(store.courses.filter((c) => c.sem === store.sem))
  let find = $state.raw<Awaited<ReturnType<typeof loadTimetable>>['find'] | null>(null)
  loadTimetable().then((t) => (find = t.find), () => {})
  const unpicked = $derived(now.filter((c) => { const o = find?.(c.code); return o && undecided(o, c.picks ?? {}).length }).length)
  const courses = $derived(!now.length ? 'None yet' : `${now.length} ${now.length === 1 ? 'course' : 'courses'}${unpicked ? `, ${unpicked} ${unpicked === 1 ? 'section' : 'sections'} to pick` : ''}`)

  let push = $state<PushState | null>(null)
  let list = $state.raw<Appointed[] | null>(null)
  /** What the rows say. Checked again on the way back from a page, since that may have changed it. */
  function look() {
    if (__PREVIEW__ || !store.me) return
    pushState().then((s) => (push = s), () => (push = 'unsupported'))
    // Offline, the rows just say less.
    checks.load().catch(() => {})
    if (checks.leads) people().then((l) => (list = l), () => {})
  }
  look()
  const files = $derived(checks.files), reviews = $derived(checks.waiting.length)
  const waiting = $derived([reviews && `${reviews} ${reviews === 1 ? 'review' : 'reviews'}`, files && `${files} reported ${files === 1 ? 'file' : 'files'}`].filter(Boolean).join(', ') || (checks.loaded ? 'Nothing right now' : ''))
  const gaps = $derived.by(() => {
    if (!list) return ''
    const all = teams(list, branchesOf(store.me!))
    if (store.me!.admin) { const n = all.filter((t) => !t.seats.president).length; return n ? `${n} ${n === 1 ? 'branch needs' : 'branches need'} a president` : 'Every branch has a president' }
    const t = all[0]
    if (!t) return ''
    return !t.seats.rep1 && !t.seats.rep2 ? 'No reps yet' : !t.seats.rep1 ? 'No first-year rep yet' : !t.seats.rep2 ? 'No second-year rep yet' : 'Both reps picked'
  })
  const next = $derived([...store.breaks].sort((a, b) => a.first.localeCompare(b.first)).find((b) => b.last >= nowParts().date))

  // From BITS Goa's own login page; the Wi-Fi address is from sparshg/wifi-login.
  const LINKS = [
    ['Quanta', 'Course pages', 'https://quantaaws.bits-goa.ac.in/'],
    ['ERP', 'Registration', 'https://sis.erp.bits-pilani.ac.in/psp/sisprd/EMPLOYEE/HRMS/h/?tab=DEFAULT'],
    ['Library', 'Books and papers', 'https://www.bits-pilani.ac.in/goa/bits-goa-library/'],
    ['Wi-Fi login', 'Only on campus', 'https://campnet.bits-goa.ac.in:8090/'],
  ]
</script>

<section class="wrap">
  <h1 class="hide">More</h1>
  {#if !__PREVIEW__ && store.me}
    <button class="who flat" onclick={() => (at = 'account')}><span><b>{name}</b><span class="soft">{line || 'Account'}</span></span><Icon name="next" size={20} /></button>
    {#if checks.any}
      <section class="duty" aria-label="Your role">
        <MoreRow title="To check" sub={waiting} onclick={() => (at = 'check')}>{#snippet end()}{#if checks.count}<span class="pill num">{checks.count}</span>{/if}{/snippet}</MoreRow>
        {#if checks.leads}<MoreRow title="People and change log" sub={gaps} onclick={() => (at = 'people')} />{/if}
        {#if store.me.admin}<MoreRow title="Days with no classes" sub={next ? `${next.name || 'No classes'}, ${daysText(next)}` : 'None coming up'} onclick={() => (at = 'breaks')} />{/if}
      </section>
    {/if}
  {/if}

  <div>
    <MoreRow title="My courses and sections" sub={courses} onclick={() => (at = 'courses')} />
    {#if !__PREVIEW__}<MoreRow title="Notifications" sub={push === null ? '' : push === 'on' ? 'On' : 'Off'} onclick={() => (at = 'notifications')} />{/if}
    <MoreRow title="Import from ERP" sub="Fill in past semesters" onclick={() => (at = 'erp')} />
    <MoreRow title="Move grades to a new {device()}" sub="They’re only on this one" onclick={() => (at = 'move')} />
  </div>

  <div class="stack">
    <h2>Links</h2>
    <div class="links">{#each LINKS as [n, d, u]}<a class="press" href={u} target="_blank" rel="noreferrer"><span><b>{n}</b><span class="small soft">{d}</span></span><Icon name="out" size={18} /></a>{/each}</div>
  </div>
  <button class="about soft" onclick={() => (at = 'about')}>About, credits and licence</button>
</section>

{#if at === 'account'}<Account onclose={close} />{/if}
{#if at === 'courses'}<MyCourses onclose={close} />{/if}
{#if at === 'notifications'}<Notifications onclose={close} />{/if}
{#if at === 'erp'}<ImportSheet onclose={close} />{/if}
{#if at === 'move'}<MoveGrades onclose={close} />{/if}
{#if at === 'check'}<Check onclose={close} />{/if}
{#if at === 'people'}<People onclose={close} />{/if}
{#if at === 'breaks'}<NoClasses onclose={close} />{/if}
{#if at === 'about'}
  <Page title="About" onclose={close}>
    <p>Made by students, for students at BITS Goa. It isn’t run by the institute.</p>
    <p>The code is open to read at <a href="https://github.com/LordVantablack/ecosuckslmao" target="_blank" rel="noreferrer">github.com/LordVantablack/ecosuckslmao</a>. You can use it and change it, but not sell it.</p>
    <h2>Made with</h2>
    <pre class="small">{credits}</pre>
  </Page>
{/if}

<style>
  .wrap { display: grid; gap: var(--s5); padding-block: var(--s3) var(--s6); max-width: 620px; }
  .hide { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .who { width: 100%; min-height: 64px; padding: 0; display: flex; align-items: center; gap: var(--s3); text-align: start; }
  .who > span { flex: 1; display: grid; gap: 2px; overflow-wrap: anywhere; }
  .who b { font-size: var(--t-main); line-height: 1.1; }
  .duty { border: 2px solid var(--ink); padding: 0 var(--s3); }
  .duty > :global(:last-child) { border-bottom: 0; }
  .pill { flex: none; min-width: 28px; height: 28px; padding: 0 var(--s2); display: grid; place-items: center; border-radius: var(--r-button); background: var(--ink); color: var(--bg); font-weight: 700; font-size: var(--t-small); }
  .links { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: var(--s2); }
  .links a { min-height: 60px; padding: var(--s2) var(--s3); display: flex; align-items: center; gap: var(--s2); border-radius: var(--r-button); background: var(--panel); color: var(--ink); text-decoration: none; }
  .links a > span { flex: 1; display: grid; }
  .about { justify-self: start; min-height: var(--tap); padding: 0; text-decoration: underline; text-underline-offset: 3px; }
  p a { color: inherit; overflow-wrap: anywhere; }
  pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-family: inherit; color: var(--ink-soft); }
</style>
