<script lang="ts">
  import { newId } from '../../core/id'
  import { CLASS_WORDS, kindWord, nextClasses } from '../../core/calendar'
  import { codeKey } from '../../core/cgpa'
  import { isOut } from '../../core/home'
  import { say } from '../../core/dates'
  import { EVAL_KINDS, OWN_ALERTS, cleanEval, dateNote, isSame, safeUrl, timeText, type Eval, type EvalKind } from '../../core/evals'
  import { canPost } from '../../core/roles'
  import { seatingKey } from '../../core/seating'
  import { isShared } from '../../core/shared'
  import { blockKey, endMin, startMin, startOf } from '../../core/timetable'
  import type { Attachment } from '../../data/db'
  import { prepare } from '../../data/files'
  import { addSeating } from '../../data/remote'
  import { store } from '../../data/store.svelte'
  import { cal } from '../../data/week.svelte'
  import { grow } from '../../ui/motion'
  import Icon from '../../ui/Icon.svelte'
  import Tray from '../../ui/Tray.svelte'
  import Alerts from './Alerts.svelte'
  import Extra from './Extra.svelte'
  import Form from './Form.svelte'
  import Row from './Row.svelte'
  let { e, day = '', course = '', everyone = false, onclose, onopen }: { e: Eval | null; day?: string; course?: string; everyone?: boolean; /** true when something new was added */ onclose: (added?: boolean) => void; /** opens one that's there already, */ onopen: (id: string, code: string) => void } = $props()

  // svelte-ignore state_referenced_locally
  const start = e
  const codes = [...store.codes]
  if (start?.code && !codes.includes(start.code)) codes.unshift(start.code)
  /** Set when changing a post that everyone in the course sees. */
  const posted = start && isShared(start) ? start : undefined
  const id = start && !start.official ? start.id : newId()
  const startText = (t: string) => timeText({ start: t, end: '' } as Eval)
  const pad = (n: number) => String(n).padStart(2, '0')
  // svelte-ignore state_referenced_locally
  let f = $state({ kind: (start?.kind ?? 'Quiz') as EvalKind, code: start?.code ?? codes.find((c) => codeKey(c) === codeKey(course)) ?? (course || undefined) ?? (codes.length === 1 ? codes[0]! : ''), title: start?.title ?? '', date: start?.date ?? day, start: start?.start ?? '', end: start?.end ?? '', place: start?.place ?? '', note: start?.note ?? '', link: start?.link ?? '', seatLink: start?.seatLink ?? '' })
  let alerts = $state.raw<number[]>(start?.alerts ?? [1440, 60])
  let files = $state.raw<Attachment[]>([])
  let dropped: string[] = []
  let error = $state('')
  let more = $state(false)
  /** which optional rows start open: the ones still missing on something they came to fill in */
  let rows = $state({ room: false, note: false, title: false, alerts: false })
  if (start && !start.official) store.filesOf(id).then((l) => { files = l })

  const MAIN: EvalKind[] = ['Quiz', 'Lab', 'Assignment']
  let kinds = $state(!!start && !MAIN.includes(start.kind))
  /** Most quizzes are held in class, so those come first. */
  const slots = $derived(nextClasses(store.courses.findLast((c) => c.sem === store.sem && c.code === f.code)?.id ?? '', cal.source, cal.now))
  let other = $state(!!f.date)
  const custom = $derived(other || !slots.length)
  const words = $derived(OWN_ALERTS.filter(([m]) => alerts.includes(m)).map(([m, t]) => (m ? `${t} before` : t)).join(', ') || 'No reminders')
  const extras = $derived([(f.link || files.some((x) => x.role === 'notice')) && 'Notice', (f.seatLink || files.some((x) => x.role === 'seating')) && 'Seating plan'].filter(Boolean).join(' and '))
  /** the room their class is in at the time picked */
  const slot = $derived(slots.find((s) => s.date === f.date && at(s.block.from) === f.start))
  const home = $derived(slot?.block.room)
  let typed = $state(!!start?.place)
  const hhmm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
  const at = (from: number) => hhmm(startMin({ from }))
  function pick(s: (typeof slots)[number]) {
    other = timing = false; error = ''
    f.date = s.date; f.start = at(s.block.from); f.end = hhmm(endMin(s.block))
    if (!typed) f.place = s.block.room
  }
  function choose(c: string) {
    if (c === f.code) return
    f.code = c; error = ''
    if (!other && !start) { f.date = f.start = f.end = ''; if (!typed) f.place = '' }
  }
  const mayShare = $derived(!!f.code && !!store.me && canPost(store.me, codeKey(f.code)))
  /** Reps and presidents look after courses they may not take. */
  const looksAfter = $derived(store.me && (store.me.admin || store.me.roles.length) ? cal.codes.filter((c) => canPost(store.me!, codeKey(c))) : [])
  const couldShare = $derived(!posted && !!store.me && (looksAfter.length > 0 || codes.some((c) => canPost(store.me!, codeKey(c)))))
  let search = $state('')
  function find(v: string) {
    search = v
    const c = looksAfter.find((x) => codeKey(x) === codeKey(v.split(',')[0]!))
    if (c) { if (!codes.includes(c)) extra = c; choose(c); search = ''; finding = false }
  }
  let extra = $state('')
  /** typing the code of a course they look after but don't take */
  let finding = $state(false)
  /** Posting shows the time as one line once it's picked, to leave room for what everyone will see. */
  let timing = $state(false)
  // svelte-ignore state_referenced_locally
  let share = $state(everyone)
  let busy = $state(false)
  const sharing = $derived(!!posted || (share && mayShare))

  /**
   * The same eval, if it's there already. Changing one never looks for another, except to post your own for everyone.
   * Your own copy doesn't stop you posting it: the two are joined.
   */
  const twin = $derived(f.code && f.date && !start?.exam && !posted && (!start || sharing) ? cal.evalsOf(f.code).find((x) => x.id !== id && (!sharing || isShared(x) || x.official) && isSame(f, x)) : undefined)
  const late = $derived(f.date === start?.date ? '' : dateNote(f.date, cal.now.date, isOut(cal.term, cal.until, store.sem, cal.now.date) ? cal.until : ''))
  const long = (d: string) => say(d, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')

  async function attach(role: Attachment['role'], el: HTMLInputElement) {
    error = ''
    try { for (const x of el.files ?? []) { const p = await prepare(x); files = [...files, { id: newId(), evalId: id, role, ...p }] } } catch (err) { error = (err as Error).message }
    el.value = ''
  }
  function drop(x: Attachment) { files = files.filter((y) => y !== x); dropped.push(x.id) }
  /** Runs something on the server. Closes if it worked, and says why if it didn't. */
  async function online(run: () => Promise<void>) {
    busy = true
    try { await run(); onclose() } catch (err) { if (!twin) error = (err as Error).message } // someone may have posted it just before
    busy = false
  }
  async function save() {
    error = ''
    if (twin) return onopen(twin.id, twin.code)
    if (!f.code) return void (error = 'Choose a course.')
    if (!f.date) return void (error = custom ? 'Pick a date.' : 'Pick when it is.')
    if (f.end && (!f.start || f.end <= f.start)) return void (error = 'The end time has to be after the start time.')
    if (safeUrl(f.link) === null || safeUrl(f.seatLink) === null) return void (error = 'That link doesn’t look right. Paste the full web address.')
    const c = cleanEval({ ...f, id, title: f.title.trim(), place: f.place.trim(), note: f.note.trim(), alerts, exam: start?.exam })
    if (!c) return void (error = 'Something here doesn’t look right. Check the date and times.')
    if (sharing) {
      if (files.some((x) => x.role === 'notice')) return void (error = 'A photo of the notice can’t be shared yet. Remove it and paste a link instead.')
      return online(async () => {
        const saved = await store.postEval(c, posted)
        store.say(posted ? 'Changed for everyone' : `Posted for everyone in ${cal.titleOf(c.code)}`)
        try { for (const x of files) await addSeating(seatingKey(saved)!, x.name, x.blob) } catch (err) { store.say(`Shared, but not the seating plan: ${(err as Error).message}`) }
        if (start && !start.official && !posted) await store.dropEval(start.id) // it's the shared one now
        const own = store.evals.find((x) => !x.exam && isSame(saved, x))
        if (own) await store.putEval({ ...own, exam: saved.exam ?? saved.id }) // shows once, with their own notes kept
      })
    }
    await store.putEval(c, [...files], dropped)
    store.say(start ? 'Saved' : `${kindWord(c.kind)} saved`)
    onclose(!start)
  }
</script>

{#snippet finder()}<input id="ev-find" aria-label="The course’s code" list="ev-courses" bind:value={() => search, find} autocomplete="off" autocapitalize="characters" placeholder="CS F111" /><datalist id="ev-courses">{#each looksAfter as c}<option value={c}>{cal.titleOf(c)}</option>{/each}</datalist>{/snippet}
{#snippet picker(role: 'notice' | 'seating', label: string)}
  <div class="stack">
    {#each files.filter((x) => x.role === role) as x (x.id)}<div class="file" transition:grow><Icon name={x.blob.type === 'application/pdf' ? 'doc' : 'photo'} /><span>{x.name}</span><button type="button" class="btn" onclick={() => drop(x)}>Remove</button></div>{/each}
    <label class="btn up">{label}<input type="file" accept="image/*,.pdf,application/pdf" multiple onchange={(v) => attach(role, v.currentTarget)} /></label>
  </div>
{/snippet}

<Form {save} {error} {busy} warn={twin ? `${cal.titleOf(twin.code)} ${(twin.title || kindWord(twin.kind)).toLowerCase()} on ${long(twin.date)} is already there. If yours is a different one, give it a name.` : late} note={twin ? '' : posted ? `Everyone taking ${cal.titleOf(f.code)} will see this change.` : sharing ? '' : 'Only you see this.'} button={twin ? 'Open the one that’s there' : posted ? 'Save for everyone' : sharing ? `Post for everyone in ${cal.titleOf(f.code)}` : start ? 'Save' : `Save ${kindWord(f.kind).toLowerCase()}`}>
  {#if couldShare}<fieldset><legend>Who sees it?</legend><Tray label="Who sees it?" options={[['me', 'Just me'], ['all', 'Everyone']]} value={share ? 'all' : 'me'} onpick={(v) => (share = v === 'all')} />
    {#if share && f.code && !mayShare}<p class="small soft" transition:grow>You can’t post for {cal.titleOf(f.code)}, so only you will see it.</p>{/if}</fieldset>{/if}
  <fieldset><legend>Course</legend>
    {#if codes.length || extra}<div class="chips">{#each extra ? [...codes, extra] : codes as c (c)}<button type="button" class="btn" aria-pressed={f.code === c} disabled={!!start?.exam && f.code !== c} onclick={() => choose(c)}>{cal.titleOf(c)}</button>{/each}</div>
    {:else if !share}<p class="soft">Add this semester’s courses in Academics first.</p>{/if}
    {#if share && !codes.length && !extra}{@render finder()}{/if}
  </fieldset>
  <fieldset><legend>Type</legend>
    <div class="chips">
      {#each EVAL_KINDS.filter((k) => k !== 'Reminder' && (kinds || MAIN.includes(k))) as k (k)}<button type="button" class="btn" aria-pressed={f.kind === k} disabled={!!start?.exam && f.kind !== k} onclick={() => (f.kind = k)}>{kindWord(k)}</button>{/each}
      {#if !kinds}<button type="button" class="btn" aria-pressed="false" onclick={() => (kinds = true)}>Other</button>{/if}
    </div>
  </fieldset>
  {#if f.code}
    {#if sharing && f.date && !timing}
    <div class="when"><h2>When?</h2><Row icon="clock" title="{say(f.date, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')}{f.start ? `, ${startText(f.start)}` : ''}" sub={slot ? `In the ${cal.titleOf(f.code)} ${CLASS_WORDS[slot.block.kind].toLowerCase()}` : f.start ? 'Outside class' : 'Time not out yet'} onclick={() => { timing = true }} /></div>
    {:else}<fieldset transition:grow><legend>When?{slots.length ? ` Your next ${cal.titleOf(f.code)} classes` : ''}</legend>
      {#if slots.length}<div class="three">
        {#each slots as s (s.date + blockKey(s.block))}<button type="button" class="btn" aria-pressed={!other && f.date === s.date && f.start === at(s.block.from)} onclick={() => pick(s)}>{say(s.date, { weekday: 'short', day: 'numeric' })}<br />{startOf(s.block.from)}</button>{/each}
        <button type="button" class="btn" aria-pressed={other} onclick={() => (other = timing = true)}>Another<br />time</button>
      </div>{/if}
      {#if custom}<div class="stack" transition:grow>
        <label>Date<input id="ev-date" type="date" max="2099-12-31" bind:value={f.date} /></label>
        <div class="two"><label>Starts, if you know<input id="ev-start" type="time" bind:value={f.start} /></label><label>Ends<input id="ev-end" type="time" bind:value={f.end} /></label></div>
      </div>{/if}
    </fieldset>{/if}
  {/if}
  <div class="extras">
    <Extra icon="pin" title="Room" sub={f.place ? `${f.place}${f.place === home ? (share ? ', the usual room' : ', your usual room') : ''}` : 'Optional'} filled={!!f.place} bind:open={rows.room}><input id="ev-place" aria-label="Room" bind:value={f.place} oninput={() => (typed = !!f.place)} maxlength="120" autocomplete="off" placeholder="DLT7" /></Extra>
    <Extra icon="doc" title="Syllabus" sub={f.note.trim() || 'Optional'} filled={!!f.note.trim()} bind:open={rows.note}><textarea id="ev-note" aria-label="Syllabus" rows="3" maxlength="4000" bind:value={f.note} placeholder="What’s included, what to bring"></textarea></Extra>
    {#if sharing && !posted && f.code && f.date}
      <fieldset class="will" transition:grow><legend>What they’ll see</legend><div class="block eval see"><span><b>{cal.titleOf(f.code)} {(f.title || kindWord(f.kind)).toLowerCase()}</b><span>{say(f.date, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')}{f.start ? `, ${startText(f.start)}` : ''}</span></span><b>{f.place}</b></div></fieldset>
    {/if}
    {#if share && looksAfter.length && codes.length && !start?.exam}<Extra icon="search" title="Another course" sub="Any you look after but don’t take" bind:open={finding}>{@render finder()}</Extra>{/if}
    <Extra icon="book" title="Name" sub={f.title || `Optional, such as ${kindWord(f.kind)} 2`} filled={!!f.title} bind:open={rows.title}><input id="ev-title" aria-label="Name" bind:value={f.title} maxlength="120" autocomplete="off" placeholder="{kindWord(f.kind)} 2" /></Extra>
    <Extra icon="photo" title="Notice or seating plan" sub={extras || 'Optional'} filled={!!extras} bind:open={more}>
      <label>Link to the notice<input id="ev-link" type="text" inputmode="url" bind:value={f.link} autocomplete="off" autocapitalize="none" /></label>
      {@render picker('notice', 'Add a photo of the notice')}
      <label>Link to the seating plan<input id="ev-seat" type="text" inputmode="url" bind:value={f.seatLink} autocomplete="off" autocapitalize="none" /></label>
      {@render picker('seating', 'Add the seating plan')}
    </Extra>
    {#if !sharing && !start?.exam}<Extra icon="clock" title="Remind me" sub={words} filled bind:open={rows.alerts}><Alerts plain chosen={alerts} onpick={(l) => (alerts = l)} /></Extra>{/if}
  </div>
</Form>

<style>
  .up { display: grid; place-items: center; position: relative; font-size: 1rem; color: var(--ink); cursor: pointer; } .up input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; } .up:focus-within { outline: 3px solid var(--ink); outline-offset: 2px; }
  .file { display: flex; align-items: center; gap: var(--s3); } .file span { flex: 1; overflow-wrap: anywhere; }
  .when { padding-top: var(--s4); } .when h2 { font-size: 0.9375rem; line-height: normal; }
  .extras { margin-top: 6px; } .when + .extras { margin-top: 0; } .extras :global(.extra:first-child) { border-top: 0; } .extras fieldset { padding-bottom: var(--s2); }
  .see { font-size: 1rem; min-height: 60px; padding: 5px var(--s3); line-height: 1.2; } .see b { font-size: 1.0625rem; } .see span > b { display: block; } .see span span { font-size: var(--t-note); }
  .see { display: flex; justify-content: space-between; align-items: center; gap: var(--s3); }
</style>
