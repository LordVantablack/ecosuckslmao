<script lang="ts">
  import { flip } from 'svelte/animate'
  import { SvelteSet } from 'svelte/reactivity'
  import { BRANCHES } from '../core/branches'
  import { codeKey } from '../core/cgpa'
  import { branchName } from '../core/people'
  import { spaced } from '../core/resources'
  import { isShared, type HeldRole } from '../core/roles'
  import { loadCatalog, search, type Entry } from '../data/catalog'
  import { openRoles, unappoint, volunteer } from '../data/remote'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import { grow, shuffle } from '../ui/motion'
  import MorePage from './MorePage.svelte'
  import MoreRow from './MoreRow.svelte'
  import Notice from './Notice.svelte'
  /** Where anyone can take on a course that nobody covers, or a whole year of their branch. It's theirs at once. */
  let { onclose }: { onclose: () => void } = $props()

  let all = $state.raw<Entry[]>([])
  loadCatalog().then((l) => (all = l), () => {})
  const titles = $derived(new Map(all.map((e) => [codeKey(e[0]), e[1]])))
  const courseName = (key: string) => store.courses.find((c) => codeKey(c.code) === key)?.title || titles.get(key) || spaced(key)
  const nameOf = (r: HeldRole) => (r.role === 'course' ? courseName(r.value) : `${r.role === 'rep1' ? 'First' : 'Second'}-year ${branchName(r.value)}`)
  const subOf = (r: HeldRole) => (r.role === 'course' ? (courseName(r.value) === spaced(r.value) ? '' : spaced(r.value)) : isShared(r.role) ? 'First-year courses, for every branch' : 'Every course that year')
  const id = (r: HeldRole) => `${r.role} ${r.value}`

  const mine = $derived(store.me!.roles.filter((r) => !r.cover))
  const branches = [store.profile.be, store.profile.msc].flatMap((b) => BRANCHES.find((x) => x[0] === b)?.[2][0] ?? [])
  let free = $state.raw<HeldRole[] | null>(null)
  let error = $state('')
  async function load() {
    try { free = (await openRoles(store.courses.filter((c) => c.sem === store.sem && c.code).map((c) => codeKey(c.code)), branches)).open } catch (e) { error = (e as Error).message }
  }
  load()

  let q = $state('')
  const hits = $derived(search(all, q, 4))
  /** Searched for, and already looked after. */
  const taken = new SvelteSet<string>()
  async function look(e: Entry) {
    const value = codeKey(e[0]); error = ''
    try { const l = (await openRoles([value], [])).open; if (l[0]) taking = l[0]; else taken.add(value) } catch (err) { error = (err as Error).message }
  }

  let taking = $state.raw<HeldRole | null>(null)
  let leaving = $state.raw<HeldRole | null>(null)
  let busy = $state(false)
  async function run(what: () => Promise<unknown>, done: string) {
    busy = true; error = ''
    try { await what(); await store.pull().catch(() => {}); await load(); taking = leaving = null; q = ''; store.say(done) } catch (e) { error = (e as Error).message }
    busy = false
  }
</script>

<MorePage title="Look after a course" gap={28} {onclose}>
  <p class="lead">Post evals for everyone in a course, and take down files that people report.</p>
  {#if error && !taking && !leaving}<Notice>{error}</Notice>{/if}

  {#if mine.length}<div class="names"><h2>Yours</h2><ul>{#each mine as r (id(r))}<li animate:flip={shuffle()} transition:grow><MoreRow title={r.role === 'president' ? `${branchName(r.value)} president` : nameOf(r)} sub={r.role === 'president' ? '' : subOf(r)}>{#snippet end()}{#if r.role !== 'president'}<button class="act" aria-label="Stop looking after {nameOf(r)}" onclick={() => { error = ''; leaving = r }}>Stop</button>{/if}{/snippet}</MoreRow></li>{/each}</ul></div>{/if}

  {#if free}<div class="names"><h2>{free.length ? 'Need someone' : 'Your courses all have someone'}</h2><ul>{#each free as r (id(r))}<li animate:flip={shuffle()} transition:grow><MoreRow title={nameOf(r)} sub={subOf(r)}>{#snippet end()}<button class="btn low" aria-label="Take on {nameOf(r)}" onclick={() => { error = ''; taking = r }}>Take it</button>{/snippet}</MoreRow></li>{/each}</ul></div>{/if}

  <div class="names">
    <h2><label for="la-find">Another course</label></h2>
    <input id="la-find" enterkeyhint="search" bind:value={q} autocomplete="off" placeholder="Code or name" />
    <ul>{#each hits as h (h[0])}{@const gone = taken.has(codeKey(h[0]))}<li transition:grow><MoreRow title={h[1]} sub={h[0]} value={gone ? 'Has someone' : ''} onclick={gone ? undefined : () => look(h)} /></li>{/each}</ul>
  </div>

  {#if taking}{@const r = taking}
    <Sheet title="Look after {nameOf(r)}?" onclose={() => (taking = null)}>
      <p>It’s yours straight away. What you post goes to everyone taking {r.role === 'course' ? 'it' : 'those courses'}.</p>
      <p class="note">Your name goes in the change log. You can stop whenever you like.</p>
      {#if error}<Notice>{error}</Notice>{/if}
      <div class="two"><button class="btn" onclick={() => (taking = null)}>Not now</button><button class="btn main" disabled={busy} onclick={() => run(() => volunteer(r), `You look after ${nameOf(r)} now`)}>Take it on</button></div>
    </Sheet>
  {:else if leaving}{@const r = leaving}
    <Sheet title="Stop looking after {nameOf(r)}?" onclose={() => (leaving = null)}>
      <p>What you posted stays up. Someone else can take it on.</p>
      {#if error}<Notice>{error}</Notice>{/if}
      <div class="two"><button class="btn" onclick={() => (leaving = null)}>Keep it</button><button class="btn main" disabled={busy} onclick={() => run(() => unappoint({ email: store.me!.email, role: r.role, value: r.value }), 'Done. Someone else can take it on.')}>Stop</button></div>
    </Sheet>
  {/if}
</MorePage>

<style>
  .lead { font-size: var(--t-body); }
  label { display: inline; font: inherit; }
  input { margin: 6px 0 4px; }
</style>
