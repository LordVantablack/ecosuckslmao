<script lang="ts">
  import { codeKey } from '../../core/cgpa'
  import { nowParts, whenText } from '../../core/evals'
  import { afterRechecks, courseTotal, isComplete, marksSoFar, need, needFor, noMarks, one, range, upTo, versusClass, type Item, type Part } from '../../core/marks'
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
  import PrivacySheet from '../PrivacySheet.svelte'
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

  /** What's marked first, then what's still to come. */
  const rows = $derived(m.parts.flatMap((p) => p.items.map((i) => ({ p, i }))).sort((a, b) => +(a.i.got === null) - +(b.i.got === null)))
  const soon = $derived(next ? needFor(m, next)?.item.id : undefined)
  function about(p: Part, i: Item) {
    const want = n.kind === 'need' ? n.items[i.id] : undefined
    return [
      p.weight ? `${one(p.weight / p.best)}%` : '',
      i.guess ? 'your guess' : i.recheck ? 'recheck applied' : i.before !== undefined ? `was ${one(i.before)}` : '',
      i.average !== null ? `average ${one(i.average)}` : i.got !== null && !p.weight ? 'no class average yet' : '',
      i.id === soon && next ? whenText(next).toLowerCase() : '',
      want === null ? `won’t change your best ${p.best}` : '',
    ].filter(Boolean).join(', ').replace(/^./, (x) => x.toUpperCase())
  }
  const share = (v: number, i: Item) => `${Math.max(0, Math.min(100, (v / i.out) * 100))}%`

  let adding = $state<{ item?: string } | null>(null)
  let aiming = $state(false)
  let grading = $state(false)
  let privacy = $state(false)
  let setup = $state<'edit' | 'offer' | null>(null)
  function useShared() {
    // Only a setup that would drop a score needs a closer look first.
    if (offered!.lost.length) return void (setup = 'offer')
    const before = m
    store.setMarks(id, offered!.marks)
    store.say(`Set up by ${shared!.by}`, () => store.setMarks(id, before))
  }
</script>

