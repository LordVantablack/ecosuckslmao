<script lang="ts">
  import { LETTERS } from '../core/grades'
  import { LIMITS, PART_KINDS, cleanMarks, isComplete, need, noMarks, range, resize, soFar, versusClass, weightOf, type Item, type Marks, type Part, type PartKind } from '../core/marks'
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
  const left = $derived(+(100 - weightOf(m)).toFixed(2))
  let error = $state('')
  let undo = $state.raw<{ text: string; marks: Marks } | null>(null)

  /** '' is null. Anything that isn't a number is NaN, which never passes the checks. */
  const read = (s: string) => (s.trim() === '' ? null : Number(s.trim().replace(',', '.').replace('−', '-')))
  const one = (x: number) => String(+x.toFixed(1))
  /** Rounded up, so it never tells anyone too little. */
  const up = (x: number) => String(Math.ceil(x * 10 - 1e-6) / 10)

  function save(next: Marks, problem = 'That doesn’t look right.') {
    const ok = cleanMarks(next)
    if (!ok) { error = problem; return false }
    error = ''
    undo = null
    store.setMarks(id, ok)
    return true
  }
  const withItem = (i: Item): Marks => ({ ...m, parts: m.parts.map((p) => ({ ...p, items: p.items.map((x) => (x.id === i.id ? i : x)) })) })
  const limits = (i: { name: string; out: number }) => `${i.name} is out of ${i.out}, so its marks have to be a number up to ${i.out}.`

  function setGot(i: Item, el: HTMLInputElement) {
    if (!save(withItem({ ...i, got: read(el.value), guess: false }), limits(i))) el.value = i.got === null ? '' : String(i.got)
  }
  function setGoal(el: HTMLInputElement) {
    const total = read(el.value)
    if (!save({ ...m, goal: total === null ? null : { total, grade: m.goal?.grade ?? null } }, 'The total you’re aiming for has to be from 0 to 100.')) el.value = m.goal ? String(m.goal.total) : ''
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
  let item = $state<{ id: string; name: string; got: string; out: string; average: string; guess: boolean } | null>(null)
  function openItem(i: Item) {
    error = ''
    item = { id: i.id, name: i.name, got: i.got === null ? '' : String(i.got), out: String(i.out), average: i.average === null ? '' : String(i.average), guess: i.guess }
  }
  function saveItem(ev: SubmitEvent) {
    ev.preventDefault()
    const f = item!
    const out = read(f.out) ?? NaN
    const name = f.name.trim() || 'This'
    if (!(out >= 0.5 && out <= LIMITS.out)) return void (error = 'What is it marked out of? Enter a number, like 20.')
    if (save(withItem({ id: f.id, name, got: read(f.got), out, average: read(f.average), guess: f.guess }), `The marks and the average have to be numbers up to ${out}.`)) item = null
  }
  const back = () => { part = item = null; error = '' }
</script>

{#snippet problem()}{#if error}<p role="alert" class="err">{error}</p>{/if}{/snippet}

<Sheet title={part ? (part.id ? 'Edit part' : 'Add part') : item ? item.name : `${course?.code || course?.title || ''} marks`} {onclose}>
  {#if part}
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
      <label class="check"><input id="mk-guess" type="checkbox" bind:checked={item.guess} />These marks are my guess</label>
      <p class="small soft">A guess changes what you need elsewhere, but not your score so far.</p>
      {@render problem()}
      <button class="btn main">Save</button>
      <button type="button" class="btn" onclick={back}>Cancel</button>
    </form>
  {:else}
    {#if m.parts.length}
      <div class="answer" aria-live="polite">
        {#if n.kind === 'need'}<p class="big">You need <span class="num">{up(n.percent)}%</span></p><p>in everything that’s left, to total {m.goal!.total}{m.goal!.grade ? ` for ${/^[AE]/.test(m.goal!.grade) ? 'an' : 'a'} ${m.goal!.grade.replace('-', '−')}` : ''}.</p>
        {:else if n.kind === 'safe'}<p class="big">You’re there</p><p>Even zero in everything left gets you to {m.goal!.total}.</p>
        {:else if n.kind === 'impossible'}<p class="big">Out of reach</p><p>Full marks in everything left gets you to {one(n.best)}, not {m.goal!.total}.</p>
        {:else if n.kind === 'done'}<p class="big num">{one(n.total)} out of 100</p><p>{n.reached ? 'That reaches' : 'That’s short of'} the {m.goal!.total} you aimed for.</p>
        {:else if !isComplete(m)}<p><b>{left > 0 ? `${left}% of the course is missing.` : `This adds up to ${-left}% too much.`}</b> {left > 0 ? 'Add the rest' : 'Fix the percentages'} to see what you need.</p>
        {:else}<p><b>Set a total below</b> to see what you need.</p>{/if}
      </div>
      {#if now}<p class="soft num">{one(now.percent)}% so far, over {one(now.weight)}% of the course.{#if versus}{' '}{Math.abs(versus.by) < 0.05 ? 'Level with the class average' : `${one(Math.abs(versus.by))} points ${versus.by > 0 ? 'above' : 'below'} the class average`}{versus.items === 1 ? ' in 1 eval.' : ` across ${versus.items} evals.`}{/if}{#if isComplete(m) && n.kind !== 'done'}{' '}You’ll finish between {one(ends.low)} and {one(ends.high)}.{/if}</p>{/if}

      <div class="two">
        <label>Total I’m aiming for<input id="mk-goal" value={m.goal?.total ?? ''} inputmode="decimal" autocomplete="off" placeholder="Out of 100" onchange={(e) => setGoal(e.currentTarget)} /></label>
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
  {/if}
</Sheet>

<style>
  .big { font-size: 1.75rem; font-weight: 700; line-height: 1.2; }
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
  .err { color: var(--bad); }
  h3 { font-weight: 400; }
</style>
