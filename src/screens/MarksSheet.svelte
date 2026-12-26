<script lang="ts">
  import { LETTERS } from '../core/grades'
  import { LIMITS, PART_KINDS, afterRechecks, cleanMarks, courseTotal, isComplete, need, noMarks, range, rescore, resize, soFar, versusClass, weightOf, type Item, type Marks, type Part, type PartKind } from '../core/marks'
  import { codeKey } from '../core/cgpa'
  import { nowParts } from '../core/evals'
  import { offer, sameScheme, termOf, type Scheme } from '../core/scheme'
  import { canPost } from '../core/shared'
  import type { Letter } from '../core/types'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
  let { id, onclose }: { id: string; onclose: () => void } = $props()

  const course = $derived(store.courses.find((c) => c.id === id))
  const m = $derived(course?.marks ?? noMarks())
  const n = $derived(need(m))
  const now = $derived(soFar(m))
  const ends = $derived(range(m))
  const versus = $derived(versusClass(m))
  const total = $derived(courseTotal(m))
  /** A percent of the course, as marks out of its total. */
  const inMarks = (percent: number) => (percent * total) / 100
  const goal = $derived(m.goal && +inMarks(m.goal.total).toFixed(2))
  const hoped = $derived(afterRechecks(m))
  const left = $derived(+(100 - weightOf(m)).toFixed(2))
  let error = $state('')
  let undo = $state.raw<{ text: string; marks: Marks } | null>(null)

  /** '' is null. Anything that isn't a number is NaN, which never passes the checks. */
  const read = (s: string) => (s.trim() === '' ? null : Number(s.trim().replace(',', '.').replace('−', '-')))
  const one = (x: number) => String(+x.toFixed(1))
  /** Rounded up, so it never tells anyone too little. */
  const up = (x: number) => String(Math.ceil(x * 10 - 1e-6) / 10)

  const gap = (by: number) => (Math.abs(by) < 0.05 ? 'Level with the class average' : `${one(Math.abs(by))} ${one(Math.abs(by)) === '1' ? 'mark' : 'marks'} ${by > 0 ? 'above' : 'below'} average`)
  /** What the pending rechecks could change. */
  const ifRechecked = $derived.by(() => {
    if (!hoped) return ''
    const v = versusClass(hoped)
    const x = need(hoped)
    const then = [v && gap(v.by).replace('Level', 'level'), x.kind === 'need' ? `you’d need ${up(x.percent)}%` : x.kind === 'safe' ? `you’d reach ${goal} even with zero in the rest` : x.kind === 'done' ? `your total would be ${one(inMarks(x.total))}` : ''].filter(Boolean)
    return then.join(', and ')
  })

  const list = (l: string[]) => new Intl.ListFormat('en-IN').format(l)

  function save(next: Marks, problem = 'That doesn’t look right.') {
    const ok = cleanMarks(next)
    if (!ok) { error = problem; return false }
    error = ''
    undo = null
    said = ''
    store.setMarks(id, ok)
    return true
  }
  const withItem = (i: Item): Marks => ({ ...m, parts: m.parts.map((p) => ({ ...p, items: p.items.map((x) => (x.id === i.id ? i : x)) })) })
  const limits = (i: { name: string; out: number }) => `${i.name} is out of ${i.out}, so its marks have to be a number up to ${i.out}.`

  function setGot(i: Item, el: HTMLInputElement) {
    if (!save(withItem(rescore(i, read(el.value))), limits(i))) el.value = i.got === null ? '' : String(i.got)
  }
  function setGoal(el: HTMLInputElement) {
    const v = read(el.value)
    if (!save({ ...m, goal: v === null ? null : { total: (v / total) * 100, grade: m.goal?.grade ?? null } }, `The total you’re aiming for has to be from 0 to ${total}.`)) el.value = goal === null ? '' : String(goal)
  }
  function setTotal(el: HTMLInputElement) {
    if (!save({ ...m, total: read(el.value) ?? undefined }, `The course total has to be a number up to ${LIMITS.total}, like 200.`)) el.value = m.total ? String(m.total) : ''
  }

  // --- one part of the handout ---
  let part = $state<{ id: string; kind: PartKind; name: string; weight: string; count: string; best: string; out: string } | null>(null)
  const count = $derived(Number(part?.count))
  function openPart(p: Part | null, kind: PartKind = 'Quiz') {
    error = ''
    const outs = new Set(p?.items.map((i) => i.out))
    part = p
      ? { id: p.id, kind: p.kind, name: p.name, weight: String(p.weight), count: String(p.items.length), best: String(p.best), out: outs.size === 1 ? String([...outs][0]) : '' }
      : { id: '', kind, name: kind === 'Other' ? '' : kind, weight: '', count: '1', best: '', out: '' }
  }
  function savePart(ev: SubmitEvent) {
    ev.preventDefault()
    const f = part!
    const old = m.parts.find((p) => p.id === f.id)
    const name = f.name.trim() || f.kind
    const weight = read(f.weight)
    const out = read(f.out)
    if (!(weight! > 0 && weight! <= 100)) return void (error = 'How much of the course is it? Enter a percent, like 20.')
    if (!Number.isInteger(count) || count < 1 || count > LIMITS.items) return void (error = `How many are there? Enter a number from 1 to ${LIMITS.items}.`)
    if (out === null ? !old || count > old.items.length : !(out >= 0.5 && out <= LIMITS.out)) return void (error = 'What is each one marked out of? Enter a number, like 20.')
    const items = resize(old?.items ?? [], count, name, out ?? 1, () => crypto.randomUUID())
    if (!items) return void (error = 'The ones you’d lose already have marks. Clear those marks first.')
    const best = count > 1 ? Math.min(count, Number(f.best) || count) : 1
    const next: Part = { id: old?.id ?? crypto.randomUUID(), kind: f.kind, name, weight: weight!, best, items: out === null ? items : items.map((i) => ({ ...i, out })) }
    if (save({ ...m, parts: old ? m.parts.map((p) => (p === old ? next : p)) : [...m.parts, next] }, 'Some marks you’ve entered are higher than that.')) part = null
  }
  function removePart() {
    const p = m.parts.find((x) => x.id === part!.id)!
    const before = m
    if (!save({ ...m, parts: m.parts.filter((x) => x !== p) })) return
    undo = { text: `Removed ${p.name}`, marks: before }
    part = null
  }

  // --- one quiz or paper ---
  let item = $state<{ id: string; name: string; got: string; out: string; average: string; guess: boolean; recheck: boolean; hope: string } | null>(null)
  function openItem(i: Item) {
    error = ''
    item = { id: i.id, name: i.name, got: i.got === null ? '' : String(i.got), out: String(i.out), average: i.average === null ? '' : String(i.average), guess: i.guess, recheck: !!i.recheck, hope: i.recheck?.hope == null ? '' : String(i.recheck.hope) }
  }
  function saveItem(ev: SubmitEvent) {
    ev.preventDefault()
    const f = item!
    const out = read(f.out) ?? NaN
    const name = f.name.trim() || 'This'
    if (!(out >= 0.5 && out <= LIMITS.out)) return void (error = 'What is it marked out of? Enter a number, like 20.')
    const was = m.parts.flatMap((p) => p.items).find((i) => i.id === f.id)!
    const got = read(f.got)
    const settled = was.recheck && got !== was.got // new marks are the recheck's result
    if (save(withItem({ ...rescore(was, got), name, out, average: read(f.average), guess: f.guess, recheck: f.recheck && !f.guess && !settled ? { hope: read(f.hope) } : undefined }), `Your marks and the average have to be numbers up to ${out}.`)) item = null
  }

  // --- the course's shared setup ---
  let view = $state<'offer' | 'share' | null>(null)
  let busy = $state(false)
  const key = $derived(codeKey(course?.code ?? ''))
  const current = $derived(!!key && course?.sem === store.sem)
  const shared = $derived(current ? store.schemes.find((s) => s.course === key && s.term === termOf(nowParts().date)) : undefined)
  const offered = $derived(shared && offer(course?.marks, shared))
  const poster = $derived(current && !!store.me && canPost(store.me, key))
  const canShare = $derived(poster && m.parts.length > 0 && isComplete(m) && !(shared && sameScheme(m, shared)))
  function useShared() {
    const before = m
    if (!save(offered!.marks)) return
    undo = { text: 'Now using the shared setup', marks: before }
    view = null
  }
  async function send(run: () => Promise<void>, done: string) {
    busy = true; error = ''
    try { await run(); view = null; said = done } catch (e) { error = (e as Error).message }
    busy = false
  }
  let said = $state('')
  const back = () => { part = item = view = null; error = '' }
