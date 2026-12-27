<script lang="ts">
  import { newId } from '../../core/id'
  import { codeKey } from '../../core/cgpa'
  import { LIMITS, PART_KINDS, cleanMarks, courseTotal, isComplete, noMarks, one, resize, weightOf, type Item, type Marks, type Part, type PartKind } from '../../core/marks'
  import { canPost } from '../../core/roles'
  import { sameScheme, type SharedScheme } from '../../core/scheme'
  import { store } from '../../data/store.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Page from '../../ui/Page.svelte'
  import Sheet from '../../ui/Sheet.svelte'
  import { shuffle } from '../../ui/motion'
  import { flip } from 'svelte/animate'
  import SchemeList from './SchemeList.svelte'
  import { read } from './words'
  /** What each eval of a course is worth. `offer` starts on a shared setup that would drop some scores or change what's here. */
  let { id, shared, offered, start, onclose }: { id: string; shared?: SharedScheme; offered?: { marks: Marks; lost: Item[] } | null; start: 'edit' | 'offer'; onclose: () => void } = $props()

  const course = $derived(store.courses.find((c) => c.id === id))
  const m = $derived(course?.marks ?? noMarks())
  const left = $derived(+(100 - weightOf(m)).toFixed(2))
  const blank = $derived(m.parts.filter((p) => !p.weight).length)
  let error = $state('')

  function save(next: Marks, problem: string) {
    const ok = cleanMarks(next)
    if (!ok) { error = problem; return false }
    error = ''
    store.setMarks(id, ok)
    return true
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
      ? { id: p.id, kind: p.kind, name: p.name, weight: p.weight ? String(p.weight) : '', count: String(p.items.length), best: String(p.best), out: outs.size === 1 ? String([...outs][0]) : '' }
      : { id: '', kind, name: kind === 'Other' ? '' : kind, weight: '', count: '1', best: '', out: '' }
  }
  function savePart(ev: SubmitEvent) {
    ev.preventDefault()
    const f = part!
    const old = m.parts.find((p) => p.id === f.id)
    const name = f.name.trim() || f.kind
    const weight = read(f.weight)
    const out = read(f.out)
    if (!(weight! > 0 && weight! <= 100)) return void (error = 'How much of the course is it? Type a percent, like 20.')
    if (!Number.isInteger(count) || count < 1 || count > LIMITS.items) return void (error = `How many are there? Type a number from 1 to ${LIMITS.items}.`)
    if (out === null ? !old || count > old.items.length : !(out >= 0.5 && out <= LIMITS.out)) return void (error = 'What is each one out of? Type a number, like 20.')
    const items = resize(old?.items ?? [], count, name, out ?? 1, newId)
    if (!items) return void (error = 'The ones you’d lose already have marks. Remove those scores first.')
    const best = count > 1 ? Math.min(count, Number(f.best) || count) : 1
    const next: Part = { id: old?.id ?? newId(), kind: f.kind, name, weight: weight!, best, items: out === null ? items : items.map((i) => ({ ...i, out })) }
    if (save({ ...m, parts: old ? m.parts.map((p) => (p === old ? next : p)) : [...m.parts, next] }, 'Some marks you’ve added are higher than that.')) part = null
  }
  function removePart() {
    const before = m
    const p = m.parts.find((x) => x.id === part!.id)!
    if (!save({ ...m, parts: m.parts.filter((x) => x !== p) }, 'That didn’t work.')) return
    part = null
    store.say(`Removed ${p.name}`, () => store.setMarks(id, before))
  }

  // --- the course's shared setup ---
  let busy = $state(false)
  let sharing = $state(false)
  const poster = $derived(!!store.me && course?.sem === store.sem && !!course.code && canPost(store.me, codeKey(course.code)))
  const canShare = $derived(poster && isComplete(m) && !(shared && sameScheme(m, shared)))
  function useShared() {
    const before = m
    store.setMarks(id, offered!.marks)
    onclose()
    store.say(`Set up by ${shared!.by}`, () => store.setMarks(id, before))
  }
  async function send(run: () => Promise<void>, done: string) {
    busy = true; error = ''
    try { await run(); sharing = false; store.say(done) } catch (e) { error = (e as Error).message }
    busy = false
  }
</script>

