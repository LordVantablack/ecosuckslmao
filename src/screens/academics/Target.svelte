<script lang="ts">
  import { cgpa, isGuess, show, withGuesses } from '../../core/cgpa'
  import { guessLater, laterSems, outlook, pathTo, plan, planBeyond, sgpaFor } from '../../core/planner'
  import { semName } from '../../core/semesters'
  import { taking } from '../../core/taking'
  import type { Course } from '../../core/types'
  import { academics } from '../../data/academics.svelte'
  import { store } from '../../data/store.svelte'
  import Count from '../../ui/Count.svelte'
  import { fade, grow } from '../../ui/motion'
  import Step from '../Step.svelte'
  import CourseRow from './CourseRow.svelte'
  import GradePicker from './GradePicker.svelte'
  import GradeSlot from './GradeSlot.svelte'

  const sem = $derived(academics.planned)
  const open = $derived(store.courses.filter((c) => c.sem === sem && c.grade === null && c.units > 0))
  /** Starting grades for past courses count here as they do in CGPA. */
  const counted = $derived(withGuesses(store.courses))
  const guessing = $derived(store.courses.some(isGuess))
  const now = $derived(cgpa(counted))
  const nowAt = $derived(now.units ? now.points / now.units : null)
  let grading = $state.raw<Course | null>(null)

  // What this semester can still do.
  const ends = $derived.by(() => {
    const p = plan({ courses: counted, sem, target: 0 })
    return p.kind === 'nothing' ? null : { min: Math.round(Number(show(p.worst)) * 100), max: Math.round(Number(show(p.best)) * 100) }
  })
  const names = $derived(laterSems(sem))
  const later = $derived.by(() => { const x = { ...guessLater(store.courses, sem), ...store.beyond }; return { sems: Math.min(x.sems, names.length), units: x.units } })
  const finished = $derived(!open.length && !!Number(store.target) && !!now.units && store.courses.some((c) => c.sem === sem && c.grade && taking(c)))
  const beyond = $derived(academics.beyond || (!open.length && !finished))

  // In hundredths, so stepping never drifts.
  const start = $derived(Math.round((nowAt ?? 8) * 100))
  const range = $derived(beyond ? { min: Math.min(ends?.min ?? 200, start), max: 1000 } : ends ?? { min: 200, max: 1000 })
  const clamp = (n: number) => Math.min(range.max, Math.max(range.min, n))
  const target = $derived(clamp(Math.round((beyond ? store.beyond.target ?? (Number(store.target) || 0) : Number(store.target)) * 100) || start))
  const goal = $derived(target / 100)
  function set(n: number, holding = false) {
    // One past the best this semester can do is a question about the semesters after it.
    if (!holding && !beyond && n > range.max && target === range.max && names.length) { store.setBeyond({ target: n / 100 }); look(true); return }
    if (beyond) store.setBeyond({ target: clamp(n) / 100 })
    else store.setTarget((clamp(n) / 100).toFixed(2))
  }
  function look(further: boolean) { academics.beyond = further; scrollTo(0, 0) }
  const at = (n: number) => (range.max > range.min ? Math.min(1, Math.max(0, (n - range.min) / (range.max - range.min))) : 1)
  const up = (x: number) => (Math.ceil(x * 100 - 1e-7) / 100).toFixed(2)

  const takes = $derived(sgpaFor({ courses: counted, sem, target: goal }))
  const view = $derived(outlook({ courses: counted, sem, target: goal }))
  const picked = $derived(open.filter((c) => c.expected).length)
  const long = $derived(planBeyond({ courses: counted, sem, target: goal }, later))
  const last = $derived(later.sems ? names[later.sems - 1]! : sem)
  const path = $derived(long.kind === 'possible' ? pathTo({ courses: counted, sem, target: goal }, later) : [])
  const low = $derived(Math.min(...path.map((p) => p.cgpa), nowAt ?? 10))
  const high = $derived(Math.max(...path.map((p) => p.cgpa), nowAt ?? 0))
  const tall = (v: number) => Math.round(32.667 + (v - low) * Math.min(98, 72 / (high - low || 1)))

  /** What it takes to still have the target after one more semester. */
  const hold = $derived(names.length && later.units ? ((Number(store.target) * (now.units + later.units)) - now.points) / later.units : 11)
  const off = $derived(Number(show(now)) - Number(store.target))
  const units = (c: Course) => `${c.units} ${c.units === 1 ? 'unit' : 'units'}`
</script>

