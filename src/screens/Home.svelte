<script lang="ts">
  import { cgpa, show } from '../core/cgpa'
  import { say, weekday } from '../core/dates'
  import { allEvals, isPast, nameOf, nowParts, timeText, whenText } from '../core/evals'
  import { withShared } from '../core/shared'
  import { KINDS, clock, startOf, week, type Block, type Offering, type Taken } from '../core/timetable'
  import { nav } from '../data/nav.svelte'
  import { store } from '../data/store.svelte'
  import { loadTimetable } from '../data/timetable'
  import Mark from '../ui/Mark.svelte'

  let find = $state.raw<(c: string) => Offering | undefined>(() => undefined)
  let compres = $state.raw<[string, string]>(['', ''])
  loadTimetable().then((t) => { find = t.find; compres = t.compres }, () => {})
  let now = $state.raw(nowParts())
  $effect(() => { const t = setInterval(() => (now = nowParts()), 30000); return () => clearInterval(t) })

  const list = $derived(store.courses.filter((c) => c.sem === store.sem && c.grade !== 'W' && c.grade !== 'RC'))
  const taken = $derived(list.flatMap((c): Taken[] => { const o = find(c.code); return o ? [{ id: c.id, code: c.code, offering: o, picks: c.picks ?? {} }] : [] }))
  const today = $derived(compres[0] && now.date >= compres[0] && now.date <= compres[1] ? [] : week(taken).filter((b) => b.day === weekday(now.date)))
  /** Classes run from the hour to ten minutes before the next. */
  const at = $derived(Number(now.time.slice(0, 2)) * 60 + Number(now.time.slice(3, 5)))
  const starts = (b: Block) => (b.from + 7) * 60
  const ends = (b: Block) => (b.to + 6) * 60 + 50
  const left = $derived(today.filter((b) => ends(b) > at))
  const next = $derived(left[0])
  const total = $derived(cgpa(store.courses))
  const soon = $derived(allEvals(withShared(store.evals, store.shared, store.codes), taken).filter((e) => !isPast(e, now)).slice(0, 3))
  const titleOf = (b: Block) => store.courses.find((c) => c.id === b.id)?.title || b.code
  function wait(b: Block) {
    const m = starts(b) - at
    if (m <= 0) return `On now, ends at ${clock(b.to + 6, 50)}`
    return `Starts in ${m >= 60 ? `${Math.floor(m / 60)} h ` : ''}${m % 60 ? `${m % 60} min` : ''}`
  }
</script>

<div class="wrap">
  <h1>{say(now.date, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>

  <section aria-label="Today’s classes">
    {#each today.filter((b) => ends(b) <= at) as b}<p class="block done past"><span>{titleOf(b)}</span><span>Done</span></p>{/each}
    {#if next}
      <button class="block class next" onclick={() => nav.go('calendar')}>
        <span>{wait(next)}</span><span class="name">{titleOf(next)}</span>
        <span class="when"><b>{startOf(next.from)}</b>{#if next.room}<b>{next.room}</b>{/if}</span><span>{KINDS[next.kind]}</span>
      </button>
      {#each left.slice(1) as b}
        <button class="later flat" onclick={() => nav.go('calendar')}><Mark code={b.code} /><span class="grow">{titleOf(b)}</span><span class="end">{startOf(b.from)}<br />{b.room}</span></button>
      {/each}
    {:else}<p class="block none">{!list.length ? 'Add this semester’s courses in Academics, and your day shows here.' : today.length ? 'No more classes today.' : 'No classes today.'}</p>{/if}
  </section>

  {#if soon.length}
    <section aria-label="Coming up">
      {#each soon as e (e.id)}
        <button class={['block', 'up', e.kind === 'Reminder' ? 'reminder' : 'eval']} onclick={() => { store.link = { eval: e.id }; nav.go('calendar') }}><span class="grow"><b>{nameOf(e)}</b><br /><span class="small">{[timeText({ ...e, end: '' }), e.place].filter(Boolean).join(', ') || 'Time not set'}</span></span><b>{whenText(e, now)}</b></button>
      {/each}
    </section>
  {/if}

  <button class="cgpa flat" onclick={() => nav.go('academics')}><b>CGPA {show(total)}</b></button>
</div>

<style>
  .wrap { display: grid; gap: var(--s5); max-width: 620px; padding-block: var(--s4) var(--s6); }
  h1 { font-size: var(--t-title); }
  section { display: grid; gap: var(--gap); margin-inline: calc(-1 * var(--s5)); }
  .past { display: flex; justify-content: space-between; padding-block: 7px; font-size: var(--t-small); }
  .next { min-height: 236px; display: flex; flex-direction: column; padding-block: 18px; }
  .name { margin-top: auto; font-size: 1.5rem; font-weight: 700; }
  .when { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 var(--s4); margin-block: 6px 10px; }
  .when b { font-size: 3rem; line-height: 1; font-weight: 800; letter-spacing: -0.03em; white-space: nowrap; }
  .later { display: flex; align-items: center; gap: var(--s3); min-height: 64px; padding: 0 var(--s5); border-top: 1px solid var(--line); border-radius: 0; text-align: start; }
  .next + .later { border: 0; }
  .grow { flex: 1; font-weight: 700; } .grow .small { font-weight: 500; } .end { text-align: end; font-size: var(--t-small); line-height: 1.3; }
  .up { display: flex; align-items: center; gap: var(--s3); min-height: 64px; }
  .none { padding-block: var(--s6); font-size: var(--t-title); }
  .cgpa { min-height: 56px; padding: 0; text-align: start; font-size: var(--t-title); }
</style>
