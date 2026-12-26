<script lang="ts">
  import { codeKey } from '../../core/cgpa'
  import { nowParts } from '../../core/evals'
  import { afterRechecks, courseTotal, isComplete, marksSoFar, need, noMarks, one, range, upTo, versusClass, type Item, type Part } from '../../core/marks'
  import { offer, termOf } from '../../core/scheme'
  import { academics } from '../../data/academics.svelte'
  import { store } from '../../data/store.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Page from '../../ui/Page.svelte'
  import AddScore from './AddScore.svelte'
  import GoalSheet from './GoalSheet.svelte'
  import GradePicker from './GradePicker.svelte'
  import GradeSlot from './GradeSlot.svelte'
  import MarksSetup from './MarksSetup.svelte'
  import NextEval from './NextEval.svelte'
  import SchemeList from './SchemeList.svelte'
  import { gap } from './words'
  let { id, onclose }: { id: string; onclose: () => void } = $props()

  const course = $derived(store.courses.find((c) => c.id === id))
  const m = $derived(course?.marks ?? noMarks())
  const total = $derived(courseTotal(m))
  const n = $derived(need(m))
  const versus = $derived(versusClass(m))
  const ends = $derived(range(m))
  const done = $derived(isComplete(m))
  const goal = $derived(m.goal && one((m.goal.total * total) / 100))
  const next = $derived(course && course.sem === store.sem ? academics.coming([course])[0] : undefined)
  const inMarks = (percent: number) => one((percent * total) / 100)
  const averages = $derived(m.parts.some((p) => p.items.some((i) => i.average !== null)))

  /** Someone who can post for the course has shared how it's marked. */
  const key = $derived(codeKey(course?.code ?? ''))
  const shared = $derived(key && course?.sem === store.sem ? store.schemes.find((s) => s.course === key && s.term === termOf(nowParts().date)) : undefined)
  const offered = $derived(shared && offer(course?.marks, shared))

  const takes = $derived(n.kind === 'need' ? `Takes ${upTo(n.percent, 0)}% in each one that’s left`
    : n.kind === 'safe' ? 'You’ll reach it whatever you get in the rest'
    : n.kind === 'impossible' ? `Out of reach. Full marks in the rest gets you to ${inMarks(n.best)}`
    : n.kind === 'done' ? (n.reached ? `You reached it, with ${inMarks(n.total)}` : `You finished on ${inMarks(n.total)}`) : '')
  const hoped = $derived.by(() => {
    const h = afterRechecks(m)
    if (!h) return ''
    const v = versusClass(h), x = need(h)
    return [v && gap(v.by).replace('Level', 'level'), x.kind === 'need' && `your goal takes ${upTo(x.percent, 0)}%`, x.kind === 'done' && `your total is ${inMarks(x.total)}`].filter(Boolean).join(', and ')
  })

  function about(p: Part, i: Item) {
    const want = n.kind === 'need' ? n.items[i.id] : undefined
    return [
      p.weight ? `${one(p.weight / p.best)}%` : '',
      i.guess ? 'your guess' : i.recheck ? 'recheck applied' : i.before !== undefined ? `was ${one(i.before)}` : '',
      i.average !== null ? `average ${one(i.average)}` : '',
      want === null ? `won’t change your best ${p.best}` : '',
    ].filter(Boolean).join(', ')
  }
  const share = (v: number, i: Item) => `${Math.max(0, Math.min(100, (v / i.out) * 100))}%`

  let adding = $state<{ item?: string } | null>(null)
  let aiming = $state(false)
  let grading = $state(false)
  let setup = $state<'edit' | 'offer' | null>(null)
  function useShared() {
    // Only a setup that would drop a score needs a closer look first.
    if (offered!.lost.length) return void (setup = 'offer')
    const before = m
    store.setMarks(id, offered!.marks)
    store.say(`Set up by ${shared!.by}`, () => store.setMarks(id, before))
  }
</script>