{#snippet problem()}{#if error}<p class="error" role="alert"><Icon name="alert" /><span>{error}</span></p>{/if}{/snippet}

{#if start === 'offer' && shared && offered}
  <Page title="Shared setup" small above={course?.title || course?.code} {onclose}>
    <p class="soft">{shared.by} shared how this course is marked{shared.total ? `, out of ${shared.total}` : ''}.</p>
    <SchemeList s={shared} />
    {#if offered.lost.length}<div><p><b>{offered.lost.length === 1 ? 'One of your scores doesn’t fit' : `${offered.lost.length} of your scores don’t fit`} and would be removed:</b></p>{#each offered.lost as i (i.id)}<p>{i.name}, {one(i.got!)}/{one(i.out)}</p>{/each}</div>
    {:else}<p>Your scores and your goal stay.</p>{/if}
    <div class="btns"><button class="btn main" onclick={useShared}>{offered.lost.length ? 'Use it and remove those' : 'Use this'}</button><button class="btn" onclick={onclose}>Keep mine</button></div>
  </Page>
{:else}
  <Page title="What each eval is worth" small above={course?.title || course?.code} {onclose}>
    <p aria-live="polite">{#if isComplete(m)}<b>That’s all 100%.</b>{:else if !m.parts.length}Copy the evaluation parts from your course handout.{:else if left < 0}<b>That’s {one(-left)}% too much.</b>{:else if blank}<b>{blank === 1 ? 'One part still needs' : `${blank} parts still need`} a percent.</b>{:else}<b>{one(left)}% is still missing.</b>{/if}</p>
    {#if m.parts.length}<div>{#each m.parts as p (p.id)}<button class="part flat" animate:flip={shuffle()} onclick={() => openPart(p)}><span><b>{p.name}</b><span class="small soft">{p.items.length > 1 ? (p.best < p.items.length ? `Best ${p.best} of ${p.items.length}` : `${p.items.length} of them`) : `Out of ${one(p.items[0]!.out)}`}</span></span><b>{p.weight ? `${one(p.weight)}%` : 'Add'}</b><Icon name="next" size={18} /></button>{/each}</div>{/if}
    {#if !isComplete(m) && m.parts.length < LIMITS.parts}<div class="stack"><h2>Add a part</h2><div class="chips">{#each PART_KINDS as k}<button class="btn" onclick={() => openPart(null, k)}>{k}</button>{/each}</div></div>{/if}
    {#if m.parts.length}<label>The whole course is out of<input value={m.total ?? ''} inputmode="decimal" autocomplete="off" placeholder={one(courseTotal(m))} onchange={(e) => setTotal(e.currentTarget)} /></label>{/if}
    {#if !part && !sharing}{@render problem()}{/if}
    <div class="btns">
      {#if m.parts.length}<button class="btn main" onclick={onclose}>Done</button>{/if}
      {#if canShare || (poster && shared)}<button class="btn" onclick={() => { error = ''; sharing = true }}>{canShare ? (shared ? 'Update the shared setup' : 'Share this with the course') : 'Shared with the course'}</button>{/if}
    </div>
  </Page>
{/if}

{#if part}<Sheet title={part.id ? part.name || part.kind : 'Add a part'} onclose={() => { part = null; error = '' }}>
  <form onsubmit={savePart} oninput={() => (error = '')} novalidate>
    <div class="two">
      <label>Name<input bind:value={part.name} maxlength="40" autocomplete="off" placeholder="Attendance" /></label>
      <label>% of the course<input bind:value={part.weight} inputmode="decimal" autocomplete="off" placeholder="20" /></label>
      <label>How many<input bind:value={part.count} inputmode="numeric" autocomplete="off" /></label>
      <label>Each is out of<input bind:value={part.out} inputmode="decimal" autocomplete="off" placeholder={part.id && !part.out ? 'They differ' : '20'} /></label>
    </div>
    {#if count > 1 && count <= LIMITS.items}
      <label>Which count<select bind:value={() => part!.best || String(count), (v) => (part!.best = v)}>{#each Array.from({ length: count }, (_, i) => count - i) as b}<option value={String(b)}>{b === count ? `All ${count}` : `Best ${b} of ${count}`}</option>{/each}</select></label>
      <p class="small soft">Each one that counts is worth the same. If yours differ, add them as separate parts.</p>
    {/if}
    {@render problem()}
    <button class="btn main">Save</button>
    {#if part.id}<button type="button" class="btn" onclick={removePart}>Remove</button>{/if}
  </form>
</Sheet>{/if}

{#if sharing}<Sheet title="Share this setup" onclose={() => (sharing = false)}>
  <p>Everyone taking {course?.code} who’s signed in gets this. <b>Your own scores and goal aren’t shared.</b></p>
  {#if canShare}<SchemeList s={m} />{#if shared}<p>This replaces what {shared.by} shared.</p>{/if}{/if}
  {@render problem()}
  {#if canShare}<button class="btn main" disabled={busy} onclick={() => send(() => store.share(course!), 'Shared with the course')}>{busy ? 'Sharing…' : 'Share with the course'}</button>{/if}
  {#if shared}<button class="btn" disabled={busy} onclick={() => send(() => store.unshare(shared!), 'No longer shared')}>Stop sharing for everyone</button>{/if}
</Sheet>{/if}

<style>
  .part { width: 100%; min-height: 60px; padding: var(--s2) 0; display: flex; align-items: center; gap: var(--s3); border-top: 1px solid var(--line); text-align: start; } .part > span { flex: 1; } .part span b, .part .small { display: block; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; } .chips .btn { padding: 0 14px; }
  .btns, form { display: grid; gap: var(--s3); } .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
</style>
