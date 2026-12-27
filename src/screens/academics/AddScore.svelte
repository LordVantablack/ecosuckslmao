<script lang="ts">
  import { newId } from '../../core/id'
  import { tick } from 'svelte'
  import { LIMITS, addScore, againstGoal, cleanMarks, courseTotal, need, noMarks, one, placeFor, rescore, upTo, type Item, type Marks, type Need, type PartKind } from '../../core/marks'
  import { taking } from '../../core/taking'
  import { academics } from '../../data/academics.svelte'
  import { store } from '../../data/store.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Mark from '../../ui/Mark.svelte'
  import Page from '../../ui/Page.svelte'
  import { fade, grow } from '../../ui/motion'
  import CourseRow from './CourseRow.svelte'
  import { gap, read } from './words'
  /** Adds a score, or changes one when `item` is given. */
  let { id: given, item, onclose }: { id: string | null; item?: string; onclose: () => void } = $props()

  const list = $derived(store.courses.filter((c) => c.sem === academics.marking && taking(c)))
  // svelte-ignore state_referenced_locally
  let id = $state(given)
  const course = $derived(store.courses.find((c) => c.id === id))
  const m = $derived(course?.marks ?? noMarks())
  // svelte-ignore state_referenced_locally
  const was = item ? m.parts.flatMap((p) => p.items).find((i) => i.id === item) : undefined
  const text = (n: number | null | undefined) => (n == null ? '' : String(n))

  /** The usual ones, and any others this course's handout has. */
  const kinds = $derived([...(['Quiz', 'Midsem', 'Compre', 'Lab', 'Assignment', 'Project'] as const).filter((k, n) => n < 4 || m.parts.some((p) => p.kind === k)).map((k) => [k, k] as [PartKind, string]), ['Other', 'Your own'] as [PartKind, string]])
  let kind = $state<PartKind>('Quiz')
  let own = $state('')
  let name = $state(was?.name ?? '')
  let got = $state(text(was?.got))
  let out = $state(text(was?.out))
  let average = $state(text(was?.average))
  let recheck = $state(!!was?.recheck)
  let hope = $state(text(was?.recheck?.hope))
  let guess = $state(!!was?.guess)
  let error = $state('')

  /** A new score starts with the cursor in it, so there's one tap less. */
  const ready = (el: HTMLInputElement) => { if (!was || was.got === null) tick().then(() => el.focus({ preventScroll: true })) }

  const spot = $derived(placeFor(m, kind, own))
  // The paper may already say what it's out of.
  const outOf = $derived(read(out) ?? (was ? null : spot.item?.out ?? null))

  /** The marks as they'd be once saved. Null while something's missing or wrong. */
  const result = $derived.by((): { marks: Marks; item: Item; before: Marks } | null => {
    const g = read(got), o = outOf, a = read(average)
    if (o === null || !(o >= 0.5 && o <= LIMITS.out)) return null
    if (!was) {
      if (g === null) return null
      const r = addScore(m, { kind, own, got: g, out: o, average: a, recheck }, newId)
      if (!r) return null
      // `hope` and `guess` are only kept if they make sense, which cleanMarks decides.
      const next = { ...r.item, guess: guess && !recheck, ...(recheck && { recheck: { hope: read(hope) } }) }
      const marks = cleanMarks(swap(r.marks, next))
      return marks && { marks, item: next, before: m }
    }
    const settled = was.recheck && g !== was.got // new marks are the recheck's result
    const { recheck: _, ...rest } = rescore(was, g)
    const next: Item = { ...rest, name: name.trim() || was.name, out: o, average: a, guess: guess && !recheck, ...(recheck && !guess && !settled && g !== null && { recheck: { hope: read(hope) } }) }
    const marks = cleanMarks(swap(m, next))
    return marks && { marks, item: next, before: swap(m, { ...was, got: null }) }
  })
  const swap = (x: Marks, i: Item): Marks => ({ ...x, parts: x.parts.map((p) => ({ ...p, items: p.items.map((y) => (y.id === i.id ? i : y)) })) })

  /** What this score does, as they type it. */
  const effect = $derived.by((): { title: string; text: string } | null => {
    if (!result || result.item.got === null) return null
    const { marks, item: i, before } = result
    const total = courseTotal(marks)
    const goal = marks.goal && one((marks.goal.total * total) / 100)
    const n = need(marks)
    const by = againstGoal(before, i)
    const vs = i.average === null ? '' : `${gap(i.got! - i.average)} in this one`
    const title = by === null ? `${one((i.got! / i.out) * 100)}% in this one` : by > 0 ? `${one(by)} more than you needed` : by < 0 ? `${one(-by)} less than you needed` : 'Exactly what you needed'
    if (n.kind === 'unknown') return vs ? { title: vs, text: '' } : null
    const old = need(before)
    const change = old.kind === 'need' && n.kind === 'need' && upTo(old.percent, 0) !== upTo(n.percent, 0) ? `, ${n.percent < old.percent ? 'down' : 'up'} from ${upTo(old.percent, 0)}%` : ''
    const text = n.kind === 'need' ? `Your goal of ${goal} now takes ${upTo(n.percent, 0)}% in what’s left${change}.${big(marks, n)}`
      : n.kind === 'safe' ? `You’ll reach your goal of ${goal} whatever you get in the rest.`
      : n.kind === 'impossible' ? `Your goal of ${goal} is out of reach now. Full marks in the rest would get you to ${one((n.best * total) / 100)}.`
      : `Your total is ${one((n.total * total) / 100)}, ${n.reached ? 'which reaches' : 'short of'} your goal of ${goal}.`
    return { title, text: [text, vs && `${vs}.`].filter(Boolean).join(' ') }
  })

  /** What that is in the biggest one left, which people think about most. */
  function big(x: Marks, n: Need): string {
    const left = x.parts.flatMap((p) => p.items.map((i) => ({ i, worth: p.weight / p.best }))).filter(({ i }) => n.kind === 'need' && n.items[i.id] != null).sort((a, b) => b.worth - a.worth)[0]
    return left && n.kind === 'need' ? ` That’s ${one(n.items[left.i.id]!)}/${one(left.i.out)} in the ${left.i.name.toLowerCase()}.` : ''
  }
  function put(marks: Marks, said: string) {
    const before = m
    const at = id!
    store.setMarks(at, marks)
    onclose()
    store.say(said, () => store.setMarks(at, before))
  }
  function save(e: SubmitEvent) {
    e.preventDefault()
    if (kind === 'Other' && !was && !own.trim()) return void (error = 'What was it? Give it a name, like Viva.')
    if (read(got) === null && !was) return void (error = 'Type in your score.')
    const o = outOf
    if (o === null || !(o >= 0.5 && o <= LIMITS.out)) return void (error = 'What was it out of? Type a number, like 20.')
    if (!result) return void (error = `Your score and the average have to be numbers up to ${o}.`)
    put(result.marks, result.item.got === null ? `Saved ${result.item.name}` : `${result.item.name} saved: ${one(result.item.got)}/${one(result.item.out)}`)
  }
  function clear() {
    // With no weight there's nothing to keep the paper for, so it goes completely.
    const parts = m.parts.flatMap((p) => {
      if (!p.items.some((i) => i.id === was!.id)) return [p]
      if (p.weight) return [{ ...p, items: p.items.map((i): Item => (i.id === was!.id ? { id: i.id, name: i.name, out: i.out, average: i.average, got: null, guess: false } : i)) }]
      const items = p.items.filter((i) => i.id !== was!.id)
      return items.length ? [{ ...p, items, best: Math.min(p.best, items.length) }] : []
    })
    put({ ...m, parts }, `Removed your score in ${was!.name}`)
  }
