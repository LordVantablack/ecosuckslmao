<script lang="ts">
  import { cgpa, show } from '../core/cgpa'
  import { LETTERS, POINTS } from '../core/grades'
  import { plan, type Strategy } from '../core/planner'
  import { semName } from '../core/semesters'
  import type { Course, Letter } from '../core/types'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'

  let fixing = $state.raw<Course | null>(null)
  let want = $state<Strategy>('steady')

  const open = $derived(store.courses.filter((c) => c.sem === store.sem && c.grade === null && c.units > 0))
  /** Fixing a grade here is the same as expecting it, so it's saved and shows up in Grades too. */
  const pinned = $derived(Object.fromEntries(open.filter((c) => c.expected).map((c) => [c.id, c.expected!])) as Record<string, Letter>)
  const now = $derived(cgpa(store.courses))
  // The slider only covers what this semester can still do.
  const range = $derived.by(() => {
    const p = plan({ courses: store.courses, sem: store.sem, target: 0 })
    if (p.kind === 'nothing') return null
    return { min: Math.ceil((p.worst.points / p.worst.units) * 100 - 1e-7), max: Math.floor((p.best.points / p.best.units) * 100 + 1e-7) }
  })
  const clamp = (n: number) => Math.min(range!.max, Math.max(range!.min, n))
  const target = $derived.by(() => {
    if (!range) return 0
    const saved = Number(store.target) * 100
    return clamp(saved || (now.units ? Math.round((now.points / now.units) * 100) : 800))
  })
  const p = $derived(range ? plan({ courses: store.courses, sem: store.sem, target: target / 100, pinned }) : null)
  const left = $derived(open.filter((c) => !pinned[c.id]).length)
  const option = $derived(p?.kind === 'possible' ? p.options.find((o) => o.strategy === want) ?? p.options[0] : undefined)
  const near = $derived(p && p.kind !== 'nothing' ? LETTERS.reduce((a, b) => (Math.abs(POINTS[b] - p.needed) < Math.abs(POINTS[a] - p.needed) ? b : a)) : 'A')
  const nowAt = $derived(range && now.units ? (((now.points / now.units) * 100 - range.min) / (range.max - range.min)) * 100 : -1)

  const names = { steady: 'Steady', small: 'Small ones slip', big: 'Big ones slip' }
  const pretty = (g: string | undefined) => g?.replace('-', '−')
  function fix(g: Letter | null) { store.setExpected(fixing!, g); fixing = null }
</script>

