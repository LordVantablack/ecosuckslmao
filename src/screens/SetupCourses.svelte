<script module lang="ts">
  import { loadTimetable } from '../data/timetable'
  /** What's on the timetable. Loaded before this screen opens, so its suggestions are there from the start. */
  let offered = $state.raw<string[]>([])
  loadTimetable().then((t) => (offered = Object.keys(t.all.courses)), () => {})
</script>

<script lang="ts">
  import { flip as move } from 'svelte/animate'
  import { inHours as isNew } from '../core/cgpa'
  import { nowParts } from '../core/evals'
  import { isOut, waiting } from '../core/home'
  import { MOST_UNITS, loadOf, loadText, tooMany } from '../core/load'
  import { branchName, flip, nth, suggested, type Option } from '../core/setup'
  import { search, type Entry } from '../data/catalog'
  import { clashesIn } from '../data/clashes'
  import { term } from '../data/term.svelte'
  import Icon from '../ui/Icon.svelte'
  import Mark from '../ui/Mark.svelte'
  import { fade, grow, shuffle } from '../ui/motion'
  import Notice from './Notice.svelte'
  import type { You } from './SetupYou.svelte'
  let { options = $bindable(), added = $bindable(), all, you, sem, filled = false, onback, none = 'No courses this semester', done = 'Finish and go to Home', onnext, onlater }: {
    options: Option[]; added: Option[]; all: Entry[]; you: You; sem: string; /** their earlier semesters are about to be filled in */ filled?: boolean; /** without it, the page around this one has the heading */ onback?: () => void; /** the button when nothing is ticked */ none?: string; /** the button when there's nothing left to choose */ done?: string; /** `choose` when some of these have sections to pick, which come next */ onnext: (choose: boolean) => Promise<void>; /** leaves the courses for another time */ onlater?: () => Promise<void>
  } = $props()
  let q = $state('')
  let busy = $state(false)
  let nudge = $state(false)
  let error = $state('')
  const branch = $derived([you.msc, you.be].filter(Boolean).map(branchName).join(' + '))
  const known = $derived(new Set(options.map((o) => o.code)))
  /** One row for each usual course. The other half of a choice, like Management for Economics, waits with the electives. */
  const usual = $derived(options.filter((o) => !o.or.length || !options.some((x) => o.or.includes(x.code) && options.indexOf(x) < options.indexOf(o))))
  const hints = $derived([...options.filter((o) => !usual.includes(o)), ...added, ...suggested(offered, new Set([...known, ...added.map((a) => a.code)]), all).slice(0, 4)])
  /** What they searched for. Before that, what they've added and a few they might want. */
  const found = $derived(q.trim() ? search(all, q, 12).filter((e) => !usual.some((o) => o.code === e[0])).map(([code, title, units]): Option => [...options, ...added].find((a) => a.code === code) ?? { code, title, units, on: false, or: [] }) : hints)
  /** Each keeps the pattern it will have once it's saved. */
  const pattern = (code: string) => { const l = [...usual, ...found].map((o) => o.code); return (l.indexOf(code) % 8) + 1 }
  const chosen = $derived([...options, ...added].filter((o) => o.on))
  const unset = $derived(chosen.filter((o) => o.units === null))
  /** Once the timetable is out, their sections are the next thing the app needs. */
  const choose = $derived(isOut(term.name, term.until, sem, nowParts().date) && !!waiting(chosen.flatMap((c) => { const o = term.find(c.code); return o ? [{ id: c.code, code: c.code, offering: o, picks: {} }] : [] })).length)
  /** The usual lists for some dual degrees are too long to register for, and so can an added course's units be. */
  const over = $derived(Math.max(0, loadOf(chosen) - MOST_UNITS))
  const word = $derived(over ? `Remove ${over} ${over === 1 ? 'unit' : 'units'} to go on` : unset.length ? `Set ${unset.every((o) => isNew(o.code)) ? 'credit hours' : 'units'} for ${unset.length === 1 ? 'one course' : `${unset.length} courses`}` : !chosen.length ? none : choose ? 'Next: choose your sections' : done)

  function tap(o: Option) {
    const mine = known.has(o.code) ? flip(options, o.code) : options
    const others = known.has(o.code) ? added : added.some((a) => a.code === o.code) ? added.filter((a) => a.code !== o.code) : [...added, { ...o, on: true }]
    error = tooMany(chosen, [...mine, ...others].filter((x) => x.on), o.title)
    if (error) return
    options = mine; added = others
  }
  function setUnits(code: string, units: number) {
    const put = (l: Option[]) => l.map((o) => (o.code === code ? { ...o, units } : o))
    options = put(options); added = put(added)
  }
  async function wait() {
    error = ''
    try { await onlater!() } catch { error = 'That didn’t save. Try again.' }
  }
  async function next() {
    if (busy) return
    if (over) return void (error = `That’s ${loadOf(chosen)} units. BITS allows ${MOST_UNITS} a semester. Tap a course to remove it.`)
    if (unset.length) {
      q = ''
      nudge = false
      requestAnimationFrame(() => { nudge = true; document.querySelector('.ask')?.scrollIntoView({ block: 'center', behavior: 'smooth' }) })
      return
    }
    busy = true; error = ''
    try { await onnext(choose) } catch { error = 'That didn’t save. Try again.' } finally { busy = false }
  }
</script>

