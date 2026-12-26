<script lang="ts">
  import { ALERTS, EVAL_KINDS, cleanEval, nowParts, safeUrl, type Eval, type EvalKind } from '../core/evals'
  import type { Attachment } from '../data/db'
  import { prepare } from '../data/files'
  import { store } from '../data/store.svelte'
  import { canPost } from '../core/roles'
  import { isShared } from '../core/shared'
  import { codeKey } from '../core/cgpa'
  import { seatingKey } from '../core/seating'
  import { addSeating } from '../data/remote'
  import Sheet from '../ui/Sheet.svelte'
  let { e, day = '', course = '', onclose }: { e: Eval | null; day?: string; /** the course to start with, by its code */ course?: string; onclose: () => void } = $props()

  // svelte-ignore state_referenced_locally
  const start = e
  // svelte-ignore state_referenced_locally
  const codes = [...new Set(store.courses.filter((c) => c.sem === store.sem && c.code).map((c) => c.code))]
  if (start?.code && !codes.includes(start.code)) codes.unshift(start.code)
  /** Set when changing a post that everyone in the course sees. */
  const posted = start && isShared(start) ? start : undefined
  const id = start && !start.official ? start.id : crypto.randomUUID()
  let f = $state({ kind: (start?.kind ?? (codes.length ? 'Quiz' : 'Reminder')) as EvalKind, code: start?.code ?? codes.find((c) => codeKey(c) === codeKey(course)) ?? '', title: start?.title ?? '', date: start?.date ?? day, start: start?.start ?? '', end: start?.end ?? '', place: start?.place ?? '', note: start?.note ?? '', link: start?.link ?? '', seatLink: start?.seatLink ?? '' })
  let alerts = $state<number[]>(start?.alerts ?? [1440, 60])
  let files = $state.raw<Attachment[]>([])
  let dropped: string[] = []
  let error = $state('')
  let more = $state(!!(start && (start.link || start.seatLink || start.end)))
  if (start && !start.official) store.filesOf(id).then((l) => { files = l; if (l.length) more = true })
  const personal = $derived(f.kind === 'Reminder')
  const mayShare = $derived(!personal && !!f.code && !!store.me && canPost(store.me, codeKey(f.code)))
  let share = $state(false)
  let busy = $state(false)
  const sharing = $derived(!!posted || (share && mayShare))
  /** Runs something on the server. Closes if it worked, and says why if it didn't. */
  async function online(run: () => Promise<void>) {
    busy = true
    try { await run(); onclose() } catch (err) { error = (err as Error).message }
    busy = false
  }

  async function attach(role: Attachment['role'], el: HTMLInputElement) {
    error = ''
    try { for (const x of el.files ?? []) { const p = await prepare(x); files = [...files, { id: crypto.randomUUID(), evalId: id, role, ...p }] } } catch (err) { error = (err as Error).message }
    el.value = ''
  }
  function drop(x: Attachment) { files = files.filter((y) => y !== x); dropped.push(x.id) }
  async function save(ev: SubmitEvent) {
    ev.preventDefault()
    if (!personal && !f.code) return void (error = 'Choose a course, or make it a reminder.')
    if (personal && !f.title.trim()) return void (error = 'What should it remind you about?')
    if (!f.date) return void (error = 'Pick a date.')
    if (f.end && (!f.start || f.end <= f.start)) return void (error = 'The end time has to be after the start time.')
    if (safeUrl(f.link) === null || safeUrl(f.seatLink) === null) return void (error = 'That link doesn’t look right. Paste the full web address.')
    const c = cleanEval({ ...f, id, title: f.title.trim(), place: f.place.trim(), note: f.note.trim(), code: personal ? '' : f.code, alerts: [...alerts], exam: start?.exam })
    if (!c) return void (error = 'Something here doesn’t look right. Check the date and times.')
    if (sharing) {
      if (files.some((x) => x.role === 'notice')) return void (error = 'A photo of the notice can’t be shared yet. Remove it and paste a link instead.')
      return online(async () => {
        const saved = await store.postEval(c, posted)
        try { for (const x of files) await addSeating(seatingKey(saved)!, x.name, x.blob) } catch (err) { store.say(`Shared, but not the seating plan: ${(err as Error).message}`) }
        if (start && !start.official && !posted) await store.dropEval(start.id) // it's the shared one now
      })
    }
    await store.putEval(c, [...files], dropped)
    onclose()
  }
</script>

