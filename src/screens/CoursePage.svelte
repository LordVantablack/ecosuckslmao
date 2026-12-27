<script lang="ts">
  import { BRANCHES } from '../core/branches'
  import { codeKey } from '../core/cgpa'
  import { allEvals, isPast, nowParts, type Eval } from '../core/evals'
  import { examsOf, list, professors, realName, slotText, type Professor } from '../core/materials'
  import { label, spaced, whenOf } from '../core/resources'
  import { withShared } from '../core/shared'
  import { DAYS, KINDS, chosen, startOf, undecided, type Offering, type Taken, type Timetable } from '../core/timetable'
  import { taking } from '../core/taking'
  import { browse } from '../data/browse.svelte'
  import { loadCatalog } from '../data/catalog'
  import { SIGN_IN } from '../data/remote'
  import { open } from '../data/open.svelte'
  import { CourseReviews } from '../data/reviews.svelte'
  import { store } from '../data/store.svelte'
  import { loadTimetable } from '../data/timetable'
  import { fade } from '../ui/motion'
  import Icon from '../ui/Icon.svelte'
  import Mark from '../ui/Mark.svelte'
  import Page from '../ui/Page.svelte'
  import EvalForm from './EvalForm.svelte'
  import EvalRow from './EvalRow.svelte'
  import EvalSheet from './EvalSheet.svelte'
  import MyReviewCard from './MyReviewCard.svelte'
  import Reports from './Reports.svelte'
  import Reviews from './Reviews.svelte'
  import ReviewSummary from './ReviewSummary.svelte'
  import Row from './Row.svelte'
  import SectionSheet from './SectionSheet.svelte'
  import WriteReview from './WriteReview.svelte'
  /**
   * Everything about one course. `code` is its key, like 'CSF213'. One you're taking opens on your class and evals.
   * One you aren't opens on its reviews, because you're deciding whether to take it.
   */
  let { code, onclose }: { code: string; onclose: () => void } = $props()

  const own = $derived([...store.courses].reverse().find((c) => codeKey(c.code) === code))
  const now = $derived(own && own.sem === store.sem && taking(own) ? own : undefined)
  let info = $state.raw<{ title: string; units: number | null }>({ title: '', units: null })
  let table = $state.raw<Timetable | null>(null)
  let offering = $state.raw<Offering | undefined>()
  // svelte-ignore state_referenced_locally
  loadCatalog().then((l) => { const e = l.find((x) => codeKey(x[0]) === code); if (e) info = { title: e[1], units: e[2] } }, () => {})
  // svelte-ignore state_referenced_locally
  loadTimetable().then((t) => { table = t.all; offering = t.find(code) }, () => {})
  const title = $derived(own?.title || info.title || spaced(code))
  const units = $derived(own?.units ?? info.units)
  const branch = $derived(BRANCHES.find((b) => b[2].some((o) => new RegExp(`^${o}[A-Z]\\d`).test(code)))?.[1])

  const taken = $derived<Taken[]>(now && offering ? [{ id: now.id, code: now.code, offering, picks: now.picks ?? {} }] : [])
  const classes = $derived(taken[0] ? chosen(taken[0].offering, taken[0].picks) : [])
  const missing = $derived(taken[0] ? undecided(taken[0].offering, taken[0].picks) : [])
  const evals = $derived.by(() => {
    const known = withShared(store.evals, store.shared, [code]).filter((e) => codeKey(e.code) === code && e.kind !== 'Reminder')
    return (now ? allEvals(known, taken) : table ? examsOf(table, known, (k) => k === code) : known).filter((e) => !isPast(e, nowParts()))
  })
  const teachers = $derived.by(() => {
    if (!table) return []
    const by = new Map<string, Professor>(professors(table, store.people).map((p) => [p.name, p]))
    return [...new Set(offering?.s.map((s) => realName(s[2])).filter(Boolean))].map((n) => ({ name: n, classes: by.get(n)!.classes.filter((c) => c.codes.includes(code)) }))
  })

  const files = $derived(store.resources.filter((r) => r.courses.includes(code)))
  const papers = $derived(files.filter((r) => r.kind === 'paper').length)
  const removed = $derived(store.handling.mine.filter((r) => r.courses.includes(code) && r.state === 'removed' && r.reason))
  $effect(() => { if (store.me) store.loadHandling().catch(() => {}) })

  // svelte-ignore state_referenced_locally
  const r = new CourseReviews(code)
  const who = $derived(store.me?.email)
  $effect(() => { if (who) queueMicrotask(() => r.load()) })
  const count = $derived(r.list?.length ?? 0)

  let reading = $state(false)
  let writing = $state(false)
  let choosing = $state(false)
  let looking = $state<string | null>(null)
  let changing = $state.raw<Eval | null>(null)
  const current = $derived(evals.find((e) => e.id === looking))
  let readying = $state(false)
  let error = $state('')
  async function write() {
    readying = true; error = ''
    try { await r.ready(); writing = true } catch (e) { error = (e as Error).message; reading = false }
    readying = false
  }
