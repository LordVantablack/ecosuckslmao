<script lang="ts">
  import { tick } from 'svelte'
  import { codeKey } from '../core/cgpa'
  import { className, isOut } from '../core/home'
  import { choices, clashAt, clashOf, filled, open as left, picked, slotsText, toggle, type Choice } from '../core/sections'
  import { KINDS, chosen, type Section, type Taken } from '../core/timetable'
  import { nowParts } from '../core/evals'
  import { store } from '../data/store.svelte'
  import { term } from '../data/term.svelte'
  import Icon from '../ui/Icon.svelte'
  import Page from '../ui/Page.svelte'
  import { leavePage } from '../arrive'
  import { fade, grow } from '../ui/motion'
  /** "Set up timetable": only the classes that have a choice. With `only`, a course's id, it's that course alone and can drop it. */
  let { only, first = false, back = 'Home', onclose }: { only?: string; /** straight after setup, so its button brings them to Home */ first?: boolean; /** where it was opened from */ back?: string; onclose: () => void } = $props()

  /** Past this many, a list is too long to scan, and people know their number from ERP. */
  const MANY = 5
  const list = $derived(store.courses.filter((c) => c.sem === store.sem && c.grade !== 'W' && c.grade !== 'RC'))
  const taken = $derived(isOut(term.name, term.until, store.sem, nowParts().date) ? list.flatMap((c): Taken[] => { const o = term.find(c.code); return o ? [{ id: c.id, code: c.code, offering: o, picks: c.picks ?? {} }] : [] }) : [])
  const groups = $derived(choices(taken).filter((c) => !only || c.id === only))
  const me = $derived(only ? store.courses.find((c) => c.id === only) : undefined)
  const skipped = $derived(left(taken))
  const mine = (id: string) => taken.find((t) => t.id === id)!
  const title = (code: string) => store.courses.findLast((c) => codeKey(c.code) === codeKey(code))?.title || code
  const kind = (k: Choice['kind']) => (k === 'P' ? 'Lab' : KINDS[k])

  /** Saved as they tap, so going back never loses anything. */
  function pick(g: Choice, n: number) {
    const c = store.courses.find((x) => x.id === g.id)
    if (c) store.put({ ...c, picks: toggle(c.picks ?? {}, g.kind, n) })
  }
  const rest = $derived(filled(taken).sort((a, b) => +b.whole - +a.whole).map((f) => (f.whole ? title(f.code) : `the ${title(f.code)} ${f.kinds.map((k) => kind(k).toLowerCase()).join(' and ')}`)))
  const and = new Intl.ListFormat('en-IN', { type: 'conjunction' })
  const already = $derived.by(() => { const t = and.format(rest); return `${t[0]?.toUpperCase()}${t.slice(1)} ${rest.length === 1 ? 'has one section, so it’s' : 'have one section each, so they’re'} already in.` })
  /** The parts of this course with nothing to choose. */
  const fixed = $derived(only && taken.some((t) => t.id === only) ? chosen(mine(only).offering, {}) : [])

  let leaving = false
  async function finish(e: MouseEvent & { currentTarget: HTMLElement }) {
    if (leaving) return
    const button = e.currentTarget
    if (!only) store.see(`sections ${term.name}`)
    if (!first) return onclose()
    leaving = true
    await tick()
    leavePage(button, onclose)
  }
  function drop() {
    const c = me
    onclose()
    if (c) store.drop(c)
  }
</script>