{#snippet picker(role: 'notice' | 'seating', label: string)}
  <div class="stack">
    {#each files.filter((x) => x.role === role) as x (x.id)}<div class="file"><span>{x.name}</span><button type="button" class="btn" onclick={() => drop(x)}>Remove</button></div>{/each}
    <label class="btn up">{label}<input type="file" accept="image/*,.pdf,application/pdf" multiple onchange={(v) => attach(role, v.currentTarget)} /></label>
  </div>
{/snippet}

<Sheet title={!start ? 'Add' : start.official ? 'Add details' : 'Edit'} {onclose}>
  <form class="stack" onsubmit={save}>
    <div class="kinds" role="group" aria-label="Type">{#each EVAL_KINDS.filter((k) => !posted || k !== 'Reminder') as k}<button type="button" class="btn" aria-pressed={f.kind === k} onclick={() => (f.kind = k)}>{k}</button>{/each}</div>
    {#if !personal}
      <label>Course<select id="ev-code" bind:value={f.code}><option value="">Choose a course</option>{#each codes as c}<option>{c}</option>{/each}</select></label>
      {#if !codes.length}<p class="small soft">Add this semester’s courses in Grades first.</p>{/if}
    {/if}
    <label>{personal ? 'Remind me about' : 'Name (optional)'}<input id="ev-title" bind:value={f.title} maxlength="120" autocomplete="off" placeholder={personal ? 'Finish SOP draft' : 'Quiz 2'} /></label>
    <div class="two"><label>Date<input id="ev-date" type="date" min={start ? undefined : nowParts().date} max="2099-12-31" bind:value={f.date} /></label><label>Starts<input id="ev-start" type="time" bind:value={f.start} /></label></div>
    <label>Place<input id="ev-place" bind:value={f.place} maxlength="120" autocomplete="off" placeholder="DLT7" /></label>
    <label>{personal ? 'Notes' : 'Syllabus and notes'}<textarea id="ev-note" rows="3" maxlength="4000" bind:value={f.note}></textarea></label>
    {#if more}
      <label>Ends<input id="ev-end" type="time" bind:value={f.end} /></label>
      <label>Link to the notice<input id="ev-link" type="text" inputmode="url" bind:value={f.link} autocomplete="off" autocapitalize="none" /></label>
      {@render picker('notice', 'Add a photo of the notice')}
      {#if !personal}<label>Link to the seating plan<input id="ev-seat" type="text" inputmode="url" bind:value={f.seatLink} autocomplete="off" autocapitalize="none" /></label>
      {@render picker('seating', 'Add the seating plan')}{/if}
      <fieldset><legend class="small soft">Alert me before</legend><div class="kinds">{#each ALERTS as [m, t]}<button type="button" class="btn" aria-pressed={alerts.includes(m)} onclick={() => (alerts = alerts.includes(m) ? alerts.filter((a) => a !== m) : [...alerts, m])}>{t}</button>{/each}</div></fieldset>
    {:else}<button type="button" class="btn" onclick={() => (more = true)}>{personal ? 'Add link, photo or alerts' : 'Add notice, seating or alerts'}</button>{/if}
    {#if posted}<p class="soft">Everyone taking {posted.code} sees this change.</p>
    {:else if mayShare}<label class="check"><input id="ev-share" type="checkbox" bind:checked={share} />Share with everyone taking {f.code}</label>{/if}
    {#if error}<p role="alert" class="err">{error}</p>{/if}
    <button class="btn main" disabled={busy}>{posted ? 'Save for everyone' : sharing ? 'Share' : 'Save'}</button>
    {#if posted}<button type="button" class="btn bad" disabled={busy} onclick={() => online(() => store.unpostEval(posted))}>Remove for everyone</button>
    {:else if start && !start.official}<button type="button" class="btn bad" onclick={() => { store.removeEval(start); onclose() }}>Remove</button>{/if}
  </form>
</Sheet>

<style>
  .kinds { display: flex; flex-wrap: wrap; gap: var(--s2); } .kinds .btn { min-height: 44px; padding: 0 var(--s3); font-weight: 400; } .kinds [aria-pressed='true'] { background: var(--ink); color: var(--bg); font-weight: 600; }
  .two { display: grid; grid-template-columns: 1.3fr 1fr; gap: var(--s3); }
  .up { display: grid; place-items: center; position: relative; font-size: 1rem; color: var(--ink); cursor: pointer; } .up input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; } .up:focus-within { outline: 3px solid var(--accent); outline-offset: 2px; }
  .file { display: flex; justify-content: space-between; align-items: center; gap: var(--s3); } .file span { overflow-wrap: anywhere; }
  .check { display: flex; align-items: center; gap: var(--s3); min-height: var(--tap); font-size: 1rem; color: var(--ink); } .check input { width: 22px; min-height: 22px; height: 22px; accent-color: var(--accent); }
  fieldset { border: 0; margin: 0; padding: 0; } legend { padding: 0 0 var(--s2); } .err { color: var(--bad); }
</style>
