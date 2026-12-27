<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity'
  import { breakLabel, type Break } from '../../core/breaks'
  import { datesIn, fullName, isOver, itemsOn, minutes, opensAt, place, strips, type Item, type Source, type View } from '../../core/calendar'
  import { say, weekOf } from '../../core/dates'
  import { clock } from '../../core/timetable'
  import { cal } from '../../data/week.svelte'
  import Icon from '../../ui/Icon.svelte'
  import { fade } from '../../ui/motion'
  import Event from './Event.svelte'
  import Pager from './Pager.svelte'
  /** One day, three, or a week, from midnight to midnight. */
  let { view, at, source, onmove, onday, onopen, onbreak }: { view: Extract<View, 'day' | 'three' | 'week'>; at: string; source: Source; onmove: (n: number) => void; onday: (date: string) => void; onopen: (i: Item, date: string) => void; onbreak: (b: Break) => void } = $props()

  const wide = new MediaQuery('min-width: 900px')
  /** On a phone, Sunday gets a column only when it has something on it. */
  const busy = (d: string) => wide.current || source.evals.some((e) => e.date === d)
  const datesOf = (d: string) => datesIn(view, d, busy)
  let heads = $state<Record<string, number>>({})
  /** The part above the hours is as tall as what's being looked at needs. */
  let tall = $state(0)

  const loose = $derived(datesOf(at).some((d) => itemsOn(d, source).some((x) => x.from === null)))

  let scroller: HTMLElement
  let opened = false
  $effect(() => {
    if (opened || !cal.term && !cal.failed) return
    opened = true
    const dates = datesOf(at)
    scroller.scrollTop = Math.max(0, (opensAt(dates, dates.map((d) => itemsOn(d, source)), cal.now) - (wide.current ? 60 : 0)) * scale() - 12)
  })
  /** Pixels a minute. */
  const scale = () => parseFloat(getComputedStyle(scroller).getPropertyValue('--hour')) / 60
  /** The same time stays at the top when the hours change height. */
  let was = 0
  $effect(() => {
    void view
    const now = scale()
    if (was && was !== now) scroller.scrollTop = ((scroller.scrollTop + 12) / was) * now - 12
    was = now
  })
  const label = (i: Item) => { const [name, room, time] = i.type === 'class' ? [cal.titleOf(i.block.code), i.block.room, i.from!] : [fullName(i.e, cal.titleOf(i.e.code)), i.e.place, i.from]; return [name, time === null ? 'any time' : clock(Math.floor(time / 60), time % 60), room].filter(Boolean).join(', ') }
</script>

