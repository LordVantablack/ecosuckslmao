<script lang="ts">
  import type { Kind, Part } from '../../core/degree'
  import { branchName, shortName } from '../../core/setup'
  import { semName } from '../../core/semesters'
  import { BULLETIN } from '../../data/degree'
  import { KINDS, mine } from '../../data/degree.svelte'
  import { store } from '../../data/store.svelte'
  import Count from '../../ui/Count.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Account from '../Account.svelte'
  import ImportSheet from '../ImportSheet.svelte'
  import DegreeKind from './DegreeKind.svelte'
  import MinorPage from './Minor.svelte'
  import MinorPick from './MinorPick.svelte'
  import UnitBar from './UnitBar.svelte'

  let kind = $state<Kind | null>(null)
  let page = $state<'minor' | 'pick' | 'import' | 'branch' | null>(null)
  mine.load()

  const d = $derived(mine.now)
  const minor = $derived(mine.minor && { m: mine.minor, s: mine.of(mine.minor) })
  const who = $derived(mine.who)
  const title = $derived(who.be && who.msc ? `${branchName(who.msc)} and ${shortName(who.be)}` : who.be ? `B.E. ${branchName(who.be)}` : `M.Sc. ${branchName(who.msc)}`)
  const needs = $derived(store.plan.needs)
  /** For people whose degree has no rules yet, only what they've done so far. */
  const hours = (done: boolean) => mine.attempts.filter((a) => a.done === done).reduce((n, a) => n + a.course.units, 0)
  function sub(p: Part): string {
    const n = p.done.courses + p.now.courses
    if (p.kind === 'ps' && !n) return p.need.courses > 2 ? 'I and II, and a thesis' : 'I and II, or a thesis'
    return p.need.courses ? `${n} of ${p.need.courses} courses` : 'Your degree needs none'
  }
  /** Extra open electives aren't needed in a dual degree, so they only show when there are some. */
  const parts = $derived(d?.parts.filter((p) => p.need.units || p.done.courses || p.now.courses) ?? [])
</script>

