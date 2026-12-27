<script lang="ts">
  import { flip } from 'svelte/animate'
  import { SvelteMap } from 'svelte/reactivity'
  import { nameOf as evalName } from '../core/evals'
  import { label, spaced, yearText, type Handled } from '../core/resources'
  import { RATES, WHY_MAX, type QueuedReview } from '../core/reviews'
  import type { ReportedSeating } from '../core/seating'
  import { branchName, shortName, teams } from '../core/people'
  import { branchOf } from '../core/roles'
  import { callName, niceName } from '../core/setup'
  import { loadTitles } from '../data/catalog'
  import { checks } from '../data/checks.svelte'
  import { decide, decideResource, fileUrl, keepSeating, people, removeSeating, resourceReports, seatingUrl } from '../data/remote'
  import { store } from '../data/store.svelte'
  import Icon from '../ui/Icon.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import { grow, shuffle } from '../ui/motion'
  import EvalForm from './EvalForm.svelte'
  import MorePage from './MorePage.svelte'
  import MoreRow from './MoreRow.svelte'
  import Notice from './Notice.svelte'
  import ReasonSheet from './ReasonSheet.svelte'
  let { onclose }: { onclose: () => void } = $props()

  let show = $state<'all' | 'reviews' | 'files'>('all')
  let error = $state('')
  let busy = $state('')
  let down = $state.raw<Handled | null>(null)
  let back = $state.raw<Handled | null>(null)
  let turn = $state.raw<QueuedReview | null>(null)
  let plan = $state.raw<ReportedSeating | null>(null)
  let posting = $state(false)

  /** What people said about each file. They come one file at a time, so they're kept once asked for. */
  const said = new SvelteMap<string, string[]>()
  async function load() {
    await checks.load()
    for (const r of store.handling.reported) if (!said.has(r.id)) resourceReports(r.id).then((l) => said.set(r.id, l.map((x) => x.reason)), () => {})
  }
  load().catch((e) => (error = e.message))

  type Item = { id: string; file: Handled } | { id: string; plan: ReportedSeating } | { id: string; review: QueuedReview }
  /** The most reported first. */
  const files = $derived<Item[]>([...store.handling.reported.toSorted((a, b) => (b.flags ?? 0) - (a.flags ?? 0)).map((file) => ({ id: file.id, file })), ...checks.seating.map((plan) => ({ id: plan.id, plan }))])
  const reviews = $derived<Item[]>(checks.waiting.map((review) => ({ id: review.id, review })))
  /** Reviews are a president's main job, and nobody else can do them, so they come first. The owner steps in on files. */
  const items = $derived(show === 'files' ? files : show === 'reviews' ? reviews : store.me!.admin ? [...files, ...reviews] : [...reviews, ...files])
  const turned = $derived(checks.reviews.filter((r) => r.state === 'turned-down'))

  /** Does it, says so, and fetches the list again. Throws, for the sheets that show it themselves. */
  async function act(run: () => Promise<unknown>, done: string) {
    try { await run(); store.say(done) } finally { await load().catch(() => {}) }
  }
  async function tap(id: string, run: () => Promise<unknown>, done: string) {
    busy = id; error = ''
    try { await act(run, done) } catch (e) { error = (e as Error).message }
    busy = ''
  }
  const exam = (s: ReportedSeating) => { const e = store.shared.find((x) => x.id === s.eval); return e ? evalName(e) : `${spaced(s.course)} ${/:(Midsem|Compre):/.exec(s.eval)?.[1]?.toLowerCase() ?? ''}`.trim() }

  let titles = $state.raw(new Map<string, string>())
  loadTitles().then((t) => (titles = t), () => {})
  const course = (key: string) => [spaced(key), titles.get(key)].filter(Boolean).join(' ')
  /** 'Midsem paper, 2025' or the name they gave it. */
  const nameOf = (r: Handled) => (r.kind === 'paper' || r.kind === 'handout' ? `${label(r)}, ${r.kind === 'paper' ? r.year : yearText(r.year)}` : label(r))
  const day = (at: number) => new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })
  /** Whose courses these are: 'Second-year Computer Science'. */
  const scope = store.me!.roles.filter((r) => !r.cover).map((r) => r.role === 'course' ? spaced(r.value) : `${r.role === 'rep1' ? 'First' : 'Second'}-year ${branchName(r.value)}`).join(' and ')
  /** The branches with a president. Only the owner sees them all, and is told when a review came to them for want of one. */
  let led = $state.raw<string[] | null>(null)
  if (store.me!.admin) people().then((l) => (led = teams(l).filter((t) => t.seats.president).map((t) => t.value)), () => {})
  const nobody = (r: QueuedReview) => { const b = branchOf(r.course); return b && led && !led.includes(b) ? `No ${branchName(b)} president yet` : '' }
