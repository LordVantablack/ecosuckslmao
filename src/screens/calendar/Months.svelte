<script lang="ts">
  import { breakLabel, type Break } from '../../core/breaks'
  import { briefTask, fit, fullName, isOver, itemsOn, shortName, type Item, type Source } from '../../core/calendar'
  import { monthGrid, say } from '../../core/dates'
  import { cal } from '../../data/week.svelte'
  import { fade } from '../../ui/motion'
  import Pager from './Pager.svelte'
  let { at, source, onmove, onday, onopen, onbreak }: { at: string; source: Source; onmove: (n: number) => void; onday: (date: string) => void; onopen: (i: Item, date: string) => void; onbreak: (b: Break) => void } = $props()
  let tall = $state(0), across = $state(0)
  const wide = $derived(across > 700)
  /** What a cell has room for. Evals say their course on two lines on a phone, and what they are when there's space. */
  function cell(d: string, rows: number, off: Break | null) {
    const all = itemsOn(d, source)
    const rest = all.filter((i) => i.type !== 'class')
    const exams = rest.filter((i) => i.type === 'eval')
    /** Under the strip there's no room for two, so they become one that opens the day. */
    const group = !wide && off && exams.length > 1 ? `${exams.length} ${exams.every((i) => i.type === 'eval' && (i.e.kind === 'Midsem' || i.e.kind === 'Compre')) ? 'exams' : 'evals'}` : ''
    const items = [...(group ? rest.filter((i) => i.type !== 'eval') : rest), ...all.filter((i) => i.type === 'class')]
    const room = tall / rows - 31 - (off ? 20 : 0) - (group ? 36 : 0)
    const alone = rest.length === 1
    const height = (i: Item) => (wide ? 24 : i.type === 'class' ? 16 : i.type === 'reminder' || !i.e.code ? (alone ? 34 : 20) : alone ? 48 : 34)
    const n = fit(items.map(height), room, 15, 2)
    return { all, items, n, alone, group }
  }
  const kinds = (l: Item[]) => l.map((i) => (i.type === 'class' ? cal.titleOf(i.block.code) : fullName(i.e, cal.titleOf(i.e.code)))).join(', ')
</script>

<div class="names" aria-hidden="true">{#each ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as d}<span>{d}</span>{/each}</div>
<div class={['box', { wide }]} bind:clientHeight={tall} bind:clientWidth={across}>
  <Pager view="month" {at} {onmove}>
    {#snippet pane(date)}
      {@const grid = monthGrid(date)}
      <div class="month" style:--rows={grid.length / 7}>
        {#each grid as d, i (d)}
          <div class="cell">
            {#if d.slice(0, 7) === date.slice(0, 7)}
              {@const off = source.off(d)}
              {@const c = cell(d, grid.length / 7, off)}
              <button class="open" onclick={() => onday(d)} aria-label="{say(d, { weekday: 'long', day: 'numeric', month: 'long' })}{off ? `, ${breakLabel(off)}` : ''}{c.all.length ? `: ${kinds(c.all)}` : ''}"><b class={{ today: d === cal.now.date }}>{Number(d.slice(8))}</b></button>
              {#if off}{@const named = i % 7 === 0 || d.endsWith('01') || source.off(grid[i - 1]!)?.id !== off.id}<button class={['off flat', { named }]} tabindex={named ? 0 : -1} aria-label={breakLabel(off)} onclick={() => onbreak(off)}>{named ? off.name || (wide ? 'No classes' : 'No class') : ''}</button>{/if}
              {#if c.group}<button in:fade class={['chip eval', d < cal.now.date && 'done']} onclick={() => onday(d)}><b class="two">{c.group}</b></button>{/if}
              {#each c.items.slice(0, c.n) as item (item.id)}
                <button in:fade class={['chip', item.type, item.type !== 'class' && isOver(item, d, cal.now) && 'done']} onclick={() => onopen(item, d)}>
                  {#if item.type === 'class'}<span class="one">{cal.titleOf(item.block.code)}</span>
                  {:else if wide || !item.e.code || item.type === 'reminder'}<b class={wide || !c.alone ? 'one' : 'two'}>{wide ? fullName(item.e, cal.titleOf(item.e.code)) : briefTask(shortName(item.e))}</b>
                  {:else}<b>{#each item.e.code.split(' ') as part}{part}<br />{/each}</b>{#if c.alone}<span class="one">{item.e.kind === 'Assignment' && !item.e.title ? 'Due' : shortName(item.e)}</span>{/if}{/if}
                </button>
              {/each}
              {#if c.items.length > c.n}<span class="more">+{c.items.length - c.n}</span>{/if}
            {/if}
          </div>
        {/each}
      </div>
    {/snippet}
  </Pager>
</div>

<style>
  .names { flex: none; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); padding: 0 var(--s2); height: 24px; text-align: center; font-size: 0.8125rem; color: var(--ink-soft); }
  .box { flex: 1; min-height: 0; display: flex; overflow: hidden; }
  .month { height: 100%; padding: 0 var(--s2); display: grid; grid-template: repeat(var(--rows), minmax(0, 1fr)) / repeat(7, minmax(0, 1fr)); }
  .cell { position: relative; min-height: 0; overflow: hidden; border-top: 1px solid var(--line); padding: 2px 1px 0; display: flex; flex-direction: column; gap: 2px; }
  /* Tapping anywhere that isn't an eval opens the day. */
  .open { flex: none; height: 28px; padding: 0; } .open::before { content: ''; position: absolute; inset: 0; }
  .open b { width: 26px; height: 24px; margin: 0 auto; display: grid; place-items: center; font-size: 0.9375rem; } .today { background: var(--ink); color: var(--bg); }
  .off { position: relative; flex: none; height: 18px; margin: 0 -1px; padding: 0; background: var(--panel-strong); font-size: 0.75rem; line-height: 18px; font-weight: 700; text-align: start; white-space: nowrap; } .named { padding-inline-start: 4px; z-index: 1; }
  .chip { position: relative; flex: none; padding: 3px 4px; border-radius: 0; text-align: start; font-size: 0.75rem; line-height: 14px; overflow: hidden; } .chip.class { height: 16px; padding: 0 0 0 3px; line-height: 16px; font-weight: 500; }
  .one { display: block; white-space: nowrap; overflow: hidden; }
  .two { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
  .more { font-size: 0.75rem; line-height: 14px; padding-inline-start: 3px; color: var(--ink-soft); pointer-events: none; }
  .wide .chip, .wide .chip.class { height: auto; padding: 4px 6px; font-size: var(--t-note); line-height: 16px; } .wide .one { text-overflow: ellipsis; } .wide .more { padding-inline-start: 6px; }
</style>
