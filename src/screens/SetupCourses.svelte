<script lang="ts">
  import { flip as move } from 'svelte/animate'
  import { cubicOut } from 'svelte/easing'
  import { prefersReducedMotion } from 'svelte/motion'
  import { slide } from 'svelte/transition'
  import { flip, nth, shortName, type Option } from '../core/setup'
  import { search, type Entry } from '../data/catalog'
  import type { You } from './SetupYou.svelte'
  let { options = $bindable(), added = $bindable(), all, you, sem, onback, onnext }: {
    options: Option[]; added: Option[]; all: Entry[]; you: You; sem: string; onback: () => void; onnext: () => Promise<void>
  } = $props()
  /** Courses of the 2026 curriculum count credit hours instead of units. */
  const isNew = (code: string) => / U\d/.test(code)
  let q = $state('')
  let busy = $state(false)
  let nudge = $state(false)
  const branch = $derived([you.msc, you.be].filter(Boolean).map(shortName).join(' and '))
  const known = $derived(new Set(options.map((o) => o.code)))
  /** What they searched for, or what they've added when they haven't. */
  const found = $derived(q.trim() ? search(all, q, 12).filter((e) => !known.has(e[0])).map(([code, title, units]): Option => added.find((a) => a.code === code) ?? { code, title, units, on: false, or: [] }) : added)
  const chosen = $derived([...options, ...added].filter((o) => o.on))
  const unset = $derived(chosen.filter((o) => o.units === null))
  const word = $derived(unset.length ? `Set ${unset.every((o) => isNew(o.code)) ? 'credit hours' : 'units'} for ${unset.length === 1 ? 'one course' : `${unset.length} courses`}` : !chosen.length ? 'Skip for now' : `Done, ${chosen.length} course${chosen.length === 1 ? '' : 's'}`)
  const quick = $derived({ duration: prefersReducedMotion.current ? 0 : 260, easing: cubicOut })

  function tap(o: Option) {
    if (known.has(o.code)) options = flip(options, o.code)
    else added = added.some((a) => a.code === o.code) ? added.filter((a) => a.code !== o.code) : [...added, { ...o, on: true }]
  }
  function setUnits(code: string, units: number) {
    const put = (l: Option[]) => l.map((o) => (o.code === code ? { ...o, units } : o))
    options = put(options); added = put(added)
  }
  async function next() {
    if (busy) return
    if (unset.length) {
      q = ''
      nudge = false
      requestAnimationFrame(() => { nudge = true; document.querySelector('.ask')?.scrollIntoView({ block: 'center', behavior: 'smooth' }) })
      return
    }
    busy = true
    try { await onnext() } finally { busy = false }
  }
</script>