{#snippet row(name: string, under: string, left: number, more: number, need: number, done: number, now: number, onopen: () => void)}
  <button class="kind flat" onclick={onopen} aria-label="{name}, {under}, {left ? `${left} units left` : more ? `${more} more courses` : 'nothing left'}">
    <span class="top"><span><b>{name}</b><span class="sub soft">{under}</span></span>{#if left}<b class="left"><Count value={String(left)} /></b>{:else if more}<b class="more">{more} more</b>{:else}<Icon name="check" size={22} weight={2.8} />{/if}</span>
    <UnitBar {need} {done} {now} />
  </button>
{/snippet}

<section aria-label="Your degree">
  {#if !who.be && !who.msc}
    <div class="end"><h2 class="say">Which branch are you in?</h2><p class="soft">Your degree’s courses depend on it.</p><button class="btn main" onclick={() => (page = 'branch')}>Pick your branch</button></div>
  {:else if who.joined >= 2026}
    <div class="hero mine"><h2 class="soft">Credit hours done</h2><p class="big">{hours(true)}</p>{#if hours(false)}<p class="then">{hours(false)} more this semester.</p>{/if}</div>
    <div class="end"><h2 class="say">Your degree rules aren’t out yet</h2><p class="soft">The degree changed for people who joined in 2026. We won’t guess what you need. Your courses add up here until BITS says.</p></div>
  {:else if mine.failed}
    <div class="end"><h2 class="say">Couldn’t load your degree</h2><p class="soft">It needs a connection the first time.</p><button class="btn main" onclick={() => mine.load()}>Try again</button></div>
  {:else if d}
    <div class="hero mine">
      <div class="nums"><div><h2 class="soft">Units left after {semName(store.sem)}</h2><p class="big" data-left><Count value={String(d.left)} /></p></div><p class="soft">of {d.total}</p></div>
      <div class="bar"><UnitBar need={d.total} done={d.done} now={d.now} tall keyed /></div>
    </div>
    <div class="head"><h2>{title}</h2><span class="soft">Units left</span></div>
    {#each parts as p (p.kind)}{@render row(KINDS[p.kind], sub(p), p.left, p.more, p.need.units, p.done.units, p.now.units, () => (kind = p.kind))}{/each}
    {#if minor}{@render row(`${minor.m.name} minor`, `${Math.min(minor.s.taken, minor.m.courses)} of ${minor.m.courses} courses`, minor.s.left, minor.s.more, minor.m.units, minor.s.done, minor.s.now, () => (page = 'minor'))}
    {:else}<button class="pick flat" onclick={() => (page = 'pick')}><span><b>Minor</b><span class="soft">Optional, 5 or 6 courses</span></span><span class="plus"><Icon name="plus" size={20} weight={2.4} /></span></button>{/if}
    <button class="from flat" onclick={() => (page = 'import')}><span>{needs ? 'From your ERP sheet.' : `From the ${BULLETIN} Bulletin.`}<b>{needs ? 'Import a newer one' : 'Use my ERP sheet instead'}</b></span><Icon name="next" size={20} /></button>
  {/if}
</section>

{#if kind && d}<DegreeKind {kind} {d} onclose={() => (kind = null)} />{/if}
{#if page === 'minor' && minor}<MinorPage m={minor.m} s={minor.s} onclose={() => (page = null)} />{/if}
{#if page === 'pick'}<MinorPick onclose={() => (page = null)} onpick={() => (page = 'minor')} />{/if}
{#if page === 'import'}<ImportSheet onclose={() => (page = null)} />{/if}
{#if page === 'branch'}<Account onclose={() => (page = null)} />{/if}

<style>
  .hero { flex: none; margin: 14px calc(-1 * var(--s5)) 0; padding: var(--s2) var(--s5); }
  .nums { display: flex; justify-content: space-between; align-items: flex-end; gap: var(--s3); }
  h2 { font-size: var(--t-body); line-height: normal; } .hero h2 { font-weight: 500; }
  .big { margin-top: var(--s2); font-size: 4.5rem; line-height: 0.9; font-weight: 800; letter-spacing: -0.03em; }
  .bar { margin-top: var(--s3); } .then { margin-top: var(--s3); font-size: 1.1875rem; line-height: 1.35; }
  .head { flex: none; height: 42px; display: flex; align-items: center; justify-content: space-between; gap: var(--s3); } .head span { flex: none; font-size: var(--t-small); }
  .kind { flex: none; width: 100%; min-height: 58px; padding: 8px 0 0; border-top: 1px solid var(--line); text-align: start; }
  .top { margin-bottom: var(--s2); display: flex; justify-content: space-between; align-items: center; gap: var(--s3); min-height: 21px; line-height: 1.2; } .top > :global(svg) { flex: none; }
  .sub { margin-left: var(--s2); font-size: var(--t-note); } .left { font-size: 1.3125rem; line-height: 1; font-weight: 800; } .more { flex: none; font-size: var(--t-small); }
  .pick, .from { flex: none; width: 100%; padding: 0; display: flex; align-items: center; justify-content: space-between; gap: var(--s3); border-top: 1px solid var(--line); text-align: start; }
  .pick { min-height: 60px; line-height: 1.2; } .pick b { display: block; } .pick .soft { font-size: var(--t-note); }
  .plus { flex: none; width: 60px; height: 44px; display: grid; place-items: center; border: 2px dashed var(--edge); border-radius: var(--r-button); }
  .from { min-height: 48px; margin-top: auto; font-size: var(--t-small); line-height: 1.25; } .from b { display: block; }
  .end { margin-top: auto; padding-block: var(--s6) var(--s5); display: grid; gap: var(--s3); } .end p { line-height: 1.4; } .end .btn { min-height: 52px; margin-top: var(--s2); }
  .say { font-size: 2.125rem; line-height: 1.05; font-weight: 800; letter-spacing: -0.02em; }
  @media (min-width: 900px) { .hero { margin-inline: 0; } }
</style>
