<script lang="ts">
  import { daysText } from '../core/breaks'
  import { branchesOf, teams, titleOf } from '../core/people'
  import { nowParts } from '../core/evals'
  import { device } from '../core/device'
  import { branchName, niceName, setupSem } from '../core/setup'
  import { undecided } from '../core/timetable'
  import { taking } from '../core/taking'
  import { checks } from '../data/checks.svelte'
  import credits from '../data/credits.txt?raw'
  import { pushState, type PushState } from '../data/push'
  import { people, type Appointed } from '../data/remote'
  import { store } from '../data/store.svelte'
  import { loadTimetable } from '../data/timetable'
  import Icon from '../ui/Icon.svelte'
  import './more.css'
  import Account from './Account.svelte'
  import Check from './Check.svelte'
  import ImportSheet from './ImportSheet.svelte'
  import MorePage from './MorePage.svelte'
  import MoreRow from './MoreRow.svelte'
  import MoveGrades from './MoveGrades.svelte'
  import MyCourses from './MyCourses.svelte'
  import NoClasses from './NoClasses.svelte'
  import Notifications from './Notifications.svelte'
  import People from './People.svelte'

  let at = $state<'' | 'account' | 'courses' | 'notifications' | 'erp' | 'move' | 'check' | 'people' | 'breaks' | 'about'>('')
  const close = () => { at = ''; look() }

  const name = $derived(store.profile.nick.trim() || store.name)
  const line = $derived.by(() => {
    const role = store.me ? titleOf(store.me) : ''
    if (role) return role
    const p = store.profile
    const year = p.joined ? `${['', 'first', 'second', 'third', 'fourth', 'fifth'][Number(setupSem(p.joined, new Date())[0])]} year` : ''
    return [[p.msc, p.be].filter(Boolean).map(branchName).join(' and '), year].filter(Boolean).join(', ')
  })

  const now = $derived(store.courses.filter((c) => c.sem === store.sem && taking(c)))
  let find = $state.raw<Awaited<ReturnType<typeof loadTimetable>>['find'] | null>(null)
  loadTimetable().then((t) => (find = t.find), () => {})
  /** Lectures, tutorials and labs still to choose, counted as Home counts them. */
  const unpicked = $derived(now.reduce((n, c) => { const o = find?.(c.code); return n + (o ? undecided(o, c.picks ?? {}).length : 0) }, 0))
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

<section class="wrap m">
  <h1>More</h1>
  {#if !__PREVIEW__ && store.me}
    <button class="who mine" onclick={() => (at = 'account')}><span><b>{name}</b><span class="line">{line || 'Account'}</span></span><Icon name="next" size={20} weight={2.2} /></button>
    {#if checks.any}
      <section class="duty" aria-label="Your role">
        <MoreRow title="To check" sub={waiting} first h={58} onclick={() => (at = 'check')}>{#snippet end()}{#if checks.count}<span class="step num">{checks.count}</span>{/if}{/snippet}</MoreRow>
        {#if checks.leads}<MoreRow title="People and change log" sub={gaps} h={58} onclick={() => (at = 'people')} />{/if}
        {#if store.me.admin}<MoreRow title="Days with no classes" sub={next ? `${next.name || 'No classes'}, ${daysText(next)}` : 'None coming up'} h={58} onclick={() => (at = 'breaks')} />{/if}
      </section>
    {/if}
  {/if}

  <div>
    <MoreRow title="My courses and sections" sub={courses} onclick={() => (at = 'courses')} />
    {#if !__PREVIEW__}<MoreRow title="Notifications" sub={push === null ? '' : push === 'on' ? 'On' : 'Off'} onclick={() => (at = 'notifications')} />{/if}
    <MoreRow title="Import from ERP" sub="Fill in past semesters" onclick={() => (at = 'erp')} />
    <MoreRow title="Move grades to a new {device()}" sub="They’re only on this one" onclick={() => (at = 'move')} />
  </div>

  <div class="group wide">
    <h2>Links</h2>
    <div class="links">{#each LINKS as [n, d, u]}<a class="press" href={u} target="_blank" rel="noreferrer"><span><b>{n}</b><span>{d}</span></span><Icon name="out" size={18} weight={2.2} /></a>{/each}</div>
  </div>
  <button class="about" onclick={() => (at = 'about')}>About, credits and licence</button>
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
  <MorePage title="About" onclose={close}>
    <p>Made by students, for students at BITS Goa. It isn’t run by the institute.</p>
    <p>The code is open to read at <a href="https://github.com/LordVantablack/ecosuckslmao" target="_blank" rel="noreferrer">github.com/LordVantablack/ecosuckslmao</a>. You can use it and change it, but not sell it.</p>
    <h2 class="big">Made with</h2>
    <pre class="small">{credits}</pre>
  </MorePage>
{/if}

<style>
  .wrap { display: grid; gap: 12px; padding-bottom: 16px; max-width: 620px; }
  h1 { height: 60px; margin-bottom: -8px; display: flex; align-items: center; font-size: 1.25rem; line-height: 1.4; }
  .who { width: 100%; min-height: 88px; padding: var(--s3) var(--s4); border-radius: 0; display: flex; align-items: center; gap: 12px; text-align: start; }
  .who > span { flex: 1; display: grid; gap: 2px; overflow-wrap: anywhere; }
  .who b { font-size: var(--t-main); line-height: 1.1; }
  .line { font-size: 0.9375rem; line-height: 1.3; color: var(--ink-soft); }
  .duty { border: 2px solid var(--ink); padding: 0 12px; }
  .links { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .links a { min-height: 60px; padding: 0 12px; display: flex; align-items: center; gap: 8px; border-radius: var(--r-button); background: var(--panel); color: var(--ink); text-decoration: none; }
  .links a > span { flex: 1; display: grid; }
  .links a span span { font-size: 0.8125rem; line-height: 1.3; color: var(--ink-soft); }
  .about { justify-self: start; height: 44px; padding: 0; color: var(--ink-soft); font-size: 0.9375rem; text-decoration: underline; text-underline-offset: 3px; }
  p a { color: inherit; overflow-wrap: anywhere; }
  pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-family: inherit; color: var(--ink-soft); }
</style>
