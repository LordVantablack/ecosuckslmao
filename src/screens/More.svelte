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
  import { open } from '../data/open.svelte'
  import { people, type Appointed } from '../data/remote'
  import { saved } from '../data/saved.svelte'
  import { store } from '../data/store.svelte'
  import { loadTimetable } from '../data/timetable'
  import { look as theme } from '../data/look.svelte'
  import Tray from '../ui/Tray.svelte'
  import Icon from '../ui/Icon.svelte'
  import { grow } from '../ui/motion'
  import './more.css'
  import Account from './Account.svelte'
  import Check from './Check.svelte'
  import ImportSheet from './ImportSheet.svelte'
  import LookAfter from './LookAfter.svelte'
  import MorePage from './MorePage.svelte'
  import MoreRow from './MoreRow.svelte'
  import MoveGrades from './MoveGrades.svelte'
  import MyCourses from './MyCourses.svelte'
  import NoClasses from './NoClasses.svelte'
  import Notifications from './Notifications.svelte'
  import People from './People.svelte'

  let at = $state<'' | 'account' | 'courses' | 'notifications' | 'erp' | 'move' | 'check' | 'people' | 'breaks' | 'after' | 'about'>('')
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
  const courses = $derived(!now.length ? 'None yet' : unpicked ? `${unpicked} ${unpicked === 1 ? 'section' : 'sections'} to choose` : '')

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
  /** How many places nobody holds: presidents for the owner, reps for a president. */
  const gaps = $derived.by(() => {
    const all = list ? teams(list, branchesOf(store.me!)) : []
    const n = all.reduce((n, t) => n + (store.me!.admin ? +!t.seats.president : +!t.seats.rep1 + +!t.seats.rep2), 0)
    return !n ? '' : store.me!.admin ? `${n} need${n === 1 ? 's' : ''} a president` : `${n} ${n === 1 ? 'rep' : 'reps'} missing`
  })

  const next = $derived([...store.breaks].sort((a, b) => a.first.localeCompare(b.first)).find((b) => b.last >= nowParts().date))

  // From BITS Goa's own login page; the Wi-Fi address is from sparshg/wifi-login.
  const LINKS = [
    ['Quanta', 'https://quantaaws.bits-goa.ac.in/'],
    ['ERP', 'https://sis.erp.bits-pilani.ac.in/psp/sisprd/EMPLOYEE/HRMS/h/?tab=DEFAULT'],
    ['Library', 'https://www.bits-pilani.ac.in/goa/bits-goa-library/'],
    ['Wi-Fi login', 'https://campnet.bits-goa.ac.in:8090/'],
  ]
</script>

