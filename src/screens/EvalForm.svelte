<script lang="ts">
  import type { Eval } from '../core/evals'
  import { isShared } from '../core/shared'
  import { store } from '../data/store.svelte'
  import { cal } from '../data/week.svelte'
  import Page from '../ui/Page.svelte'
  import Tray from '../ui/Tray.svelte'
  import BreakFields from './calendar/BreakFields.svelte'
  import EvalFields from './calendar/EvalFields.svelte'
  import ReminderFields from './calendar/ReminderFields.svelte'
  import EvalSheet from './EvalSheet.svelte'
  import AskPush from './calendar/AskPush.svelte'
  import { pushState, type PushState } from '../data/push'
  /** Adds something to the calendar, or changes an eval or reminder. `course` is a code to start with, and `everyone` starts with posting it for the whole course. */
  let { e: given, day = '', course = '', everyone = false, onclose }: { e: Eval | null; day?: string; course?: string; everyone?: boolean; onclose: () => void } = $props()
  // svelte-ignore state_referenced_locally
  let e = $state.raw(given)
  /** One that was there already, opened instead of adding it again. */
  let there = $state.raw<{ id: string; code: string } | null>(null)
  const found = $derived(there && cal.evalsOf(there.code).find((x) => x.id === there!.id))
  // svelte-ignore state_referenced_locally
  let what = $state<'eval' | 'reminder' | 'none'>(e?.kind === 'Reminder' || (!e && !everyone && !store.codes.length) ? 'reminder' : 'eval')
  const title = $derived(e ? (e.official ? 'Add details' : e.kind === 'Reminder' ? 'Change reminder' : isShared(e) ? 'Change for everyone' : 'Change eval') : what === 'eval' ? 'New eval' : what === 'reminder' ? 'New reminder' : 'No classes')

  /** The form closes at once. This stays only if there's something to ask. */
  let ask = $state<PushState | null>(null)
  async function done(added = false) {
    if (added) ask = await store.askPush(pushState)
    if (!ask) onclose()
  }
</script>

{#if ask}<AskPush state={ask} {onclose} />
{:else if there}{#if found}<EvalSheet e={found} {onclose} onedit={(x) => { e = x; what = 'eval'; there = null }} />{/if}
{:else}
  <Page {title} icon="close" kind={what === 'none' ? 'quiet' : what} {onclose} --row="64px" --arrow="48px" --row-title="1.375rem">
    {#snippet head()}{#if !e}<div class="pick"><Tray label="What to add" options={[['eval', 'Eval'], ['reminder', 'Reminder'], ['none', 'No classes']]} value={what} onpick={(v) => (what = v)} /></div>{/if}{/snippet}
    {#if what === 'eval'}<EvalFields {e} {day} {course} {everyone} onclose={done} onopen={(id, code) => (there = { id, code })} />
    {:else if what === 'reminder'}<ReminderFields {e} {day} onclose={done} />
    {:else}<BreakFields b={null} {day} {onclose} />{/if}
  </Page>
{/if}

<style>.pick { margin-top: -2px; }</style>
