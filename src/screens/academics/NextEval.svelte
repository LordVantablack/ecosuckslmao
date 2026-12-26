<script lang="ts">
  import { nameOf, timeText, whenText, type Eval } from '../../core/evals'
  import { courseTotal, needFor, one } from '../../core/marks'
  import type { Course } from '../../core/types'
  import Mark from '../../ui/Mark.svelte'
  /** The next eval, in red. It only has a number when the student set a goal for the course. */
  let { e, course, own = false, onopen }: { e: Eval; course?: Course; /** already on the course's page, so it isn't named */ own?: boolean; onopen?: () => void } = $props()
  const want = $derived(needFor(course?.marks, e))
  const goal = $derived(want && one((course!.marks!.goal!.total * courseTotal(course!.marks!)) / 100))
  const name = $derived(e.title || e.kind)
  const title = $derived(own ? name : course ? `${course.title || course.code} ${/^[A-Z][a-z]/.test(name) ? name[0]!.toLowerCase() + name.slice(1) : name}` : nameOf(e))
</script>

{#snippet inside()}
  <span class="top"><span>{[whenText(e), timeText({ ...e, end: '' })].filter(Boolean).join(', ')}</span>{#if !own}<Mark code={e.code} size={40} bare />{/if}</span>
  <span class="low"><b>{title}</b>{#if want}<span class="want"><strong>{want.marks}/{want.item.out}</strong><span>for your goal of {goal}</span></span>{/if}</span>
{/snippet}
{#if onopen}<button class="block eval" onclick={onopen}>{@render inside()}</button>{:else}<div class="block eval own">{@render inside()}</div>{/if}

<style>
  .block { flex: none; min-height: 142px; padding: var(--s4); display: flex; flex-direction: column; line-height: normal; } .own { min-height: 112px; }
  .top, .low { display: flex; justify-content: space-between; } .top { align-items: flex-start; font-size: 1rem; font-weight: 500; }
  .low { margin-top: auto; flex-wrap: wrap; align-items: flex-end; gap: 0 var(--s3); } .low b { flex: 1 1 0; min-width: min-content; font-size: 1.5rem; line-height: 1.08; font-weight: 700; overflow-wrap: break-word; }
  .want { flex: none; margin-inline-start: auto; display: grid; gap: 5px; text-align: end; font-size: 0.9375rem; font-weight: 500; } strong { font-size: 2.5rem; line-height: 0.95; font-weight: 800; letter-spacing: -0.02em; }
</style>
