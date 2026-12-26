<script lang="ts">
  import type { Eval } from '../core/evals'
  import { isShared } from '../core/shared'
  import { store } from '../data/store.svelte'
  import Icon from '../ui/Icon.svelte'
  import Page from '../ui/Page.svelte'
  import Tray from '../ui/Tray.svelte'
  import BreakFields from './calendar/BreakFields.svelte'
  import EvalFields from './calendar/EvalFields.svelte'
  import ReminderFields from './calendar/ReminderFields.svelte'
  import AskPush from './calendar/AskPush.svelte'
  import { pushState, type PushState } from '../data/push'
  /** Adds something to the calendar, or changes an eval or reminder. `course` is a code to start with, and `everyone` starts with posting it for the whole course. */
  let { e, day = '', course = '', everyone = false, onclose }: { e: Eval | null; day?: string; course?: string; everyone?: boolean; onclose: () => void } = $props()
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
{:else}
  <Page {title} {onclose}>
    {#snippet top()}
      <header class={what}>
        <div class="bar"><button class="btn" aria-label="Close without saving" onclick={onclose}><Icon name="close" size={26} /></button><h1>{title}</h1></div>
        {#if !e}<div class="pick"><Tray label="What to add" options={[['eval', 'Eval'], ['reminder', 'Reminder'], ['none', 'No classes']]} value={what} onpick={(v) => (what = v)} /></div>{/if}
      </header>
    {/snippet}
    {#if what === 'eval'}<EvalFields {e} {day} {course} {everyone} onclose={done} />
    {:else if what === 'reminder'}<ReminderFields {e} {day} onclose={done} />
    {:else}<BreakFields b={null} {day} {onclose} />{/if}
  </Page>
{/if}

<style>
  header { margin-inline: calc(-1 * var(--s5)); padding: calc(var(--s2) + env(safe-area-inset-top)) var(--s5) var(--s4); background: var(--panel); transition: background-color var(--quick), color var(--quick); } header.eval { background: var(--eval); } header.reminder { background: var(--reminder); }
  .bar { display: flex; align-items: center; gap: var(--s1); margin-inline-start: -12px; } .bar .btn { width: var(--tap); padding: 0; display: grid; place-items: center; background: none; } h1 { font-size: 1.375rem; }
  .pick { margin-top: 6px; border-radius: var(--r-tray); color: var(--ink); } .pick > :global(div) { background: var(--bg); }
</style>
