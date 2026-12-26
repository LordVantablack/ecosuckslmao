<script lang="ts">
  import { codeKey } from '../core/cgpa'
  import { PROF_MAX, RATES, TEXT_MAX, WHY_MAX, idOf, recentTerms, summary, termName, type MyReview, type Rates, type Review } from '../core/reviews'
  import { termOf } from '../core/scheme'
  import { SIGN_IN, reportReview, reviewsOf } from '../data/remote'
  import { store } from '../data/store.svelte'
  import { loadTimetable } from '../data/timetable'
  let { code }: { code: string } = $props()

  const course = $derived(codeKey(code))
  const pass = $derived(store.passFor(course))
  const taken = $derived(store.courses.some((c) => codeKey(c.code) === course))
  let list = $state.raw<Review[] | null>(null)
  let few = $state(false)
  let mine = $state.raw<MyReview | null>(null)
  /** This pass has been used with a name, so it can't be anonymous again. */
  let named = $state(false)
  let error = $state('')
  /** Shown here, not as a toast: the course page covers those. */
  let said = $state('')
  let busy = $state(false)
  let prof = $state('')
  let teachers = $state.raw<string[]>([])
  const today = termOf(new Date().toLocaleDateString('en-CA'))

  async function load() {
    const asked = course
    error = ''
    try {
      const r = await reviewsOf(asked)
      const own = pass ? await store.ownReview(pass) : { review: null, named: false }
      if (asked === course) [list, few, mine, named] = [r.reviews, r.few, own.review, own.named]
    } catch (e) { if (asked === course) error = (e as Error).message }
  }
  // Again when the course changes or someone signs in, but not on every change to the passes.
  const who = $derived(store.me?.email)
  $effect(() => {
    void course
    ;[list, mine, form, prof, reporting, said] = [null, null, null, '', null, '']
    if (who) queueMicrotask(load)
    loadTimetable().then((t) => (teachers = [...new Set(t.find(course)?.s.flatMap((s) => s[2].split(/[,/]/)).map((n) => n.trim()).filter((n) => n.length > 2) ?? [])].sort()), () => {})
  })

  const profs = $derived([...new Set(list?.map((r) => r.prof).filter(Boolean))].sort())
  const shown = $derived(list?.filter((r) => !prof || r.prof === prof) ?? [])
  const sum = $derived(summary(shown))

  interface Form extends Rates { sign: boolean; stars: number; again: boolean | null; prof: string; term: string; text: string }
  let form = $state<Form | null>(null)
  async function open() {
    busy = true; error = said = ''
    try {
      if (!pass) await store.getPasses()
      if (!pass?.pass) throw new Error(pass?.elsewhere ? 'Your one review of this course belongs to the device you first signed in on. Write it there, or restore that device’s backup here.' : 'Couldn’t get ready to write a review. Try again.')
      form = mine ? { ...mine, sign: named } : { sign: named, stars: 0, grading: 0, workload: 0, teaching: 0, again: null, prof: '', term: '', text: '' }
    } catch (e) { error = (e as Error).message }
    busy = false
  }
  async function save(ev: SubmitEvent) {
    ev.preventDefault()
    if (!form!.stars || form!.again === null) return void (error = 'Pick a rating, and whether you’d take it again.')
    busy = true; error = ''
    try {
      mine = await store.saveReview(pass!, { ...form!, again: form!.again, course }, form!.sign)
      named = form!.sign
      list = list!.filter((r) => r.id !== mine!.id)
      form = null
    } catch (e) { error = (e as Error).message }
    busy = false
  }
  async function drop() {
    busy = true; error = ''
    try { await store.dropReview(pass!); list = list!.filter((r) => r.id !== mine?.id); mine = form = null; said = 'Review deleted.' } catch (e) { error = (e as Error).message }
    busy = false
  }

  let reporting = $state<{ id: string; reason: string } | null>(null)
  async function report(ev: SubmitEvent) {
    ev.preventDefault()
    error = said = ''
    try { await reportReview(reporting!.id, reporting!.reason); reporting = null; said = 'Reported. Someone will check it.' } catch (e) { error = (e as Error).message }
  }
