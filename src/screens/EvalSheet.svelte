<script lang="ts">
  import { ALERTS, calendarFile, googleLink, nameOf, timeText, whenText, type Eval } from '../core/evals'
  import type { Attachment } from '../data/db'
  import { saveText } from '../data/save'
  import { store } from '../data/store.svelte'
  import { canPost } from '../core/roles'
  import { isShared } from '../core/shared'
  import { codeKey } from '../core/cgpa'
  import { flag, flags } from '../data/remote'
  import { seatingKey } from '../core/seating'
  import Seating from './Seating.svelte'
  import Sheet from '../ui/Sheet.svelte'
  let { e, onclose, onedit }: { e: Eval; onclose: () => void; onedit: (e: Eval) => void } = $props()

  const shared = $derived(isShared(e) ? store.shared.find((x) => x.id === e.id) : undefined)
  const poster = $derived(!!shared && !!store.me && canPost(store.me, codeKey(e.code)))
  /** Details you'd added yourself to an exam that has since been shared. */
  const own = $derived(shared?.exam ? store.evals.find((x) => x.exam === shared.exam) : undefined)
  let reason = $state<string | null>(null)
  let said = $state('')
  let reports = $state.raw<{ reason: string }[]>([])
  // svelte-ignore state_referenced_locally
  if (poster && shared?.flags) flags(shared.id).then((l) => (reports = l), () => {})
  async function report(ev: SubmitEvent) {
    ev.preventDefault()
    try { await flag(e.id, reason!); reason = null; said = 'Thanks. The people who can fix it will see this.' } catch (err) { said = (err as Error).message }
  }

  let files = $state.raw<(Attachment & { url: string })[]>([])
  $effect(() => {
    let urls: string[] = [], gone = false
    Promise.all([e.id, ...(own ? [own.id] : [])].map((id) => store.filesOf(id))).then((ls) => { const l = ls.flat(); if (gone) return; files = l.map((f) => ({ ...f, url: URL.createObjectURL(f.blob) })); urls = files.map((f) => f.url) })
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
  {#if store.me && seatingKey(e)}<Seating of={seatingKey(e)!} />{/if}
  {#if e.official}<p class="soft">From the timetable. Add the room, syllabus or seating once you have them.</p>{/if}
  {#if shared}<p class="soft">Posted by {shared.by}, {new Date(shared.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}.</p>{/if}
  {#if reports.length}<div><h3>Reported mistakes</h3>{#each reports as r}<p>{r.reason}</p>{/each}</div>{/if}
  <div class="row">
    {#if !__PREVIEW__}<button class="btn main" onclick={() => saveText(calendarFile([e]), 'eval.ics', 'text/calendar')}>Remind me</button>{/if}
    <a class="btn link" href={googleLink(e)} target="_blank" rel="noopener noreferrer">Google Calendar</a>
    {#if !shared || poster}<button class="btn" onclick={() => onedit(shared ?? e)}>{e.official ? 'Add details' : shared ? 'Edit for everyone' : 'Edit'}</button>{/if}
    {#if own}<button class="btn" onclick={() => onedit(own)}>Edit my details</button>{/if}
    {#if shared && !poster && store.me && reason === null && !said}<button class="btn" onclick={() => (reason = '')}>Something’s wrong</button>{/if}
  </div>
  {#if reason !== null}<form class="stack" onsubmit={report}><label>What’s wrong?<input id="ev-flag" bind:value={reason} maxlength="300" required autocomplete="off" placeholder="It’s in LT2, not LT1" /></label><button class="btn main">Send</button></form>{/if}
  {#if said}<p role="status">{said}</p>{/if}
  {#if !__PREVIEW__}<p class="small soft">Remind me adds it to your phone’s calendar{alerts.length ? `, set to alert you ${alerts.join(' and ')} before` : ''}. Google Calendar uses your own default alerts.</p>{/if}
</Sheet>

<style>
  .big { font-size: 1.75rem; font-weight: 700; line-height: 1.2; }
  h3 { font-size: var(--t-small); font-weight: 400; color: var(--ink-soft); }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; }
  a { color: var(--accent); overflow-wrap: anywhere; } img { display: block; width: 100%; border-radius: var(--r1); border: 1px solid var(--line); }
  .link { display: inline-grid; place-items: center; color: var(--ink); text-decoration: none; }
</style>
