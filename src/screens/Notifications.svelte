<script lang="ts">
  import { ALERTS } from '../core/evals'
  import { device } from '../core/device'
  import { pushState, turnOff, turnOn, type PushState } from '../data/push'
  import { store } from '../data/store.svelte'
  import { grow } from '../ui/motion'
  import MorePage from './MorePage.svelte'
  import MoreRow from './MoreRow.svelte'
  import Notice from './Notice.svelte'
  let { onclose }: { onclose: () => void } = $props()

  let push = $state<PushState | null>(null)
  let on = $state(false)
  let busy = $state(false)
  let error = $state('')
  /** One of their own courses, so it looks like what they'd get. */
  const sample = $derived(store.courses.find((c) => c.sem === store.sem && c.title)?.title ?? 'Data Structures')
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

<MorePage title="Notifications" gap={push === 'on' || push === 'off' ? 18 : 20} {onclose}>
  {#if push === 'install'}
    <p class="lead"><b>Hear about room changes, new quizzes and averages</b>, and get reminded before each eval.</p>
    <Notice alert={false}>On an iPhone, this only works from the Home Screen</Notice>
    <div>{#each ['Tap Share in Safari', 'Tap Add to Home Screen', 'Open the app from there and come back here'] as t, i}<MoreRow title={t} first={!i} h={56}>{#snippet lead()}<span class="step num">{i + 1}</span>{/snippet}</MoreRow>{/each}</div>
  {:else if push === 'blocked'}
    <p class="lead"><b>Hear about room changes, new quizzes and averages</b>, and get reminded before each eval.</p>
    <Notice alert={false}>Notifications are blocked for this app</Notice>
    <p>Allow them in your {device() === 'phone' ? 'phone’s settings, under this app or your browser' : 'browser’s settings for this site'}, then come back here.</p>
  {:else if push === 'unsupported'}
    <Notice alert={false}>This browser can’t show notifications</Notice>
    <p>Open the app in Chrome, Edge, Firefox or Safari instead.</p>
  {:else if push}
    <MoreRow title={on ? `On for this ${device()}` : `Off for this ${device()}`} sub={!on ? 'You won’t hear about changes' : !n ? 'No courses yet' : n === 1 ? 'Your 1 course' : `All ${n} of your courses`} first>
      {#snippet end()}<button class={['btn low', { main: !on }]} disabled={busy} onclick={() => flip(!on)}>{on ? 'Turn off' : 'Turn on'}</button>{/snippet}
    </MoreRow>
    {#if error}<Notice>{error}</Notice>{/if}
    {#if on}
      <div class="group wide" transition:grow>
        <h2 class="big">Remind me before an eval</h2>
        <div class="chips" role="group" aria-label="Remind me before an eval">{#each ALERTS as [m, t]}<button class="btn" aria-pressed={store.alerts.includes(m)} onclick={() => pick(m)}>{t}</button>{/each}</div>
      </div>
    {/if}
    <div class="group hear">
      <h2 class="big">{on ? 'You’ll also hear when' : 'You’d hear when'}</h2>
      {#each ['An eval is added, moved or cancelled', 'Its room changes', 'A seating plan goes up', 'A class average comes out'] as t}<p>{t}</p>{/each}
    </div>
    <div class="group look"><h2>What one looks like</h2><div class="box"><b>{sample} quiz 2 changed</b><span>Now in DLT5, not C302.</span></div></div>
  {/if}
</MorePage>

<style>
  .lead { font-size: var(--t-title); }
  .hear { border-top: 1px solid var(--line); padding-top: 16px; }
  .look { margin-top: 4px; }
  .box { gap: 3px; font-size: 0.9375rem; }
  .box b { font-size: var(--t-body); }
</style>
