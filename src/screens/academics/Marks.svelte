<script lang="ts">
  import { codeKey } from '../../core/cgpa'
  import { marksSoFar, one, versusClass } from '../../core/marks'
  import { semName } from '../../core/semesters'
  import type { Course } from '../../core/types'
  import { academics } from '../../data/academics.svelte'
  import { store } from '../../data/store.svelte'
  import Icon from '../../ui/Icon.svelte'
  import AddScore from './AddScore.svelte'
  import CourseRow from './CourseRow.svelte'
  import NextEval from './NextEval.svelte'
  import { gap } from './words'
  let { onopen }: { onopen: (id: string) => void } = $props()
  const list = $derived(store.courses.filter((c) => c.sem === store.sem))
  const next = $derived(academics.coming(list)[0])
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
  {#if next && whose}<div class="next"><NextEval e={next} course={whose} onopen={() => onopen(whose.id)} /></div>{/if}
  <div class="head"><h2>{store.sem[0] === 'S' ? semName(store.sem) : `Semester ${store.sem}`}</h2><span class="soft">{list.length ? 'Your marks so far' : ''}</span></div>
  {#each list as c (c.id)}
    {@const s = c.marks && marksSoFar(c.marks)}
    <CourseRow course={c} sub={sub(c)} label="{c.title || c.code}, {s ? `${one(s.got)} of ${one(s.out)} so far` : 'no scores yet'}. Open" onopen={() => onopen(c.id)}>
      {#if s}<b class="sum" aria-hidden="true">{one(s.got)}/{one(s.out)}</b>{/if}
    </CourseRow>
  {:else}<p class="none">Add this semester’s courses in CGPA, and you can keep their marks here.</p>{/each}
  {#if list.length}<div class="add"><button class="btn main" onclick={() => (adding = true)}><Icon name="plus" size={20} weight={2.6} />Add a score</button></div>{/if}
</section>
{#if adding}<AddScore id={null} onclose={() => (adding = false)} />{/if}

<style>
  section { --tall: 58px; }
  .next { padding-top: 14px; }
  .head { flex: none; min-height: 48px; display: flex; align-items: center; justify-content: space-between; gap: var(--s3); font-size: 0.9375rem; } h2 { font-size: var(--t-body); line-height: normal; }
  .sum { flex: none; font-size: 1.3125rem; font-weight: 800; }
  .none { padding-block: var(--s5); border-top: 1px solid var(--line); }
  .add { position: sticky; bottom: calc(var(--nav) + 44px); margin-top: auto; padding-top: var(--s2); background: var(--bg); }
  .add .btn { width: 100%; min-height: 50px; display: flex; align-items: center; justify-content: center; gap: var(--s2); }
</style>