{#if course}
<Page title={course.title || course.code} above={course.title ? course.code : ''} {onclose}>
  {#if next}<NextEval e={next} {course} own />{/if}
  <div class="top">
    {#if done}<div class="line"><p><b>{goal ? `Your goal: ${goal} of ${one(total)}` : 'No goal set'}</b><span class="soft">{goal ? takes : `Pick a total out of ${one(total)} to see what it takes`}</span></p><button class="btn" onclick={() => (aiming = true)}>{goal ? 'Change' : 'Set one'}</button></div>{/if}
    <div class="line"><p><b>{course.grade ? 'Your grade' : 'Grade you expect'}</b>{#if !course.grade}<span class="soft">Your pick, not worked out from marks</span>{/if}</p><GradeSlot {course} actual={!!course.grade} onopen={() => (grading = true)} /></div>
    {#if versus || averages}<div class="line low"><p><b>{versus ? gap(versus.by) : 'Class average'}</b></p><span class="key soft"><i aria-hidden="true"></i>Class average</span></div>{/if}
    {#if hoped}<p class="soft rest">If your recheck goes through: {hoped}.</p>{/if}
    {#if m.parts.length}
      <div>{#each m.parts as p (p.id)}{#each p.items as i (i.id)}
        {@const want = n.kind === 'need' ? n.items[i.id] : undefined}
        <button class="item flat" onclick={() => (adding = { item: i.id })} aria-label="{i.name}{i.got !== null ? `, ${one(i.got)} of ${one(i.out)}` : want != null ? `, need ${one(want)} of ${one(i.out)}` : ', no score yet'}{about(p, i) && `, ${about(p, i)}`}. Change">
          <span class="what"><b>{i.name}</b><span class="small soft">{about(p, i)}</span></span>
          {#if i.got !== null}<b class={{ guess: i.guess }}>{one(i.got)}/{one(i.out)}</b>{:else if want != null}<b class="need eval">Need {one(want)}/{one(i.out)}</b>{:else}<span class="soft">Out of {one(i.out)}</span>{/if}
          <span class="track">
            {#if i.got !== null}<i class={['fill', i.guess && 'want']} style:width={share(i.got, i)}></i>{:else if want != null}<i class="fill want" style:width={share(want, i)}></i>{/if}
            {#if i.average !== null}<i class="avg" style:left={share(i.average, i)}></i>{/if}
          </span>
        </button>
      {/each}{/each}</div>
    {/if}
    {#if done && marksSoFar(m) && n.kind !== 'done'}<p class="soft rest">You’ll finish between {inMarks(ends.low)} and {inMarks(ends.high)} out of {one(total)}.</p>{/if}
  </div>

  {#if !done}
    <div class="start">
      <h2>{m.parts.some((p) => p.weight) ? 'Finish what each eval is worth' : 'Add what each eval is worth'}</h2>
      <p class="soft">Then you can set a goal and see what it takes.{shared ? ` ${shared.by} has already shared this course’s weights.` : ' It’s in your course handout. You can add scores before you do this.'}</p>
      {#if shared && offered}<SchemeList s={shared} /><button class="btn main" onclick={useShared}>Use this</button>{/if}
      <button class={['btn', !(shared && offered) && 'main']} onclick={() => (setup = 'edit')}>Type it in myself</button>
    </div>
  {/if}
  <div class="end">
    <button class={['btn', done && 'main']} onclick={() => (adding = {})}><Icon name="plus" size={20} weight={2.6} />{marksSoFar(m) ? 'Add another score' : 'Add a score'}</button>
    {#if done}{#if shared && offered}<button class="btn" onclick={() => (setup = 'offer')}>{shared.by} shared a different setup</button>{/if}<button class="btn" onclick={() => (setup = 'edit')}>Change what each eval is worth</button>{/if}
  </div>
</Page>

{#if adding}<AddScore {id} item={adding.item} onclose={() => (adding = null)} />{/if}
{#if aiming}<GoalSheet {course} onclose={() => (aiming = false)} />{/if}
{#if grading}<GradePicker {course} actual={!!course.grade} onclose={() => (grading = false)} />{/if}
{#if setup}<MarksSetup {id} {shared} {offered} start={setup} onclose={() => (setup = null)} />{/if}
{/if}

<style>
  .line { min-height: 64px; padding-block: var(--s2); display: flex; align-items: center; justify-content: space-between; gap: var(--s3); } .line + .line, .rest { border-top: 1px solid var(--line); }
  .line b, .line p span { display: block; line-height: 1.3; } .line p span { font-size: 0.9375rem; } .line .btn { flex: none; } .low { min-height: var(--tap); }
  .key { flex: none; display: flex; align-items: center; gap: 6px; font-size: 0.9375rem; } .key i { width: 8px; height: 16px; border: 2px solid var(--ink); }
  .rest { padding-block: var(--s3); font-size: 0.9375rem; }
  .item { width: 100%; padding: var(--s3) 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s3); border-top: 1px solid var(--line); text-align: start; }
  .what { flex: 1; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--s2); } .need { padding: 3px 8px; } .guess { font-style: italic; }
  .track { position: relative; flex: 0 0 100%; height: 8px; margin-bottom: var(--s1); background: var(--panel-strong); }
  .fill { position: absolute; inset: 0 auto 0 0; background: var(--ink); transition: width var(--move); } .want { background: var(--bg); border: 2px solid var(--ink); }
  .avg { position: absolute; top: -5px; width: 8px; height: 18px; margin-left: -4px; background: var(--bg); border: 2px solid var(--ink); }
  .start, .end { display: grid; gap: var(--s2); } .start h2 { font-size: 2.125rem; line-height: 1.05; font-weight: 800; letter-spacing: -0.02em; } .start p { margin-bottom: var(--s2); }
  .end .btn, .start .btn { min-height: 52px; display: flex; align-items: center; justify-content: center; gap: var(--s2); }
</style>
