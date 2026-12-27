<script lang="ts">
  import { RATES, TEXT_MAX, idOf, recentTerms, termName, type Rates } from '../core/reviews'
  import { niceName } from '../core/setup'
  import { realName } from '../core/materials'
  import { termOf } from '../core/scheme'
  import type { CourseReviews } from '../data/reviews.svelte'
  import { store } from '../data/store.svelte'
  import { loadTimetable } from '../data/timetable'
  import { fade, grow } from '../ui/motion'
  import Icon from '../ui/Icon.svelte'
  import Page from '../ui/Page.svelte'
  let { r, title, onclose }: { r: CourseReviews; title: string; onclose: () => void } = $props()

  interface Form extends Rates { sign: boolean; stars: number; again: boolean | null; prof: string; term: string; text: string }
  // svelte-ignore state_referenced_locally
  let f = $state<Form>(r.mine ? { ...r.mine, sign: r.named } : { sign: r.named, stars: 0, grading: 0, workload: 0, teaching: 0, again: null, prof: '', term: '', text: '' })
  let teachers = $state.raw<string[]>([])
  loadTimetable().then((t) => (teachers = [...new Set(t.find(r.course)?.s.map((s) => realName(s[2])).filter(Boolean) ?? [])].sort()), () => {})
  const terms = recentTerms(termOf(new Date().toLocaleDateString('en-CA')))
  const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1)

  let error = $state('')
  let busy = $state(false)
  async function send(ev: SubmitEvent) {
    ev.preventDefault()
    const { sign, again, stars, grading, workload, teaching, prof, term, text } = f
    if (!stars || again === null) return void (error = stars ? 'Say whether you’d take it again.' : 'Give it an overall rating first.')
    busy = true; error = ''
    try {
      await r.ready()
      await r.save({ again, stars, grading, workload, teaching, prof, term, text }, sign)
      store.say('Sent for checking')
      onclose()
    } catch (e) { error = (e as Error).message }
    busy = false
  }
</script>

{#snippet tiles(name: string, label: string, value: number, pick: (n: number) => void, low = '', high = '')}
  <div class={['tiles', !low && 'big']} role="group" aria-label={label}>
    {#each [1, 2, 3, 4, 5] as n}<button type="button" class="btn" id="{name}-{n}" aria-pressed={value === n} onclick={() => pick(n)}>{n}</button>{/each}
  </div>
  {#if low}<div class="ends small soft" aria-hidden="true"><span>{cap(low)}</span><span>{cap(high)}</span></div>{/if}
{/snippet}

{#snippet pair(label: string, names: string[], at: number, pick: (i: number) => void)}
  <div class="two pair" role="group" aria-label={label}>{#each names as n, i}<button type="button" class="btn" aria-pressed={at === i} onclick={() => pick(i)}>{n}</button>{/each}</div>
{/snippet}

<Page title={r.mine ? 'Edit your review' : 'Write a review'} above={title} icon="arrow" small {onclose}>
  <form onsubmit={send}>
    <section><h2>Overall</h2>{@render tiles('rv-stars', 'Overall, out of 5', f.stars, (n) => (f.stars = n))}</section>
    <section><h2>Would you take it again?</h2>{@render pair('Would you take it again?', ['Yes', 'No'], f.again === null ? -1 : f.again ? 0 : 1, (i) => (f.again = i === 0))}</section>
    <section><h2><label for="rv-text">What should others know? <span>(optional)</span></label></h2><textarea id="rv-text" rows="4" maxlength={TEXT_MAX} bind:value={f.text} placeholder="What the evals were like, what to start early"></textarea>
      <p class="small soft under"><span>Keep it about the course and the teaching, not anyone’s personal life.</span>{#if f.text.length > TEXT_MAX - 150}<span class="num" transition:fade>{TEXT_MAX - f.text.length} left</span>{/if}</p></section>
    {#each RATES as [k, name, low, high]}<section><h2>{name} <span>(optional)</span></h2>{@render tiles(`rv-${k}`, `${name}, 1 is ${low} and 5 is ${high}`, f[k], (n) => (f[k] = f[k] === n ? 0 : n), low, high)}</section>{/each}
    <div class="two">
      <label>Taught by<select id="rv-by" bind:value={f.prof}><option value="">Rather not say</option>{#each [...new Set([...teachers, f.prof])].filter(Boolean) as t}<option value={t}>{t}</option>{/each}</select></label>
      <label>When<select id="rv-term" bind:value={f.term}><option value="">Rather not say</option>{#each terms as t}<option value={t}>{termName(t)}</option>{/each}</select></label>
    </div>
    <section><h2>Who it’s from</h2>
      {#if r.named}<p>This shows your name and ID, <b>{niceName(store.me!.name)}, {idOf(store.me!.email)}</b>. It can’t be anonymous any more, because we know it’s yours.</p>
      {:else}
        {@render pair('Who it’s from', ['Anonymous', 'My name and ID'], +f.sign, (i) => (f.sign = i === 1))}
        <div class="who">
          {#key f.sign}<p in:fade>{#if f.sign}Everyone will see <b>{niceName(store.me!.name)}, {idOf(store.me!.email)}</b>, from your BITS account. <b>You can’t make it anonymous later.</b>{:else}Your name isn’t saved, so not even the person checking it can look it up.{#if r.few}{' '}<b>Few people with this course use the app yet, so it may be easier to guess it’s you.</b>{/if} You can add your name later.{/if}</p>{/key}
        </div>
      {/if}
    </section>
    {#if error}<p role="alert" class="error" transition:grow><Icon name="alert" /><span>{error}</span></p>{/if}
    <button class="btn main" disabled={busy}>{busy ? 'Sending…' : 'Send for checking'}</button>
  </form>
</Page>

<style>
  label { gap: 6px; font-weight: 600; }
  form { display: grid; gap: 22px; margin-top: 2px; }
  section { display: grid; gap: 10px; }
  h2 { font-size: var(--t-body); line-height: normal; } h2 span { font-weight: 500; color: var(--ink-soft); }
  h2 label { display: inline; font-size: inherit; color: inherit; }
  .tiles { display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--s2); }
  .tiles .btn { padding: 0; font-size: 1.125rem; }
  .big .btn { min-height: 60px; font-size: 1.5rem; }
  .pair { gap: var(--s2) !important; } .pair .btn, .btn.main { min-height: 52px; font-size: var(--t-body); }
  .ends { display: flex; justify-content: space-between; margin-top: -6px; font-size: 0.875rem; }
  textarea { line-height: 1.4; padding: var(--s3); resize: none; }
  .under { display: flex; justify-content: space-between; gap: var(--s3); margin-top: -6px; font-size: 0.9375rem; line-height: 1.35; } .under .num { flex: none; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
  .who { min-height: 66px; margin-bottom: -6px; line-height: 1.4; font-size: 1rem; }
</style>
