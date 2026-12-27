<script lang="ts">
  import { breakLabel, type Break } from '../../core/breaks'
  import { isOver, itemsOn, schedule, type Item, type Source } from '../../core/calendar'
  import { addDays, say } from '../../core/dates'
  import { calendarFile, isPast } from '../../core/evals'
  import { saveText } from '../../data/save'
  import { cal } from '../../data/week.svelte'
  import Icon from '../../ui/Icon.svelte'
  import { fade } from '../../ui/motion'
  import Event from './Event.svelte'
  /** Everything from today on, in order. More days are added as you near the end. */
  let { source, onmonth, onday, onopen, onbreak }: { source: Source; /** the first day in sight */ onmonth: (date: string) => void; onday: (date: string) => void; onopen: (i: Item, date: string) => void; onbreak: (b: Break) => void } = $props()
  const MORE = 28
  let ahead = $state(MORE)
  const today = $derived(cal.now.date)
  const last = $derived([source.blocks.length ? source.until ?? '' : '', ...source.evals.map((e) => e.date)].reduce((a, b) => (a > b ? a : b), today))
  const to = $derived(addDays(today, ahead))
  const list = $derived.by(() => {
    const l = schedule(today, to < last ? to : last, source)
    return l[0]?.date === today ? l : [{ date: today, b: source.off(today), items: itemsOn(today, source) }, ...l]
  })
  const upcoming = $derived(source.evals.filter((e) => !isPast(e, cal.now)))
  let box: HTMLElement
  function scrolled() {
    if (box.scrollHeight - box.scrollTop - box.clientHeight < 800 && to < last) ahead += MORE
    const first = [...box.querySelectorAll<HTMLElement>('section')].find((s) => s.offsetTop + s.offsetHeight > box.scrollTop + 8)
    if (first) onmonth(first.dataset.date!)
  }
  $effect(() => { void list; scrolled() })
</script>

<div class="list" bind:this={box} onscroll={scrolled}>
  {#each list as g (g.date)}
    {@const now = g.date === today ? g.items.findIndex((i) => !isOver(i, today, cal.now) && i.from !== null) : -1}
    <section data-date={g.date} aria-label={say(g.date, { weekday: 'long', day: 'numeric', month: 'long' })}>
      <button class={['date', g.date === today && 'today']} onclick={() => onday(g.date)} aria-label="Open {say(g.date, { weekday: 'long', day: 'numeric', month: 'long' })}">{say(g.date, { weekday: 'short' })}<b>{Number(g.date.slice(8))}</b></button>
      <div class="things">
        {#if g.b}<button class="block off" onclick={() => onbreak(g.b!)}><span>{breakLabel(g.b)}</span><Icon name="next" size={18} weight={2.4} /></button>{/if}
        {#each g.items as item, i (item.id)}
          {#if i === now}<div class="now" role="img" aria-label="Now"></div>{/if}
          <button transition:fade class={['block', item.type, isOver(item, g.date, cal.now) && 'done']} onclick={() => onopen(item, g.date)}><Event {item} size="row" /></button>
        {:else}{#if !g.b}<p class="soft none">Nothing today.</p>{/if}{/each}
      </div>
    </section>
  {/each}
  {#if to >= last && upcoming.length && !__PREVIEW__}<div class="send"><button class="btn" onclick={() => saveText(calendarFile(upcoming), 'evals.ics', 'text/calendar')}>Send evals to my phone calendar</button></div>{/if}
  {#if list.length === 1 && !list[0]!.items.length}<p class="soft end">Nothing coming up. Tap + to add a quiz or a reminder.</p>{/if}
</div>

<style>
  .list { position: relative; flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; padding: var(--s1) 0 10px; }
  section { display: flex; gap: var(--s2); padding: 0 var(--s5) 14px 14px; }
  .date { flex: none; align-self: start; width: 50px; min-height: var(--tap); padding: 0; display: flex; flex-direction: column; align-items: center; font-size: 0.8125rem; line-height: 1.2; color: var(--ink-soft); }
  .date b { min-width: 32px; height: 32px; display: grid; place-items: center; font-size: 1.125rem; color: var(--ink); } .today b { background: var(--ink); color: var(--bg); }
  .things { flex: 1; display: grid; align-content: start; gap: var(--gap); }
  .block { min-height: var(--tap); padding: 5px var(--s3); display: flex; align-items: center; gap: 10px; line-height: 1.2; }
  .off { background: var(--panel-strong); justify-content: space-between; font-size: 0.9375rem; font-weight: 700; min-height: 40px; }
  .now { height: 3px; background: var(--ink); }
  .send { padding: var(--s2) var(--s5) var(--s3) 72px; } .send .btn { width: 100%; font-size: 1rem; }
  .none { padding: var(--s3) 0; } .end { padding: 0 var(--s5) 0 72px; }
</style>