<section aria-labelledby="ph">
  <h2 id="ph">Target after {semName(store.sem)}</h2>
  {#if !range}
    <p class="soft">Add this semester’s courses in Grades and leave them ungraded. Then slide to a target here and see what gets you there.</p>
  {:else}
    <div>
      <div class="head"><p class="hero num">{(target / 100).toFixed(2)}</p>{#if now.units}<p class="soft num"><i></i>Now {show(now)}</p>{/if}</div>
      <div class="slide">
        <input id="target" type="range" min={range.min} max={range.max} step="1" value={target} aria-label="Target CGPA" aria-valuetext={(target / 100).toFixed(2)}
          style:--fill="{range.max > range.min ? ((target - range.min) / (range.max - range.min)) * 100 : 100}%" oninput={(e) => store.setTarget((Number(e.currentTarget.value) / 100).toFixed(2))} />
        {#if nowAt >= 0 && nowAt <= 100}<span class="now" style:--at={nowAt / 100}></span>{/if}
      </div>
      <div class="ends small soft num"><span>All E<br />{(range.min / 100).toFixed(2)}</span><span>All A<br />{(range.max / 100).toFixed(2)}</span></div>
    </div>

    <p class="answer" aria-live="polite">
      {#if p?.kind === 'impossible'}<b>Out of reach with the grades you fixed.</b> The highest is {show(p.best)}.
      {:else if !left}<b>These grades get you to {p && p.kind !== 'nothing' ? show(p.best) : ''}.</b>
      {:else if p?.kind === 'safe'}<b>You’re safe.</b> Even an E in everything left gets you there.
      {:else if p?.kind === 'possible'}You need <b class="num">{(Math.ceil(p.needed * 100 - 1e-7) / 100).toFixed(2)}</b> on average, about {near === 'A' || near === 'A-' || near === 'E' ? 'an' : 'a'} <b>{pretty(near)}</b>.{/if}
    </p>

    {#if p?.kind === 'possible' && p.options.length > 1}
      <div class="seg" role="group" aria-label="Way to get there">{#each p.options as o}<button aria-pressed={o === option} onclick={() => (want = o.strategy)}>{names[o.strategy]}</button>{/each}</div>
    {/if}
    <ul>
      {#each open as c (c.id)}
        {@const g = pinned[c.id] ?? option?.grades[c.id]}
        <li><span>{c.title || c.code}<br /><span class="small soft num">{c.units} {c.units === 1 ? 'unit' : 'units'}{pinned[c.id] ? ', fixed by you' : ''}</span></span>
          <button class={['pill', pinned[c.id] && 'pin']} aria-label="{c.code || c.title}: {g ?? 'any grade'}. Change" onclick={() => (fixing = c)}>{pretty(g) ?? 'Any'}</button></li>
      {/each}
    </ul>
    <p class="small soft">Sure about a grade? Tap it to fix it, and the rest adjust. It’s kept as your expected grade.</p>
  {/if}
</section>

{#if fixing}
  <Sheet title={fixing.code || fixing.title} onclose={() => (fixing = null)}>
    <p class="soft">What do you expect here?</p>
    <div class="grades">{#each LETTERS as g}<button class="btn" aria-pressed={pinned[fixing.id] === g} onclick={() => fix(g)}>{pretty(g)}</button>{/each}</div>
    <button class="btn" onclick={() => fix(null)}>Not sure, work it out for me</button>
  </Sheet>
{/if}

<style>
  section { display: grid; gap: var(--s4); padding-block: var(--s4) var(--s5); align-content: start; }
  .hero { font-size: var(--t-hero); line-height: 1.1; font-weight: 700; letter-spacing: -0.03em; }
  .head { display: flex; justify-content: space-between; align-items: end; gap: var(--s3); } .head i { display: inline-block; width: 3px; height: 0.9em; margin-inline-end: var(--s2); background: var(--ink); border-radius: 2px; vertical-align: -0.1em; }
  .slide { position: relative; }
  input[type='range'] { appearance: none; display: block; height: var(--tap); min-height: 0; padding: 0; border: 0; background: none; cursor: pointer; touch-action: pan-y; }
  input::-webkit-slider-runnable-track { height: 12px; border-radius: 6px; background: linear-gradient(to right, var(--accent) var(--fill), var(--panel-strong) var(--fill)); }
  input::-moz-range-track { height: 12px; border-radius: 6px; background: linear-gradient(to right, var(--accent) var(--fill), var(--panel-strong) var(--fill)); }
  input::-webkit-slider-thumb { appearance: none; width: 32px; height: 32px; margin-top: -10px; border-radius: 50%; background: var(--bg); border: 4px solid var(--accent); }
  input::-moz-range-thumb { box-sizing: border-box; width: 32px; height: 32px; border-radius: 50%; background: var(--bg); border: 4px solid var(--accent); }
  .now { position: absolute; top: 14px; left: calc(16px + (100% - 32px) * var(--at) - 1.5px); width: 3px; height: 20px; background: var(--ink); border-radius: 2px; pointer-events: none; }
  .ends { position: relative; display: flex; justify-content: space-between; }
  .answer { font-size: 1.125rem; line-height: 1.4; }
  .seg { display: flex; padding: 4px; border-radius: var(--r2); background: var(--panel); }
  .seg button { flex: 1 1 auto; min-height: 44px; padding: 0 var(--s2); border-radius: var(--r1); font-size: 0.875rem; color: var(--ink-soft); }
  .seg [aria-pressed='true'] { background: var(--bg); color: var(--ink); font-weight: 600; }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); padding: var(--s2) 0; border-bottom: 1px solid var(--line); line-height: 1.3; }
  .pill { flex: none; width: 60px; height: 52px; border-radius: var(--r1); background: var(--panel); font-size: 1.25rem; font-weight: 700; }
  .pin { background: var(--ink); color: var(--bg); }
  .grades { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--s2); }
  .grades [aria-pressed='true'] { background: var(--accent); color: var(--on-accent); }
</style>