<section class="wrap m">
  <h1>More</h1>
  {#if !__PREVIEW__ && store.me}
    <button class="who mine" onclick={() => (at = 'account')}><span><b>{name}</b><span class="line">{line || 'Account'}</span></span><Icon name="next" size={20} weight={2.2} /></button>
  {/if}
  {#if store.unset}
    <section class="keep" aria-label="Finish setting up" transition:grow>
      <div><p><b>Finish setting up</b><span>Add your {!store.courses.length && (store.profile.be || store.profile.msc) ? 'courses' : store.courses.length ? 'branch' : 'branch and courses'}.</span></p><button class="btn main low" onclick={() => (open.setup = true)}>Finish setup</button></div>
    </section>
  {/if}
  {#if saved.needed}
    <section class="keep" aria-label="Save your grades" transition:grow>
      <div><p><b>Save a copy of your grades</b><span>They’re only on this {device()}.</span></p><button class="btn main low" onclick={() => saved.save()}>Save</button></div>
    </section>
  {/if}

  {#if !__PREVIEW__ && store.me && checks.any}
    <section aria-label="Your role">
      <MoreRow title="To check" h={52} onclick={() => (at = 'check')}>{#snippet end()}{#if checks.count}<span class="step num">{checks.count}</span>{/if}{/snippet}</MoreRow>
      {#if checks.leads}<MoreRow title="People and change log" h={52} value={gaps} onclick={() => (at = 'people')} />{/if}
      {#if store.me.admin}<MoreRow title="Days with no classes" h={52} value={next ? daysText(next) : ''} onclick={() => (at = 'breaks')} />{/if}
    </section>
  {/if}
  <div>
    <MoreRow title="My courses" h={52} value={courses} onclick={() => (at = 'courses')} />
    {#if !__PREVIEW__}<MoreRow title="Notifications" h={52} value={push === null ? '' : push === 'on' ? 'On' : 'Off'} onclick={() => (at = 'notifications')} />{/if}
    <MoreRow title="Import from ERP" h={52} onclick={() => (at = 'erp')} />
    <MoreRow title="Move grades to a new {device()}" h={52} onclick={() => (at = 'move')} />
    {#if !__PREVIEW__ && store.me && !store.me.admin}<MoreRow title="Look after a course" h={52} onclick={() => (at = 'after')} />{/if}
  </div>
  <div class="names look">
    <h2>Light or dark</h2>
    <Tray label="Light or dark" fit options={[['auto', `Same as ${device()}`], ['light', 'Light'], ['dark', 'Dark']] as const} value={theme.value} onpick={theme.set} />
  </div>
  <div class="names">
    <h2>Outside the app</h2>
    <div class="links">{#each LINKS as [n, u]}<a class="press" href={u} target="_blank" rel="noreferrer">{n}<Icon name="out" size={16} weight={2.2} /></a>{/each}</div>
  </div>
  <div class="quiet">
    <button class="about" onclick={() => (at = 'about')}>About, credits and licence</button>
    <a class="about" href="https://github.com/LordVantablack/ecosuckslmao/issues/new/choose" target="_blank" rel="noreferrer">Something wrong?</a>
  </div>
</section>

{#if at === 'account'}<Account onclose={close} />{/if}
{#if at === 'courses'}<MyCourses onclose={close} />{/if}
{#if at === 'notifications'}<Notifications onclose={close} />{/if}
{#if at === 'erp'}<ImportSheet onclose={close} />{/if}
{#if at === 'move'}<MoveGrades onclose={close} />{/if}
{#if at === 'check'}<Check onclose={close} />{/if}
{#if at === 'people'}<People onclose={close} />{/if}
{#if at === 'after'}<LookAfter onclose={close} />{/if}
{#if at === 'breaks'}<NoClasses onclose={close} />{/if}
{#if at === 'about'}
  <MorePage title="About" onclose={close}>
    <p>Made by LordVantablack, 2024B3A71053G, for students at BITS Goa. It isn’t run by the institute.</p>
    <p>The code is open to read at <a href="https://github.com/LordVantablack/ecosuckslmao" target="_blank" rel="noreferrer">github.com/LordVantablack/ecosuckslmao</a>. You can use it and change it, but not sell it.</p>
    {#if !__PREVIEW__}<p><a href="/privacy" target="_blank">Privacy</a></p>{/if}
    <h2 class="big">Made with</h2>
    <pre class="small">{credits}</pre>
  </MorePage>
{/if}

<style>
  /* Groups are held apart by space alone. */
  .wrap { display: grid; gap: 24px; padding-bottom: 16px; max-width: 620px; }
  h1 { height: 60px; margin-bottom: -20px; display: flex; align-items: center; font-size: 1.25rem; line-height: 1.4; }
  .who { width: 100%; min-height: 84px; padding: var(--s3) var(--s4); border-radius: 0; display: flex; align-items: center; gap: 12px; text-align: start; }
  .who > span { flex: 1; display: grid; gap: 2px; overflow-wrap: anywhere; }
  .who b { font-size: var(--t-main); line-height: 1.1; }
  .line { font-size: 0.9375rem; line-height: 1.3; color: var(--ink-soft); }
  .keep > div { padding: 14px; display: flex; align-items: center; gap: 12px; background: var(--panel); }
  .keep p { flex: 1; display: grid; gap: 2px; line-height: 1.25; }
  .keep p span { font-size: 0.9375rem; color: var(--ink-soft); }
  .look > :global([role='group']) { margin-top: 6px; }
  .links { padding-top: 6px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .links a { min-height: 48px; padding: 0 14px; display: flex; align-items: center; justify-content: space-between; border-radius: var(--r-button); background: var(--panel); color: var(--ink); font-weight: 600; text-decoration: none; }
  .quiet { display: flex; flex-wrap: wrap; justify-content: space-between; column-gap: 24px; }
  .about { height: 44px; display: flex; align-items: center; padding: 0; color: var(--ink-soft); font-size: 0.9375rem; text-decoration: underline; text-underline-offset: 3px; }
  p a { color: inherit; overflow-wrap: anywhere; }
  pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-family: inherit; color: var(--ink-soft); }
</style>
