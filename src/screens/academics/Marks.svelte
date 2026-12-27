<script lang="ts">
  import { codeKey } from '../../core/cgpa'
  import { marksSoFar, one, versusClass } from '../../core/marks'
  import { semName, semRank } from '../../core/semesters'
  import { taking } from '../../core/taking'
  import type { Course } from '../../core/types'
  import { academics } from '../../data/academics.svelte'
  import { store } from '../../data/store.svelte'
  import Icon from '../../ui/Icon.svelte'
  import { place } from '../../ui/motion'
  import { raise } from '../../ui/Toast.svelte'
  import AddScore from './AddScore.svelte'
  import CourseRow from './CourseRow.svelte'
  import NextEval from './NextEval.svelte'
  import { gap } from './words'
  let { onopen }: { onopen: (id: string) => void } = $props()
  const sem = $derived(academics.marking)
  const list = $derived(store.courses.filter((c) => c.sem === sem && taking(c)))
  const next = $derived(sem === store.sem ? academics.coming(list)[0] : undefined)
  /** The last semester before this one that has courses. */
  const older = $derived(store.courses.filter(taking).map((c) => c.sem).filter((s) => semRank(s) < semRank(sem)).sort((a, b) => semRank(b) - semRank(a))[0])
  function look(s: string) { academics.marking = s; scrollTo(0, 0) }
  const whose = $derived(next && list.find((c) => codeKey(c.code) === codeKey(next.code)))
  let adding = $state(false)
  function sub(c: Course) {
    if (!c.marks || !marksSoFar(c.marks)) return 'No scores yet'
    if (c.marks.parts.some((p) => !p.weight)) return 'Weights not added'
    const v = versusClass(c.marks)
    return v ? gap(v.by) : 'No class average yet'
  }
</script>

<section aria-label="Your marks">
  <div class="first">
  {#if next && whose}<div class="next"><NextEval e={next} course={whose} onopen={() => onopen(whose.id)} /></div>{/if}
  <div class="head"><h2>{sem[0] === 'S' ? semName(sem) : `Semester ${sem}`}</h2>{#if sem !== store.sem}<button class="btn" onclick={() => look(store.sem)}>Back to {semName(store.sem)}</button>{:else}<span class="soft">{list.length ? 'Your marks so far' : ''}</span>{/if}</div>
  {#key sem}<div in:place>{#each list as c (c.id)}
    {@const s = c.marks && marksSoFar(c.marks)}
    <CourseRow course={c} sub={sub(c)} label="{c.title || c.code}, {s ? `${one(s.got)} of ${one(s.out)} so far` : 'no scores yet'}. Open" onopen={() => onopen(c.id)}>
      {#if s}<b class="sum" aria-hidden="true">{one(s.got)}/{one(s.out)}</b>{/if}
    </CourseRow>
  {:else}<p class="none">Add this semester’s courses in CGPA, and you can keep their marks here.</p>{/each}</div>{/key}
  {#if list.length}<div class="add" {@attach raise(94)}><button class="btn main" onclick={() => (adding = true)}><Icon name="plus" size={20} weight={2.6} />Add a score</button></div>{/if}
  </div>
  <!-- For the last scores of a semester you've moved on from. It's further down than what's drawn. -->
  {#if older}<button class="btn older" onclick={() => look(older)}>Marks from {semName(older)}</button>{/if}
</section>
{#if adding}<AddScore id={null} onclose={() => (adding = false)} />{/if}

<style>
  section { --tall: 58px; }
  /* What's drawn: from under the tray to the line about privacy. */
  .first { flex: none; min-height: calc(100dvh - env(safe-area-inset-top) - var(--nav) - 152px); display: flex; flex-direction: column; } @media (min-width: 900px) { .first { min-height: 0; } }
  .next { padding-top: 14px; }
  .head { flex: none; min-height: 48px; display: flex; align-items: center; justify-content: space-between; gap: var(--s3); font-size: 0.9375rem; } h2 { font-size: var(--t-body); line-height: normal; }
  .sum { flex: none; font-size: 1.3125rem; font-weight: 800; }
  .none { padding-block: var(--s5); border-top: 1px solid var(--line); }
  .add { position: sticky; bottom: calc(var(--nav) + 44px); margin-top: auto; padding-top: var(--s2); background: var(--bg); }
  .add .btn { width: 100%; min-height: 50px; display: flex; align-items: center; justify-content: center; gap: var(--s2); }
  .older { flex: none; min-height: 52px; margin-top: var(--s3); }
  .head .btn { min-height: 44px; margin-block: var(--s1); padding: 0 14px; font-size: 1rem; }
</style>
