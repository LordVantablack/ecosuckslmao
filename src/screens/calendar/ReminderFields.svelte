<script lang="ts">
  import { newId } from '../../core/id'
  import { addDays, say, weekday } from '../../core/dates'
  import { OWN_ALERTS, cleanEval, safeUrl, type Eval } from '../../core/evals'
  import { store } from '../../data/store.svelte'
  import { cal } from '../../data/week.svelte'
  import { grow } from '../../ui/motion'
  import Alerts from './Alerts.svelte'
  import Extra from './Extra.svelte'
  import Form from './Form.svelte'
  let { e, day = '', onclose }: { e: Eval | null; day?: string; /** true when something new was added */ onclose: (added?: boolean) => void } = $props()
  // svelte-ignore state_referenced_locally
  const start = e
  const today = cal.now.date
  const sat = addDays(today, (12 - weekday(today)) % 7 || 7), mon = addDays(today, 7 - weekday(today))
  const short = (d: string) => say(d, { weekday: 'short', day: 'numeric' })
  const near = [...new Map([[today, 'Today'], [addDays(today, 1), 'Tomorrow'], ...[addDays(today, 2), sat, mon].map((d): [string, string] => [d, short(d)])].reverse() as [string, string][])].reverse().sort((a, b) => a[0].localeCompare(b[0]))
  // svelte-ignore state_referenced_locally
  let f = $state({ title: start?.title ?? '', date: start?.date ?? day, start: start?.start ?? '', code: start?.code ?? '', note: start?.note ?? '', link: start?.link ?? '' })
  let picking = $state(!!f.date && !near.some(([d]) => d === f.date))
  let timing = $state(!!f.start && f.start !== '09:00')
  let alerts = $state.raw<number[]>(start?.alerts ?? [0])
  const codes = [...new Set([...(start?.code ? [start.code] : []), ...store.codes])]
  const words = $derived(OWN_ALERTS.filter(([m]) => alerts.includes(m)).map(([m, t]) => (m ? `${t} before` : t)).join(', ') || 'No reminders')
  let error = $state('')

  async function save() {
    if (!f.title.trim()) return void (error = 'What should it remind you to do?')
    if (!f.date) return void (error = 'Pick a day.')
    if (safeUrl(f.link) === null) return void (error = 'That link doesn’t look right. Paste the full web address.')
    const c = cleanEval({ ...(start ?? { id: newId(), end: '', place: '', seatLink: '' }), ...f, kind: 'Reminder', title: f.title.trim(), note: f.note.trim(), alerts, done: false })
    if (!c) return void (error = 'Something here doesn’t look right. Check the date and time.')
    await store.putEval(c)
    store.say(start ? 'Reminder changed' : 'Reminder saved')
    onclose(!start)
  }
</script>

<Form loose {save} {error} button="Save reminder" note="Only you see this.">
  <label class="field first">Remind me to<input id="rm-what" bind:value={f.title} maxlength="120" autocomplete="off" placeholder="Finish SOP draft" /></label>
  <fieldset><legend>Which day?</legend>
    <div class="three">
      {#each near as [d, name] (d)}<button type="button" class="btn" aria-pressed={!picking && f.date === d} onclick={() => { picking = false; f.date = d }}>{name}</button>{/each}
      <button type="button" class="btn" aria-pressed={picking} onclick={() => (picking = true)}>Pick a date</button>
    </div>
    {#if picking}<div transition:grow><input id="rm-date" type="date" aria-label="Date" max="2099-12-31" bind:value={f.date} /></div>{/if}
  </fieldset>
  <fieldset><legend>What time?</legend>
    <div class="three">
      <button type="button" class="btn" aria-pressed={!timing && !f.start} onclick={() => { timing = false; f.start = '' }}>Any time</button>
      <button type="button" class="btn" aria-pressed={!timing && f.start === '09:00'} onclick={() => { timing = false; f.start = '09:00' }}>9:00 AM</button>
      <button type="button" class="btn" aria-pressed={timing} onclick={() => (timing = true)}>Pick a time</button>
    </div>
    {#if timing}<div transition:grow><input id="rm-time" type="time" aria-label="Time" bind:value={f.start} /></div>{/if}
  </fieldset>
  <div class="extras">
    {#if codes.length}<Extra icon="book" title="Course" sub={f.code ? cal.titleOf(f.code) : 'Optional'} filled={!!f.code}><div class="chips">{#each codes as c (c)}<button type="button" class="btn" aria-pressed={f.code === c} onclick={() => (f.code = f.code === c ? '' : c)}>{cal.titleOf(c)}</button>{/each}</div></Extra>{/if}
    <Extra icon="doc" title="Notes" sub={f.note.trim() || 'Optional'} filled={!!f.note.trim()}><textarea id="rm-note" aria-label="Notes" rows="3" maxlength="4000" bind:value={f.note}></textarea></Extra>
    <Extra icon="clock" title="Remind me" sub={!f.start && words === 'At the time' ? 'At 8 AM that day' : words} filled><Alerts plain personal chosen={alerts} onpick={(l) => (alerts = l)} note={f.start ? '' : 'With no time set, “at the time” is 8 AM and “before” is 8 PM the evening before.'} /></Extra>
  </div>
  {#if start}<button type="button" class="btn gone" onclick={() => { store.removeEval(start); onclose() }}>Remove</button>{/if}
</Form>

<style>.first { padding-top: var(--s4); } .extras { margin-top: var(--s2); } .gone { margin-top: var(--s4); }</style>