</script>

{#snippet reports(l: string[] | undefined, n = l?.length ?? 0)}
  {#if n}<div class="said"><b>Reported by {n} {n === 1 ? 'person' : 'people'}</b>{#each l ?? [] as t}<span>“{t}”</span>{/each}</div>{/if}
{/snippet}
{#snippet file(name: string, line: string, by: string)}
  <div class="lead"><Icon name="file" weight={1.8} /><div class="head"><b>{name}</b><span class="small soft">{line}</span><span class="small soft">{by}</span></div></div>
{/snippet}
{#snippet about(r: QueuedReview)}
  <div class="head"><b>{course(r.course)}</b><span class="small soft">{[r.by ? `${niceName(r.by.name)}, ${r.by.id}` : 'Anonymous', nobody(r)].filter(Boolean).join('. ')}</span>{#if r.prof}<span class="small soft">Professor: {r.prof}</span>{/if}</div>
  {#if RATES.some(([k]) => r[k])}<div class="rates">{#each RATES.filter(([k]) => r[k]) as [k, t]}<span>{t}<br /><b class="num">{r[k]}</b> of 5</span>{/each}</div>{/if}
  {#if r.text}<p class="text">{r.text}</p>{/if}
{/snippet}

<MorePage title="To check" gap={items.length ? 12 : 16} {onclose}>
  {#if checks.leads}{#if checks.count}<div class="chips" role="group" aria-label="What to show">{#each [['all', 'All', checks.count], ['reviews', 'Reviews', checks.waiting.length], ['files', 'Files', checks.files]] as const as [id, name, n]}<button class="btn" aria-pressed={show === id} onclick={() => (show = id)}>{name} {n}</button>{/each}</div>{/if}
  {:else if items.length}<p class="note">{scope}</p>{/if}
  {#if error}<Notice>{error}</Notice>{/if}

  {#if items.length}
    <ul class="cards">
      {#each items as x (x.id)}
        <li animate:flip={shuffle()} transition:grow><article>
          {#if 'file' in x}
            {@render file(nameOf(x.file), x.file.courses.map(course).join(', '), `Posted${x.file.by ? ` by ${shortName(x.file.by)}` : ''} on ${day(x.file.at)}`)}
            {@render reports(said.get(x.id), x.file.flags)}
            <div class="acts"><a class="btn with" href={fileUrl(x.file)} target="_blank" rel="noopener noreferrer">Open</a><button class="btn" disabled={busy === x.id} onclick={() => tap(x.id, () => store.handle(() => decideResource(x.file, 'live')), 'Kept, and the reports are cleared')}>Keep</button><button class="btn main" onclick={() => (down = x.file)}>Take down</button></div>
          {:else if 'plan' in x}
            {@render file(`Seating plan, ${exam(x.plan)}`, x.plan.name, `Posted by ${shortName(x.plan.by)} on ${day(x.plan.at)}`)}
            {@render reports(x.plan.reports)}
            <div class="acts"><a class="btn with" href={seatingUrl(x.id)} target="_blank" rel="noopener noreferrer">Open</a><button class="btn" disabled={busy === x.id} onclick={() => tap(x.id, () => keepSeating(x.id), 'Kept, and the reports are cleared')}>Keep</button><button class="btn main" onclick={() => (plan = x.plan)}>Take down</button></div>
          {:else}
            {@const up = x.review.state === 'shown'}
            {@render about(x.review)}
            {@render reports(x.review.reports)}
            <div class="two"><button class="btn" onclick={() => (turn = x.review)}>{up ? 'Take down' : 'Turn down'}</button><button class="btn main" disabled={busy === x.id} onclick={() => tap(x.id, () => decide(x.review, up ? 'keep' : 'approve'), up ? 'Kept, and the reports are cleared' : 'Approved. Everyone can see it now.')}>{up ? 'Keep' : 'Approve'}</button></div>
          {/if}
        </article></li>
      {/each}
    </ul>
  {:else if checks.loaded}
    <div class="clear"><span class="huge">Nothing to check</span><p>New {checks.leads ? 'reviews and reports' : `reports for ${scope.replace(/^(First|Second)/, (w) => w.toLowerCase())}`} show up here, and as a number in More.</p></div>
  {/if}

  {#if !checks.leads}<div class="post"><MoreRow title="Post an eval for everyone" sub="Opens the add form in Calendar" h={60} plain onclick={() => (posting = true)}>{#snippet end()}<Icon name="plus" size={22} weight={2.2} />{/snippet}</MoreRow></div>{/if}
  {#if store.handling.gone.length}<details><summary>Files taken down lately ({store.handling.gone.length})<Icon name="down" size={18} /></summary><ul>
    {#each store.handling.gone as r (r.id)}<li animate:flip={shuffle()} transition:grow><MoreRow title={nameOf(r)} sub="{r.courses.map(spaced).join(', ')}. {r.reason}">{#snippet end()}<button class="btn low" onclick={() => (back = r)}>Put back</button>{/snippet}</MoreRow></li>{/each}
  </ul></details>{/if}
  {#if turned.length}<details><summary>Reviews turned down ({turned.length})<Icon name="down" size={18} /></summary><ul class="cards">
    {#each turned as r (r.id)}<li animate:flip={shuffle()} transition:grow><article>{@render about(r)}<p class="note">{r.why}</p><button class="btn" disabled={busy === r.id} onclick={() => tap(r.id, () => decide(r, 'approve'), 'Approved. Everyone can see it now.')}>Approve after all</button></article></li>{/each}
  </ul></details>{/if}

  {#if down}{@const r = down}<ReasonSheet title="Why take it down?" reasons={['Wrong course', 'Out of date', 'Can’t be read', 'Not allowed']} yes="Take down" note="{r.by ? callName('', r.by) : 'Whoever posted it'} sees the reason. It goes in the change log with your name, and you can put the file back."
    onyes={(why) => act(() => store.handle(() => decideResource(r, 'removed', why)), 'Taken down')} onclose={() => (down = null)} />{/if}
  {#if back}{@const r = back}<ReasonSheet title="Why put it back?" reasons={['Taken down by mistake', 'It was fixed']} yes="Put back" note="This goes in the change log with your name."
    onyes={(why) => act(() => store.handle(() => decideResource(r, 'live', why)), 'Put back for everyone')} onclose={() => (back = null)} />{/if}
  {#if turn}{@const r = turn}{@const up = r.state === 'shown'}<ReasonSheet title={up ? 'Why take it down?' : 'Why turn it down?'} reasons={['Insults someone', 'Not about the course', 'Gives someone away', 'Spam']} max={WHY_MAX} yes={up ? 'Take down' : 'Turn down'} note="Whoever wrote it sees the reason and can fix it.{r.by ? '' : ' You won’t see who they are.'}"
    onyes={(why) => act(() => decide(r, up ? 'hide' : 'reject', why), up ? 'Taken down' : 'Turned down')} onclose={() => (turn = null)} />{/if}
  {#if plan}{@const s = plan}
    <Sheet title="Take this seating plan down?" onclose={() => (plan = null)}>
      <p>It’s deleted for everyone and can’t be put back. This goes in the change log with your name.</p>
      <div class="two"><button class="btn" onclick={() => (plan = null)}>Cancel</button><button class="btn main" onclick={() => { plan = null; tap(s.id, () => removeSeating(s.id), 'Taken down') }}>Take down</button></div>
    </Sheet>{/if}

  {#snippet over()}
    {#if posting}<EvalForm e={null} everyone onclose={() => (posting = false)} />{/if}
  {/snippet}
</MorePage>

<style>
  /* Padding rather than a gap, so a card leaving takes its own space with it. */
  .cards { margin-bottom: -12px; }
  .cards li { padding-bottom: 12px; }
  article { border: 2px solid var(--ink); padding: 14px; display: grid; gap: 10px; overflow-wrap: anywhere; }
  .lead { display: flex; gap: 10px; }
  .head { display: grid; gap: 2px; }
  .head b { font-size: var(--t-body); line-height: 1.2; }
  .said { background: var(--panel); padding: 10px 12px; display: grid; gap: 4px; }
  .said b { font-size: 0.875rem; }
  .said span { font-size: 0.9375rem; line-height: 1.3; }
  .rates { display: flex; }
  .rates > span { flex: 1; font-size: 0.875rem; color: var(--ink-soft); }
  .rates b { font-size: 1.1875rem; color: var(--ink); }
  .text { white-space: pre-wrap; }
  .acts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .acts .btn { padding: 0 8px; }
  .post { border-top: 1px solid var(--line); }
  .clear { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 8px; }
  .clear p { font-size: var(--t-body); color: var(--ink-soft); }
  .huge { font-size: var(--t-head); line-height: 1.05; font-weight: 700; letter-spacing: -0.015em; }
  summary { min-height: var(--tap); display: flex; align-items: center; justify-content: space-between; cursor: pointer; font-size: 0.9375rem; color: var(--ink-soft); }
  summary :global(svg) { transition: rotate var(--move); }
  [open] > summary :global(svg) { rotate: 180deg; }
</style>