</script>

<Page title={was ? was.name : 'Add a score'} icon="close" --row="56px" --arrow="48px" {onclose}>
  {#if !course}
    <div class="which"><h2>Which course?</h2>{#each list as c (c.id)}<CourseRow course={c} sub={c.title ? c.code : ''} label="Add a score in {c.title || c.code}" onopen={() => (id = c.id)}><Icon name="next" size={20} /></CourseRow>{/each}</div>
  {:else}
    <form onsubmit={save} oninput={() => (error = '')} in:fade novalidate>
      {#if !was}
        <button type="button" class="course flat" aria-label="Course: {course.title || course.code}. Change it" onclick={() => (id = null)}><Mark code={course.code} /><b>{course.title || course.code}</b><Icon name="next" size={20} /></button>
        <div class="what"><p class="ask">What was it?</p>
          <div class="chips" role="group" aria-label="Type">{#each kinds as [k, t]}<button type="button" class="btn" aria-pressed={kind === k} onclick={() => { kind = k; error = '' }}>{t}</button>{/each}</div>
          {#if kind === 'Other'}<div transition:grow><label>What do you call it?<input bind:value={own} maxlength="40" autocomplete="off" placeholder="Viva" /></label></div>{/if}
          {#if spot.name}<p class="ask soft saved">Saved as {spot.name}{spot.worth ? `, worth ${one(spot.worth)}% of the course` : ''}.</p>{/if}
        </div>
      {/if}
      <div class="two">
        <label>Your score<input class="big" {@attach ready} bind:value={got} inputmode="decimal" autocomplete="off" /></label>
        <label>Out of<input class="big" bind:value={out} inputmode="decimal" autocomplete="off" placeholder={text(outOf)} /></label>
      </div>
      <label class="avg">Class average<input bind:value={average} inputmode="decimal" autocomplete="off" placeholder="Add it later if it isn’t out" /></label>
      {#if was}<label class="avg">Name<input bind:value={name} maxlength={LIMITS.name} autocomplete="off" /></label>{/if}
      <div class="checks">
        <label class="check"><input type="checkbox" bind:checked={recheck} onchange={() => { if (recheck) guess = false }} />I’ve applied for a recheck</label>
        {#if recheck}<div transition:grow class="hope"><label>Marks you’re hoping for<input bind:value={hope} inputmode="decimal" autocomplete="off" placeholder="Optional" /></label><p class="small soft">Your score now counts until the result is out. Then type in the new one here.</p></div>{/if}
        {#if was}<label class="check"><input type="checkbox" bind:checked={guess} onchange={() => { if (guess) recheck = false }} />It isn’t out yet, this is my guess</label>{/if}
      </div>
      <div class="end">
        {#if error}<p class="error" role="alert"><Icon name="alert" /><span>{error}</span></p>{/if}
        {#if effect && !error}<div transition:grow><div class="effect" aria-live="polite"><h2>{effect.title}</h2>{#if effect.text}<p>{effect.text}</p>{/if}</div></div>{/if}
        <button class="btn main">Save</button>
        {#if was && was.got !== null}<button type="button" class="btn" onclick={clear}>Remove this score</button>{/if}
      </div>
    </form>
  {/if}
</Page>

<style>
  /* As tall as the screen, so Save is at the bottom. */
  form { min-height: calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 56px); margin-bottom: calc(-1 * var(--s5)); display: flex; flex-direction: column; }
  .course { flex: none; height: 64px; padding: 0; display: flex; align-items: center; gap: var(--s3); border-block: 1px solid var(--line); text-align: start; } .course b { flex: 1; font-size: 1.1875rem; }
  .which h2 { height: 48px; display: flex; align-items: center; font-size: var(--t-body); }
  .ask, label { font-size: 0.9375rem; font-weight: 500; } .ask.soft { color: var(--ink-soft); } label { gap: 6px; }
  .what { margin-block: var(--s5) 22px; } .chips { margin-top: var(--s2); display: flex; flex-wrap: wrap; gap: 6px; } .chips .btn { min-height: 44px; padding: 0 14px; font-size: 1rem; } .what label { padding-top: var(--s3); } .saved { margin-top: 10px; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .avg { margin-top: var(--s4); }
  form input:not([type]) { height: 56px; padding: 0 14px; } .two .big { font-size: 1.5rem; font-weight: 700; }
  .checks { margin-top: var(--s3); } .check { display: flex; align-items: center; gap: var(--s3); min-height: 48px; font-size: var(--t-body); } .check input { flex: none; margin: 0; width: 22px; height: 22px; min-height: 0; accent-color: var(--ink); }
  .hope { display: grid; gap: var(--s2); padding-block: var(--s1) var(--s3); }
  .end { margin-top: auto; padding-block: var(--s4) var(--s5); display: grid; gap: 14px; } .end .btn { min-height: 52px; }
  .effect { padding: var(--s4); background: var(--panel); } .effect h2 { font-size: 1.375rem; line-height: 1.2; } .effect p { margin-top: 6px; line-height: 1.35; }
</style>
