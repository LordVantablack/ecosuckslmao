<script lang="ts">
  import { LETTERS, OTHER, isLetter } from '../../core/grades'
  import type { Course, Grade } from '../../core/types'
  import { store } from '../../data/store.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Letter from './Letter.svelte'
  import { fade } from '../../ui/motion'
  /**
   * A course's grade. A real one is plain and big. One the student expects is outlined, and an empty one is dashed.
   * `actual` says which of the two a tap or a typed letter gives.
   */
  let { course: c, actual, onopen }: { course: Course; actual: boolean; onopen: () => void } = $props()
  const name = $derived(c.title || c.code)
  const spoken = (g: Grade) => OTHER.find((o) => o.grade === g)?.label ?? g.replace('-', ' minus')
  const label = $derived(c.grade ? `${name}, ${spoken(c.grade)}. Change` : c.expected ? `${name}, you expect ${spoken(c.expected)}. ${actual ? 'Add the actual grade' : 'Change'}` : actual ? `Add the grade you got in ${name}` : `Pick the grade you expect in ${name}`)

  /** A grade that's already in is what a letter changes. */
  const real = $derived(actual || c.grade !== null)

  /** On a laptop: arrows move, letters grade, minus adjusts. */
  function keys(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const all = [...document.querySelectorAll<HTMLElement>('[data-grade]')].filter((x) => x.offsetParent)
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    const now = real ? c.grade : c.expected ?? null
    const letter = (g: string) => LETTERS.find((l) => l === g)
    let g: Grade | null | undefined
    if (step) all[all.indexOf(e.currentTarget as HTMLElement) + step]?.focus()
    else if (/^[a-e]$/i.test(e.key)) g = letter(e.key.toUpperCase())
    else if (e.key === '-' && now) g = now.endsWith('-') ? letter(now[0]!) : letter(`${now}-`)
    else if (e.key === 'Backspace' || e.key === 'Delete') g = null
    else return
    e.preventDefault()
    if (g === undefined) return
    if (real) store.setGrade(c, g)
    else if (g === null || isLetter(g)) store.setExpected(c, g)
  }
</script>

<button data-grade class={c.grade ? (isLetter(c.grade) ? 'earned' : 'other') : c.expected ? 'expected' : 'empty'} aria-label={label} onclick={onopen} onkeydown={keys}>
  {#key c.grade ?? c.expected}<span in:fade>{#if c.grade ?? c.expected}<Letter g={(c.grade ?? c.expected)!} />{:else}<Icon name="plus" size={20} weight={2.4} />{/if}</span>{/key}
</button>

<style>
  button { --press: 0.92; --apart: 3px; flex: none; width: 60px; height: 44px; padding: 0; display: grid; place-items: center; font-size: 1.4375rem; line-height: 1; font-weight: 700; border: 2px solid transparent; }
  .earned { font-size: 1.9375rem; font-weight: 800; }
  .expected { border-color: var(--ink); }
  .empty { border: 2px dashed var(--edge); }
  .other { font-size: 1rem; color: var(--ink-soft); }
</style>
