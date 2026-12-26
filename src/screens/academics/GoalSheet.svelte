<script lang="ts">
  import { classSoFar, courseTotal, one, soFar } from '../../core/marks'
  import type { Course } from '../../core/types'
  import { store } from '../../data/store.svelte'
  import Sheet from '../../ui/Sheet.svelte'
  import Step from '../Step.svelte'
  import { read } from './words'
  let { course, onclose }: { course: Course; onclose: () => void } = $props()
  const m = $derived(course.marks!)
  const total = $derived(courseTotal(m))
  const you = $derived(soFar(m))
  const them = $derived(classSoFar(m))
  // svelte-ignore state_referenced_locally
  let typed = $state(m.goal ? one((m.goal.total * total) / 100) : '')
  const value = $derived(read(typed))
  const ok = $derived(value !== null && value >= 0 && value <= total)
  /** With no goal yet, the buttons start from how they're doing, or from the middle. */
  function step(by: number) {
    const from = ok ? value! : Math.round(((you?.percent ?? 50) * total) / 100) - by
    typed = one(Math.min(total, Math.max(0, Number.isInteger(from) ? from + by : by > 0 ? Math.ceil(from) : Math.floor(from))))
  }
  function save(goal: { total: number } | null) { store.setMarks(course.id, { ...m, goal }); onclose() }
</script>

<Sheet title="Your goal" code={course.code} sub="{course.title || course.code}, out of {one(total)}" {onclose}>
  <p class="about">Pick any total you want to reach. It’s not a cutoff: every prof grades differently, so the app won’t say what grade it gets.</p>
  <form onsubmit={(e) => { e.preventDefault(); if (ok) save({ total: (value! / total) * 100 }) }}>
    <div class="pick">
      <Step way={-1} label="One mark less" disabled={ok && value! <= 0} onstep={step} />
      <label><input bind:value={typed} inputmode="decimal" autocomplete="off" aria-label="Total you want to reach" placeholder="–" />
        <span>{value !== null && !ok ? `It has to be from 0 to ${one(total)}` : `out of ${one(total)}${ok ? `, or ${one((value! / total) * 100)}%` : ''}`}</span></label>
      <Step way={1} label="One mark more" disabled={ok && value! >= total} onstep={step} />
    </div>
    {#if you || them !== null}<div class="far">{#if you}<p><b>{Math.round(you.percent)}%</b>You so far</p>{/if}{#if them !== null}<p><b>{Math.round(them)}%</b>Class average so far</p>{/if}</div>{/if}
    <button class="btn main" disabled={!ok}>Save</button>
    <button type="button" class="btn" onclick={() => (m.goal ? save(null) : onclose())}>No goal</button>
  </form>
</Sheet>

<style>
  .about { line-height: 1.4; }
  form { display: grid; gap: 14px; }
  .pick { display: flex; align-items: center; justify-content: space-between; padding-block: var(--s2); }
  label { flex: 1; justify-items: center; gap: var(--s2); font-size: 0.9375rem; font-weight: 500; color: var(--ink-soft); text-align: center; }
  label input { position: relative; top: -1px; color: var(--ink); height: 3.6rem; min-height: 0; padding: 0; border: 0; background: none; text-align: center; font-size: 4rem; line-height: 0.9; font-weight: 800; letter-spacing: -0.03em; }
  .far { display: flex; padding-block: var(--s3); border-block: 1px solid var(--line); font-size: 0.9375rem; color: var(--ink-soft); } .far p { flex: 1; } .far b { display: block; font-size: 1.375rem; color: var(--ink); }
  .btn { min-height: 52px; }
</style>