{#snippet row(o: Option)}
  <button class="course flat" aria-pressed={o.on} onclick={() => tap(o)}>
    <Mark code={o.code} as={pattern(o.code)} />
    <span class="what"><b>{o.title}</b><span class="soft">{o.code}{o.or.length && !usual.includes(o) ? `, instead of ${o.or.join(' or ')}` : ''}</span></span>
    <span class={['state', { on: o.on }]}>{#if o.on}Added<Icon name="close" size={14} weight={2.6} />{:else}Add{/if}</span>
  </button>
  {#if o.on && [...options, ...added].some((x) => x.code === o.code && x.units === null)}
    <div class={['ask', { nudge }]} transition:grow role="group" aria-label="{isNew(o.code) ? 'Credit hours' : 'Units'} for {o.title}"><span>{isNew(o.code) ? 'Credit hours?' : 'Units?'}</span>{#each isNew(o.code) ? [3, 6, 7, 9, 10, 12] : [1, 2, 3, 4, 5] as u}<button class="unit" onclick={() => setUnits(o.code, u)}>{u}</button>{/each}</div>
  {/if}
{/snippet}

<div class={['page', { alone: onback }]}>
  {#if onback}<header>
    <h1 tabindex="-1">Your courses this sem</h1>
    <div class="who"><span>{nth(Number(sem[0]))} year{branch ? `, ${branch}` : ''}</span><button class="link" onclick={onback}>Change</button></div>
  </header>{/if}
  <main>
    {#if filled}<p class="none">Your earlier semesters start as all A’s. Change them to your real grades in Academics.</p>{/if}
    {#if sem === '1-2' && options.length}<p class="none">First year has new courses, and the second-semester list isn’t out yet. Tap the ones you’re taking.</p>{/if}
    {#if options.length}
      <ul>{#each usual as o (o.code)}<li>{@render row(o)}</li>{/each}</ul>
    {:else}
      <p class="none">{Number(sem[0]) > 3 ? 'These are mostly electives by now, so add yours here.' : 'We don’t have the usual courses for your branch yet. Add yours here, it only takes a minute.'}</p>
    {/if}
    <div class="find"><label for="find">{options.length ? 'Add electives' : 'Add your courses'}</label>
      <input id="find" class="field" type="search" bind:value={q} placeholder="Course name or code" autocomplete="off" enterkeyhint="search" onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></div>
    <ul>{#each found as o (o.code)}<li animate:move={shuffle()} in:fade>{@render row(o)}</li>{:else}{#if q.trim()}<li class="none">No course like that. You can type it in later, in Academics.</li>{/if}{/each}</ul>
  </main>
  <footer>{#each clashesIn(chosen, sem) as c (c)}<Notice>{c}</Notice>{/each}{#if error}<p role="alert">{error}</p>{:else if chosen.length && loadText(chosen)}<p class="soft">{loadText(chosen)}</p>{/if}<button class={['btn main go', { not: over || unset.length || !chosen.length }]} aria-busy={busy} onclick={next}>{word}</button>{#if onlater}<button class="later" onclick={wait}>Set up later</button>{/if}</footer>
</div>

<style>
  .page { display: flex; flex-direction: column; }
  .alone { min-height: 100dvh; }
  header { padding: calc(36px + env(safe-area-inset-top)) var(--s5) 16px; }
  h1 { font-size: var(--t-head); line-height: 1; font-weight: 800; letter-spacing: -0.02em; outline: 0; }
  .who { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; font-size: 1rem; color: var(--ink-soft); }
  .link { flex: none; min-height: 44px; padding: 0; border-radius: 0; color: var(--ink); font-size: 1rem; font-weight: 700; text-decoration: underline; text-underline-offset: 4px; }
  main { flex: 1; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { border-top: 1px solid var(--line); }
  .course { width: 100%; min-height: 61px; padding: 8px var(--s5); display: flex; align-items: center; gap: 12px; text-align: start; }
  .course:focus-visible { outline-offset: -3px; }
  .what { flex: 1; }
  .what b { display: block; font-size: 1.125rem; line-height: 1.15; font-weight: 700; }
  .what .soft { display: block; margin-top: 2px; font-size: 0.875rem; line-height: 17px; }
  .state { transition: background-color var(--quick), color var(--quick); flex: none; min-width: 88px; height: 36px; padding: 0 10px; gap: 4px; border-radius: var(--r-button); display: flex; align-items: center; justify-content: center; font-size: 0.9375rem; font-weight: 700; background: var(--panel); }
  .state.on { background: var(--ink); color: var(--bg); }
  .ask { display: flex; align-items: center; gap: 5px; padding: 0 var(--s5) 12px; }
  .ask span { flex: 1; font-weight: 700; }
  .unit { flex: 0 1 44px; height: 44px; border-radius: var(--r-button); background: var(--panel); font-weight: 700; }
  .nudge { animation: nudge 320ms; }
  @keyframes nudge { 20%, 60% { transform: translateX(-6px); } 40%, 80% { transform: translateX(6px); } }
  .find { padding: 12px var(--s5) 6px; }
  .find label { margin-bottom: 8px; font-size: var(--t-body); line-height: 20px; font-weight: 700; color: var(--ink); }
  .find input { height: 48px; padding: 0 14px; }
  .none { padding: 0 var(--s5) 20px; color: var(--ink-soft); }
  li.none { padding-top: 16px; }

  footer { position: sticky; bottom: 0; padding: 12px var(--s5) calc(20px + env(safe-area-inset-bottom)); background: var(--bg); }
  footer :global(p) { padding-bottom: 12px; }
  .later { width: 100%; min-height: 48px; margin-bottom: -14px; font-size: 1rem; font-weight: 600; }
  .go { width: 100%; min-height: 56px; font-size: 1.125rem; }
  .go.not { background: var(--panel); color: var(--ink); }

  @media (min-width: 900px) { .alone { max-width: 620px; margin: 0 auto; } header { padding-top: 64px; } }
</style>