{#snippet line(s: Section)}<b class="n">{s[0]}{s[1]}</b><span class="t">{slotsText(s[3])}</span><b>{s[4]}</b>{/snippet}

{#snippet foot()}
  {#if only}<p class="note">Dropping it takes its classes and evals off Home and Calendar. It stays in CGPA as a W, which doesn’t count.</p>{/if}
  <button class="btn main go" onclick={finish}>{only ? 'Save' : skipped ? `Show my classes, skip ${skipped}` : 'Show my classes'}</button>
  {#if only}<button class="btn drop" onclick={drop}>Drop this course</button>{/if}
{/snippet}

<Page title={only ? me?.title || me?.code || '' : 'Choose your sections'} {back} under={only ? (me?.title ? me.code : '') : 'Skip any you don’t know yet.'} {onclose} {foot}>
  <div>
    {#each groups as g (g.id + g.kind)}
      {@const on = picked(mine(g.id), g.kind)}
      {@const clash = on && clashOf(taken, g.id, on)}
      <div class="group" role="group" aria-label="{title(g.code)} {kind(g.kind)}">
        <h2>{title(g.code)}<span class="soft">{kind(g.kind)}</span></h2>
        {#if g.options.length > MANY}
          <div class="grid">{#each g.options as s (s[1])}<button class="opt" aria-pressed={s === on} aria-label="{s[0]}{s[1]}, {slotsText(s[3])}" onclick={() => pick(g, s[1])}>{s[0]}{s[1]}</button>{/each}</div>
          <div class="told">{#if on}{#key on}<p in:fade><span>{slotsText(on[3])}</span><b>{on[4]}</b></p>{/key}{:else}<p>Your number is on ERP</p>{/if}</div>
        {:else}
          <div class="lines">{#each g.options as s (s[1])}<button class="opt long" aria-pressed={s === on} onclick={() => pick(g, s[1])}>{@render line(s)}</button>{/each}</div>
        {/if}
        {#if clash && on}<div class="warn" transition:grow onintroend={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}><p class="clash" role="alert"><Icon name="warn" size={22} /><span>Clashes with {className(title(clash.code), clash.kind)} on {clashAt(clash)}. Check your {on[0]}{on[1]} on ERP.</span></p></div>{/if}
      </div>
    {/each}
    {#each fixed as s (s[0])}
      <div class="group" role="group" aria-label={kind(s[0])}><h2>{title(me!.code)}<span class="soft">{kind(s[0])}</span></h2><p class="long one">{@render line(s)}</p></div>
    {/each}
    {#if only && !groups.length && !fixed.length}<p class="soft">This course isn’t in the timetable, so it has no classes to show.</p>{/if}
    {#if !only && rest.length}<p class="already">{already}</p>{/if}
  </div>
</Page>

<style>
  .group { padding-bottom: 14px; }
  h2 { min-height: 34px; display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s2); font-size: var(--t-body); line-height: normal; } h2 .soft { font-weight: 500; }
  .opt { background: var(--panel); } .opt[aria-pressed='true'] { background: var(--class); color: var(--on-class); }
  .lines { display: grid; }
  .long { width: 100%; min-height: 50px; margin-top: var(--s1); padding: var(--s1) 14px; display: flex; align-items: center; gap: var(--s3); text-align: start; font-size: 1rem; } .long > b { flex: none; } .n { width: 30px; font-size: 1.125rem; } .t { flex: 1; }
  .grid { margin-top: var(--s1); display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; } .grid .opt { height: 46px; padding: 0; font-size: 1rem; font-weight: 700; --press: 0.92; }
  .told { margin-top: var(--s2); min-height: 22px; } .told p { display: flex; justify-content: space-between; gap: var(--s3); font-size: 1rem; }
  .warn { scroll-margin-bottom: 110px; } .clash { margin-top: var(--s2); padding: 10px 14px; display: flex; gap: 10px; border: 2px solid var(--ink); font-size: 0.9375rem; line-height: 1.35; }
  .already { margin-bottom: var(--s4); font-size: 0.9375rem; line-height: 1.4; color: var(--ink-soft); }
  .note { margin-bottom: var(--s2); font-size: 0.9375rem; line-height: 1.35; color: var(--ink-soft); }
  .go { width: 100%; min-height: 54px; font-size: 1.125rem; } .drop { width: 100%; margin-block: var(--s2) calc(-1 * var(--s2)); font-size: 1rem; }
</style>
