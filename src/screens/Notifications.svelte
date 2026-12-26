<script lang="ts">
  import { ALERTS } from '../core/evals'
  import { device } from '../core/device'
  import { pushState, turnOff, turnOn, type PushState } from '../data/push'
  import { store } from '../data/store.svelte'
  import Page from '../ui/Page.svelte'
  import Switch from '../ui/Switch.svelte'
  import { grow } from '../ui/motion'
  import MoreRow from './MoreRow.svelte'
  import Notice from './Notice.svelte'
  let { onclose }: { onclose: () => void } = $props()

  let push = $state<PushState | null>(null)
  let on = $state(false)
  let busy = $state(false)
  let error = $state('')
  const n = $derived(store.codes.length)
  const check = async () => { push = await pushState().catch((): PushState => 'unsupported'); on = push === 'on' }
  check()

  async function go(run: () => Promise<unknown>) {
    busy = true; error = ''
    try { await run() } catch (e) { error = (e as Error).message }
    // Whatever happened, the switch ends up where the phone really is.
    await check()
    busy = false
  }
  const flip = (want: boolean) => go(() => (want ? turnOn(store.me!.pushKey, store.codes, store.alerts) : turnOff()))
  function pick(m: number) {
    store.setAlerts(store.alerts.includes(m) ? store.alerts.filter((a) => a !== m) : [...store.alerts, m])
    if (push === 'on') go(() => turnOn(store.me!.pushKey, store.codes, store.alerts))
  }
</script>

<Page title="Notifications" {onclose}>
  {#if push === 'install'}
    <p class="lead"><b>Hear about room changes, new quizzes and averages</b>, and get reminded before each eval.</p>
    <Notice alert={false}>On an iPhone, this only works from the Home Screen</Notice>
    <div>{#each ['Tap Share in Safari', 'Tap Add to Home Screen', 'Open the app from there and come back here'] as t, i}<MoreRow title={t}>{#snippet lead()}<span class="step num">{i + 1}</span>{/snippet}</MoreRow>{/each}</div>
  {:else if push === 'blocked'}
    <Notice alert={false}>Notifications are blocked for this app</Notice>
    <p>Allow them in your {device() === 'phone' ? 'phone’s settings, under this app or your browser' : 'browser’s settings for this site'}, then come back here.</p>
  {:else if push === 'unsupported'}
    <Notice alert={false}>This browser can’t show notifications</Notice>
    <p>Open the app in Chrome, Edge, Firefox or Safari instead.</p>
  {:else if push}
    <div class="flip"><Switch bind:on disabled={busy} onflip={flip}><b>{on ? `On for this ${device()}` : 'Off'}</b><br /><span class="small soft">{on ? (n ? `${n === 1 ? 'Your course' : `All ${n} of your courses`}` : 'No courses yet') : 'Room changes, new quizzes, averages and reminders'}</span></Switch></div>
    {#if error}<Notice>{error}</Notice>{/if}
    {#if on}
      <div class="stack" transition:grow>
        <h2>Remind me before an eval</h2>
        <div class="row" role="group" aria-label="Remind me before an eval">{#each ALERTS as [m, t]}<button class="btn" aria-pressed={store.alerts.includes(m)} onclick={() => pick(m)}>{t}</button>{/each}</div>
        <p class="small soft">{store.alerts.length ? 'The same on every device you use.' : 'No reminders. You’ll still hear about changes.'}</p>
      </div>
    {/if}
    <div class="stack">
      <h2>{on ? 'You’ll also hear when' : 'You’d hear when'}</h2>
      <ul>{#each ['An eval is added, moved or cancelled', 'Its room changes', 'A seating plan goes up', 'A class average comes out'] as t}<li>{t}</li>{/each}</ul>
      <p class="small soft">These arrive a couple of minutes after they’re posted.</p>
    </div>
  {/if}
</Page>

<style>
  .lead { font-size: var(--t-title); font-weight: 500; }
  .step { flex: none; width: 28px; height: 28px; display: grid; place-items: center; border-radius: var(--r-button); background: var(--ink); color: var(--bg); font-weight: 700; font-size: var(--t-small); }
  .flip { border-block: 1px solid var(--line); padding-block: var(--s2); }
  ul { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--s2); }
</style>