</script>

{#snippet reviews()}
  {#if !__PREVIEW__}
    <section class="reviews" aria-label="Reviews">
      {#if now}<h2>Reviews</h2>{/if}
      {#if !store.me}<p class="soft">Sign in to read what others said about this course, or to write a review. You can stay anonymous.</p><div><a class="btn main go" href={SIGN_IN}>Sign in with BITS mail</a></div>
      {:else if r.list}
        <div class={['all', !now && 'other']} in:fade>
          {#if r.mine}<MyReviewCard {r} onwrite={write} />{/if}
          {#if count}<ReviewSummary list={r.list} />{:else if !r.mine}<p class="soft">No reviews yet.{r.taken ? ' Yours would be the first.' : ''}</p>{/if}
          <div class="acts">
            {#if count}<button class={['btn', !(r.taken && !r.mine) && 'main']} onclick={() => (reading = true)}>{count === 1 ? 'Read it' : `Read all ${count}${r.taken ? '' : ' reviews'}`}</button>{/if}
            {#if r.taken && !r.mine}<button class="btn main" disabled={readying} onclick={write}>{count ? 'Write one' : 'Write a review'}</button>{/if}
          </div>
          {#if !r.taken}<p class="note soft">You can write one once this is in your courses.</p>{/if}
        </div>
      {:else if !r.error}<p class="soft">Loading reviews…</p>{/if}
      {#if r.error || error}<p role="alert" class="error"><Icon name="alert" /><span>{r.error || error}</span></p>{#if r.error}<div><button class="btn" onclick={() => r.load()}>Try again</button></div>{/if}{/if}
    </section>
  {/if}
{/snippet}

<Page {title} above={spaced(code)} heading={false} kind="class" icon="arrow" nav {onclose}>
{#snippet head()}<h1 class="title">{title}</h1><p class="about">{[units && `${units} ${units === 1 ? 'unit' : 'units'}`, branch].filter(Boolean).join(', ')}</p>{/snippet}
<div class="in">

  {#if now}
    {#if classes.length || missing.length}
      <section class="classes" aria-label="Your classes">
        {#each classes as [kind, n, teacher, slots, room], i (kind)}
          <button class={['block class', i === 0 && 'first']} onclick={() => (choosing = true)}>
            <span class="split"><span>Your {KINDS[kind].toLowerCase()}, section {n}</span>{#if i === 0}<Mark code={now.code} size={44} bare />{/if}</span>
            <span class="split when"><b>{new Set(slots.map((s) => s[1])).size === 1 ? startOf(slots[0]![1]) : slotText(slots) || 'No time listed'}</b><b>{room}</b></span>
            <span class="split days"><span>{new Set(slots.map((s) => s[1])).size === 1 ? list([...new Set(slots.map((s) => DAYS[s[0]]!))]) : ''}</span><span>{realName(teacher)}</span></span>
          </button>
        {/each}
        {#if missing.length}<button class="btn" onclick={() => (choosing = true)}>Choose your {missing.map((k) => KINDS[k].toLowerCase()).join(' and ')} section</button>{/if}
      </section>
    {/if}
    {#if evals.length}<section aria-labelledby="cp-evals"><h2 id="cp-evals">Evals</h2>{#each evals as e (e.id)}<EvalRow {e} name={e.title || e.kind} onclick={() => (looking = e.id)} />{/each}</section>{/if}
  {:else}{@render reviews()}
    {#if teachers.length}<section aria-labelledby="cp-who"><h2 id="cp-who">Who teaches it</h2>{#each teachers as t (t.name)}<Row name={t.name} sub={t.classes.map((c) => `${KINDS[c.kind]} ${c.section}${c.room ? `, ${c.room}` : ''}`).slice(0, 3).join(' · ') + (t.classes.length > 3 ? ` and ${t.classes.length - 3} more` : '')} onclick={() => (open.professor = t.name)} />{/each}</section>{/if}
  {/if}

  {#if store.me}
    <button class="btn files" onclick={() => (files.length ? browse.files(code) : (open.upload = code))}>
      <span><b>{files.length ? 'Find notes and papers' : 'Add the first file'}</b><span class="soft">{files.length ? `${files.length} ${files.length === 1 ? 'file' : 'files'}${papers ? `, ${papers} past ${papers === 1 ? 'paper' : 'papers'}` : ''}` : 'Nobody has added any notes or papers yet'}</span></span><Icon name={files.length ? 'next' : 'upload'} size={22} weight={2.2} />
    </button>
  {/if}

  {#if now}{@render reviews()}
  {/if}
  {#if removed.length}<section aria-labelledby="cp-gone"><h2 id="cp-gone">Your uploads that were taken down</h2>{#each removed as x (x.id)}<p class="gone">{label(x)}, {whenOf(x)}<br /><span class="small soft">{x.reason}</span></p>{/each}</section>{/if}
  <Reports course={code} />
</div>
</Page>

{#if choosing && now}<SectionSheet course={now} {taken} onclose={() => (choosing = false)} />{/if}
{#if current}<EvalSheet e={current} onclose={() => (looking = null)} onedit={(e) => { looking = null; changing = e }} />{/if}
{#if changing}<EvalForm e={changing} onclose={() => (changing = null)} />{/if}
{#if reading}<Reviews {r} {title} onwrite={write} onclose={() => (reading = false)} />{/if}
{#if writing}<WriteReview {r} {title} onclose={() => (writing = false)} />{/if}

<style>
  .in { display: flex; flex-direction: column; padding-top: var(--s4); }
  .title { margin-top: 4px; font-size: 2.25rem; line-height: 1.05; letter-spacing: -0.015em; overflow-wrap: anywhere; } .about { margin-top: var(--s2); }
  h2 { min-height: 44px; display: flex; align-items: center; font-size: var(--t-body); }
  section { padding-top: var(--s3); }
  .classes { display: grid; gap: var(--gap); padding: 0; } .classes > .btn { min-height: 52px; }
  .block { padding: var(--s4); line-height: normal; font-weight: 600; }
  .split { display: flex; justify-content: space-between; align-items: baseline; gap: var(--s3); } .split > :last-child:not(:first-child) { text-align: end; }
  .first .split:first-child { align-items: flex-start; }
  .when { margin-top: var(--s1); font-size: 1.125rem; } .when b { font-weight: 700; } .first .when { margin-top: 14px; font-size: 1.625rem; }
  .days { margin-top: var(--s1); font-weight: 500; font-size: 1rem; }
  .files { font-size: var(--t-body); display: flex; align-items: center; justify-content: space-between; gap: var(--s3); min-height: 64px; margin-top: var(--s5); padding: var(--s2) 14px var(--s2) var(--s4); text-align: start; line-height: 1.25; }
  .files b, .files .soft { display: block; } .files b { font-weight: 700; } .files .soft { font-size: 0.9375rem; font-weight: 500; }
  .files + .reviews { padding-top: 18px; } .about + .reviews { padding-top: 0; }
  .acts { display: flex; gap: 10px; margin-top: 14px; } .other { --scales: 18px; } .other .acts { margin-top: var(--s3); } .acts .btn, .classes > .btn { flex: 1; min-height: 52px; font-size: var(--t-body); }
  .note { margin-top: 10px; font-size: 0.9375rem; line-height: 1.35; }
  .go { display: inline-grid; place-items: center; margin-top: var(--s3); text-decoration: none; }
  .gone { padding: var(--s2) 0; border-top: 1px solid var(--line); overflow-wrap: anywhere; }
</style>
