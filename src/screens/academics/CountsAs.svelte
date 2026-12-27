<script lang="ts">
  import type { Placed } from '../../core/degree'
  import type { Counts } from '../../core/types'
  import { mine } from '../../data/degree.svelte'
  import { store } from '../../data/store.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Sheet from '../../ui/Sheet.svelte'
  let { placed, onclose }: { placed: Placed; onclose: () => void } = $props()

  const NAMES: [Counts, string][] = [['core', 'Core'], ['del', 'Discipline elective'], ['hel', 'Humanities elective'], ['open', 'Open elective'], ['none', 'Not towards my degree']]
  const PLAIN: Record<string, string> = { core: 'a core course', del: 'a discipline elective', hel: 'a humanities elective', open: 'an open elective' }
  const c = $derived(placed.course)
  const usual = $derived(mine.usual(c.code))
  const why = $derived.by(() => {
    switch (placed.why) {
      case 'told': return `You or your ERP sheet put it here.${usual && usual.kind !== placed.kind ? ` By the bulletin it would be ${PLAIN[usual.kind]}.` : ''}`
      case 'core': return 'Your degree needs this course.'
      case 'pair': return `Your degree needs only one of this and ${placed.other}, and that one’s already counted. So this one counts as an open elective.`
      case 'del': return 'It’s on your branch’s list of discipline electives.'
      case 'hel': return 'It’s on the list of humanities electives.'
      case 'delfull': return 'You already have all your discipline electives. So this one counts as an open elective.'
      case 'helfull': return 'You already have all your humanities electives. So this one counts as an open elective.'
      case 'projects': return 'Only 3 projects can be discipline electives. So this one counts as an open elective.'
      default: return 'It isn’t on your degree’s other lists. So it counts as an open elective.'
    }
  })
  /** Picking where the app already puts it leaves that to the app, so it can move later. */
  function set(k: Counts) { if (k !== placed.kind) store.setCounts(c.code, k === usual?.kind ? undefined : k); onclose() }
</script>

<Sheet title={c.title || c.code} code={c.code} sub="{c.title ? `${c.code}, ` : ''}{c.units} {c.units === 1 ? 'unit' : 'units'}" {onclose}>
  <p>{why}</p>
  <div role="group" aria-label="What it counts as">{#each NAMES as [k, name] (k)}<button class="btn" aria-pressed={k === placed.kind} onclick={() => set(k)}>{name}{#if k === placed.kind}<Icon name="check" size={22} weight={2.6} />{/if}</button>{/each}</div>
</Sheet>

<style>
  p { line-height: 1.4; } div { display: grid; gap: 6px; }
  .btn { min-height: 52px; display: flex; align-items: center; justify-content: space-between; font-size: var(--t-body); }
</style>
