<script lang="ts">
  import { flip } from 'svelte/animate'
  import { SvelteMap } from 'svelte/reactivity'
  import { nameOf as evalName } from '../core/evals'
  import { label, spaced, whenOf, type Handled } from '../core/resources'
  import { RATES, WHY_MAX, termName, type QueuedReview } from '../core/reviews'
  import type { ReportedSeating } from '../core/seating'
  import { checks } from '../data/checks.svelte'
  import { open } from '../data/open.svelte'
  import { decide, decideResource, fileUrl, keepSeating, removeSeating, resourceReports, seatingUrl } from '../data/remote'
  import { store } from '../data/store.svelte'
  import Icon from '../ui/Icon.svelte'
  import Page from '../ui/Page.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import Tray from '../ui/Tray.svelte'
  import { grow, shuffle } from '../ui/motion'
  import EvalForm from './EvalForm.svelte'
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
  const items = $derived<Item[]>([
    ...(show === 'reviews' ? [] : [...store.handling.reported.map((file) => ({ id: file.id, file })), ...checks.seating.map((plan) => ({ id: plan.id, plan }))]),
    ...(show === 'files' ? [] : checks.waiting.map((review) => ({ id: review.id, review }))),
  ])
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
</script>

{#snippet reports(l: string[] | undefined, n = l?.length ?? 0)}
  {#if n}<div class="said"><b class="small">Reported by {n} {n === 1 ? 'person' : 'people'}</b>{#each l ?? [] as t}<span>“{t}”</span>{/each}</div>{/if}
{/snippet}
{#snippet about(r: QueuedReview)}
  <div class="head"><b>{spaced(r.course)}</b><span class="small soft">{r.by ? `${r.by.name}, ${r.by.id}` : 'Anonymous'}</span></div>
  <p>{r.stars} out of 5, would {r.again ? '' : 'not '}take it again</p>
  {#if RATES.some(([k]) => r[k])}<div class="rates">{#each RATES.filter(([k]) => r[k]) as [k, t]}<span class="small soft">{t}<br /><b class="num">{r[k]}</b> of 5</span>{/each}</div>{/if}
  {#if r.prof || r.term}<p class="small soft">{[r.prof, r.term && termName(r.term)].filter(Boolean).join(', ')}</p>{/if}
  {#if r.text}<p class="text">{r.text}</p>{/if}
{/snippet}

<Page title="To check" {onclose}>
  {#if checks.leads && checks.count}<Tray label="What to show" options={[['all', `All ${checks.count}`], ['reviews', `Reviews ${checks.waiting.length}`], ['files', `Files ${checks.files}`]]} value={show} onpick={(v) => (show = v)} />{/if}
  {#if error}<Notice>{error}</Notice>{/if}

  {#if items.length}
    <ul>
      {#each items as x (x.id)}
        <li animate:flip={shuffle()} transition:grow><article>
          {#if 'file' in x}
            <div class="lead"><Icon name="file" weight={1.8} /><div class="head"><b>{label(x.file)}</b><span class="small soft">{x.file.courses.map(spaced).join(', ')}, {whenOf(x.file)}</span><span class="small soft">Posted{x.file.by ? ` by ${x.file.by}` : ''} on {new Date(x.file.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}</span></div></div>
            {@render reports(said.get(x.id), x.file.flags)}
            <div class="acts three"><a class="btn" href={fileUrl(x.file)} target="_blank" rel="noopener noreferrer">Open</a><button class="btn" disabled={busy === x.id} onclick={() => tap(x.id, () => store.handle(() => decideResource(x.file, 'live')), 'Kept, and the reports are cleared')}>Keep</button><button class="btn main" onclick={() => (down = x.file)}>Take down</button></div>
            <button class="fix" onclick={() => (open.resource = x.id)}>Wrong course or year? Fix the details</button>
          {:else if 'plan' in x}
            <div class="lead"><Icon name="file" weight={1.8} /><div class="head"><b>Seating plan, {exam(x.plan)}</b><span class="small soft">{x.plan.name}</span><span class="small soft">Added by {x.plan.by}</span></div></div>
            {@render reports(x.plan.reports)}
            <div class="acts three"><a class="btn" href={seatingUrl(x.id)} target="_blank" rel="noopener noreferrer">Open</a><button class="btn" disabled={busy === x.id} onclick={() => tap(x.id, () => keepSeating(x.id), 'Kept, and the reports are cleared')}>Keep</button><button class="btn main" onclick={() => (plan = x.plan)}>Take down</button></div>
          {:else}
            {@render about(x.review)}
            {@render reports(x.review.reports)}
            {@const up = x.review.state === 'shown'}
            <div class="acts"><button class="btn" onclick={() => (turn = x.review)}>{up ? 'Take down' : 'Turn down'}</button><button class="btn main" disabled={busy === x.id} onclick={() => tap(x.id, () => decide(x.review, up ? 'keep' : 'approve'), up ? 'Kept, and the reports are cleared' : 'Approved. Everyone can see it now.')}>{up ? 'Keep' : 'Approve'}</button></div>
          {/if}
        </article></li>
      {/each}
    </ul>
  {:else if checks.loaded}
    <div class="clear"><p class="big">Nothing to check</p><p class="soft">New reports{checks.leads ? ' and reviews' : ''} show up here, and as a number in More.</p></div>
  {:else if !error}<p class="soft" role="status">Loading…</p>{/if}

  <div class="after">
    <MoreRow title="Post an eval for everyone" sub="A quiz or exam for a whole course" onclick={() => (posting = true)} />
    {#if store.handling.gone.length}<details><summary>Files taken down lately ({store.handling.gone.length})<Icon name="down" size={18} /></summary><ul class="old">
      {#each store.handling.gone as r (r.id)}<li animate:flip={shuffle()} transition:grow><MoreRow title={label(r)} sub="{r.courses.map(spaced).join(', ')}, {whenOf(r)}. {r.reason}">{#snippet end()}<button class="btn" onclick={() => (back = r)}>Put back</button>{/snippet}</MoreRow></li>{/each}
    </ul></details>{/if}
    {#if turned.length}<details><summary>Reviews turned down ({turned.length})<Icon name="down" size={18} /></summary><ul>
      {#each turned as r (r.id)}<li animate:flip={shuffle()} transition:grow><article>{@render about(r)}<p class="small soft">{r.why}</p><button class="btn" disabled={busy === r.id} onclick={() => tap(r.id, () => decide(r, 'approve'), 'Approved. Everyone can see it now.')}>Approve after all</button></article></li>{/each}
    </ul></details>{/if}
  </div>

  {#if down}{@const r = down}<ReasonSheet title="Why take it down?" reasons={['Wrong course', 'Out of date', 'Can’t be read', 'Not allowed']} yes="Take down" note="{r.by ?? 'Whoever posted it'} sees the reason. It goes in the change log with your name, and you can put the file back for 30 days."
    onyes={(why) => act(() => store.handle(() => decideResource(r, 'removed', why)), 'Taken down')} onclose={() => (down = null)} />{/if}
  {#if back}{@const r = back}<ReasonSheet title="Why put it back?" reasons={['Taken down by mistake', 'It was fixed']} yes="Put back" note="This goes in the change log with your name."
    onyes={(why) => act(() => store.handle(() => decideResource(r, 'live', why)), 'Put back for everyone')} onclose={() => (back = null)} />{/if}
  {#if turn}{@const r = turn}{@const up = r.state === 'shown'}<ReasonSheet title={up ? 'Why take it down?' : 'Why turn it down?'} reasons={['Insults someone', 'Not about the course', 'Gives someone away', 'Spam']} max={WHY_MAX} yes={up ? 'Take down' : 'Turn down'} note="Whoever wrote it sees the reason and can fix it.{r.by ? '' : ' You won’t see who they are.'}"
    onyes={(why) => act(() => decide(r, up ? 'hide' : 'reject', why), up ? 'Taken down' : 'Turned down')} onclose={() => (turn = null)} />{/if}
  {#if plan}{@const s = plan}
    <Sheet title="Take this seating plan down?" onclose={() => (plan = null)}>
      <p>It’s deleted for everyone and can’t be put back. This goes in the change log with your name.</p>
      <div class="acts"><button class="btn" onclick={() => (plan = null)}>Cancel</button><button class="btn main" onclick={() => { plan = null; tap(s.id, () => removeSeating(s.id), 'Taken down') }}>Take down</button></div>
    </Sheet>{/if}
  {#if posting}<EvalForm e={null} onclose={() => (posting = false)} />{/if}
</Page>

<style>
  ul { margin: 0; padding: 0; list-style: none; }
  /* Padding rather than a gap, so a card leaving takes its own space with it. */
  li { padding-bottom: var(--s3); }
  .old li { padding: 0; }
  article { border: 2px solid var(--ink); padding: var(--s3); display: grid; gap: var(--s3); overflow-wrap: anywhere; }
  .lead { display: flex; gap: var(--s2); }
  .head { display: grid; gap: 2px; line-height: 1.25; }
  .said { background: var(--panel); padding: var(--s2) var(--s3); display: grid; gap: var(--s1); line-height: 1.3; }
  .rates { display: flex; gap: var(--s4); }
  .rates > span { flex: 1; }
  .rates b { font-size: var(--t-title); color: var(--ink); }
  .text { white-space: pre-wrap; }
  .acts { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); }
  .three { grid-template-columns: repeat(3, 1fr); }
  .acts .btn { padding: 0 var(--s1); }
  a.btn { display: grid; place-items: center; color: inherit; text-decoration: none; }
  .fix { justify-self: start; min-height: 44px; padding: 0; font-size: var(--t-small); text-decoration: underline; text-underline-offset: 3px; }
  .clear { padding-block: 12vh; display: grid; gap: var(--s2); }
  .big { font-size: var(--t-head); line-height: 1.05; font-weight: 700; }
  summary { min-height: var(--tap); display: flex; align-items: center; justify-content: space-between; cursor: pointer; color: var(--ink-soft); }
  summary :global(svg) { transition: rotate var(--move); }
  [open] > summary :global(svg) { rotate: 180deg; }
</style>
