<script lang="ts">
  import { newId } from '../../core/id'
  import { badDays, cleanDays, type OwnBreak, type SharedBreak } from '../../core/breaks'
  import { effectOf, kindWord } from '../../core/calendar'
  import { addDays, say, weekOf } from '../../core/dates'
  import { store } from '../../data/store.svelte'
  import { cal } from '../../data/week.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Tray from '../../ui/Tray.svelte'
  import { grow } from '../../ui/motion'
  import ConfirmSheet from '../ConfirmSheet.svelte'
  import Form from './Form.svelte'
  /** The part of BreakForm that's also under Add on the calendar. */
  let { b, everyone = false, day = '', onclose }: { b: OwnBreak | SharedBreak | null; everyone?: boolean; day?: string; onclose: () => void } = $props()
  // svelte-ignore state_referenced_locally
  const start = b
  // svelte-ignore state_referenced_locally
  let forAll = $state(everyone)
  // svelte-ignore state_referenced_locally
  let f = $state({ name: start?.name ?? '', first: start?.first ?? day, last: start?.last ?? day })
  const today = cal.now.date
  const week = weekOf(today), next = weekOf(addDays(today, 7))
  const quick: [string, string, string][] = [['Today', today, today], ['Tomorrow', addDays(today, 1), addDays(today, 1)], ['This week', today, week[5]! < today ? today : week[5]!], ['Next week', next[0]!, next[5]!]]
  let picking = $state(!!f.first)
  const short = (d: string) => { const [w, n] = [say(d, { weekday: 'short' }), say(d, { day: 'numeric', month: 'long' })]; return `${w} ${n}` }
  let busy = $state(false)
  let error = $state('')
  /** What it would do, leaving out this record itself while it's being changed. */
  const effect = $derived(badDays(f) ? null : effectOf(f.first, f.last, { ...cal.source, shown: { class: true, eval: true, reminder: true }, off: (d) => { const x = store.noClasses(d); return x && x.id !== start?.id ? x : null } }))
  const days = $derived(effect ? Math.round((Date.parse(f.last) - Date.parse(f.first)) / 86400000) + 1 : 0)
  const count = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`
  const stays = $derived(effect?.evals.filter((e) => e.kind !== 'Reminder') ?? [])

  async function save() {
    error = badDays(f)
    const d = cleanDays({ ...f })
    if (error || !d) return
    if (!forAll) {
      const was = start as OwnBreak | null, id = start?.id ?? newId()
      store.putBreak(d, id)
      store.say(was ? 'Days changed' : `Classes hidden for ${count(days, 'day')}`, () => (was ? store.putBreak(was, id) : store.dropBreak({ ...d, id })))
      return onclose()
    }
    await online(async () => { await store.shareBreak(d, (start as SharedBreak | null) ?? undefined); store.say(start ? 'Changed for everyone' : 'Classes hidden for everyone') })
  }
  async function online(run: () => Promise<void>) {
    busy = true
    try { await run(); onclose() } catch (e) { error = (e as Error).message }
    busy = false
  }
  let sure = $state(false)
  async function removeForAll() { await store.unshareBreak(start as SharedBreak); store.say('Removed for everyone'); onclose() }
  function remove() {
    if (forAll) return void (sure = true)
    store.dropBreak(start as OwnBreak); onclose()
  }
</script>

<Form {save} {error} {busy} note={forAll ? 'It goes in the change log.' : 'Only on your calendar.'} button={start ? 'Save' : forAll ? 'Set for everyone in Goa' : 'Hide classes on these days'}>
  {#if !start && store.me?.admin}<fieldset><legend>Who is it for?</legend><Tray label="Who is it for?" options={[['me', 'Just me'], ['all', 'Everyone in Goa']]} value={forAll ? 'all' : 'me'} onpick={(v) => (forAll = v === 'all')} /></fieldset>{/if}
  <fieldset class="days"><legend>Which days?</legend>
    {#if !forAll}<div class="three">
      {#each quick as [name, a, z]}<button type="button" class="btn" aria-pressed={!picking && f.first === a && f.last === z} onclick={() => { picking = false; f.first = a; f.last = z; error = '' }}>{name}</button>{/each}
      <button type="button" class="btn" aria-pressed={picking} onclick={() => (picking = true)}>Pick days</button>
    </div>{/if}
    {#if picking || forAll}<div class="two" transition:grow>
      {#each [['First day', 'br-first'], ['Last day', 'br-last']] as [name, id], i}<label class="tile">{name}<b>{(i ? f.last : f.first) ? short((i ? f.last : f.first)) : 'Pick'}</b><input {id} type="date" min={i ? f.first : undefined} max="2099-12-31" bind:value={() => (i ? f.last : f.first), (v) => { error = ''; if (i) f.last = v; else { f.first = v; if (f.last < v) f.last = v } }} onclick={(e) => { try { e.currentTarget.showPicker() } catch {} }} /></label>{/each}
    </div>{/if}
  </fieldset>
  <label class="field name">Name, optional<input id="br-name" bind:value={f.name} maxlength="60" autocomplete="off" placeholder={forAll ? 'Midsems' : 'Fest, trip, holiday'} /></label>
  {#if effect}
    <ul transition:grow>
      <li><Icon name="check" />{forAll ? `Everyone’s classes hide on ${days === 1 ? 'this day' : `these ${days} days`}` : effect.classes ? `Hides ${count(effect.classes, 'class', 'classes')} and pauses their reminders` : 'You have no classes on these days'}</li>
      <li><Icon name="check" />{!forAll && stays.length === 1 ? `Your ${kindWord(stays[0]!.kind).toLowerCase()} on ${say(stays[0]!.date, { weekday: 'long' })} stays` : !forAll && stays.length ? `Your ${stays.length} evals stay` : 'Evals and reminders stay'}</li>
      {#if effect.back}<li><Icon name="check" />Classes come back on {say(effect.back, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')}</li>{/if}
    </ul>
  {/if}
  {#if start}<button type="button" class="btn gone" disabled={busy} onclick={remove}>{forAll ? 'Remove for everyone' : 'Remove'}</button>{/if}
</Form>
{#if sure}<ConfirmSheet title="Remove these days for everyone?" text="Everyone’s classes on these days show again, with their reminders." yes="Remove for everyone" onyes={removeForAll} onclose={() => (sure = false)} />{/if}

<style>
  .days { padding-top: var(--s4); gap: 6px; } .days legend { padding-bottom: 2px; } .name { padding-top: var(--s4); } .gone { margin-top: var(--s4); } fieldset .two { gap: 6px; }
  .tile { position: relative; height: 64px; padding: 0 14px; display: flex; flex-direction: column; justify-content: center; gap: 2px; border-radius: var(--r-button); background: var(--panel); font-size: var(--t-note); font-weight: 500; line-height: normal; color: var(--ink-soft); } .tile b { font-weight: 700; font-size: 1.0625rem; color: var(--ink); } .tile input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; } .tile:focus-within { outline: 3px solid var(--ink); outline-offset: 2px; }
  ul { margin: var(--s5) 0 0; padding: 0; list-style: none; border-top: 1px solid var(--line); } li { display: flex; align-items: center; gap: 14px; padding: 13px 0; border-bottom: 1px solid var(--line); font-size: 1rem; line-height: 1.3; }
</style>
