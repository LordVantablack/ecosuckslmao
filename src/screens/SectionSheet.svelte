<script lang="ts">
  import { DAYS, KINDS, endOf, kindsOf, startOf, week, type Kind, type Section, type Slot, type Taken } from '../core/timetable'
  import type { Course } from '../core/types'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
  let { course, taken, onclose }: { course: Course; taken: Taken[]; onclose: () => void } = $props()
  const me = $derived(taken.find((t) => t.id === course.id)!)
  const now = $derived(store.courses.find((c) => c.id === course.id) ?? course)

  /** "Mon Wed Fri, 9:00 AM" */
  function times(slots: Slot[]) {
    if (!slots.length) return 'Time not listed'
    const by = new Map<string, number[]>()
    for (const d of new Set(slots.map((s) => s[0]))) {
      const h = slots.filter((s) => s[0] === d).map((s) => s[1])
      const k = h.length > 1 ? `${startOf(Math.min(...h))} to ${endOf(Math.max(...h) + 1)}` : startOf(h[0]!)
      by.set(k, [...(by.get(k) ?? []), d])
    }
    return [...by].map(([t, d]) => `${d.map((x) => DAYS[x]).join(' ')}, ${t}`).join('; ')
  }
  const busy = $derived((k: Kind) => {
    const m = new Map<string, string>()
    for (const b of week(taken)) if (!(b.id === course.id && b.kind === k)) for (let h = b.from; h < b.to; h++) m.set(`${b.day},${h}`, b.code)
    return m
  })
  const clash = (s: Section) => { const m = busy(s[0]); return [...new Set(s[3].map((x) => m.get(x.join())).filter(Boolean))].join(', ') }
  const set = (k: Kind, n: number) => store.put({ ...now, picks: { ...now.picks, [k]: n } })
</script>

<Sheet title={course.code} {onclose}>
  {#each kindsOf(me.offering) as k}
    {@const all = me.offering.s.filter((s) => s[0] === k)}
    <fieldset>
      <legend>{KINDS[k]}</legend>
      {#each all as s}
        {@const c = clash(s)}
        <label class="opt">
          <input type="radio" name={k} checked={all.length === 1 || now.picks?.[k] === s[1]} onchange={() => set(k, s[1])} />
          <span><b>{k}{s[1]}</b> {s[2]}<br /><span class="small soft">{times(s[3])}{s[4] ? `, ${s[4]}` : ''}</span>{#if c}<br /><span class="small bad">Clashes with {c}</span>{/if}</span>
        </label>
      {/each}
    </fieldset>
  {/each}
  <button class="btn main" onclick={onclose}>Done</button>
</Sheet>

<style>
  fieldset { border: 0; margin: 0; padding: 0; }
  legend { font-weight: 700; padding: 0; }
  .opt { display: flex; gap: var(--s3); align-items: center; min-height: 60px; padding: var(--s2) 0; border-bottom: 1px solid var(--line); color: var(--ink); font-size: 1rem; cursor: pointer; }
  .opt input { width: 22px; height: 22px; min-height: 0; flex: none; accent-color: var(--accent); }
  .bad { color: var(--bad); }
</style>