{#snippet expect()}<div class="line grade"><p><b>{course!.grade ? 'Your grade' : 'Grade you expect'}</b>{#if !course!.grade}<span class="soft">Your pick, not worked out from marks</span>{/if}</p><GradeSlot course={course!} actual={!!course!.grade} onopen={() => (grading = true)} /></div>{/snippet}
{#snippet add(text: string)}<button class={['btn add', done && 'main']} onclick={() => (adding = {})}><Icon name="plus" size={20} weight={2.6} />{text}</button>{/snippet}
{#if course}
<Page title={course.title || course.code} nav --row="56px" --arrow="48px" {onclose}>
  <div class="fill">
    <div class="screen">
      {#if next && done}<NextEval e={next} {course} own />{/if}
      {#if done}
        <div class="line goal"><p><b>{goal ? `Your goal: ${goal} of ${one(total)}` : 'No goal set'}</b><span class="soft">{goal ? takes : `Pick a total out of ${one(total)}`}</span></p><button class="btn" onclick={() => (aiming = true)}>{goal ? 'Change' : 'Set one'}</button></div>
        {@render expect()}
        {#if versus || averages}<div class="line low"><b>{versus ? gap(versus.by, 'marks') : 'Class average'}</b><span class="key soft"><i aria-hidden="true"></i>Class average</span></div>{/if}
      {/if}
      {#if m.parts.length}<div class={{ alone: !done }}>{#each rows as { p, i } (i.id)}
        {@const want = n.kind === 'need' ? n.items[i.id] : undefined}
        <button class="item flat" onclick={() => (adding = { item: i.id })} aria-label="{i.name}{i.got !== null ? `, ${one(i.got)} of ${one(i.out)}` : want != null ? `, need ${one(want)} of ${one(i.out)}` : ', no score yet'}{about(p, i) && `, ${about(p, i)}`}. Change">
          <span class="what"><b>{i.name}</b><span class="small soft">{about(p, i)}</span></span>
          {#if i.got !== null}<b class={{ guess: i.guess }}>{one(i.got)}/{one(i.out)}</b>{:else if want != null}<b class="need eval">Need {one(want)}/{one(i.out)}</b>{:else}<span class="soft">Out of {one(i.out)}</span>{/if}
          <span class="track">
            {#if i.got !== null}<i class={['got', i.guess && 'want']} style:width={share(i.got, i)}></i>{:else if want != null}<i class="got want" style:width={share(want, i)}></i>{/if}
            {#if i.average !== null}<i class="avg" style:left={share(i.average, i)}></i>{/if}
          </span>
        </button>
      {/each}</div>{/if}
      {#if !done}
        <div class="start">
          <h2>{m.parts.some((p) => p.weight) ? 'Finish what each eval is worth' : 'Add what each eval is worth'}</h2>
          <p class="soft">Then you can set a goal and see what it takes.{shared && offered ? ' Your rep has already shared this course’s weights.' : ' It’s in your course handout, and you can add scores before you do this.'}</p>
          {#if shared && offered}<div class="given"><SchemeList s={shared} plain /></div>{/if}
          <div class="how">{#if shared && offered}<button class="btn main" onclick={useShared}>Use this</button>{/if}<button class={['btn', !(shared && offered) && 'main']} onclick={() => (setup = 'edit')}>Type it in myself</button></div>
        </div>
      {/if}
      <div class="foot">{@render add(!done && marksSoFar(m) ? 'Add another score' : 'Add a score')}</div>
    </div>
    <!-- Used less often, so it's further down. -->
    <div class="more">
      {#if !done}{@render expect()}{/if}
      {#if hoped}<p class="soft">If your recheck goes through: {hoped}.</p>{/if}
      {#if done && marksSoFar(m) && n.kind !== 'done'}<p class="soft">You’ll finish between {inMarks(ends.low)} and {inMarks(ends.high)} out of {one(total)}.</p>{/if}
      {#if done && shared && offered}<button class="btn" onclick={() => (setup = 'offer')}>{shared.by} shared a different setup</button>{/if}
      {#if done}<button class="btn" onclick={() => (setup = 'edit')}>Change what each eval is worth</button>{/if}
    </div>
    <button class="private flat" onclick={() => (privacy = true)}><Icon name="lock" size={16} />Your grades aren’t saved by us</button>
  </div>
</Page>

{#if adding}<AddScore {id} item={adding.item} onclose={() => (adding = null)} />{/if}
{#if aiming}<GoalSheet {course} onclose={() => (aiming = false)} />{/if}
{#if grading}<GradePicker {course} actual={!!course.grade} onclose={() => (grading = false)} />{/if}
{#if privacy}<PrivacySheet onclose={() => (privacy = false)} />{/if}
{#if setup}<MarksSetup {id} {shared} {offered} start={setup} onclose={() => (setup = null)} />{/if}
{/if}

<style>
  /* The first screenful is what's drawn, with Add a score at its bottom. The rest is a scroll away. */
  .fill { --room: calc(100dvh - env(safe-area-inset-top) - 56px - var(--nav)); min-height: var(--room); margin-bottom: calc(-1 * var(--s5)); display: flex; flex-direction: column; }
  .screen { flex: 1 0 auto; min-height: calc(var(--room) - 44px); display: flex; flex-direction: column; }
  .line { flex: none; display: flex; align-items: center; justify-content: space-between; gap: var(--s3); }
  .line p b { display: block; } .line p { line-height: 1.3; } .line p span { font-size: 0.9375rem; }
  .goal { min-height: 66px; } .goal .btn { flex: none; min-height: 44px; padding: 0 14px; font-size: 1rem; }
  .grade { min-height: 57px; border-top: 1px solid var(--line); } .grade p { line-height: 1.25; } .grade p span { font-size: var(--t-note); }
  .low { min-height: 43px; border-top: 1px solid var(--line); }
  .key { flex: none; display: flex; align-items: center; gap: 6px; font-size: 0.9375rem; } .key i { width: 8px; height: 16px; border: 2px solid var(--ink); }
  .item { flex: none; width: 100%; min-height: 62px; padding: 8px 0; display: grid; grid-template-columns: 1fr auto; align-items: baseline; align-content: start; gap: 0 var(--s3); border-top: 1px solid var(--line); line-height: 1.2; text-align: start; }
  .alone > .item:first-child { min-height: 70px; border: 0; }
  .what .small { font-size: var(--t-note); margin-left: var(--s2); } .need { padding: 3px 8px; } .guess { font-style: italic; }
  .track { grid-column: 1 / -1; position: relative; display: block; height: 8px; margin-top: var(--s2); background: var(--panel-strong); }
  .track i { position: absolute; } .got { inset: 0 auto 0 0; background: var(--ink); transition: width var(--move); } .want { background: var(--bg); border: 2px solid var(--ink); }
  .avg { top: -5px; width: 8px; height: 18px; margin-left: -4px; background: var(--bg); border: 2px solid var(--ink); }
  .start { flex: 1; padding-block: var(--s5) var(--s4); display: flex; flex-direction: column; justify-content: flex-end; border-top: 1px solid var(--line); }
  .start h2 { font-size: 2.125rem; line-height: 1.05; font-weight: 800; letter-spacing: -0.02em; } .start p { margin-top: var(--s3); line-height: 1.4; }
  .given { margin-top: var(--s5); } .how { margin-top: var(--s4); display: grid; gap: var(--s2); } .how .btn { min-height: 52px; }
  .foot { margin-top: auto; } .add { width: 100%; min-height: 50px; display: flex; align-items: center; justify-content: center; gap: var(--s2); }
  .more { display: grid; gap: var(--s3); padding-block: var(--s4) var(--s2); } .more .btn { min-height: 52px; } .more p { font-size: 0.9375rem; line-height: 1.35; } .more .grade { border-block: 1px solid var(--line); }
  .private { position: sticky; bottom: 0; flex: none; width: 100%; height: 44px; padding: 0; display: flex; align-items: center; justify-content: center; gap: 7px; background: var(--bg); color: var(--ink-soft); font-size: var(--t-note); }
</style>