{#if view === 'day'}
  <div class="strip">{#each weekOf(at) as d, i (i)}<button aria-pressed={d === at} onclick={() => onday(d)} aria-label={say(d, { weekday: 'long', day: 'numeric', month: 'long' })}><span>{say(d, { weekday: 'short' })}</span><b>{Number(d.slice(8))}</b></button>{/each}<i aria-hidden="true" style:--at={weekOf(at).indexOf(at)}></i></div>
{/if}
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class={['hours', view]} bind:this={scroller} tabindex="0" role="region" aria-label="All hours of the day" style:--head="{tall}px">
  <div class="gutter" aria-hidden="true"><i>{#if view !== 'day' && loose}<span>Any time</span>{/if}</i>{#if datesOf(at)[0] === cal.now.date}<b class="now" transition:fade style:--top={minutes(cal.now.time)}></b>{/if}{#each { length: 23 }, h}<span style:--m={(h + 1) * 60}>{(h % 12) + 1}<span class="half">&nbsp;{h < 11 ? 'AM' : 'PM'}</span></span>{/each}</div>
  <Pager {view} {at} {onmove}>
    {#snippet pane(date, key, current)}
      {@const dates = datesOf(date)}
      {@const days = dates.map((d) => itemsOn(d, source))}
      <div class="head">
        <div style:--n={dates.length} {@attach (el) => { if (!current) return; const o = new ResizeObserver(() => (tall = el.offsetHeight)); o.observe(el); return () => o.disconnect() }}>
          {#if view !== 'day'}{#each dates as d, i}<button class={['date', d === cal.now.date && 'today']} style:grid-column={i + 1} onclick={() => onday(d)} aria-label="Open {say(d, { weekday: 'long', day: 'numeric', month: 'long' })}">{say(d, { weekday: 'short' })}<b>{Number(d.slice(8))}</b></button>{/each}{/if}
          {#each strips(dates, source.off) as s (s.b.id + s.from)}<button class={['off flat', view !== 'day' && s.to - s.from < (view === 'week' ? 2 : 1) && 'thin']} style:grid-column="{s.from + 1} / {s.to + 2}" aria-label={breakLabel(s.b)} onclick={() => onbreak(s.b)}><span class="long">{breakLabel(s.b)}</span><span class="short">{s.b.name || 'No classes'}</span><Icon name="next" size={18} weight={2.4} /></button>{/each}
          {#each days as items, i}{#if items.some((x) => x.from === null)}<div class="any" style:grid-column={i + 1}>
            {#each items.filter((x) => x.from === null) as item (item.id)}<button transition:fade class={['event', item.type, isOver(item, dates[i]!, cal.now) && 'done']} aria-label={label(item)} onclick={() => onopen(item, dates[i]!)}><Event {item} size={view === 'day' ? 'line' : view} /></button>{/each}
          </div>{/if}{/each}
        </div>
      </div>
      <div class="days">
        {#each dates as d, i (d)}
          <div class="day">
            {#each place(days[i]!) as p (p.item.id)}
              <button transition:fade class={['event', p.item.type, isOver(p.item, d, cal.now) && 'done']} style:--top={p.top} style:--tall={p.height} style:--c={p.column} style:--of={p.columns} aria-label={label(p.item)} onclick={() => onopen(p.item, d)}><Event item={p.item} size={view !== 'day' ? view : p.columns > 1 ? 'tight' : 'line'} /></button>
            {/each}
            {#if d === cal.now.date}<div class="now" role="img" aria-label="Now, {clock(Number(cal.now.time.slice(0, 2)), Number(cal.now.time.slice(3)))}" style:--top={minutes(cal.now.time)}></div>{/if}
          </div>
        {/each}
      </div>
    {/snippet}
  </Pager>
</div>

<style>
  .hours { --hour: 64px; --gutter: 56px; --m1: calc(var(--hour) / 60); flex: 1; min-height: 0; display: flex; align-items: flex-start; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; padding-inline-end: var(--s3); }
  .hours.day { --hour: 60px; --gutter: 60px; padding-inline-end: var(--s4); }
  .week { --hour: 56px; --gutter: 26px; padding-inline-end: var(--s2); } .week .half { display: none; }
  .hours:focus-visible { outline-offset: -3px; }
  .gutter { flex: none; position: relative; width: var(--gutter); height: calc(var(--hour) * 24 + var(--head)); transition: height var(--move); font-size: 0.8125rem; line-height: 16px; color: var(--ink-soft); }
  .gutter i { position: sticky; z-index: 1; top: 0; display: block; height: var(--head); background: var(--bg); transition: height var(--move); }
  .week .gutter { font-size: 0.75rem; }
  .gutter > span { position: absolute; right: var(--s2); top: calc(var(--head) + var(--m) * var(--m1) - 8px); transition: top var(--move); white-space: nowrap; } .week .gutter > span { right: 4px; }

  /* Stays while the hours scroll under it. */
  .head { position: sticky; top: 0; z-index: 11; height: var(--head); overflow: hidden; background: var(--bg); transition: height var(--move); }
  .hours:not(.day) .head > div { border-bottom: 1px solid var(--line); } .head > div { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); }
  .date { grid-row: 1; height: 48px; padding: 0; display: flex; align-items: center; gap: var(--s2); font-size: 0.9375rem; color: var(--ink-soft); }
  .date b { min-width: 32px; height: 32px; display: grid; place-items: center; font-size: 1.125rem; color: var(--ink); } .today b { background: var(--ink); color: var(--bg); }
  .week .date b { font-size: 1.0625rem; } .week .date { height: 56px; flex-direction: column; justify-content: center; gap: 1px; font-size: 0.8125rem; line-height: 1.1; }
  .off { min-height: 36px; margin: 0 4px 6px 0; padding: 4px 10px; display: flex; align-items: center; justify-content: space-between; gap: var(--s1); background: var(--panel-strong); color: var(--ink); font-size: 0.9375rem; font-weight: 700; line-height: 1.15; text-align: start; }
  .short { display: none; } .any { display: grid; align-content: start; gap: 3px; padding: 0 4px 6px 0; } .week .any { padding: 0 3px 4px 0; } .week .off { margin-inline-end: 3px; }

  .days { position: relative; display: flex; height: calc(var(--hour) * 24); background: repeating-linear-gradient(var(--bg) 0 calc(var(--hour) - 1px), var(--line) calc(var(--hour) - 1px) var(--hour)); }
  .day { position: relative; flex: 1 1 0; }
  .event { --press: 0.985; border-radius: 0; text-align: start; line-height: 1.2; overflow: hidden; display: flex; flex-direction: column; align-items: stretch; padding: 5px 8px; }
  .week .event { padding: 4px; }
  .day .event { position: absolute; top: calc(var(--top) * var(--m1) + 2px); height: calc(var(--tall) * var(--m1) - 3px); left: calc(100% * var(--c) / var(--of)); width: calc(100% / var(--of) - 4px); transition: left var(--move), width var(--move), scale var(--press-out) var(--ease), background-color var(--quick); }
  /* Side by side would be too thin to read here, so they overlap like cards, with evals in front. */
  .hours:not(.day) .day .event { --step: 26%; left: calc(var(--step) * var(--c)); width: calc(100% - 4px - var(--step) * (var(--of) - 1)); z-index: var(--c); box-shadow: 0 0 0 1px var(--bg); } .hours:not(.day) .day .event.eval { z-index: 9; }
  @media not (min-width: 900px) { .hours.week .day .event { --step: 9px; padding-inline: 3px; } }
  .hours.day .event { flex-direction: row; gap: 10px; padding: var(--s2) var(--s3); } .hours.day .any .event { min-height: var(--tap); align-items: center; }
  /* The line for now starts a little before its day. */
  .gutter .now { left: auto; width: 5px; top: calc(var(--head) + var(--top) * var(--m1)); z-index: 0; }
  .now { position: absolute; z-index: 10; left: 0; right: 0; top: calc(var(--top) * var(--m1)); height: 3px; background: var(--ink); pointer-events: none; }

  .strip { position: relative; flex: none; display: grid; grid-template-columns: repeat(7, 1fr); padding: 0 var(--s3) var(--s1); border-bottom: 1px solid var(--line); }
  .strip button { height: 56px; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; font-size: 0.8125rem; line-height: 1.1; color: var(--ink-soft); }
  .strip b { position: relative; z-index: 1; min-width: 32px; height: 32px; display: grid; place-items: center; font-size: 1.0625rem; color: var(--ink); transition: color var(--quick); } .strip [aria-pressed='true'] b { color: var(--bg); }
    /* The black tile slides to the day you tap. */
  .strip i { position: absolute; left: var(--s3); bottom: calc(var(--s1) + 4px); width: calc((100% - 2 * var(--s3)) / 7); height: 32px; translate: calc(100% * var(--at)) 0; transition: translate var(--move); pointer-events: none; }
  .strip i::before { content: ''; display: block; width: 32px; height: 100%; margin: 0 auto; background: var(--ink); }

  @media not (min-width: 900px) { .thin .long, .thin > :global(svg) { display: none; } .thin .short { display: block; overflow-wrap: anywhere; } .thin { padding: 4px 7px; font-size: var(--t-note); } .week .thin { padding: 4px; font-size: 0.75rem; } }
  .gutter i span { display: none; }
  @media (min-width: 900px) {
    .gutter i span { display: block; position: absolute; right: var(--s2); bottom: 14px; font-style: normal; white-space: nowrap; }
    .hours, .hours.day, .week { --hour: 64px; --gutter: 64px; padding-inline-end: var(--s4); scrollbar-width: thin; } .week .half { display: inline; } .week .gutter { font-size: 0.8125rem; } .week .gutter > span { right: var(--s2); }
    .gutter i { border-bottom: 1px solid var(--line); } .hours:not(.day) .any .event { padding: 6px 9px; }
    .week .date { height: 48px; flex-direction: row; justify-content: start; gap: var(--s2); font-size: 0.9375rem; } .week .event { padding: 5px 8px; } .week .any { padding: 0 4px 6px 0; } .week .off { margin-inline-end: 4px; }
  }
</style>
