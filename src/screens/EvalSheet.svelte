<script lang="ts">
  import { ALERTS, calendarFile, googleLink, nameOf, timeText, whenText, type Eval } from '../core/evals'
  import type { Attachment } from '../data/db'
  import { saveText } from '../data/save'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
  let { e, onclose, onedit }: { e: Eval; onclose: () => void; onedit: () => void } = $props()

  let files = $state.raw<(Attachment & { url: string })[]>([])
  $effect(() => {
    let urls: string[] = [], gone = false
    store.filesOf(e.id).then((l) => { if (gone) return; files = l.map((f) => ({ ...f, url: URL.createObjectURL(f.blob) })); urls = files.map((f) => f.url) })
    return () => { gone = true; urls.forEach((u) => URL.revokeObjectURL(u)) }
  })
  const date = $derived(new Date(e.date + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }))
  const alerts = $derived(ALERTS.filter((a) => e.alerts.includes(a[0])).map((a) => a[1]))
</script>

{#snippet part(role: 'notice' | 'seating', title: string, link: string)}
  {@const mine = files.filter((f) => f.role === role)}
  {#if link || mine.length}
    <div class="stack"><h3>{title}</h3>
      {#if link}<a href={link} target="_blank" rel="noopener noreferrer">{link.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)}</a>{/if}
      {#each mine as f (f.id)}{#if f.blob.type === 'application/pdf'}<a href={f.url} target="_blank">{f.name}</a>{:else}<a href={f.url} target="_blank"><img src={f.url} alt="{title}: {f.name}" /></a>{/if}{/each}
    </div>
  {/if}
{/snippet}

<Sheet title={nameOf(e)} {onclose}>
  <div><p class="big">{whenText(e)}</p><p>{date}{timeText(e) ? `, ${timeText(e)}` : ''}</p>{#if e.place}<p><b>{e.place}</b></p>{/if}</div>
  {#if e.note}<div><h3>Syllabus and notes</h3><p class="note">{e.note}</p></div>{/if}
  {@render part('notice', 'Notice', e.link)}
  {@render part('seating', 'Seating', e.seatLink)}
  {#if e.official}<p class="soft">From the timetable. Add the room, syllabus or seating once you have them.</p>{/if}
  <div class="row">
    {#if !__PREVIEW__}<button class="btn main" onclick={() => saveText(calendarFile([e]), 'eval.ics', 'text/calendar')}>Remind me</button>{/if}
    <a class="btn link" href={googleLink(e)} target="_blank" rel="noopener noreferrer">Google Calendar</a>
    <button class="btn" onclick={onedit}>{e.official ? 'Add details' : 'Edit'}</button>
  </div>
  {#if !__PREVIEW__}<p class="small soft">Remind me adds it to your phone’s calendar{alerts.length ? `, set to alert you ${alerts.join(' and ')} before` : ''}. Google Calendar uses your own default alerts.</p>{/if}
</Sheet>

<style>
  .big { font-size: 1.75rem; font-weight: 700; line-height: 1.2; }
  h3 { font-size: var(--t-small); font-weight: 400; color: var(--ink-soft); }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; }
  a { color: var(--accent); overflow-wrap: anywhere; } img { display: block; width: 100%; border-radius: var(--r1); border: 1px solid var(--line); }
  .link { display: inline-grid; place-items: center; color: var(--ink); text-decoration: none; }
</style>