</script>

<section class="stack" aria-label="Reviews">
  <h2>Reviews</h2>
  {#if !store.me}
    <p class="soft">Sign in to read what others said about this course, or to write a review. You can stay anonymous.</p>
    <div><a class="btn main go" href={SIGN_IN}>Sign in with BITS mail</a></div>
  {:else}
    {#if sum}
      <p class="num"><b class="big">{sum.stars}</b> out of 5 from {sum.count} {sum.count === 1 ? 'review' : 'reviews'}. {sum.again}% would take it again.{#if sum.rates.length}<br /><span class="small soft">{sum.rates.join(' · ')}</span>{/if}</p>
    {:else if list}<p class="soft">No reviews yet.</p>
    {:else if !error}<p class="soft">Loading…</p>{/if}
    {#if profs.length > 1}<label>Taught by<select id="rv-filter" bind:value={prof}><option value="">Anyone</option>{#each profs as p}<option>{p}</option>{/each}</select></label>{/if}

    {#if mine && !form}
      <div class="mine stack">
        <p><b>{mine.state === 'waiting' ? 'Your review is waiting to be checked' : mine.state === 'shown' ? 'Your review is up' : 'Your review was turned down'}</b>{#if mine.why}<br />{mine.why}{/if}</p>
        <div class="row"><button class="btn" disabled={busy} onclick={open}>Edit</button><button class="btn bad" disabled={busy} onclick={drop}>Delete</button></div>
      </div>
    {:else if list && !form && taken}<div><button class="btn main" disabled={busy} onclick={open}>Write a review</button></div>
    {:else if list && !form}<p class="small soft">To review this course, add it to your semesters first.</p>{/if}

    {#if form}
      <form class="stack mine" onsubmit={save}>
        <fieldset><legend>Your rating</legend><div class="row">{#each [1, 2, 3, 4, 5] as n}<label class="pick"><input type="radio" name="rv-stars" value={n} bind:group={form.stars} /><span aria-hidden="true">{n}</span><span class="hide">{n} out of 5</span></label>{/each}</div></fieldset>
        <fieldset><legend>Would you take it again?</legend><div class="row">{#each [[true, 'Yes'], [false, 'No']] as const as [v, t]}<label class="pick"><input type="radio" name="rv-again" value={v} bind:group={form.again} /><span>{t}</span></label>{/each}</div></fieldset>
        <div class="rates">{#each RATES as [k, name, low, high]}<label>{name} (optional)<select id="rv-{k}" bind:value={form[k]}><option value={0}>Skip</option>{#each [1, 2, 3, 4, 5] as n}<option value={n}>{n}{n === 1 ? `, ${low}` : n === 5 ? `, ${high}` : ''}</option>{/each}</select></label>{/each}</div>
        <label>Who taught it (optional)<input id="rv-prof" list="rv-profs" bind:value={form.prof} maxlength={PROF_MAX} autocomplete="off" /></label>
        <datalist id="rv-profs">{#each teachers as t}<option value={t}></option>{/each}</datalist>
        <label>When you took it (optional)<select id="rv-term" bind:value={form.term}><option value="">Rather not say</option>{#each recentTerms(today) as t}<option value={t}>{termName(t)}</option>{/each}</select></label>
        <label>What should others know? (optional)<textarea id="rv-text" rows="5" maxlength={TEXT_MAX} bind:value={form.text}></textarea></label>
        <p class="small soft num">{form.text.length} of {TEXT_MAX}. Talk about the course and teaching, not anyone’s personal life.</p>
        {#if named}<p class="small soft">This shows your name and ID, <b>{store.me.name}, {idOf(store.me.email)}</b>. It can’t be anonymous any more, because we know it’s yours. It appears once it’s been checked.</p>
        {:else}
          <fieldset><legend>Who it’s from</legend><div class="row">{#each [[false, 'Anonymous'], [true, 'My name and ID']] as const as [v, t]}<label class="pick"><input type="radio" name="rv-sign" value={v} bind:group={form.sign} /><span>{t}</span></label>{/each}</div></fieldset>
          {#if form.sign}<p class="small soft">Everyone will see <b>{store.me.name}, {idOf(store.me.email)}</b>, from your BITS account. <b>You can’t make it anonymous later.</b> It appears once it’s been checked.</p>
          {:else}<p class="small soft">Your name isn’t saved with this, so even the people who check reviews can’t look it up. Someone who knows you could still recognise your writing.{#if few}{' '}<b>Few people with this course use the app yet, so it may be easier to guess it’s you.</b>{/if} You can add your name later. It appears once it’s been checked.</p>{/if}
        {/if}
        <div class="row"><button class="btn main" disabled={busy}>{mine ? 'Send changes' : 'Send review'}</button><button type="button" class="btn" onclick={() => { form = null; error = '' }}>Cancel</button></div>
      </form>
    {/if}
    <p role="status" class:none={!said}>{said}</p>
    {#if error}<p role="alert" class="err">{error}</p>{#if !list}<div><button class="btn" onclick={load}>Try again</button></div>{/if}{/if}

    <ul>
      {#each shown as r (r.id)}
        <li>
          <p><b class="num">{r.stars} out of 5</b>, would {r.again ? '' : 'not '}take it again</p>
          <p class="small">{r.by ? `${r.by.name}, ${r.by.id}` : 'Anonymous'}</p>
          {#if RATES.some(([k]) => r[k])}<p class="small soft num">{RATES.filter(([k]) => r[k]).map(([k, t]) => `${t} ${r[k]}`).join(' · ')}</p>{/if}
          {#if r.prof || r.term}<p class="small soft">{[r.prof, r.term && termName(r.term)].filter(Boolean).join(' · ')}</p>{/if}
          {#if r.text}<p class="text">{r.text}</p>{/if}
          {#if reporting?.id === r.id}
            <form class="stack" onsubmit={report}><label>What’s wrong with it?<input id="rv-report" bind:value={reporting.reason} maxlength={WHY_MAX} required autocomplete="off" /></label><div class="row"><button class="btn main">Report</button><button type="button" class="btn" onclick={() => (reporting = null)}>Cancel</button></div></form>
          {:else if r.id !== mine?.id}<button class="report small soft" onclick={() => (reporting = { id: r.id, reason: '' })}>Report</button>{/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .go { display: inline-grid; place-items: center; text-decoration: none; }
  .none { position: absolute; }
  .big { font-size: 1.75rem; }
  .err { color: var(--bad); }
  .mine { padding: var(--s4); background: var(--panel); }
  .mine .btn:not(.main) { background: var(--panel-strong); }
  fieldset { border: 0; margin: 0; padding: 0; } legend { padding: 0 0 var(--s1); font-size: var(--t-small); color: var(--ink-soft); }
  .pick { position: relative; display: grid; place-items: center; min-width: var(--tap); min-height: var(--tap); padding: 0 var(--s3); border: 1px solid var(--line); background: var(--bg); color: var(--ink); font-size: var(--t-body); font-weight: 600; cursor: pointer; }
  .pick input { position: absolute; inset: 0; min-height: 0; opacity: 0; cursor: pointer; }
  .pick:has(:checked) { background: var(--ink); color: var(--bg); }
  .pick:has(:focus-visible) { outline: 3px solid var(--accent); outline-offset: 2px; }
  .hide { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  ul { margin: 0; padding: 0; list-style: none; }
  li { padding: var(--s3) 0; border-top: 1px solid var(--line); }
  .text { margin-top: var(--s2); white-space: pre-wrap; overflow-wrap: anywhere; }
  .rates { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: var(--s3); }
  .report { min-height: var(--tap); padding: 0; }
</style>