</script>

{#snippet setup(s: Scheme)}
  <ul>{#each s.parts as p (p.id)}
    {@const known = p.items.filter((i) => i.average !== null)}
    <li><div><b>{p.name}</b>{#if new Set(p.items.map((i) => i.out)).size === 1}<span class="small soft num">{p.items.length > 1 ? `${p.items.length} of them, each out of` : 'Out of'} {p.items[0]!.out}</span>{:else}<span class="small soft num">{p.items.map((i) => `${i.name} out of ${i.out}`).join(', ')}</span>{/if}
      {#if known.length}<span class="small soft num">Class average: {known.map((i) => (p.items.length > 1 ? `${i.name} (${i.average})` : i.average)).join(', ')}</span>{/if}</div>
      <span class="num">{p.weight}%{p.best < p.items.length ? `, best ${p.best}` : ''}</span></li>
  {/each}</ul>
{/snippet}
{#snippet problem()}{#if error}<p role="alert" class="err">{error}</p>{/if}{/snippet}

<Sheet title={view === 'offer' ? 'Shared setup' : view === 'share' ? 'Share this setup' : part ? (part.id ? 'Edit part' : 'Add part') : item ? item.name : `${course?.code || course?.title || ''} marks`} {onclose}>
  {#if view === 'offer' && shared && offered}
    <p class="soft">{shared.by} shared how {course?.code} is marked{shared.total ? `, out of ${shared.total}` : ''}.</p>
    {@render setup(shared)}
    {#if offered.lost.length}<div class="miss"><p><b>{offered.lost.length === 1 ? 'One of your scores doesn’t fit' : `${offered.lost.length} of your scores don’t fit`} and would be removed:</b></p>{#each offered.lost as i (i.id)}<p class="num">{i.name}, {i.got} / {i.out}</p>{/each}</div>
    {:else if m.parts.length}<p>Your scores and target stay.</p>{/if}
    {@render problem()}
    <button class="btn main" onclick={useShared}>{offered.lost.length ? 'Use it and remove those' : 'Use this setup'}</button>
    <button class="btn" onclick={back}>{m.parts.length ? 'Keep mine' : 'Not now'}</button>
  {:else if view === 'share'}
    <p>Everyone taking {course?.code} who’s signed in gets this. <b>Your own scores and target aren’t shared.</b></p>
    {#if canShare}{@render setup(m)}{/if}
    {#if shared && canShare}<p class="miss">This replaces what {shared.by} shared.</p>{/if}
    {@render problem()}
    {#if canShare}<button class="btn main" disabled={busy} onclick={() => send(() => store.share(course!), 'Shared with the course')}>{busy ? 'Sharing…' : 'Share with the course'}</button>{/if}
    {#if shared}<button class="btn bad" disabled={busy} onclick={() => send(() => store.unshare(shared!), 'No longer shared')}>Stop sharing for everyone</button>{/if}
    <button class="btn" onclick={back}>Cancel</button>
  {:else if part}
    <form class="stack" onsubmit={savePart}>
      <div class="two">
        <label>Name<input id="mk-name" bind:value={part.name} maxlength="40" autocomplete="off" placeholder="Attendance" /></label>
        <label>% of the course<input id="mk-weight" bind:value={part.weight} inputmode="decimal" autocomplete="off" placeholder="20" /></label>
        <label>How many<input id="mk-count" bind:value={part.count} inputmode="numeric" autocomplete="off" /></label>
        <label>Marks in each<input id="mk-out" bind:value={part.out} inputmode="decimal" autocomplete="off" placeholder={part.id && !part.out ? 'They differ' : '20'} /></label>
      </div>
      {#if count > 1 && count <= LIMITS.items}
        <label>Which count<select id="mk-best" bind:value={part.best}>
          {#each Array.from({ length: count }, (_, i) => count - i) as b}<option value={String(b)}>{b === count ? `All ${count}` : `Best ${b} of ${count}`}</option>{/each}
        </select></label>
        <p class="small soft">Each one that counts is worth the same. If yours differ, add them as separate parts.</p>
      {/if}
      {@render problem()}
      <button class="btn main">Save</button>
      <button type="button" class="btn" onclick={back}>Cancel</button>
      {#if part.id}<button type="button" class="btn bad" onclick={removePart}>Remove</button>{/if}
    </form>
  {:else if item}
    <form class="stack" onsubmit={saveItem}>
      <div class="two">
        <label>Your marks<input id="mk-got" bind:value={item.got} autocomplete="off" /></label>
        <label>Out of<input id="mk-item-out" bind:value={item.out} inputmode="decimal" autocomplete="off" /></label>
        <label>Class average<input id="mk-avg" bind:value={item.average} autocomplete="off" placeholder="If you know it" /></label>
        <label>Name<input id="mk-item-name" bind:value={item.name} maxlength="60" autocomplete="off" /></label>
      </div>
      {#if item.got.trim()}
        {#if !item.guess}
          <label class="check"><input id="mk-recheck" type="checkbox" bind:checked={item.recheck} />I’ve applied for a recheck</label>
          {#if item.recheck}<label>Marks I’m hoping for<input id="mk-hope" bind:value={item.hope} inputmode="decimal" autocomplete="off" placeholder="Optional" /></label>
          <p class="small soft">Your current marks count until the result is out. Then type in the new marks, or untick this if nothing changed.</p>{/if}
        {/if}
        {#if !item.recheck}
          <label class="check"><input id="mk-guess" type="checkbox" bind:checked={item.guess} />These marks are my guess</label>
          {#if item.guess}<p class="small soft">A guess changes what you need elsewhere, but not your score so far.</p>{/if}
        {/if}
      {/if}
      {@render problem()}
      <button class="btn main">Save</button>
      <button type="button" class="btn" onclick={back}>Cancel</button>
    </form>
  {:else}
    {#if said}<p role="status">{said}</p>{/if}
    {#if offered}<button class="miss see" onclick={() => { back(); view = 'offer' }}><span>{m.parts.length ? `${shared!.by} shared a different setup for this course.` : `${shared!.by} has set this course up already.`}</span><b>See it</b></button>{/if}
    {#if m.parts.length}
      <div class="answer" aria-live="polite">
        {#if n.kind === 'need'}<p class="big">You need <span class="num">{up(n.percent)}%</span></p><p>in everything that’s left, to total {goal} out of {total}{m.goal!.grade ? ` for ${/^[AE]/.test(m.goal!.grade) ? 'an' : 'a'} ${m.goal!.grade.replace('-', '−')}` : ''}.</p>
        {:else if n.kind === 'safe'}<p class="big">You’re there</p><p>Even zero in everything left gets you to {goal}.</p>
        {:else if n.kind === 'impossible'}<p class="big">Out of reach</p><p>Full marks in everything left gets you to {one(inMarks(n.best))}, not {goal}.</p>
        {:else if n.kind === 'done'}<p class="big num">{one(inMarks(n.total))} out of {total}</p><p>{n.reached ? 'That reaches' : 'That’s short of'} the {goal} you aimed for.</p>
        {:else if !isComplete(m)}<p><b>{left > 0 ? `${left}% of the course is missing.` : `This adds up to ${-left}% too much.`}</b> {left > 0 ? 'Add the rest' : 'Fix the percentages'} to see what you need.</p>
        {:else}<p><b>Set a total below</b> to see what you need.</p>{/if}
      </div>
      {#if versus}<div class="versus"><p class="mid num">{gap(versus.by)}</p><p class="soft num">out of {total} for the course, counting {versus.items.length > 4 ? `${versus.items.length} evals with a class average` : list(versus.items.map((i) => i.name))}.</p></div>{/if}
      {#if ifRechecked}<p class="num">If your recheck goes through: {ifRechecked}.</p>{/if}
      {#if now}<p class="soft num">{one(now.percent)}% so far, over {one(now.weight)}% of the course.{#if isComplete(m) && n.kind !== 'done'}{' '}You’ll finish between {one(inMarks(ends.low))} and {one(inMarks(ends.high))}.{/if}</p>{/if}

      <div class="two">
        <label>Total I’m aiming for<input id="mk-goal" value={goal ?? ''} inputmode="decimal" autocomplete="off" placeholder="Out of {total}" onchange={(e) => setGoal(e.currentTarget)} /></label>
        <label>Course total<input id="mk-total" value={m.total ?? ''} inputmode="decimal" autocomplete="off" placeholder={String(total)} onchange={(e) => setTotal(e.currentTarget)} /></label>
        <label>Grade I expect for it<select id="mk-grade" disabled={!m.goal} value={m.goal?.grade ?? ''} onchange={(e) => save({ ...m, goal: { total: m.goal!.total, grade: (e.currentTarget.value || null) as Letter | null } })}>
          <option value="">Not sure</option>{#each LETTERS as g}<option value={g}>{g.replace('-', '−')}</option>{/each}</select></label>
      </div>
      <p class="small soft">Grading is relative, so nobody knows the cutoffs yet. This total is your own estimate.</p>
      {@render problem()}
      {#if undo}<div class="undo" role="status"><span>{undo.text}</span><button class="btn" onclick={() => save(undo!.marks)}>Undo</button></div>{/if}

      {#each m.parts as p (p.id)}
        <section>
          <button class="part" onclick={() => openPart(p)} aria-label="Edit {p.name}"><b>{p.name}</b><span class="small soft num">{p.weight}%{p.best < p.items.length ? `, best ${p.best} of ${p.items.length}` : ''}</span></button>
          {#each p.items as i (i.id)}
            {@const want = n.kind === 'need' ? n.items[i.id] : undefined}
            <div class="item">
              <button class="info" onclick={() => openItem(i)} aria-label="Details for {i.name}"><span>{i.name}</span>
                {#if i.guess}<span class="small soft">Your guess</span>
                {:else if want === null}<span class="small soft">Won’t change your best {p.best}</span>
                {:else if want !== undefined}<span class="small num">Need {want}</span>
                {:else if i.recheck}<span class="small soft num">Recheck applied{i.average !== null ? `, average ${i.average}` : ''}</span>
                {:else if i.before !== undefined}<span class="small soft num">Was {i.before} before the recheck{i.average !== null ? `, average ${i.average}` : ''}</span>
                {:else if i.average !== null}<span class="small soft num">Average {i.average}</span>{/if}
              </button>
              <input class={['got num', i.guess && 'guess']} aria-label="Marks in {i.name}, out of {i.out}" value={i.got ?? ''} inputmode="decimal" autocomplete="off" onchange={(e) => setGot(i, e.currentTarget)} />
              <span class="out soft num">/ {i.out}</span>
            </div>
          {/each}
        </section>
      {/each}
    {:else}
      <p class="soft">Copy the evaluation parts from your course handout. Then add marks as you get them.</p>
      {#if undo}<div class="undo" role="status"><span>{undo.text}</span><button class="btn" onclick={() => save(undo!.marks)}>Undo</button></div>{/if}
    {/if}
    {#if m.parts.length < LIMITS.parts && !(m.parts.length && isComplete(m))}
      <div class="stack"><h3 class="small soft">Add a part</h3>
        <div class="row">{#each PART_KINDS as k}<button class="btn" onclick={() => openPart(null, k)}>{k}</button>{/each}</div></div>
    {/if}
    {#if canShare || (poster && shared)}<button class="btn" onclick={() => { back(); view = 'share' }}>{canShare ? (shared ? 'Update the shared setup' : 'Share this setup with the course') : 'Shared with the course'}</button>{/if}
  {/if}
</Sheet>

<style>
  .big { font-size: 1.75rem; font-weight: 700; line-height: 1.2; }
  .mid { font-size: var(--t-title); font-weight: 700; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); align-items: end; }
  .part, .info { padding: 0; }
  .part { width: 100%; min-height: var(--tap); display: flex; justify-content: space-between; align-items: center; gap: var(--s3); text-align: start; border-bottom: 1px solid var(--line); }
  .part b, .info { overflow-wrap: anywhere; }
  .part span { flex: none; }
  .item { display: flex; align-items: center; gap: var(--s2); min-height: 60px; }
  .info { flex: 1; min-height: var(--tap); display: grid; align-content: center; text-align: start; line-height: 1.3; }
  .got { flex: none; width: 76px; text-align: end; }
  .guess { border-style: dashed; font-style: italic; }
  .out { flex: none; min-width: 44px; }
  .check { display: flex; align-items: center; gap: var(--s3); min-height: var(--tap); font-size: 1rem; color: var(--ink); }
  .check input { width: 22px; min-height: 22px; height: 22px; accent-color: var(--accent); }
  .undo { display: flex; justify-content: space-between; align-items: center; gap: var(--s3); }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; justify-content: space-between; gap: var(--s3); padding: var(--s2) 0; border-bottom: 1px solid var(--line); }
  li div { display: grid; overflow-wrap: anywhere; } li > span { flex: none; }
  .miss { padding: var(--s3); border-radius: var(--r1); background: var(--panel); }
  .see { width: 100%; min-height: var(--tap); display: flex; justify-content: space-between; align-items: center; gap: var(--s3); text-align: start; } .see b { flex: none; color: var(--accent); }
  .err { color: var(--bad); }
  h3 { font-weight: 400; }
</style>