{#snippet row(o: Option)}
  <button class="course" aria-pressed={o.on} onclick={() => tap(o)}>
    <span class="what"><b>{o.title}</b><span class="soft">{o.code}{o.or.length ? `, or ${o.or.join(' or ')}` : ''}</span></span>
    <span class={['state', { on: o.on }]}><svg aria-hidden="true" viewBox="0 0 16 16"><path d="M2.5 8.5l3.5 3.5 7.5-8" pathLength="1" /></svg>{o.on ? 'Added' : 'Add'}</span>
  </button>
  {#if o.on && [...options, ...added].some((x) => x.code === o.code && x.units === null)}
    <div class={['ask', { nudge }]} transition:slide={quick} role="group" aria-label="{isNew(o.code) ? 'Credit hours' : 'Units'} for {o.title}"><span>{isNew(o.code) ? 'Credit hours?' : 'Units?'}</span>{#each isNew(o.code) ? [3, 6, 7, 9, 10, 12] : [1, 2, 3, 4, 5] as u}<button class="unit" onclick={() => setUnits(o.code, u)}>{u}</button>{/each}</div>
  {/if}
{/snippet}

<div class="page">
  <header>
    <h1 tabindex="-1">Your courses this sem</h1>
    <div class="who"><span>{nth(Number(sem[0]))} year{branch ? ` ${branch}` : ''}, semester {sem[2]}</span><button class="link" onclick={onback}>Change</button></div>
  </header>
  <main>
    {#if sem === '1-2' && options.length}<p class="none">First year has new courses, and the second-semester list isn’t out yet. Tap the ones you’re taking.</p>{/if}
    {#if options.length}
      <ul>{#each options as o, i (o.code)}<li class="in" style:--i={i}>{@render row(o)}</li>{/each}</ul>
    {:else}
      <p class="none">{Number(sem[0]) > 3 ? 'These are mostly electives by now, so add yours here.' : 'We don’t have the usual courses for your branch yet. Add yours here, it only takes a minute.'}</p>
    {/if}
    <div class="find"><label for="find">{options.length ? 'Add electives' : 'Add your courses'}</label>
      <input id="find" class="field" type="search" bind:value={q} placeholder="Course name or code" autocomplete="off" enterkeyhint="search" onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></div>
    <ul>{#each found as o (o.code)}<li animate:move={quick} in:slide={quick}>{@render row(o)}</li>{:else}{#if q.trim()}<li class="none">No course like that. You can type it in later, in Academics.</li>{/if}{/each}</ul>
  </main>
  <footer><button class={['btn main go', { not: unset.length || !chosen.length }]} aria-busy={busy} onclick={next}>{word}</button></footer>
</div>

<style>
  .page { min-height: 100dvh; display: flex; flex-direction: column; }
  header { padding: calc(36px + env(safe-area-inset-top)) 20px 12px; }
  h1 { font-size: var(--t-head, 2.5rem); line-height: 1; font-weight: 800; letter-spacing: -0.03em; outline: 0; }
  .who { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 8px; color: var(--ink-soft); }
  .link { flex: none; min-height: 44px; padding: 0; color: var(--ink); font-weight: 700; text-decoration: underline; text-underline-offset: 4px; transition: opacity var(--quick); }
  .link:active { opacity: 0.6; }
  main { flex: 1; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { border-top: 1px solid var(--line); }
  .in { animation: in 260ms cubic-bezier(0.2, 0.8, 0.2, 1) calc(120ms + var(--i) * 40ms) backwards; }
  @keyframes in { from { opacity: 0; transform: translateY(10px); } }
  .course { width: 100%; min-height: 66px; padding: 10px 20px; display: flex; align-items: center; gap: 12px; text-align: start; transition: background var(--quick); }
  .course:active { background: var(--panel); }
  .course:focus-visible { outline-offset: -3px; }
  .what { flex: 1; }
  .what b { display: block; font-size: 1.125rem; line-height: 1.2; font-weight: 700; }
  .what .soft { display: block; margin-top: 2px; font-size: 0.875rem; }
  .state { flex: none; min-width: 72px; height: 36px; padding: 0 10px; border-radius: var(--r-button, 10px); display: flex; align-items: center; justify-content: center; font-size: 0.9375rem; font-weight: 700; background: var(--panel); transition: background var(--quick), color var(--quick), transform var(--quick); }
  .state.on { background: var(--ink); color: var(--bg); }
  .course:active .state { transform: scale(0.94); }
  .state svg { width: 0; height: 14px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 1; transition: width var(--quick), margin var(--quick), stroke-dashoffset 200ms; }
  .state.on svg { width: 14px; margin-inline-end: 6px; stroke-dashoffset: 0; }
  .ask { display: flex; align-items: center; gap: 5px; padding: 0 20px 12px; }
  .ask span { flex: 1; font-weight: 700; }
  .unit { flex: 0 1 44px; height: 44px; border-radius: var(--r-button, 10px); background: var(--panel); font-weight: 700; transition: transform var(--quick); }
  .unit:active { transform: scale(0.92); }
  .nudge { animation: nudge 320ms; }
  @keyframes nudge { 20%, 60% { transform: translateX(-6px); } 40%, 80% { transform: translateX(6px); } }
  .find { padding: 20px 20px 14px; border-top: 1px solid var(--line); }
  .find label { margin-bottom: 8px; font-size: var(--t-body); font-weight: 700; color: var(--ink); }
  .none { padding: 0 20px 20px; color: var(--ink-soft); }
  li.none { padding-top: 16px; }

  footer { position: sticky; bottom: 0; padding: 12px 20px calc(20px + env(safe-area-inset-bottom)); background: var(--bg); }
  .go { width: 100%; min-height: 56px; transition: background var(--quick), color var(--quick), transform var(--quick); }
  .go.not { background: var(--panel); color: var(--ink); }

  @media (min-width: 900px) { .page { max-width: 620px; margin: 0 auto; } header { padding-top: 64px; } }
</style>