<section aria-label="Target">
  {#if finished && !academics.beyond}
    <div class="done" in:fade>
      <h2>CGPA after {semName(sem)}</h2><p class="huge">{show(now)}</p>
      <p class="made">{off > -0.005 ? 'You made it' : `${Math.abs(off).toFixed(2)} short`}</p>
      <p>You aimed for {Number(store.target).toFixed(2)}{off > 0.004 ? ` and finished ${off.toFixed(2)} above it.` : off > -0.005 ? ' and got exactly that.' : '.'}</p>
      {#if names.length}<div class="after">{#if hold <= 10 && hold > 2}<p>To {off > -0.005 ? 'still have' : 'reach'} {Number(store.target).toFixed(2)} after {names[0]}, you’d need an SGPA of {up(hold)} over {later.units} units.</p>{/if}<button class="btn" onclick={() => look(true)}>Plan {names[0]}</button></div>{/if}
    </div>
  {:else if !now.units && !open.length}
    <p class="none">Add your courses in CGPA first. Then pick a CGPA here and see what it takes.</p>
  {:else}
    <div class="aim mine">
    <div class="head"><div><h2 class="soft">CGPA you want{beyond ? '' : ` after ${semName(sem)}`}</h2><p class="huge">{goal.toFixed(2)}</p></div>{#if nowAt !== null}<p class="soft">{guessing ? 'A guess, now' : 'Now'} <b>{show(now)}</b></p>{/if}</div>
    <div class="slide">
      <Step way={-1} label="Lower the target by 0.01" disabled={target <= range.min} onstep={(by) => set(target + by)} />
      <div class="bar" style:--at={at(target)} style:--reach={beyond && open.length && ends ? Math.min(at(target), at(ends.max)) : at(target)}>
        <span class="track"></span><span class="past"></span>
        {#if nowAt !== null}<i style:--now={at(nowAt * 100)}></i>{/if}
        <input type="range" min={range.min} max={range.max} value={target} aria-label="CGPA you want" aria-valuetext={goal.toFixed(2)} oninput={(e) => set(Number(e.currentTarget.value))} />
      </div>
      <Step way={1} label="Raise the target by 0.01" disabled={target >= range.max && (beyond || !names.length)} onstep={(by, holding) => set(target + by, holding)} />
    </div>
    <div class="ends soft"><span>{beyond ? (range.min / 100).toFixed(2) : `All E ${(range.min / 100).toFixed(2)}`}</span><span>{beyond ? '10.00' : `All A ${(range.max / 100).toFixed(2)}`}</span></div>
    </div>

    {#if !beyond}
      <div class="body" in:fade>
        <p class="say">That takes an SGPA of <b>{takes === null ? '' : up(Math.min(10, Math.max(0, takes)))}</b> this semester.</p>
        <h3>Grades you expect</h3>
        {#each open as c (c.id)}<CourseRow course={c} sub={c.expected ? units(c) : 'Not picked yet'} label="Grade you expect in {c.title || c.code}" onopen={() => (grading = c)}><GradeSlot course={c} actual={false} onopen={() => (grading = c)} /></CourseRow>{/each}
        <p class="sum" aria-live="polite">
          {#if view?.end}These get you to <b><Count value={show(view.end.cgpa)} /></b>.{view.end.reached ? '' : ` That’s ${(goal - Number(show(view.end.cgpa))).toFixed(2)} short.`}
          {:else if picked}Your {picked === 1 ? 'pick averages' : `${picked} picks average`} <b><Count value={show(view!.picked)} /></b>. {view!.blank.length === 1 ? 'One is' : `${view!.blank.length} are`} still blank.
          {:else}Pick the grades you expect to see where they’d get you.{/if}
        </p>
        {#if names.length}<button class="btn wide" onclick={() => look(true)}>Plan past {semName(sem)}</button>{/if}
      </div>
    {:else}
      <div class="body" in:fade>
        <p class="say long">
          {#if long.kind === 'nothing'}There are no semesters left to plan. Your CGPA is {show(now)}.
          {:else if long.kind === 'impossible'}<b>That’s out of reach.</b> Straight As until {semName(last)} would get you to {show(long.best)}.
          {:else if long.kind === 'safe'}<b>You’ll have that</b> whatever you get until {semName(last)}.
          {:else}{#if open.length && ends && target > ends.max}Straight As this semester get you to <b>{(ends.max / 100).toFixed(2)}</b>.{' '}{/if}Average an SGPA of <b>{up(long.needed)}</b> until {semName(last)} and you’ll reach {goal.toFixed(2)}.{/if}
        </p>
        {#if path.length}<div class="grow" transition:grow><div class="path" role="img" aria-label="CGPA going from {show(now)} now to {goal.toFixed(2)} after {semName(last)}">
          {#if nowAt !== null}<span class="on"><b>{show(now)}</b><i style:height="{tall(nowAt)}px"></i><b>Now</b></span>{/if}
          {#each path as p (p.sem)}<span class={{ last: p === path.at(-1) }}><span>{p.cgpa.toFixed(2)}</span><i style:height="{tall(p.cgpa)}px"></i><span>{p.sem}</span></span>{/each}
        </div></div>{/if}
        <div class="set"><span>Semesters after {open.length ? 'this one' : semName(sem)}</span><div><Step small way={-1} label="One semester less" disabled={later.sems <= 0} onstep={() => store.setBeyond({ sems: later.sems - 1 })} /><b>{later.sems}</b><Step small way={1} label="One semester more" disabled={later.sems >= names.length} onstep={() => store.setBeyond({ sems: later.sems + 1 })} /></div></div>
        <div class="set"><span>Units in each</span><div><Step small way={-1} label="One unit less" disabled={later.units <= 1} onstep={(by) => store.setBeyond({ units: Math.max(1, later.units + by) })} /><b>{later.units}</b><Step small way={1} label="One unit more" disabled={later.units >= 40} onstep={(by) => store.setBeyond({ units: Math.min(40, later.units + by) })} /></div></div>
        {#if open.length}<button class="btn wide back" onclick={() => look(false)}>Pick grades for this semester</button>{/if}
      </div>
    {/if}
  {/if}
</section>
{#if grading}<GradePicker course={grading} onclose={() => (grading = null)} />{/if}

<style>
  section { --tall: 50px; }
  .aim { flex: none; margin: 14px calc(-1 * var(--s5)) 0; padding: 0 var(--s5) var(--s3); }
  .head { flex: none; padding-top: var(--s4); display: flex; justify-content: space-between; align-items: flex-end; gap: var(--s3); } .head b { color: var(--ink); }
  h2 { font-size: var(--t-body); line-height: normal; font-weight: 500; } h3 { height: 50px; display: flex; align-items: center; font-size: var(--t-body); font-weight: 700; }
  .huge { margin-top: var(--s2); font-size: 4.5rem; line-height: 0.9; font-weight: 800; letter-spacing: -0.03em; }
  .slide { flex: none; margin-top: var(--s3); display: flex; align-items: center; gap: var(--s3); }
  .bar { position: relative; flex: 1; height: 48px; }
  .track { position: absolute; inset: 18px 0; background: linear-gradient(var(--ink) 0 0) 0 / calc(100% * var(--reach)) 100% no-repeat var(--panel-strong); }
  /* What this semester can't reach by itself. */
  .past { position: absolute; top: 18px; height: 12px; left: calc(100% * var(--reach)); width: calc(100% * (var(--at) - var(--reach))); box-shadow: inset 0 0 0 2px var(--ink); }
  .bar i { position: absolute; top: 12px; left: calc(100% * var(--now)); width: 4px; height: 24px; margin-left: -2px; background: var(--ink-soft); outline: 2px solid var(--bg); }
  /* Half a thumb wider on each side, so the middle of the thumb reaches both ends of the bar. */
  input { appearance: none; position: absolute; inset: 0 auto 0 -14px; width: calc(100% + 28px); height: 100%; min-height: 0; margin: 0; padding: 0; border: 0; background: none; cursor: pointer; touch-action: pan-y; }
  input::-webkit-slider-thumb { appearance: none; box-sizing: border-box; width: 28px; height: 32px; border: 5px solid var(--ink); border-radius: var(--r-button); background: var(--bg); transition: scale var(--press-out) var(--ease); }
  input::-moz-range-thumb { box-sizing: border-box; width: 28px; height: 32px; border: 5px solid var(--ink); border-radius: var(--r-button); background: var(--bg); }
  input:active::-webkit-slider-thumb { scale: 1.12; }
  .ends { flex: none; font-size: var(--t-note); display: flex; justify-content: space-between; margin: 0 64px; }
  .body { flex: 1; display: flex; flex-direction: column; }
  .say { margin-top: var(--s3); font-size: 1.1875rem; line-height: 1.3; } .long { line-height: 1.35; }
  .sum { padding-block: 9px; border-top: 1px solid var(--line); font-size: 0.9375rem; line-height: 1.3; }
  .wide { width: 100%; min-height: 52px; margin-block: var(--s4) var(--s2); } .back { min-height: 48px; margin-block: 6px 0; }
  .grow { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; }
  .path { display: flex; align-items: flex-end; gap: 6px; padding-bottom: 14px; overflow-x: auto; }
  .path > span { flex: 1 0 38px; display: grid; justify-items: center; gap: 6px; font-size: 0.9375rem; } .path i { width: 100%; border: 2px dashed var(--ink); transition: height var(--move); } .on i { border: 0; background: var(--ink); } .path .last { font-weight: 700; }
  .set { flex: none; height: 61px; display: flex; align-items: center; justify-content: space-between; gap: var(--s3); border-top: 1px solid var(--line); } .set div { display: flex; align-items: center; } .set b { width: 48px; text-align: center; font-size: 1.1875rem; }
  .none { padding-block: var(--s6); }
  .done { flex: 1; margin: 14px calc(-1 * var(--s5)) 0; padding: 26px var(--s5) var(--s5); display: flex; flex-direction: column; background: var(--ink); color: var(--bg); } .done .huge { margin-top: var(--s3); font-size: 7.25rem; }
  .made { margin-top: 28px; font-size: 2.5rem; line-height: 1; font-weight: 800; letter-spacing: -0.02em; } .made + p { margin-top: var(--s3); font-size: 1.1875rem; line-height: 1.35; }
  .after { margin-top: auto; padding-top: var(--s6); display: grid; gap: var(--s4); line-height: 1.4; } .after .btn { min-height: 52px; line-height: normal; background: var(--bg); color: var(--ink); }
  @media (min-width: 900px) { .aim, .done { margin-inline: 0; } .done { min-height: 480px; } }
</style>
